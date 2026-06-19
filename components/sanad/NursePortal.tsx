"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { User } from "@supabase/supabase-js";
import { createClient } from "@/libs/supabase/client";
import { postMessage } from "@/libs/messages-client";
import { useTranslations } from "next-intl";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import {
  Clock,
  CheckCircle,
  User as UserIcon,
  Phone,
  Mail,
  Globe,
  LogOut,
  Loader2,
  PhoneCall,
  ClipboardList,
  Send,
  Pill,
  TestTube2,
  ExternalLink,
} from "lucide-react";
import Link from "next/link";

const STATUS_COLORS: Record<string, string> = {
  pending: "bg-yellow-100 text-yellow-800",
  under_review: "bg-blue-100 text-blue-800",
  external_review: "bg-purple-100 text-purple-800",
  active: "bg-emerald-100 text-emerald-800",
  completed: "bg-slate-100 text-slate-600",
  cancelled: "bg-red-100 text-red-800",
};

const STATUS_LABELS: Record<string, string> = {
  pending: "Pending",
  under_review: "Under Review",
  external_review: "External Review",
  active: "Active",
  completed: "Completed",
  cancelled: "Cancelled",
};

// Nurse contact SLA in hours by urgency
const CONTACT_SLA: Record<string, number> = {
  emergency: 4,
  high: 8,
  medium: 24,
  low: 24,
  preventive: 48,
};

interface NursePortalProps {
  user: User;
  profile: any;
  cases: any[];
  contactEvents: any[];
  prescriptions?: any[];
  labSchedules?: any[];
}

