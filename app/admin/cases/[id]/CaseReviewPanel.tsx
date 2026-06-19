"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { createClient } from "@/libs/supabase/client";
import type { WhatsAppKind } from "@/libs/whatsapp-templates";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  ArrowLeft,
  ClipboardList,
  Users,
  FlaskConical,
  Heart,
  CheckCircle,
  Clock,
  Loader2,
  User,
  Phone,
  Calendar,
  AlertCircle,
  Mail,
  MapPin,
  Globe,
  FileText,
  ExternalLink,
  Stethoscope,
  UserCog,
  AlarmClock,
  DollarSign,
  Pill,
  TestTube2,
  Activity,
} from "lucide-react";
import Link from "next/link";
import { fileHref } from "@/libs/fileUrl";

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
  under_review: "Under Internal Review",
  external_review: "External Committee",
  active: "Active",
  completed: "Completed",
  cancelled: "Cancelled",
};

const URGENCY_COLORS: Record<string, string> = {
  emergency: "bg-red-100 text-red-800",
  high: "bg-orange-100 text-orange-800",
  medium: "bg-yellow-100 text-yellow-800",
  low: "bg-green-100 text-green-800",
  preventive: "bg-slate-100 text-slate-600",
};

export default function CaseReviewPanel({
  caseData,
  reviews,
  caregivers,
  charities,
  nurses,
  caseManagers,
  reviewerId,
  documents,
  followUps = [],
  caseFinancial = null,
  prescriptions = [],
  labSchedules = [],
  charitySupport = [],
  referringProvider = null,
  internationalProviders = [],
}: {
  caseData: any;
  reviews: any[];
  caregivers: any[];
  charities: any[];
  nurses: any[];
  caseManagers: any[];
  reviewerId: string;
  documents: any[];
  followUps?: any[];
  caseFinancial?: any;
  prescriptions?: any[];
  labSchedules?: any[];
  charitySupport?: any[];
  referringProvider?: any;
  internationalProviders?: any[];
}) {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Internal review note
  const [internalNote, setInternalNote] = useState("");

  // Direct medical advice (close without referral)
  const [adviceText, setAdviceText] = useState("");

  // External committee note
  const [externalNote, setExternalNote] = useState("");

  // Test request
  const [testRequest, setTestRequest] = useState("");

  // Assign caregiver — local network, or international affiliation network
  // (SANADEE: "Referral to Local network OR International network")
  const [referralNetwork, setReferralNetwork] = useState<"local" | "international">("local");
  const [selectedCaregiver, setSelectedCaregiver] = useState("");
  const [selectedIntlProvider, setSelectedIntlProvider] = useState("");
  const [assignNote, setAssignNote] = useState("");

  // Charity matching
  const [selectedCharity, setSelectedCharity] = useState("");
  const [charityNote, setCharityNote] = useState("");

  // Government TTT (Treatment Travel Abroad)
  const [tttCountry, setTttCountry] = useState(caseData.treatment_country || "");
  const [tttStatus, setTttStatus] = useState(
    caseData.ttt_status && caseData.ttt_status !== "none" ? caseData.ttt_status : "proposed"
  );
  const [tttNotes, setTttNotes] = useState("");
  const [savingTtt, setSavingTtt] = useState(false);

  // Nurse assignment
  const [selectedNurse, setSelectedNurse] = useState("");
  const [nurseNote, setNurseNote] = useState("");

  // Case manager assignment
  const [selectedCM, setSelectedCM] = useState("");
  const [cmNote, setCmNote] = useState("");

  // Follow-up scheduling
  const [fuScheduledAt, setFuScheduledAt] = useState("");
  const [fuType, setFuType] = useState("email");
  const [fuNotes, setFuNotes] = useState("");
  const [savingFollowUp, setSavingFollowUp] = useState(false);

  // Case financials
  const [finTotalBill, setFinTotalBill] = useState(caseFinancial?.total_bill_amount?.toString() || "");
  const [finPayerType, setFinPayerType] = useState(caseFinancial?.payer_type || "self");
  const [finStatus, setFinStatus] = useState(caseFinancial?.status || "pending");
  const [finPatientPaid, setFinPatientPaid] = useState(caseFinancial?.patient_paid_amount?.toString() || "");
  const [finCharityCovered, setFinCharityCovered] = useState(caseFinancial?.charity_covered_amount?.toString() || "");
  const [savingFinancials, setSavingFinancials] = useState(false);

  // Prescriptions (Phase 5.1)
  const [rxMedication, setRxMedication] = useState("");
  const [rxDosage, setRxDosage] = useState("");
  const [rxInstructions, setRxInstructions] = useState("");
  const [rxRefillDays, setRxRefillDays] = useState("30");
  const [savingRx, setSavingRx] = useState(false);

  // Lab schedules (Phase 5.1)
  const [labTestType, setLabTestType] = useState("");
  const [labDueDate, setLabDueDate] = useState("");
  const [labNotes, setLabNotes] = useState("");
  const [labResultUrl, setLabResultUrl] = useState("");
  const [completingLabId, setCompletingLabId] = useState<string | null>(null);
  const [savingLab, setSavingLab] = useState(false);

  // External reviewers (C.7)
  const [externalReviewers, setExternalReviewers] = useState<any[]>([]);
  const [erShowAdd, setErShowAdd] = useState(false);
  const [erName, setErName] = useState("");
  const [erSpec, setErSpec] = useState("");
  const [erNotes, setErNotes] = useState("");
  const [erSaving, setErSaving] = useState(false);
  const [erMarkingId, setErMarkingId] = useState<string | null>(null);
  const [erMarkNotes, setErMarkNotes] = useState("");
  const [consolidating, setConsolidating] = useState(false);

  const formatDate = (d: string) =>
    d ? new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "—";

  // Fan-out to in-app + email + WhatsApp (when configured) via the
  // notification layer; libs/notify is server-only so we go through the API.
  const notify = (payload: {
    recipientId: string;
    subject: string;
    content: string;
    isUrgent?: boolean;
    fromName?: string;
    whatsappKind?: WhatsAppKind;
    whatsappDetail?: string;
  }) =>
    fetch("/api/notify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...payload, relatedCaseId: caseData.id }),
    }).catch((err) => console.error("notify failed:", err));

  const submitReview = async (
    type: "internal" | "external" | "test_request" | "assignment" | "direct_advice",
    opts: {
      notes?: string;
      requestedTests?: string[];
      newStatus?: string;
      assignedDoctorId?: string;
      assignedDoctorName?: string;
      needsCharityMatching?: boolean;
      referralNetwork?: "local" | "international";
      referredProviderId?: string;
    } = {}
  ) => {
    setIsSubmitting(true);
    const supabase = createClient();
    try {
      // Insert review record
      await supabase.from("case_reviews").insert({
        case_id: caseData.id,
        reviewer_id: reviewerId,
        review_type: type,
        notes: opts.notes || null,
        requested_tests: opts.requestedTests || null,
        outcome: opts.newStatus || null,
      });

      // Build case update
      const update: Record<string, any> = {
        last_update: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      if (opts.newStatus) update.status = opts.newStatus;
      if (opts.assignedDoctorId) {
        update.assigned_doctor_id = opts.assignedDoctorId;
        update.assigned_doctor_name = opts.assignedDoctorName;
        update.progress = 20;
        update.next_step = assignNote || "Initial consultation scheduled";
      }
      if (opts.referralNetwork) update.referral_network = opts.referralNetwork;
      if (opts.referredProviderId) {
        // International referral: the case is routed to an affiliated provider
        // abroad rather than a local contracted caregiver.
        update.referred_provider_id = opts.referredProviderId;
        update.assigned_doctor_name = opts.assignedDoctorName;
        update.progress = 20;
        update.next_step = assignNote || "International referral initiated";
      }
      if (opts.needsCharityMatching !== undefined) {
        update.needs_charity_matching = opts.needsCharityMatching;
        if (opts.needsCharityMatching) update.charity_matched_at = new Date().toISOString();
      }
      if (type === "direct_advice") {
        update.progress = 100;
        update.next_step = "Direct advice provided — no referral required";
      }

      await supabase.from("cases").update(update).eq("id", caseData.id);

      // TVCD "Medical Consultation": SANAD doctor advice for simple cases,
      // closed without caregiver referral. The message is the patient-facing
      // record (case_reviews are staff-only by RLS).
      if (type === "direct_advice" && opts.notes) {
        await notify({
          recipientId: caseData.user_id,
          fromName: "SANAD Medical Team",
          subject: "Medical advice from the SANAD doctor",
          content: opts.notes,
        });
        await supabase.from("activity_log").insert({
          user_id: caseData.user_id,
          activity_type: "case_updated",
          title: "Medical Advice Provided",
          description:
            "A SANAD doctor has reviewed your case and provided direct medical advice — no referral was required.",
          related_case_id: caseData.id,
        });
      }

      // Notify patient via message for key status changes
      if (opts.newStatus === "active" && (opts.assignedDoctorId || opts.referredProviderId)) {
        const isInternational = opts.referralNetwork === "international";
        await notify({
          recipientId: caseData.user_id,
          fromName: "SANAD Team",
          subject: isInternational
            ? "Your case has been referred to our international network"
            : "Your case has been assigned to a doctor",
          content: isInternational
            ? `Your case has been reviewed by the SANAD team and referred to ${opts.assignedDoctorName} in our international affiliation network. Your case manager will guide you through the next steps.`
            : `Your case has been reviewed by the SANAD team and assigned to ${opts.assignedDoctorName}. They will be in touch with you shortly.`,
        });
        await supabase.from("activity_log").insert({
          user_id: caseData.user_id,
          activity_type: "case_assigned",
          title: isInternational ? "International Referral" : "Doctor Assigned",
          description: isInternational
            ? `SANAD has referred your case to ${opts.assignedDoctorName} (international network)`
            : `SANAD has assigned ${opts.assignedDoctorName} to your case`,
          related_case_id: caseData.id,
        });
      }

      if (type === "test_request" && opts.requestedTests?.length) {
        await notify({
          recipientId: caseData.user_id,
          fromName: "SANAD Team",
          subject: "Additional tests requested",
          content: `Our team has reviewed your case and requires the following additional tests or documents:\n\n${opts.requestedTests.join("\n")}\n\nPlease arrange these and upload the results to your case.`,
          isUrgent: true,
        });
        await supabase.from("activity_log").insert({
          user_id: caseData.user_id,
          activity_type: "tests_requested",
          title: "Additional Tests Requested",
          description: "SANAD has requested additional tests or documents",
          related_case_id: caseData.id,
        });
      }

      if (opts.needsCharityMatching) {
        await supabase.from("activity_log").insert({
          user_id: caseData.user_id,
          activity_type: "charity_matched",
          title: "Referred for Charity Support",
          description: "SANAD has referred your case for financial assistance",
          related_case_id: caseData.id,
        });
      }

      router.refresh();
      // Clear relevant fields
      setInternalNote("");
      setExternalNote("");
      setTestRequest("");
      setAssignNote("");
      setSelectedCaregiver("");
      setSelectedIntlProvider("");
      setSelectedCharity("");
      setCharityNote("");
    } catch (err) {
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const assignStaffMember = async (
    type: "nurse_assignment" | "cm_assignment",
    staffId: string,
    staffName: string,
    note: string
  ) => {
    setIsSubmitting(true);
    const supabase = createClient();
    try {
      await supabase.from("case_reviews").insert({
        case_id: caseData.id,
        reviewer_id: reviewerId,
        review_type: type,
        notes: note || `Assigned ${staffName}`,
        outcome: null,
      });

      const isNurse = type === "nurse_assignment";
      const updatePayload: Record<string, any> = {
        updated_at: new Date().toISOString(),
        last_update: new Date().toISOString(),
      };
      if (isNurse) {
        updatePayload.assigned_nurse_id = staffId;
        updatePayload.nurse_assigned_at = new Date().toISOString();
      } else {
        updatePayload.assigned_case_manager_id = staffId;
        updatePayload.cm_assigned_at = new Date().toISOString();
      }
      await supabase.from("cases").update(updatePayload).eq("id", caseData.id);

      await supabase.from("activity_log").insert({
        user_id: caseData.user_id,
        activity_type: "case_updated",
        title: isNurse ? "Nurse Assigned" : "Case Manager Assigned",
        description: isNurse
          ? `A SANAD nurse has been assigned to support your case`
          : `A case manager has been assigned to coordinate your case`,
        related_case_id: caseData.id,
      });

      // SANADEE SLA: patient is contacted by the assigned nurse within 24hr /
      // case manager within 24–48hr — confirm the assignment to the patient.
      await notify({
        recipientId: caseData.user_id,
        fromName: "SANAD Team",
        subject: isNurse
          ? "A SANAD nurse has been assigned to your case"
          : "A case manager has been assigned to your case",
        content: isNurse
          ? `${staffName} from the SANAD nursing team has been assigned to your case and will contact you within 24 hours to gather any additional information.`
          : `${staffName} has been assigned as your SANAD case manager and will call you within 24–48 hours to confirm your documents and discuss next steps.`,
        whatsappKind: isNurse ? "nurse_contact" : "cm_contact",
        whatsappDetail: isNurse ? undefined : caseData.title,
      });

      router.refresh();
      if (isNurse) { setSelectedNurse(""); setNurseNote(""); }
      else { setSelectedCM(""); setCmNote(""); }
    } catch (err) {
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const scheduleFollowUp = async () => {
    if (!fuScheduledAt) return;
    setSavingFollowUp(true);
    const supabase = createClient();
    try {
      await supabase.from("follow_ups").insert({
        case_id: caseData.id,
        scheduled_at: new Date(fuScheduledAt).toISOString(),
        type: fuType,
        notes: fuNotes.trim() || null,
        status: "pending",
        created_by: reviewerId,
      });
      setFuScheduledAt("");
      setFuNotes("");
      router.refresh();
    } catch (err) {
      console.error(err);
    } finally {
      setSavingFollowUp(false);
    }
  };

  const saveTtt = async () => {
    setSavingTtt(true);
    try {
      const res = await fetch(`/api/cases/${caseData.id}/ttt`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          country: tttCountry.trim(),
          status: tttStatus,
          notes: tttNotes.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Request failed");
      toast.success("Government TTT recorded");
      setTttNotes("");
      router.refresh();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSavingTtt(false);
    }
  };

  const saveFinancials = async () => {
    if (!finTotalBill) return;
    setSavingFinancials(true);
    const supabase = createClient();
    try {
      const totalBill = parseFloat(finTotalBill) || 0;
      const feePct = 20;
      // The SANAD service fee is 20% of the TOTAL bill, independent of how the
      // bill is split between patient and charity on a co-pay case.
      const sanadeeEarned = totalBill * (feePct / 100);
      const hcoEarned = totalBill - sanadeeEarned;

      // Co-pay split (reporting only). For non-co-pay cases these stay null.
      const isCoPay = finPayerType === "co_pay";
      const patientPaid = isCoPay ? parseFloat(finPatientPaid) || 0 : null;
      const charityCovered = isCoPay ? parseFloat(finCharityCovered) || 0 : null;

      const payload = {
        total_bill_amount: totalBill,
        payer_type: finPayerType,
        sanadee_fee_pct: feePct,
        sanadee_earned: sanadeeEarned,
        hco_earned: hcoEarned,
        patient_paid_amount: patientPaid,
        charity_covered_amount: charityCovered,
        status: finStatus,
      };

      if (caseFinancial?.id) {
        await supabase
          .from("case_financials")
          .update({ ...payload, updated_at: new Date().toISOString() })
          .eq("id", caseFinancial.id);
      } else {
        await supabase
          .from("case_financials")
          .insert({ case_id: caseData.id, payer_id: caseData.user_id, ...payload });
      }
      router.refresh();
    } catch (err) {
      console.error(err);
    } finally {
      setSavingFinancials(false);
    }
  };

  const toggleChronic = async () => {
    const supabase = createClient();
    await supabase
      .from("cases")
      .update({ is_chronic: !caseData.is_chronic, updated_at: new Date().toISOString() })
      .eq("id", caseData.id);
    router.refresh();
  };

  const savePrescription = async () => {
    if (!rxMedication || !rxDosage) return;
    setSavingRx(true);
    const supabase = createClient();
    try {
      const nextDue = new Date();
      nextDue.setDate(nextDue.getDate() + parseInt(rxRefillDays || "30"));
      // Mark case as chronic when first prescription is added
      if (!caseData.is_chronic) {
        await supabase
          .from("cases")
          .update({ is_chronic: true, updated_at: new Date().toISOString() })
          .eq("id", caseData.id);
      }
      await supabase.from("prescriptions").insert({
        case_id: caseData.id,
        medication: rxMedication.trim(),
        dosage: rxDosage.trim(),
        instructions: rxInstructions.trim() || null,
        refill_frequency_days: parseInt(rxRefillDays || "30"),
        next_due_at: nextDue.toISOString(),
        is_active: true,
        created_by: reviewerId,
      });
      setRxMedication("");
      setRxDosage("");
      setRxInstructions("");
      setRxRefillDays("30");
      router.refresh();
    } catch (err) {
      console.error(err);
    } finally {
      setSavingRx(false);
    }
  };

  const markDispensed = async (prescriptionId: string, refillFreqDays: number) => {
    const supabase = createClient();
    const nextDue = new Date();
    nextDue.setDate(nextDue.getDate() + refillFreqDays);
    await supabase
      .from("prescriptions")
      .update({
        last_dispensed_at: new Date().toISOString(),
        next_due_at: nextDue.toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", prescriptionId);
    router.refresh();
  };

  const saveLabSchedule = async () => {
    if (!labTestType || !labDueDate) return;
    setSavingLab(true);
    const supabase = createClient();
    try {
      await supabase.from("lab_schedules").insert({
        case_id: caseData.id,
        test_type: labTestType.trim(),
        due_date: labDueDate,
        notes: labNotes.trim() || null,
        status: "pending",
        created_by: reviewerId,
      });
      setLabTestType("");
      setLabDueDate("");
      setLabNotes("");
      router.refresh();
    } catch (err) {
      console.error(err);
    } finally {
      setSavingLab(false);
    }
  };

  const markLabComplete = async (labId: string) => {
    if (!labResultUrl) return;
    const supabase = createClient();
    await supabase
      .from("lab_schedules")
      .update({
        status: "completed",
        results_url: labResultUrl,
        reviewed_by: reviewerId,
        reviewed_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", labId);
    setCompletingLabId(null);
    setLabResultUrl("");
    router.refresh();
  };

  useEffect(() => {
    if (caseData.status === "external_review") {
      fetch(`/api/cases/${caseData.id}/external-reviewer`)
        .then((r) => r.json())
        .then((data) => setExternalReviewers(Array.isArray(data) ? data : []));
    }
  }, [caseData.id, caseData.status]);

  const addExternalReviewer = async () => {
    if (!erName.trim()) return;
    setErSaving(true);
    try {
      const res = await fetch(`/api/cases/${caseData.id}/external-reviewer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reviewer_name: erName.trim(), specialization: erSpec.trim(), notes: erNotes.trim() }),
      });
      const data = await res.json();
      setExternalReviewers((prev) => [...prev, data]);
      setErName(""); setErSpec(""); setErNotes(""); setErShowAdd(false);
    } finally {
      setErSaving(false);
    }
  };

  const markReviewerDone = async (reviewerId: string) => {
    await fetch(`/api/cases/${caseData.id}/external-reviewer`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reviewer_id: reviewerId, notes: erMarkNotes }),
    });
    setExternalReviewers((prev) =>
      prev.map((r) => r.id === reviewerId ? { ...r, reviewed_at: new Date().toISOString(), notes: erMarkNotes || r.notes } : r)
    );
    setErMarkingId(null);
    setErMarkNotes("");
  };

  const consolidateAndActivate = async () => {
    setConsolidating(true);
    try {
      await submitReview("external", {
        notes: `External committee review consolidated. Reviewers: ${externalReviewers.map((r) => r.reviewer_name).join(", ")}`,
        newStatus: "active",
      });
    } finally {
      setConsolidating(false);
    }
  };

  const canStartReview = caseData.status === "pending";
  const canSendExternal = caseData.status === "under_review";
  const canAssign = ["under_review", "external_review", "pending"].includes(caseData.status);
  const canAssignNurse = !caseData.assigned_nurse_id && caseData.status !== "completed" && caseData.status !== "cancelled";
  const canAssignCM = !caseData.assigned_case_manager_id && caseData.status !== "completed" && caseData.status !== "cancelled";

  return (
    <div className="space-y-6">
      {/* Back + Header */}
      <div className="flex items-center gap-4">
        <Link href="/admin/cases">
          <Button variant="outline" size="sm">
            <ArrowLeft className="w-4 h-4 mr-1" />
            All Cases
          </Button>
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{caseData.title}</h1>
          <p className="text-sm text-slate-500 font-mono">{caseData.case_number}</p>
        </div>
        <div className="flex gap-2 ml-auto">
          <Badge className={STATUS_COLORS[caseData.status] || "bg-gray-100 text-gray-800"}>
            {STATUS_LABELS[caseData.status] || caseData.status}
          </Badge>
          {caseData.urgency_level && (
            <Badge className={URGENCY_COLORS[caseData.urgency_level] || ""}>
              {caseData.urgency_level}
            </Badge>
          )}
          {caseData.needs_charity_matching && (
            <Badge className="bg-pink-100 text-pink-800">Charity Needed</Badge>
          )}
          {caseData.referral_source && caseData.referral_source !== "patient" && (
            <Badge className="bg-blue-100 text-blue-800 uppercase">
              {caseData.referral_source === "hco"
                ? `HCO Referral${referringProvider ? ` · ${referringProvider.name}` : ""}`
                : `${caseData.referral_source} referral`}
            </Badge>
          )}
          <button
            onClick={toggleChronic}
            className={`text-xs px-2 py-1 rounded-full font-semibold border transition-colors ${
              caseData.is_chronic
                ? "bg-orange-100 text-orange-800 border-orange-300 hover:bg-orange-200"
                : "bg-white text-slate-500 border-slate-200 hover:bg-slate-50"
            }`}
          >
            {caseData.is_chronic ? "Chronic" : "+ Mark Chronic"}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Case Info */}
        <div className="lg:col-span-1 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <User className="w-4 h-4" />
                Patient
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex items-start justify-between gap-2">
                <div className="font-semibold text-slate-900 text-base">
                  {caseData.profiles?.full_name || "Anonymous"}
                </div>
                <Link
                  href={`/admin/patients/${caseData.user_id}`}
                  className="flex-shrink-0 text-xs text-blue-600 hover:text-blue-800 flex items-center gap-1 font-medium"
                >
                  Full profile
                  <ExternalLink className="w-3 h-3" />
                </Link>
              </div>

              {/* Contact */}
              <div className="space-y-1.5 text-slate-600">
                {caseData.profiles?.phone && (
                  <div className="flex items-center gap-2">
                    <Phone className="w-3 h-3 flex-shrink-0" />
                    {caseData.profiles.phone}
                  </div>
                )}
                {caseData.profiles?.email && (
                  <div className="flex items-center gap-2">
                    <Mail className="w-3 h-3 flex-shrink-0" />
                    {caseData.profiles.email}
                  </div>
                )}
              </div>

              {/* Demographics */}
              {(caseData.profiles?.date_of_birth || caseData.profiles?.gender || caseData.profiles?.nationality) && (
                <div className="pt-2 border-t border-slate-100 space-y-1.5 text-slate-600">
                  {caseData.profiles?.date_of_birth && (
                    <div className="flex items-center gap-2">
                      <Calendar className="w-3 h-3 flex-shrink-0" />
                      DOB: {new Date(caseData.profiles.date_of_birth).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })}
                      {caseData.profiles?.gender && (
                        <span className="capitalize text-slate-500">· {caseData.profiles.gender}</span>
                      )}
                    </div>
                  )}
                  {caseData.profiles?.nationality && (
                    <div className="flex items-center gap-2">
                      <Globe className="w-3 h-3 flex-shrink-0" />
                      {caseData.profiles.nationality}
                    </div>
                  )}
                  {(caseData.profiles?.emirate || caseData.profiles?.city_area) && (
                    <div className="flex items-center gap-2">
                      <MapPin className="w-3 h-3 flex-shrink-0" />
                      {[caseData.profiles.emirate, caseData.profiles.city_area].filter(Boolean).join(", ")}
                    </div>
                  )}
                  {caseData.profiles?.preferred_language && (
                    <div className="text-xs text-slate-500 capitalize">
                      Language: {caseData.profiles.preferred_language}
                    </div>
                  )}
                </div>
              )}

              {/* Profile completion */}
              {caseData.profiles?.profile_complete !== undefined && (
                <div className="pt-2 border-t border-slate-100">
                  <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
                    <span>Profile completion</span>
                    <span className="font-mono">{caseData.profiles.profile_complete}%</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full bg-blue-500 rounded-full"
                      style={{ width: `${Math.max(caseData.profiles.profile_complete || 0, 2)}%` }}
                    />
                  </div>
                </div>
              )}

              {/* Charity registration */}
              {caseData.profiles?.registered_by_charity_id && (
                <div className="pt-2 border-t border-slate-100">
                  <span className="text-[10px] font-semibold bg-rose-100 text-rose-700 px-2 py-1 rounded-full">
                    Registered via Charity
                  </span>
                </div>
              )}

              {/* Submission */}
              <div className="pt-2 border-t border-slate-100 flex items-center gap-2 text-slate-500 text-xs">
                <Calendar className="w-3 h-3" />
                Submitted {formatDate(caseData.submitted_at)}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Case Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div>
                <span className="font-medium text-slate-500 block">Condition</span>
                <span>{caseData.medical_condition || "—"}</span>
              </div>
              <div>
                <span className="font-medium text-slate-500 block">Case Type</span>
                <span className="capitalize">{caseData.case_type || "cold"}</span>
              </div>
              <div>
                <span className="font-medium text-slate-500 block">Payment Type</span>
                <span className="capitalize">{(caseData.payment_type || "—").replace(/_/g, " ")}</span>
              </div>
              <div>
                <span className="font-medium text-slate-500 block">Affordability</span>
                <span className="capitalize">{caseData.affordability_level || "—"}</span>
              </div>
              <div>
                <span className="font-medium text-slate-500 block">Location</span>
                <span className="capitalize">{caseData.location_preference || "—"}</span>
              </div>
              {caseData.assigned_doctor_name && (
                <div>
                  <span className="font-medium text-slate-500 block">Assigned Doctor</span>
                  <span>{caseData.assigned_doctor_name}</span>
                </div>
              )}
              <div>
                <span className="font-medium text-slate-500 block">Description</span>
                <p className="text-slate-700 whitespace-pre-wrap">{caseData.detailed_description || "—"}</p>
              </div>
            </CardContent>
          </Card>

          {/* Review History */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Clock className="w-4 h-4" />
                Review History ({reviews.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {reviews.length === 0 ? (
                <p className="text-sm text-slate-400 text-center py-4">No reviews yet</p>
              ) : (
                <div className="space-y-3">
                  {reviews.map((r: any) => (
                    <div key={r.id} className="border-l-2 border-slate-200 pl-3 space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                          {r.review_type.replace(/_/g, " ")}
                        </span>
                        <span className="text-xs text-slate-400">{formatDate(r.created_at)}</span>
                      </div>
                      <p className="text-xs text-slate-500">{r.profiles?.full_name}</p>
                      {r.notes && <p className="text-sm text-slate-700">{r.notes}</p>}
                      {r.requested_tests?.length > 0 && (
                        <ul className="text-sm text-slate-700 list-disc list-inside">
                          {r.requested_tests.map((t: string, i: number) => (
                            <li key={i}>{t}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Uploaded Documents */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <FileText className="w-4 h-4" />
                Documents & Images ({documents.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {documents.length === 0 ? (
                <p className="text-sm text-slate-400 text-center py-4">No documents uploaded yet</p>
              ) : (
                <div className="space-y-2">
                  {documents.map((doc: any) => (
                    <div key={doc.id} className="flex items-center justify-between gap-3 p-2 rounded-lg hover:bg-slate-50">
                      <div className="flex items-center gap-2 min-w-0">
                        <FileText className="w-4 h-4 text-slate-400 flex-shrink-0" />
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-slate-800 truncate">{doc.file_name}</p>
                          <p className="text-xs text-slate-500">
                            {doc.document_type || doc.file_type || "document"} · {formatDate(doc.document_date || doc.created_at)}
                          </p>
                        </div>
                      </div>
                      {doc.file_url && (
                        <a
                          href={fileHref("documents", doc.file_url)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex-shrink-0 text-blue-600 hover:text-blue-800"
                        >
                          <ExternalLink className="w-4 h-4" />
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right: Review Actions */}
        <div className="lg:col-span-2 space-y-4">
          {/* 1. Start Internal Review */}
          {canStartReview && (
            <Card className="border-blue-200">
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <ClipboardList className="w-4 h-4 text-blue-600" />
                  Start Internal Review
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-sm text-slate-500">
                  Move this case into the internal review queue and add your initial notes.
                </p>
                <Textarea
                  placeholder="Internal review notes (not shared with patient)..."
                  value={internalNote}
                  onChange={(e) => setInternalNote(e.target.value)}
                  rows={3}
                />
                <Button
                  className="bg-blue-600 hover:bg-blue-700"
                  disabled={isSubmitting}
                  onClick={() =>
                    submitReview("internal", {
                      notes: internalNote,
                      newStatus: "under_review",
                    })
                  }
                >
                  {isSubmitting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
                  Move to Internal Review
                </Button>
              </CardContent>
            </Card>
          )}

          {/* 2. Internal Notes (when already under review) */}
          {!canStartReview && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <ClipboardList className="w-4 h-4 text-slate-500" />
                  Add Internal Note
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <Textarea
                  placeholder="Internal notes (not shared with patient)..."
                  value={internalNote}
                  onChange={(e) => setInternalNote(e.target.value)}
                  rows={3}
                />
                <Button
                  variant="outline"
                  disabled={isSubmitting || !internalNote.trim()}
                  onClick={() => submitReview("internal", { notes: internalNote })}
                >
                  {isSubmitting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
                  Save Note
                </Button>
              </CardContent>
            </Card>
          )}

          {/* 2b. Direct Medical Advice — close without referral (TVCD Medical Consultation) */}
          {(canStartReview || canSendExternal) && (
            <Card className="border-teal-200">
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Stethoscope className="w-4 h-4 text-teal-600" />
                  Provide Direct Medical Advice
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-sm text-slate-500">
                  For simple cases that do not require a referral: the SANAD doctor records
                  diagnosis, treatment options and next steps. The advice is sent to the patient
                  and the case is closed without assigning a caregiver.
                </p>
                <Textarea
                  placeholder="Diagnosis, treatment options, and next steps for the patient…"
                  value={adviceText}
                  onChange={(e) => setAdviceText(e.target.value)}
                  rows={4}
                />
                <Button
                  className="bg-teal-600 hover:bg-teal-700"
                  disabled={isSubmitting || !adviceText.trim()}
                  onClick={() =>
                    submitReview("direct_advice", {
                      notes: adviceText,
                      newStatus: "completed",
                    })
                  }
                >
                  {isSubmitting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
                  Send advice & close case
                </Button>
              </CardContent>
            </Card>
          )}

          {/* 3. Send to External Committee */}
          {canSendExternal && (
            <Card className="border-purple-200">
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Users className="w-4 h-4 text-purple-600" />
                  Refer to External Committee
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-sm text-slate-500">
                  Escalate to the external specialist committee for consultation.
                </p>
                <Textarea
                  placeholder="Notes for external committee..."
                  value={externalNote}
                  onChange={(e) => setExternalNote(e.target.value)}
                  rows={3}
                />
                <Button
                  className="bg-purple-600 hover:bg-purple-700"
                  disabled={isSubmitting}
                  onClick={() =>
                    submitReview("external", {
                      notes: externalNote,
                      newStatus: "external_review",
                    })
                  }
                >
                  {isSubmitting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
                  Send to External Committee
                </Button>
              </CardContent>
            </Card>
          )}

          {/* External Reviewer Management — shown when case is in external_review */}
          {caseData.status === "external_review" && (
            <Card className="border-purple-300">
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Users className="w-4 h-4 text-purple-600" />
                  External Committee Reviewers
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {externalReviewers.length > 0 && (
                  <div className="space-y-2">
                    {externalReviewers.map((r: any) => (
                      <div key={r.id} className={`rounded-lg border px-3 py-2 text-sm ${r.reviewed_at ? "bg-emerald-50 border-emerald-200" : "bg-slate-50 border-slate-200"}`}>
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <p className="font-semibold text-slate-800">{r.reviewer_name}</p>
                            {r.specialization && <p className="text-xs text-slate-500">{r.specialization}</p>}
                            {r.notes && <p className="text-xs text-slate-500 mt-0.5">{r.notes}</p>}
                          </div>
                          {r.reviewed_at ? (
                            <span className="text-xs text-emerald-600 font-medium whitespace-nowrap">✓ Reviewed</span>
                          ) : erMarkingId === r.id ? (
                            <div className="flex flex-col gap-1 min-w-0">
                              <input
                                type="text"
                                className="text-xs border rounded px-2 py-1 w-full"
                                placeholder="Notes (optional)"
                                value={erMarkNotes}
                                onChange={(e) => setErMarkNotes(e.target.value)}
                              />
                              <div className="flex gap-1">
                                <Button size="sm" className="text-xs h-6 bg-emerald-600 hover:bg-emerald-700" onClick={() => markReviewerDone(r.id)}>Confirm</Button>
                                <Button size="sm" variant="ghost" className="text-xs h-6" onClick={() => setErMarkingId(null)}>Cancel</Button>
                              </div>
                            </div>
                          ) : (
                            <Button size="sm" variant="outline" className="text-xs h-7 whitespace-nowrap" onClick={() => setErMarkingId(r.id)}>
                              Mark Reviewed
                            </Button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {erShowAdd ? (
                  <div className="space-y-2 border border-purple-100 rounded-lg p-3">
                    <Input placeholder="Reviewer name *" value={erName} onChange={(e) => setErName(e.target.value)} />
                    <Input placeholder="Specialization (optional)" value={erSpec} onChange={(e) => setErSpec(e.target.value)} />
                    <Input placeholder="Notes (optional)" value={erNotes} onChange={(e) => setErNotes(e.target.value)} />
                    <div className="flex gap-2">
                      <Button size="sm" className="bg-purple-600 hover:bg-purple-700" disabled={erSaving || !erName.trim()} onClick={addExternalReviewer}>
                        {erSaving ? <Loader2 className="w-3 h-3 mr-1 animate-spin" /> : null} Add
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setErShowAdd(false)}>Cancel</Button>
                    </div>
                  </div>
                ) : (
                  <Button variant="outline" size="sm" onClick={() => setErShowAdd(true)} className="w-full">
                    + Add External Reviewer
                  </Button>
                )}

                {externalReviewers.length > 0 && externalReviewers.every((r) => r.reviewed_at) && (
                  <Button
                    className="w-full bg-emerald-600 hover:bg-emerald-700"
                    disabled={consolidating}
                    onClick={consolidateAndActivate}
                  >
                    {consolidating ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <CheckCircle className="w-4 h-4 mr-2" />}
                    Consolidate &amp; Activate Case
                  </Button>
                )}
              </CardContent>
            </Card>
          )}

          {/* 4. Request Additional Tests */}
          <Card className="border-amber-200">
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <FlaskConical className="w-4 h-4 text-amber-600" />
                Request Additional Tests / Documents
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-slate-500">
                Enter each test or document on a new line. The patient will be notified immediately.
              </p>
              <Textarea
                placeholder={"e.g.\nComplete blood count (CBC)\nChest X-ray\nEchocardiogram report"}
                value={testRequest}
                onChange={(e) => setTestRequest(e.target.value)}
                rows={4}
              />
              <Button
                className="bg-amber-600 hover:bg-amber-700"
                disabled={isSubmitting || !testRequest.trim()}
                onClick={() =>
                  submitReview("test_request", {
                    requestedTests: testRequest.split("\n").filter((t) => t.trim()),
                    notes: `Requested additional tests: ${testRequest}`,
                  })
                }
              >
                {isSubmitting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
                <AlertCircle className="w-4 h-4 mr-2" />
                Request from Patient
              </Button>
            </CardContent>
          </Card>

          {/* 5. Assign to Caregiver */}
          {canAssign && (
            <Card className="border-emerald-200">
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <CheckCircle className="w-4 h-4 text-emerald-600" />
                  Assign to Caregiver
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-sm text-slate-500">
                  Refer this case to the local network (contracted caregiver) or the
                  international affiliation network. This activates the case.
                </p>
                <div className="flex gap-2">
                  {(["local", "international"] as const).map((net) => (
                    <button
                      key={net}
                      type="button"
                      onClick={() => setReferralNetwork(net)}
                      className={`flex-1 h-9 rounded-lg text-xs font-semibold border transition-colors ${
                        referralNetwork === net
                          ? "bg-emerald-600 border-emerald-600 text-white"
                          : "bg-white border-slate-200 text-slate-600 hover:border-slate-300"
                      }`}
                    >
                      {net === "local" ? "Local network" : "International network"}
                    </button>
                  ))}
                </div>
                {referralNetwork === "local" ? (
                  <Select value={selectedCaregiver} onValueChange={setSelectedCaregiver}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select a caregiver..." />
                    </SelectTrigger>
                    <SelectContent>
                      {caregivers.map((c: any) => {
                        const specialty = c.caregiver_profiles?.specialty || "";
                        const verified = !!c.caregiver_profiles?.verified_at;
                        const icdCat = (caseData.icd_category || "").toLowerCase();
                        const isMatch = icdCat && specialty && specialty.toLowerCase().split(/[\s,]+/).some((w: string) =>
                          icdCat.includes(w) || w.length > 4 && icdCat.split(/[\s,]+/).some((iw: string) => iw.includes(w))
                        );
                        return (
                          <SelectItem key={c.id} value={c.id}>
                            {isMatch ? "★ " : ""}{c.full_name}
                            {specialty ? ` · ${specialty}` : ""}
                            {verified ? " ✓" : ""}
                          </SelectItem>
                        );
                      })}
                    </SelectContent>
                  </Select>
                ) : internationalProviders.length > 0 ? (
                  <Select value={selectedIntlProvider} onValueChange={setSelectedIntlProvider}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select an international provider..." />
                    </SelectTrigger>
                    <SelectContent>
                      {internationalProviders.map((p: any) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name}
                          {p.specialty ? ` · ${p.specialty}` : ""}
                          {p.country ? ` · ${p.country}` : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <p className="text-xs text-amber-600 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                    No international providers yet — mark providers as international
                    from the Providers page first.
                  </p>
                )}
                <Textarea
                  placeholder="Handover notes for the caregiver (optional)..."
                  value={assignNote}
                  onChange={(e) => setAssignNote(e.target.value)}
                  rows={2}
                />
                <Button
                  className="bg-emerald-600 hover:bg-emerald-700"
                  disabled={
                    isSubmitting ||
                    (referralNetwork === "local" ? !selectedCaregiver : !selectedIntlProvider)
                  }
                  onClick={() => {
                    if (referralNetwork === "local") {
                      const caregiver = caregivers.find((c: any) => c.id === selectedCaregiver);
                      submitReview("assignment", {
                        notes: assignNote,
                        newStatus: "active",
                        assignedDoctorId: selectedCaregiver,
                        assignedDoctorName: caregiver?.full_name,
                        referralNetwork: "local",
                      });
                    } else {
                      const provider = internationalProviders.find(
                        (p: any) => p.id === selectedIntlProvider
                      );
                      submitReview("assignment", {
                        notes: assignNote,
                        newStatus: "active",
                        assignedDoctorName: provider?.name,
                        referralNetwork: "international",
                        referredProviderId: selectedIntlProvider,
                      });
                    }
                  }}
                >
                  {isSubmitting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
                  {referralNetwork === "local"
                    ? "Assign & Activate Case"
                    : "Refer Internationally & Activate"}
                </Button>
              </CardContent>
            </Card>
          )}

          {/* 6. Assign Nurse */}
          {canAssignNurse && nurses.length > 0 && (
            <Card className="border-teal-200">
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Stethoscope className="w-4 h-4 text-teal-600" />
                  Assign Nurse
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-sm text-slate-500">
                  Assign a nurse to make initial patient contact and support the case.
                </p>
                <Select value={selectedNurse} onValueChange={setSelectedNurse}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select a nurse..." />
                  </SelectTrigger>
                  <SelectContent>
                    {nurses.map((n: any) => (
                      <SelectItem key={n.id} value={n.id}>{n.full_name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Textarea
                  placeholder="Handover notes for the nurse (optional)..."
                  value={nurseNote}
                  onChange={(e) => setNurseNote(e.target.value)}
                  rows={2}
                />
                <Button
                  className="bg-teal-600 hover:bg-teal-700"
                  disabled={isSubmitting || !selectedNurse}
                  onClick={() => {
                    const nurse = nurses.find((n: any) => n.id === selectedNurse);
                    assignStaffMember("nurse_assignment", selectedNurse, nurse?.full_name || "", nurseNote);
                  }}
                >
                  {isSubmitting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
                  Assign Nurse
                </Button>
              </CardContent>
            </Card>
          )}

          {caseData.assigned_nurse_id && (
            <Card className="bg-teal-50 border-teal-200">
              <CardContent className="p-4 flex items-center gap-3">
                <Stethoscope className="w-5 h-5 text-teal-600" />
                <div>
                  <p className="font-medium text-teal-900">Nurse assigned</p>
                  <p className="text-sm text-teal-700">
                    A nurse has been assigned and will make initial patient contact.
                  </p>
                </div>
              </CardContent>
            </Card>
          )}

          {/* 7. Assign Case Manager */}
          {canAssignCM && caseManagers.length > 0 && (
            <Card className="border-indigo-200">
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <UserCog className="w-4 h-4 text-indigo-600" />
                  Assign Case Manager
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-sm text-slate-500">
                  Assign a case manager to coordinate this case and manage SLA timelines.
                </p>
                <Select value={selectedCM} onValueChange={setSelectedCM}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select a case manager..." />
                  </SelectTrigger>
                  <SelectContent>
                    {caseManagers.map((cm: any) => (
                      <SelectItem key={cm.id} value={cm.id}>{cm.full_name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Textarea
                  placeholder="Handover notes for the case manager (optional)..."
                  value={cmNote}
                  onChange={(e) => setCmNote(e.target.value)}
                  rows={2}
                />
                <Button
                  className="bg-indigo-600 hover:bg-indigo-700"
                  disabled={isSubmitting || !selectedCM}
                  onClick={() => {
                    const cm = caseManagers.find((c: any) => c.id === selectedCM);
                    assignStaffMember("cm_assignment", selectedCM, cm?.full_name || "", cmNote);
                  }}
                >
                  {isSubmitting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
                  Assign Case Manager
                </Button>
              </CardContent>
            </Card>
          )}

          {caseData.assigned_case_manager_id && (
            <Card className="bg-indigo-50 border-indigo-200">
              <CardContent className="p-4 flex items-center gap-3">
                <UserCog className="w-5 h-5 text-indigo-600" />
                <div>
                  <p className="font-medium text-indigo-900">Case manager assigned</p>
                  <p className="text-sm text-indigo-700">
                    A case manager is coordinating this case and monitoring SLA timelines.
                  </p>
                </div>
              </CardContent>
            </Card>
          )}

          {/* 8. Flag for Charity Matching */}
          {!caseData.needs_charity_matching && (
            <Card className="border-pink-200">
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Heart className="w-4 h-4 text-pink-600" />
                  Refer for Charity Support
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-sm text-slate-500">
                  Flag this case for financial assistance from a charity organization.
                </p>
                <Select value={selectedCharity} onValueChange={setSelectedCharity}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select a charity (optional)..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="any">Any available charity</SelectItem>
                    {charities.map((c: any) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.full_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Textarea
                  placeholder="Notes for the charity..."
                  value={charityNote}
                  onChange={(e) => setCharityNote(e.target.value)}
                  rows={2}
                />
                <Button
                  className="bg-pink-600 hover:bg-pink-700"
                  disabled={isSubmitting}
                  onClick={() =>
                    submitReview("internal", {
                      notes: charityNote || "Case referred for charity support",
                      needsCharityMatching: true,
                    })
                  }
                >
                  {isSubmitting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
                  <Heart className="w-4 h-4 mr-2" />
                  Flag for Charity Support
                </Button>
              </CardContent>
            </Card>
          )}

          {caseData.needs_charity_matching && (
            <Card className="bg-pink-50 border-pink-200">
              <CardContent className="p-4 flex items-center gap-3">
                <Heart className="w-5 h-5 text-pink-600" />
                <div>
                  <p className="font-medium text-pink-900">Charity support flagged</p>
                  <p className="text-sm text-pink-700">
                    This case is visible to charity organizations for financial support.
                  </p>
                </div>
              </CardContent>
            </Card>
          )}

          {/* 8c. Government TTT — Treatment Travel Abroad */}
          <Card className="border-teal-200">
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Globe className="w-4 h-4 text-teal-600" />
                Government TTT (Treatment Travel Abroad)
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {caseData.is_travel_abroad && (
                <div className="rounded-lg bg-teal-50 border border-teal-200 px-3 py-2 text-sm text-teal-800">
                  This case is routed for treatment abroad
                  {caseData.treatment_country ? ` (${caseData.treatment_country})` : ""} ·
                  status: <span className="font-medium">{caseData.ttt_status}</span>
                </div>
              )}
              <p className="text-sm text-slate-500">
                Route this case for government-covered treatment abroad. Funding is
                recorded as a government sponsor. Refer to an international provider above.
              </p>
              <Input
                placeholder="Destination country (e.g. Germany)"
                value={tttCountry}
                onChange={(e) => setTttCountry(e.target.value)}
              />
              <Select value={tttStatus} onValueChange={setTttStatus}>
                <SelectTrigger>
                  <SelectValue placeholder="TTT status..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="proposed">Proposed</SelectItem>
                  <SelectItem value="approved">Approved</SelectItem>
                  <SelectItem value="in_progress">In progress</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                </SelectContent>
              </Select>
              <Textarea
                placeholder="Notes (funding body, logistics)..."
                value={tttNotes}
                onChange={(e) => setTttNotes(e.target.value)}
                rows={2}
              />
              <Button
                className="bg-teal-600 hover:bg-teal-700"
                disabled={savingTtt}
                onClick={saveTtt}
              >
                {savingTtt ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Globe className="w-4 h-4 mr-2" />}
                {caseData.is_travel_abroad ? "Update TTT" : "Route as Government TTT"}
              </Button>
            </CardContent>
          </Card>

          {/* 8b. Charity support records & HCO→Charity close-out */}
          {charitySupport.length > 0 && (
            <Card className="border-blue-200">
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Heart className="w-4 h-4 text-blue-600" />
                  Charity Support & Endorsements
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {charitySupport.map((s: any) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between gap-3 p-3 rounded-lg border border-slate-200 bg-white text-sm"
                  >
                    <div>
                      <p className="font-medium text-slate-800">
                        {s.profiles?.full_name || "Charity"}
                        {s.sponsor_name ? ` · ${s.sponsor_name}` : ""}
                      </p>
                      <p className="text-xs text-slate-500">
                        {s.amount_aed ? `${Number(s.amount_aed).toLocaleString()} AED · ` : ""}
                        {formatDate(s.created_at)}
                      </p>
                    </div>
                    <Badge
                      className={
                        s.status === "endorsed"
                          ? "bg-blue-100 text-blue-700"
                          : s.status === "approved"
                          ? "bg-emerald-100 text-emerald-700"
                          : "bg-slate-100 text-slate-600"
                      }
                    >
                      {s.status}
                    </Badge>
                  </div>
                ))}
                {charitySupport.some((s: any) => s.status === "endorsed") &&
                  caseData.status !== "completed" &&
                  caseData.status !== "cancelled" && (
                    <Button
                      className="w-full bg-blue-600 hover:bg-blue-700"
                      disabled={isSubmitting}
                      onClick={() =>
                        submitReview("internal", {
                          notes:
                            "Case endorsed by charity and accepted at the HCO. Closing per HCO→Charity flow.",
                          newStatus: "completed",
                        })
                      }
                    >
                      {isSubmitting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
                      Mark accepted at HCO & close case
                    </Button>
                  )}
              </CardContent>
            </Card>
          )}

          {/* 9. Schedule Follow-up */}
          <Card className="border-orange-200">
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <AlarmClock className="w-4 h-4 text-orange-600" />
                Schedule Follow-up
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {followUps.length > 0 && (
                <div className="space-y-2 mb-2">
                  {followUps.map((fu: any) => (
                    <div key={fu.id} className="flex items-center justify-between text-xs rounded-lg bg-orange-50 px-3 py-2">
                      <span className="font-medium text-orange-800 capitalize">{fu.type}</span>
                      <span className="text-orange-600">{new Date(fu.scheduled_at).toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}</span>
                      <span className={`px-2 py-0.5 rounded-full font-semibold uppercase text-[10px] ${fu.status === "done" ? "bg-emerald-100 text-emerald-700" : fu.status === "cancelled" ? "bg-slate-100 text-slate-500" : "bg-amber-100 text-amber-700"}`}>
                        {fu.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-600">Date & Time</label>
                  <Input
                    type="datetime-local"
                    value={fuScheduledAt}
                    onChange={(e) => setFuScheduledAt(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-600">Type</label>
                  <Select value={fuType} onValueChange={setFuType}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="email">Email</SelectItem>
                      <SelectItem value="call">Phone call</SelectItem>
                      <SelectItem value="message">In-app message</SelectItem>
                      <SelectItem value="satisfaction_check">Satisfaction check</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-600">Notes (optional)</label>
                <Textarea
                  placeholder="What to follow up on..."
                  value={fuNotes}
                  onChange={(e) => setFuNotes(e.target.value)}
                  rows={2}
                />
              </div>
              <Button
                className="bg-orange-600 hover:bg-orange-700"
                disabled={savingFollowUp || !fuScheduledAt}
                onClick={scheduleFollowUp}
              >
                {savingFollowUp ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
                Schedule Follow-up
              </Button>
            </CardContent>
          </Card>

          {/* 10. Case Financials */}
          <Card className="border-emerald-200">
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <DollarSign className="w-4 h-4 text-emerald-600" />
                Case Financials
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {caseFinancial && (
                <div className="rounded-lg bg-emerald-50 px-4 py-3 text-sm space-y-1">
                  <div className="flex justify-between">
                    <span className="text-slate-600">Total billed</span>
                    <span className="font-mono font-semibold">
                      {(caseFinancial.total_bill_amount || 0).toLocaleString("en-AE", { style: "currency", currency: "AED", maximumFractionDigits: 0 })}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">SANAD earned (20%)</span>
                    <span className="font-mono font-semibold text-emerald-700">
                      {(caseFinancial.sanadee_earned || 0).toLocaleString("en-AE", { style: "currency", currency: "AED", maximumFractionDigits: 0 })}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">HCO earned</span>
                    <span className="font-mono">
                      {(caseFinancial.hco_earned || 0).toLocaleString("en-AE", { style: "currency", currency: "AED", maximumFractionDigits: 0 })}
                    </span>
                  </div>
                  {caseFinancial.payer_type === "co_pay" && (
                    <div className="pt-1 mt-1 border-t border-emerald-100 space-y-1">
                      <div className="flex justify-between">
                        <span className="text-slate-600">Patient co-pay</span>
                        <span className="font-mono">
                          {(caseFinancial.patient_paid_amount || 0).toLocaleString("en-AE", { style: "currency", currency: "AED", maximumFractionDigits: 0 })}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-600">Charity covered</span>
                        <span className="font-mono">
                          {(caseFinancial.charity_covered_amount || 0).toLocaleString("en-AE", { style: "currency", currency: "AED", maximumFractionDigits: 0 })}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-600">Total Bill (AED)</label>
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="e.g. 5000"
                    value={finTotalBill}
                    onChange={(e) => setFinTotalBill(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-slate-600">Payer</label>
                  <Select value={finPayerType} onValueChange={setFinPayerType}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="self">Self-pay</SelectItem>
                      <SelectItem value="insurance">Insurance</SelectItem>
                      <SelectItem value="charity">Charity</SelectItem>
                      <SelectItem value="co_pay">Co-pay (patient + charity)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {finPayerType === "co_pay" && (
                <div className="space-y-2 rounded-lg border border-amber-200 bg-amber-50/60 p-3">
                  <p className="text-xs font-medium text-amber-800">
                    Partial affordability — split the total bill between the patient&apos;s co-pay and the charity/sponsor.
                  </p>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-slate-600">Patient co-pay (AED)</label>
                      <Input
                        type="number"
                        min="0"
                        step="0.01"
                        placeholder="e.g. 1500"
                        value={finPatientPaid}
                        onChange={(e) => setFinPatientPaid(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-slate-600">Charity covered (AED)</label>
                      <Input
                        type="number"
                        min="0"
                        step="0.01"
                        placeholder="e.g. 3500"
                        value={finCharityCovered}
                        onChange={(e) => setFinCharityCovered(e.target.value)}
                      />
                    </div>
                  </div>
                  {(() => {
                    const total = parseFloat(finTotalBill) || 0;
                    const split = (parseFloat(finPatientPaid) || 0) + (parseFloat(finCharityCovered) || 0);
                    if (!total || !split) return null;
                    const diff = Math.round((total - split) * 100) / 100;
                    return diff === 0 ? (
                      <p className="text-xs text-emerald-700">Split matches the total bill ✓</p>
                    ) : (
                      <p className="text-xs text-amber-700">
                        Split is {split.toLocaleString()} AED — {diff > 0 ? `${diff} unallocated` : `${Math.abs(diff)} over`} the {total.toLocaleString()} AED total.
                      </p>
                    );
                  })()}
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-600">Status</label>
                <Select value={finStatus} onValueChange={setFinStatus}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pending">Pending</SelectItem>
                    <SelectItem value="invoiced">Invoiced</SelectItem>
                    <SelectItem value="paid">Paid</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <p className="text-xs text-slate-400">SANAD fee is fixed at 20% of total bill.</p>
              <Button
                className="bg-emerald-600 hover:bg-emerald-700"
                disabled={savingFinancials || !finTotalBill}
                onClick={saveFinancials}
              >
                {savingFinancials ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
                {caseFinancial ? "Update Financials" : "Record Financials"}
              </Button>
            </CardContent>
          </Card>
          {/* 11. Prescriptions */}
          <Card className="border-violet-200">
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Pill className="w-4 h-4 text-violet-600" />
                Prescriptions
                {!caseData.is_chronic && (
                  <span className="text-xs font-normal text-slate-400 ml-1">
                    (will mark case as chronic)
                  </span>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {prescriptions.length > 0 && (
                <div className="space-y-2">
                  {prescriptions.map((rx: any) => {
                    const nextDue = rx.next_due_at ? new Date(rx.next_due_at) : null;
                    const daysLeft = nextDue
                      ? Math.ceil((nextDue.getTime() - Date.now()) / 86400000)
                      : null;
                    const urgencyColor =
                      daysLeft == null
                        ? "bg-slate-50 border-slate-200"
                        : daysLeft <= 0
                        ? "bg-red-50 border-red-200"
                        : daysLeft <= 3
                        ? "bg-amber-50 border-amber-200"
                        : "bg-green-50 border-green-200";
                    return (
                      <div
                        key={rx.id}
                        className={`rounded-lg border px-3 py-2 text-sm space-y-1 ${urgencyColor}`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-semibold text-slate-800">{rx.medication}</p>
                            <p className="text-slate-500 text-xs">{rx.dosage}</p>
                            {rx.instructions && (
                              <p className="text-slate-500 text-xs">{rx.instructions}</p>
                            )}
                          </div>
                          <div className="text-right flex-shrink-0">
                            {nextDue && (
                              <p className={`text-xs font-medium ${
                                daysLeft != null && daysLeft <= 0
                                  ? "text-red-700"
                                  : daysLeft != null && daysLeft <= 3
                                  ? "text-amber-700"
                                  : "text-green-700"
                              }`}>
                                {daysLeft != null && daysLeft <= 0
                                  ? "Overdue"
                                  : daysLeft === 1
                                  ? "Due tomorrow"
                                  : `Due in ${daysLeft}d`}
                              </p>
                            )}
                            <p className="text-xs text-slate-400 mt-1">
                              Every {rx.refill_frequency_days}d
                            </p>
                          </div>
                        </div>
                        {rx.is_active && (
                          <Button
                            variant="outline"
                            size="sm"
                            className="text-xs h-7 mt-1"
                            onClick={() => markDispensed(rx.id, rx.refill_frequency_days)}
                          >
                            <Activity className="w-3 h-3 mr-1" />
                            Mark Dispensed
                          </Button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="space-y-2 pt-2 border-t border-violet-100">
                <p className="text-xs font-medium text-slate-600">Add Prescription</p>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-xs text-slate-500">Medication *</label>
                    <Input
                      placeholder="e.g. Metformin"
                      value={rxMedication}
                      onChange={(e) => setRxMedication(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-slate-500">Dosage *</label>
                    <Input
                      placeholder="e.g. 500mg twice daily"
                      value={rxDosage}
                      onChange={(e) => setRxDosage(e.target.value)}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-xs text-slate-500">Instructions</label>
                    <Input
                      placeholder="e.g. Take with food"
                      value={rxInstructions}
                      onChange={(e) => setRxInstructions(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-slate-500">Refill every (days)</label>
                    <Input
                      type="number"
                      min="1"
                      value={rxRefillDays}
                      onChange={(e) => setRxRefillDays(e.target.value)}
                    />
                  </div>
                </div>
                <Button
                  className="bg-violet-600 hover:bg-violet-700"
                  disabled={savingRx || !rxMedication || !rxDosage}
                  onClick={savePrescription}
                >
                  {savingRx ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
                  <Pill className="w-4 h-4 mr-2" />
                  Add Prescription
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* 12. Lab Schedules */}
          <Card className="border-cyan-200">
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <TestTube2 className="w-4 h-4 text-cyan-600" />
                Lab Schedules
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {labSchedules.length > 0 && (
                <div className="space-y-2">
                  {labSchedules.map((lab: any) => {
                    const dueDate = new Date(lab.due_date);
                    const isPast = dueDate < new Date();
                    return (
                      <div
                        key={lab.id}
                        className={`rounded-lg border px-3 py-2 text-sm space-y-1 ${
                          lab.status === "completed"
                            ? "bg-green-50 border-green-200"
                            : lab.status === "overdue" || isPast
                            ? "bg-red-50 border-red-200"
                            : "bg-cyan-50 border-cyan-200"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-semibold text-slate-800">{lab.test_type}</p>
                            {lab.notes && (
                              <p className="text-slate-500 text-xs">{lab.notes}</p>
                            )}
                          </div>
                          <div className="text-right">
                            <p className="text-xs text-slate-500">{lab.due_date}</p>
                            <span
                              className={`text-xs font-semibold uppercase ${
                                lab.status === "completed"
                                  ? "text-green-700"
                                  : lab.status === "overdue"
                                  ? "text-red-700"
                                  : "text-cyan-700"
                              }`}
                            >
                              {lab.status}
                            </span>
                          </div>
                        </div>
                        {lab.results_url && (
                          <a
                            href={lab.results_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs text-blue-600 hover:underline flex items-center gap-1"
                          >
                            <ExternalLink className="w-3 h-3" />
                            View results
                          </a>
                        )}
                        {lab.status !== "completed" && (
                          <>
                            {completingLabId === lab.id ? (
                              <div className="flex gap-2 mt-1">
                                <Input
                                  placeholder="Results URL..."
                                  value={labResultUrl}
                                  onChange={(e) => setLabResultUrl(e.target.value)}
                                  className="h-7 text-xs"
                                />
                                <Button
                                  size="sm"
                                  className="h-7 text-xs bg-green-600 hover:bg-green-700"
                                  disabled={!labResultUrl}
                                  onClick={() => markLabComplete(lab.id)}
                                >
                                  Save
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-7 text-xs"
                                  onClick={() => setCompletingLabId(null)}
                                >
                                  Cancel
                                </Button>
                              </div>
                            ) : (
                              <Button
                                variant="outline"
                                size="sm"
                                className="text-xs h-7 mt-1"
                                onClick={() => setCompletingLabId(lab.id)}
                              >
                                <CheckCircle className="w-3 h-3 mr-1" />
                                Mark Complete
                              </Button>
                            )}
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="space-y-2 pt-2 border-t border-cyan-100">
                <p className="text-xs font-medium text-slate-600">Schedule Lab Test</p>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-xs text-slate-500">Test Type *</label>
                    <Input
                      placeholder="e.g. HbA1c, CBC, Lipid panel"
                      value={labTestType}
                      onChange={(e) => setLabTestType(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-slate-500">Due Date *</label>
                    <Input
                      type="date"
                      value={labDueDate}
                      onChange={(e) => setLabDueDate(e.target.value)}
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-slate-500">Notes (optional)</label>
                  <Input
                    placeholder="Special instructions..."
                    value={labNotes}
                    onChange={(e) => setLabNotes(e.target.value)}
                  />
                </div>
                <Button
                  className="bg-cyan-600 hover:bg-cyan-700"
                  disabled={savingLab || !labTestType || !labDueDate}
                  onClick={saveLabSchedule}
                >
                  {savingLab ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
                  <TestTube2 className="w-4 h-4 mr-2" />
                  Schedule Lab Test
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
