import { ReactNode } from "react";
import { createClient } from "@/libs/supabase/server";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { fileHref } from "@/libs/fileUrl";
import {
  ArrowLeft,
  User,
  Phone,
  Mail,
  Calendar,
  MapPin,
  Globe,
  FileText,
  ClipboardList,
  ExternalLink,
  HeartHandshake,
} from "lucide-react";

export const metadata = { title: "Patient Profile · Admin · SANAD" };

const STATUS_COLORS: Record<string, string> = {
  pending: "bg-yellow-100 text-yellow-700",
  under_review: "bg-blue-100 text-blue-700",
  external_review: "bg-purple-100 text-purple-700",
  active: "bg-emerald-100 text-emerald-700",
  completed: "bg-slate-100 text-slate-600",
  cancelled: "bg-red-100 text-red-700",
};

const URGENCY_COLORS: Record<string, string> = {
  emergency: "bg-red-100 text-red-700",
  high: "bg-orange-100 text-orange-700",
  medium: "bg-amber-100 text-amber-700",
  low: "bg-slate-100 text-slate-600",
  preventive: "bg-emerald-100 text-emerald-700",
};

export default async function AdminPatientDetailPage({
  params: paramsP,
}: {
  params: Promise<{ id: string }>;
}) {
  const params = await paramsP;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: adminProfile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (!adminProfile || !["admin", "case_manager", "nurse"].includes(adminProfile.role)) {
    redirect("/dashboard");
  }

  const { data: patient } = await supabase
    .from("profiles")
    .select(
      "id, full_name, phone, email, gender, date_of_birth, nationality, emirate, city_area, preferred_language, profile_complete, created_at, registered_by_charity_id, role"
    )
    .eq("id", params.id)
    .single();

  if (!patient || patient.role !== "patient") notFound();

  // Fetch charity name if registered via charity
  let charityName: string | null = null;
  if (patient.registered_by_charity_id) {
    const { data: charity } = await supabase
      .from("profiles")
      .select("full_name")
      .eq("id", patient.registered_by_charity_id)
      .single();
    charityName = charity?.full_name || null;
  }

  // Fetch all cases for this patient
  const { data: cases } = await supabase
    .from("cases")
    .select(
      "id, case_number, title, status, urgency_level, medical_condition, case_type, needs_charity_matching, created_at, assigned_doctor_name"
    )
    .eq("user_id", params.id)
    .order("created_at", { ascending: false });

  // Fetch all documents for this patient
  const { data: documents } = await supabase
    .from("documents")
    .select("id, file_name, file_type, file_url, document_type, document_date, case_id, created_at")
    .eq("user_id", params.id)
    .order("created_at", { ascending: false });

  const fmt = (d: string | null) =>
    d
      ? new Date(d).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })
      : "—";

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Link
          href="/admin/patients"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 border border-slate-200 rounded-lg px-3 py-1.5 bg-white hover:bg-slate-50"
        >
          <ArrowLeft className="w-4 h-4" />
          All Patients
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {patient.full_name || "Patient Profile"}
          </h1>
          <p className="text-sm text-slate-500 font-mono mt-0.5">{patient.id.slice(0, 16)}…</p>
        </div>
        {patient.registered_by_charity_id && (
          <span className="ml-auto text-xs font-semibold bg-rose-100 text-rose-700 px-3 py-1 rounded-full flex items-center gap-1.5">
            <HeartHandshake className="w-3.5 h-3.5" />
            {charityName ? `Via ${charityName}` : "Registered via Charity"}
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Profile */}
        <div className="lg:col-span-1 space-y-4">
          {/* Contact */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <User className="w-4 h-4 text-slate-400" />
              Contact Information
            </h3>
            <div className="space-y-3 text-sm text-slate-600">
              <InfoRow icon={<User className="w-3.5 h-3.5" />} label="Full Name" value={patient.full_name} />
              <InfoRow icon={<Phone className="w-3.5 h-3.5" />} label="Phone" value={patient.phone} />
              <InfoRow icon={<Mail className="w-3.5 h-3.5" />} label="Email" value={patient.email} />
            </div>
          </div>

          {/* Demographics */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <Globe className="w-4 h-4 text-slate-400" />
              Demographics
            </h3>
            <div className="space-y-3 text-sm text-slate-600">
              <InfoRow
                icon={<Calendar className="w-3.5 h-3.5" />}
                label="Date of Birth"
                value={patient.date_of_birth ? fmt(patient.date_of_birth) : null}
              />
              <InfoRow
                icon={<User className="w-3.5 h-3.5" />}
                label="Gender"
                value={patient.gender ? patient.gender.charAt(0).toUpperCase() + patient.gender.slice(1) : null}
              />
              <InfoRow icon={<Globe className="w-3.5 h-3.5" />} label="Nationality" value={patient.nationality} />
              <InfoRow icon={<MapPin className="w-3.5 h-3.5" />} label="Emirate" value={patient.emirate} />
              <InfoRow icon={<MapPin className="w-3.5 h-3.5" />} label="City / Area" value={patient.city_area} />
              <InfoRow
                icon={<Globe className="w-3.5 h-3.5" />}
                label="Language"
                value={patient.preferred_language ? patient.preferred_language.charAt(0).toUpperCase() + patient.preferred_language.slice(1) : null}
              />
            </div>
          </div>

          {/* Profile completion */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">Profile Completion</h3>
            <div className="flex items-center justify-between text-sm text-slate-600">
              <span>{patient.profile_complete || 0}% complete</span>
              <span className="text-xs text-slate-400">Joined {fmt(patient.created_at)}</span>
            </div>
            <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full bg-blue-500 rounded-full transition-all"
                style={{ width: `${Math.max(patient.profile_complete || 0, 2)}%` }}
              />
            </div>
            {(patient.profile_complete || 0) < 60 && (
              <p className="text-xs text-amber-700 bg-amber-50 rounded-lg px-3 py-2">
                Profile incomplete — patient may not have filled all required fields.
              </p>
            )}
          </div>
        </div>

        {/* Right Column: Cases + Documents */}
        <div className="lg:col-span-2 space-y-4">
          {/* Cases */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                <ClipboardList className="w-4 h-4 text-slate-400" />
                Cases ({cases?.length ?? 0})
              </h3>
              <Link
                href={`/admin/cases?q=${encodeURIComponent(patient.full_name || "")}`}
                className="text-xs font-medium text-blue-600 hover:text-blue-800"
              >
                View in Cases →
              </Link>
            </div>
            {!cases || cases.length === 0 ? (
              <div className="px-5 py-10 text-center text-sm text-slate-400">
                No cases submitted yet.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {cases.map((c: any) => (
                  <div key={c.id} className="px-5 py-3 flex items-center gap-4 hover:bg-slate-50">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-sm text-slate-900 truncate">
                          {c.title || "(untitled)"}
                        </span>
                        {c.urgency_level && (
                          <span className={`text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full ${URGENCY_COLORS[c.urgency_level] || ""}`}>
                            {c.urgency_level}
                          </span>
                        )}
                        {c.needs_charity_matching && (
                          <span className="text-[10px] font-semibold bg-pink-100 text-pink-700 px-2 py-0.5 rounded-full">
                            Charity
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        <span className="font-mono">{c.case_number || c.id.slice(0, 8)}</span>
                        {c.medical_condition && <span> · {c.medical_condition}</span>}
                        {c.assigned_doctor_name && <span> · Assigned to {c.assigned_doctor_name}</span>}
                        <span> · {new Date(c.created_at).toLocaleDateString()}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <span className={`text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full ${STATUS_COLORS[c.status] || ""}`}>
                        {c.status?.replace(/_/g, " ") || "—"}
                      </span>
                      <Link
                        href={`/admin/cases/${c.id}`}
                        className="inline-flex items-center justify-center w-7 h-7 rounded-lg text-slate-400 hover:bg-blue-50 hover:text-blue-700"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Documents */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100">
              <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                <FileText className="w-4 h-4 text-slate-400" />
                Medical Documents & Images ({documents?.length ?? 0})
              </h3>
            </div>
            {!documents || documents.length === 0 ? (
              <div className="px-5 py-10 text-center text-sm text-slate-400">
                No documents uploaded yet.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {documents.map((doc: any) => (
                  <div key={doc.id} className="px-5 py-3 flex items-center gap-3 hover:bg-slate-50">
                    <FileText className="w-4 h-4 text-slate-400 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-800 truncate">{doc.file_name}</p>
                      <p className="text-xs text-slate-500">
                        {doc.document_type || doc.file_type || "document"}
                        {doc.case_id && (
                          <span>
                            {" "}·{" "}
                            <Link href={`/admin/cases/${doc.case_id}`} className="text-blue-600 hover:underline">
                              View case
                            </Link>
                          </span>
                        )}
                        <span> · {fmt(doc.document_date || doc.created_at)}</span>
                      </p>
                    </div>
                    {doc.file_url && (
                      <a
                        href={fileHref("documents", doc.file_url)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-shrink-0 inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-800 border border-blue-200 rounded-lg px-2 py-1 hover:bg-blue-50"
                      >
                        <ExternalLink className="w-3 h-3" />
                        Open
                      </a>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function InfoRow({
  icon,
  label,
  value,
}: {
  icon: ReactNode;
  label: string;
  value: string | null | undefined;
}) {
  return (
    <div className="flex items-start gap-2">
      <span className="flex-shrink-0 mt-0.5 text-slate-400">{icon}</span>
      <div className="min-w-0 flex-1">
        <span className="block text-xs text-slate-400 font-medium">{label}</span>
        <span className="block text-sm text-slate-700 break-words">{value || "—"}</span>
      </div>
    </div>
  );
}