export default function NursePortal({
  user,
  profile,
  cases,
  contactEvents,
  prescriptions = [],
  labSchedules = [],
}: NursePortalProps) {
  const router = useRouter();
  const t = useTranslations("nurse");
  const [contactCase, setContactCase] = useState<any>(null);
  const [contactNote, setContactNote] = useState("");
  const [isLogging, setIsLogging] = useState(false);

  // Abnormal lab state
  const [abnormalLab, setAbnormalLab] = useState<any>(null);
  const [abnormalNotes, setAbnormalNotes] = useState("");
  const [isMarkingAbnormal, setIsMarkingAbnormal] = useState(false);

  const handleMarkAbnormal = async () => {
    if (!abnormalLab) return;
    setIsMarkingAbnormal(true);
    try {
      const res = await fetch("/api/labs/mark-abnormal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lab_schedule_id: abnormalLab.id, notes: abnormalNotes }),
      });
      if (!res.ok) throw new Error("Failed");
      setAbnormalLab(null);
      setAbnormalNotes("");
      router.refresh();
    } catch (err) {
      console.error(err);
    } finally {
      setIsMarkingAbnormal(false);
    }
  };

  const nurseName = profile?.full_name || user.email || "Nurse";

  // Map: case_id → latest contact event
  const latestContactByCase = contactEvents.reduce((acc: Record<string, any>, e: any) => {
    if (!acc[e.case_id]) acc[e.case_id] = e;
    return acc;
  }, {});

  const pendingContact = cases.filter((c) => !latestContactByCase[c.id] && c.status !== "completed" && c.status !== "cancelled");
  const contactedCases = cases.filter((c) => !!latestContactByCase[c.id]);

  const handleLogContact = async () => {
    if (!contactCase) return;
    setIsLogging(true);
    const supabase = createClient();
    try {
      await supabase.from("case_sla_events").insert({
        case_id: contactCase.id,
        event_type: "nurse_contacted",
        actor_id: user.id,
        notes: contactNote.trim() || null,
      });
      await postMessage({
        user_id: contactCase.user_id,
        from_name: nurseName,
        from_user_id: user.id,
        subject: "SANAD nurse has contacted you",
        content:
          contactNote.trim() ||
          "Our nursing team has reviewed your case and will be guiding you through the next steps. Please feel free to reach out if you have any questions.",
        is_urgent: false,
        related_case_id: contactCase.id,
      });
      await supabase.from("activity_log").insert({
        user_id: contactCase.user_id,
        activity_type: "case_updated",
        title: "Nurse contacted",
        description: `${nurseName} has made initial contact regarding your case`,
        related_case_id: contactCase.id,
      });
      setContactCase(null);
      setContactNote("");
      router.refresh();
    } catch (err) {
      console.error(err);
    } finally {
      setIsLogging(false);
    }
  };

  const handleSignOut = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
  };

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between h-16">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-teal-600 flex items-center justify-center">
              <PhoneCall className="w-5 h-5 text-white" />
            </div>
            <div className="leading-tight">
              <div className="font-bold text-slate-900 text-sm">Nurse Portal</div>
              <div className="text-xs text-slate-500">{nurseName}</div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/admin/cases">
              <Button variant="outline" size="sm">Admin Cases</Button>
            </Link>
            <Button variant="ghost" size="sm" onClick={handleSignOut}>
              <LogOut className="w-4 h-4 mr-1" />
              {t("signOut")}
            </Button>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card>
            <CardContent className="p-5">
              <p className="text-sm text-slate-500">Assigned Cases</p>
              <p className="text-3xl font-bold text-teal-600">{cases.length}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5">
              <p className="text-sm text-slate-500">Needs Contact</p>
              <p className={`text-3xl font-bold ${pendingContact.length > 0 ? "text-amber-600" : "text-slate-400"}`}>
                {pendingContact.length}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5">
              <p className="text-sm text-slate-500">Contacted</p>
              <p className="text-3xl font-bold text-emerald-600">{contactedCases.length}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5">
              <p className="text-sm text-slate-500">Completed</p>
              <p className="text-3xl font-bold text-slate-600">
                {cases.filter((c) => c.status === "completed").length}
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Pending Contact */}
        {pendingContact.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-semibold text-slate-900">Awaiting Initial Contact</h2>
              <span className="bg-amber-100 text-amber-800 text-xs font-semibold px-2 py-0.5 rounded-full">
                {pendingContact.length}
              </span>
            </div>
            {pendingContact.map((c) => (
              <PatientCard
                key={c.id}
                caseData={c}
                lastContact={null}
                onContact={() => setContactCase(c)}
              />
            ))}
          </div>
        )}

        {/* Contacted Cases */}
        {contactedCases.length > 0 && (
          <div className="space-y-3">
            <h2 className="text-lg font-semibold text-slate-900">Contacted Patients</h2>
            {contactedCases.map((c) => (
              <PatientCard
                key={c.id}
                caseData={c}
                lastContact={latestContactByCase[c.id]}
                onContact={() => setContactCase(c)}
              />
            ))}
          </div>
        )}

        {cases.length === 0 && (
          <Card>
            <CardContent className="p-16 text-center">
              <ClipboardList className="w-12 h-12 mx-auto mb-4 text-slate-300" />
              <p className="text-slate-500">No cases assigned yet</p>
              <p className="text-sm text-slate-400 mt-1">Admin will assign cases to you from the case review panel</p>
            </CardContent>
          </Card>
        )}

        {/* Chronic Case Management */}
        {(prescriptions.length > 0 || labSchedules.length > 0) && (
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
                <Pill className="w-5 h-5 text-violet-600" />
                Chronic Case Management
              </h2>
              <span className="bg-orange-100 text-orange-800 text-xs font-semibold px-2 py-0.5 rounded-full">
                {cases.filter((c) => c.is_chronic).length} chronic
              </span>
            </div>

            {prescriptions.length > 0 && (
              <div className="space-y-4">
                <h3 className="text-sm font-semibold text-slate-600 mb-2 flex items-center gap-1">
                  <Pill className="w-4 h-4 text-violet-500" /> Medications due for refill
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {prescriptions.map((rx: any) => {
                    const nextDue = rx.next_due_at
                      ? new Date(rx.next_due_at)
                      : rx.next_due_date
                      ? new Date(rx.next_due_date)
                      : null;
                    const daysLeft = nextDue
                      ? Math.ceil((nextDue.getTime() - Date.now()) / 86400000)
                      : null;
                    const isDueForRepeat = daysLeft !== null && daysLeft <= 7;
                    const bg =
                      daysLeft == null
                        ? "bg-white border-slate-200"
                        : daysLeft <= 0
                        ? "bg-red-50 border-red-200"
                        : daysLeft <= 3
                        ? "bg-amber-50 border-amber-200"
                        : "bg-green-50 border-green-100";
                    return (
                      <div key={rx.id} className={`rounded-lg border px-3 py-2.5 text-sm ${bg}`}>
                        <div className="flex items-start justify-between">
                          <div>
                            <p className="font-semibold text-slate-800">{rx.medication}</p>
                            <p className="text-xs text-slate-500">{rx.dosage}</p>
                            {rx.cases?.title && (
                              <p className="text-xs text-slate-400 mt-0.5">Case: {rx.cases.title}</p>
                            )}
                            {rx.repeat_interval_days && (
                              <p className="text-xs text-slate-400">Repeat every {rx.repeat_interval_days} days</p>
                            )}
                          </div>
                          <div className="text-right space-y-1">
                            <span
                              className={`text-xs font-bold block ${
                                daysLeft != null && daysLeft <= 0
                                  ? "text-red-600"
                                  : daysLeft != null && daysLeft <= 3
                                  ? "text-amber-600"
                                  : "text-green-700"
                              }`}
                            >
                              {daysLeft == null
                                ? "No due date"
                                : daysLeft <= 0
                                ? "Overdue"
                                : daysLeft === 1
                                ? "Due tomorrow"
                                : `Due in ${daysLeft}d`}
                            </span>
                            {isDueForRepeat && (
                              <span className="text-[10px] font-semibold bg-violet-100 text-violet-700 px-1.5 py-0.5 rounded-full">
                                Repeat Rx Due
                              </span>
                            )}
                          </div>
                        </div>
                        {/* Delivery status */}
                        {rx.latest_delivery && (
                          <div className="mt-2 flex items-center gap-1.5 text-xs">
                            <span className="text-slate-400">Delivery:</span>
                            <span className={`font-semibold capitalize ${
                              rx.latest_delivery.status === "delivered" ? "text-emerald-600" :
                              rx.latest_delivery.status === "dispatched" ? "text-blue-600" :
                              "text-amber-600"
                            }`}>{rx.latest_delivery.status}</span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Repeat Rx Due alert section */}
                {prescriptions.some((rx: any) => {
                  const d = rx.next_due_date ? new Date(rx.next_due_date) : null;
                  return d && Math.ceil((d.getTime() - Date.now()) / 86400000) <= 7;
                }) && (
                  <div className="p-3 bg-violet-50 border border-violet-200 rounded-lg">
                    <p className="text-sm font-semibold text-violet-800 flex items-center gap-1.5">
                      <Pill className="w-4 h-4" />
                      Repeat Prescriptions Due Within 7 Days
                    </p>
                    <p className="text-xs text-violet-600 mt-1">
                      Contact the relevant patients to arrange repeat prescription refills and home delivery if required.
                    </p>
                  </div>
                )}
              </div>
            )}

            {labSchedules.length > 0 && (
              <div>
                <h3 className="text-sm font-semibold text-slate-600 mb-2 flex items-center gap-1">
                  <TestTube2 className="w-4 h-4 text-cyan-500" /> Upcoming / overdue lab tests
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {labSchedules.map((lab: any) => {
                    const dueDate = new Date(lab.due_date);
                    const isPast = dueDate < new Date();
                    return (
                      <div
                        key={lab.id}
                        className={`rounded-lg border px-3 py-2.5 text-sm ${
                          lab.status === "overdue" || isPast
                            ? "bg-red-50 border-red-200"
                            : "bg-cyan-50 border-cyan-200"
                        }`}
                      >
                        <div className="flex items-start justify-between">
                          <div>
                            <p className="font-semibold text-slate-800">{lab.test_type}</p>
                            {lab.cases?.title && (
                              <p className="text-xs text-slate-400 mt-0.5">Case: {lab.cases.title}</p>
                            )}
                          </div>
                          <div className="text-right">
                            <p className="text-xs text-slate-500">{lab.due_date}</p>
                            <span
                              className={`text-xs font-bold ${
                                lab.status === "overdue" || isPast ? "text-red-600" : "text-cyan-700"
                              }`}
                            >
                              {lab.status === "overdue" || isPast ? "Overdue" : "Pending"}
                            </span>
                          </div>
                        </div>
                        {lab.results_url && (
                          <a
                            href={lab.results_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-1 flex items-center gap-1 text-xs text-blue-600 hover:underline"
                          >
                            <ExternalLink className="w-3 h-3" /> View results
                          </a>
                        )}
                        {lab.is_abnormal ? (
                          <span className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-red-700 bg-red-100 px-2 py-0.5 rounded-full">
                            Abnormal — escalated
                          </span>
                        ) : (
                          <Button
                            variant="outline"
                            size="sm"
                            className="mt-2 h-7 text-xs border-red-200 text-red-700 hover:bg-red-50"
                            onClick={() => { setAbnormalLab(lab); setAbnormalNotes(""); }}
                          >
                            Mark Abnormal
                          </Button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Mark Abnormal Modal */}
      {abnormalLab && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <Card className="w-full max-w-md">
            <CardHeader>
              <CardTitle className="text-base text-red-700">Mark Lab Result as Abnormal</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
                <p className="font-medium text-slate-800">{abnormalLab.test_type}</p>
                {abnormalLab.cases?.title && (
                  <p className="text-xs text-slate-500">Case: {abnormalLab.cases.title}</p>
                )}
              </div>
              <p className="text-sm text-slate-600">
                This will flag the result, create an urgent follow-up SLA event, and notify the patient and care team.
              </p>
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-slate-700">Clinical notes (optional)</label>
                <Textarea
                  placeholder="Describe the abnormal finding or clinical context…"
                  value={abnormalNotes}
                  onChange={(e) => setAbnormalNotes(e.target.value)}
                  rows={3}
                />
              </div>
              <div className="flex gap-3">
                <Button variant="outline" className="flex-1" onClick={() => setAbnormalLab(null)} disabled={isMarkingAbnormal}>
                  Cancel
                </Button>
                <Button
                  className="flex-1 bg-red-600 hover:bg-red-700"
                  onClick={handleMarkAbnormal}
                  disabled={isMarkingAbnormal}
                >
                  {isMarkingAbnormal ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
                  Confirm Abnormal
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Log Contact Modal */}
      {contactCase && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <Card className="w-full max-w-md">
            <CardHeader>
              <CardTitle className="text-base">Log Patient Contact</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="p-3 bg-slate-50 rounded-lg space-y-1">
                <p className="font-medium text-slate-800">{contactCase.title}</p>
                <div className="flex items-center gap-3 text-sm text-slate-600">
                  <span className="flex items-center gap-1">
                    <UserIcon className="w-3.5 h-3.5" />
                    {contactCase.profiles?.full_name || "Patient"}
                  </span>
                  {contactCase.profiles?.phone && (
                    <span className="flex items-center gap-1">
                      <Phone className="w-3.5 h-3.5" />
                      {contactCase.profiles.phone}
                    </span>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">
                  Contact notes / message to patient
                </label>
                <Textarea
                  placeholder="Describe the contact or leave a message for the patient…"
                  value={contactNote}
                  onChange={(e) => setContactNote(e.target.value)}
                  rows={4}
                />
                <p className="text-xs text-slate-400">
                  This message will be sent to the patient's inbox.
                </p>
              </div>

              <div className="flex gap-3">
                <Button variant="outline" className="flex-1" onClick={() => setContactCase(null)} disabled={isLogging}>
                  Cancel
                </Button>
                <Button className="flex-1 bg-teal-600 hover:bg-teal-700" onClick={handleLogContact} disabled={isLogging}>
                  {isLogging ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Send className="w-4 h-4 mr-2" />}
                  Log contact
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}

function PatientCard({
  caseData: c,
  lastContact,
  onContact,
}: {
  caseData: any;
  lastContact: any | null;
  onContact: () => void;
}) {
  const contactSla = CONTACT_SLA[c.urgency_level || "medium"];
  const assignedAt = c.nurse_assigned_at;
  const elapsed = assignedAt ? (Date.now() - new Date(assignedAt).getTime()) / (1000 * 60 * 60) : null;
  const overdue = !lastContact && elapsed !== null && elapsed > contactSla;

  return (
    <Card className={overdue ? "border-amber-300" : ""}>
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-semibold text-slate-900">{c.title}</h3>
              <Badge className={STATUS_COLORS[c.status] || "bg-gray-100 text-gray-800"}>
                {STATUS_LABELS[c.status] || c.status}
              </Badge>
              {overdue && (
                <Badge className="bg-amber-100 text-amber-800">Contact Overdue</Badge>
              )}
            </div>

            <div className="flex flex-wrap gap-4 text-sm text-slate-600">
              <span className="flex items-center gap-1">
                <UserIcon className="w-3.5 h-3.5" />
                {c.profiles?.full_name || "Anonymous"}
              </span>
              {c.profiles?.phone && (
                <span className="flex items-center gap-1">
                  <Phone className="w-3.5 h-3.5" />
                  {c.profiles.phone}
                </span>
              )}
              {c.profiles?.email && (
                <span className="flex items-center gap-1">
                  <Mail className="w-3.5 h-3.5" />
                  {c.profiles.email}
                </span>
              )}
              {c.profiles?.preferred_language && (
                <span className="flex items-center gap-1">
                  <Globe className="w-3.5 h-3.5" />
                  {c.profiles.preferred_language}
                </span>
              )}
            </div>

            {lastContact ? (
              <div className="flex items-center gap-2 text-xs text-emerald-700 bg-emerald-50 rounded px-2 py-1 w-fit">
                <CheckCircle className="w-3.5 h-3.5" />
                Contacted {new Date(lastContact.created_at).toLocaleDateString()}
                {lastContact.notes && ` — ${lastContact.notes.slice(0, 80)}${lastContact.notes.length > 80 ? "…" : ""}`}
              </div>
            ) : (
              assignedAt && (
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <Clock className="w-3.5 h-3.5" />
                  Assigned {new Date(assignedAt).toLocaleDateString()} · contact SLA: {contactSla}h
                  {elapsed !== null && ` · ${Math.round(elapsed)}h elapsed`}
                </div>
              )
            )}
          </div>

          <div className="flex flex-col gap-2 flex-shrink-0">
            <Button
              size="sm"
              className={lastContact ? "bg-slate-600 hover:bg-slate-700" : "bg-teal-600 hover:bg-teal-700"}
              onClick={onContact}
            >
              <PhoneCall className="w-3.5 h-3.5 mr-1" />
              {lastContact ? "Follow-up" : "Log contact"}
            </Button>
            <Link href={`/admin/cases/${c.id}`}>
              <Button size="sm" variant="outline" className="w-full">
                View case
              </Button>
            </Link>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
