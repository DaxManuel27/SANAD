"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { User } from "@supabase/supabase-js";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Clock,
  FileText,
  CheckCircle,
  MessageSquare,
  Activity,
  User as UserIcon,
  LogOut,
  Loader2,
  AlertCircle,
  DollarSign,
  BadgeCheck,
  Building2,
  Save,
  BarChart2,
} from "lucide-react";
import { createClient } from "@/libs/supabase/client";
import { postMessage } from "@/libs/messages-client";
import { useTranslations } from "next-intl";

interface CaregiverPortalProps {
  user: User;
  profile: any;
  assignedCases: any[];
  availableCases: any[]; // kept for interface compatibility; caregivers no longer self-assign
  caregiverProfile?: any;
  earnings?: any[];
}

const getUrgencyColor = (urgency: string) => {
  switch (urgency) {
    case 'emergency': return 'bg-red-100 text-red-800';
    case 'high': return 'bg-orange-100 text-orange-800';
    case 'medium': return 'bg-yellow-100 text-yellow-800';
    case 'low': return 'bg-green-100 text-green-800';
    default: return 'bg-gray-100 text-gray-800';
  }
};

const getStatusColor = (status: string) => {
  switch (status) {
    case 'active': return 'bg-blue-100 text-blue-800';
    case 'pending': return 'bg-yellow-100 text-yellow-800';
    case 'completed': return 'bg-green-100 text-green-800';
    default: return 'bg-gray-100 text-gray-800';
  }
};

const formatDate = (dateString: string) => {
  if (!dateString) return '';
  return new Date(dateString).toLocaleDateString('en-US', { 
    month: 'short', day: 'numeric', year: 'numeric' 
  });
};

export default function CaregiverPortal({
  user,
  profile,
  assignedCases,
  availableCases,
  caregiverProfile,
  earnings = [],
}: CaregiverPortalProps) {
  const router = useRouter();
  const t = useTranslations("caregiver");
  const [activeTab, setActiveTab] = useState("dashboard");

  // Case-update modal state
  const [updateCase, setUpdateCase] = useState<any>(null);
  const [updateProgress, setUpdateProgress] = useState<number>(0);
  const [updateNextStep, setUpdateNextStep] = useState<string>("");
  const [updateNote, setUpdateNote] = useState<string>("");
  const [closeCase, setCloseCase] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);

  // Profile edit state
  const [profileForm, setProfileForm] = useState({
    specialty: caregiverProfile?.specialty || "",
    license_number: caregiverProfile?.license_number || "",
    languages: (caregiverProfile?.languages || []).join(", "),
    bio: caregiverProfile?.bio || "",
    consultation_fee_aed: caregiverProfile?.consultation_fee_aed || "",
    availability: caregiverProfile?.availability || "",
  });
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileSaved, setProfileSaved] = useState(false);

  const handleSaveProfile = async () => {
    setIsSavingProfile(true);
    try {
      const res = await fetch("/api/caregiver/update-profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...profileForm,
          languages: profileForm.languages
            .split(",")
            .map((l: string) => l.trim())
            .filter(Boolean),
        }),
      });
      if (!res.ok) throw new Error("Save failed");
      setProfileSaved(true);
      setTimeout(() => setProfileSaved(false), 3000);
      router.refresh();
    } catch (err) {
      console.error(err);
    } finally {
      setIsSavingProfile(false);
    }
  };

  // Contract
  const [contract, setContract] = useState<any>(null);
  useEffect(() => {
    const supabase = createClient();
    supabase
      .from("contracts")
      .select("id, fee_percentage, start_date, end_date, status, notes, created_at")
      .eq("party_id", user.id)
      .eq("party_type", "caregiver")
      .eq("status", "active")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle()
      .then(({ data }) => setContract(data));
  }, [user.id]);

  // Message-patient modal state
  const [messageCase, setMessageCase] = useState<any>(null);
  const [messageSubject, setMessageSubject] = useState("");
  const [messageContent, setMessageContent] = useState("");
  const [messageUrgent, setMessageUrgent] = useState(false);
  const [isSending, setIsSending] = useState(false);

  const caregiverName = profile?.full_name || user?.user_metadata?.full_name || "Doctor";

  const openUpdateModal = (c: any) => {
    setUpdateCase(c);
    setUpdateProgress(c.progress ?? 0);
    setUpdateNextStep(c.next_step ?? "");
    setUpdateNote("");
    setCloseCase(false);
  };

  const openMessageModal = (c: any) => {
    setMessageCase(c);
    setMessageSubject(`Update on your case: ${c.title || ""}`);
    setMessageContent("");
    setMessageUrgent(false);
  };

  const handleSaveUpdate = async () => {
    if (!updateCase) return;
    setIsUpdating(true);
    try {
      const supabase = createClient();
      const newStatus = closeCase ? "completed" : updateCase.status;
      const newProgress = closeCase ? 100 : updateProgress;

      const { error } = await supabase
        .from("cases")
        .update({
          progress: newProgress,
          next_step: closeCase ? "Case completed" : updateNextStep,
          status: newStatus,
          last_update: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq("id", updateCase.id);

      if (error) throw error;

      await supabase.from("activity_log").insert({
        user_id: updateCase.user_id,
        activity_type: closeCase ? "case_closed" : "case_updated",
        title: closeCase ? "Case closed" : "Case updated",
        description: closeCase
          ? `${caregiverName} closed your case`
          : `${caregiverName} updated your case (${newProgress}%)`,
        related_case_id: updateCase.id,
      });

      if (updateNote.trim()) {
        await postMessage({
          user_id: updateCase.user_id,
          from_name: caregiverName,
          from_user_id: user.id,
          subject: closeCase ? "Your case has been closed" : "Case progress update",
          content: updateNote,
          is_urgent: false,
          related_case_id: updateCase.id,
        });
      }

      setUpdateCase(null);
      router.refresh();
    } catch (err) {
      console.error("Error updating case:", err);
    } finally {
      setIsUpdating(false);
    }
  };

  const handleSendMessage = async () => {
    if (!messageCase || !messageContent.trim()) return;
    setIsSending(true);
    try {
      const supabase = createClient();
      await postMessage({
        user_id: messageCase.user_id,
        from_name: caregiverName,
        from_user_id: user.id,
        subject: messageSubject || "Message from your caregiver",
        content: messageContent,
        is_urgent: messageUrgent,
        related_case_id: messageCase.id,
      });

      await supabase.from("activity_log").insert({
        user_id: messageCase.user_id,
        activity_type: "message_received",
        title: "New message",
        description: `${caregiverName} sent you a message`,
        related_case_id: messageCase.id,
      });

      setMessageCase(null);
      router.refresh();
    } catch (err) {
      console.error("Error sending message:", err);
    } finally {
      setIsSending(false);
    }
  };

  const handleSignOut = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
  };

  return (
    <div className="min-h-screen">
      {/* Header */}
      <div className="bg-white border-b shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-6">
            <div className="flex items-center space-x-4">
              <div className="h-12 w-12 rounded-full bg-green-600 flex items-center justify-center">
                <UserIcon className="h-6 w-6 text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-gray-900">Welcome, {caregiverName}</h1>
                <p className="text-sm text-gray-600">Healthcare Provider Dashboard</p>
              </div>
            </div>
            <Button variant="ghost" onClick={handleSignOut}>
              <LogOut className="w-4 h-4 mr-2" />
              Sign Out
            </Button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="grid w-full grid-cols-6">
            <TabsTrigger value="dashboard">{t("tabs.dashboard")}</TabsTrigger>
            <TabsTrigger value="mycases">{t("tabs.cases")} ({assignedCases.length})</TabsTrigger>
            <TabsTrigger value="profile">{t("tabs.profile")}</TabsTrigger>
            <TabsTrigger value="financials">{t("tabs.financials")}</TabsTrigger>
            <TabsTrigger value="reports">{t("tabs.reports")}</TabsTrigger>
            <TabsTrigger value="agreement">{t("tabs.agreement")}</TabsTrigger>
          </TabsList>

          {/* Dashboard */}
          <TabsContent value="dashboard" className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-600">My Active Cases</p>
                      <p className="text-3xl font-bold text-blue-600">
                        {assignedCases.filter(c => c.status === 'active').length}
                      </p>
                    </div>
                    <Activity className="h-8 w-8 text-blue-600" />
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-600">Completed</p>
                      <p className="text-3xl font-bold text-green-600">
                        {assignedCases.filter(c => c.status === 'completed').length}
                      </p>
                    </div>
                    <CheckCircle className="h-8 w-8 text-green-600" />
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-600">Total Cases</p>
                      <p className="text-3xl font-bold text-purple-600">{assignedCases.length}</p>
                    </div>
                    <FileText className="h-8 w-8 text-purple-600" />
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Quick Actions */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center text-lg">
                    <AlertCircle className="w-5 h-5 mr-2 text-orange-500" />
                    Urgent Active Cases
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {assignedCases.filter(c => c.urgency_level === 'high' || c.urgency_level === 'emergency').length > 0 ? (
                    <div className="space-y-3">
                      {assignedCases
                        .filter(c => c.urgency_level === 'high' || c.urgency_level === 'emergency')
                        .slice(0, 3)
                        .map((c: any) => (
                          <div key={c.id} className="flex items-center justify-between p-3 bg-orange-50 rounded-lg">
                            <div>
                              <p className="font-medium text-sm">{c.title}</p>
                              <p className="text-xs text-gray-500">{c.medical_condition}</p>
                            </div>
                            <Badge className={getUrgencyColor(c.urgency_level)}>
                              {c.urgency_level}
                            </Badge>
                          </div>
                        ))}
                    </div>
                  ) : (
                    <p className="text-gray-500 text-center py-4">No urgent cases at the moment</p>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center text-lg">
                    <Clock className="w-5 h-5 mr-2" />
                    Recently Assigned Cases
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {assignedCases.length > 0 ? (
                    <div className="space-y-3">
                      {assignedCases.slice(0, 3).map((c: any) => (
                        <div key={c.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                          <div>
                            <p className="font-medium text-sm">{c.title}</p>
                            <p className="text-xs text-gray-500">
                              {c.profiles?.full_name || "Patient"}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="text-sm font-medium">{formatDate(c.created_at)}</p>
                            <Badge className={getStatusColor(c.status)}>{c.status}</Badge>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-gray-500 text-center py-4">No assigned cases yet</p>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* My Cases */}
          <TabsContent value="mycases" className="space-y-6">
            <h2 className="text-xl font-semibold">My Assigned Cases</h2>

            {assignedCases.length > 0 ? (
              <div className="space-y-4">
                {assignedCases.map((c: any) => (
                  <Card key={c.id}>
                    <CardContent className="p-6">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-3 mb-2">
                            <h3 className="font-semibold text-lg">{c.title}</h3>
                            <Badge className={getStatusColor(c.status)}>{c.status}</Badge>
                            <Badge className={getUrgencyColor(c.urgency_level)}>
                              {c.urgency_level || "medium"}
                            </Badge>
                          </div>
                          <div className="grid grid-cols-2 md:grid-cols-3 gap-4 text-sm text-gray-600 mb-3">
                            <div>
                              <span className="font-medium">Patient:</span>{" "}
                              {c.profiles?.full_name || "Anonymous"}
                            </div>
                            <div>
                              <span className="font-medium">Progress:</span> {c.progress || 0}%
                            </div>
                            <div>
                              <span className="font-medium">Next Step:</span>{" "}
                              {c.next_step || "Pending"}
                            </div>
                          </div>
                          <div className="w-full bg-gray-200 rounded-full h-2">
                            <div 
                              className="bg-blue-600 h-2 rounded-full transition-all" 
                              style={{ width: `${c.progress || 0}%` }}
                            />
                          </div>
                        </div>
                        <div className="flex flex-col gap-2 ml-4">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openMessageModal(c)}
                          >
                            <MessageSquare className="w-4 h-4 mr-1" />
                            Message
                          </Button>
                          <Button
                            size="sm"
                            className="bg-blue-600 hover:bg-blue-700"
                            onClick={() => openUpdateModal(c)}
                          >
                            Update
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : (
              <Card>
                <CardContent className="p-12 text-center">
                  <FileText className="w-12 h-12 mx-auto mb-4 text-gray-300" />
                  <h3 className="text-lg font-medium text-gray-700">No Assigned Cases</h3>
                  <p className="text-gray-500">Accept cases from the Available Cases tab</p>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {/* Financials */}
          <TabsContent value="financials" className="space-y-6">
            <h2 className="text-xl font-semibold">Financial Overview</h2>

            {/* Professional Profile Summary */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <BadgeCheck className="w-4 h-4 text-emerald-600" />
                  Professional Profile
                  {caregiverProfile?.verified_at ? (
                    <span className="ml-2 text-xs font-semibold bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full">Verified</span>
                  ) : (
                    <span className="ml-2 text-xs font-semibold bg-yellow-100 text-yellow-700 px-2 py-0.5 rounded-full">Pending verification</span>
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent>
                {caregiverProfile ? (
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-4 text-sm">
                    <div>
                      <p className="text-gray-500 font-medium">Specialty</p>
                      <p className="text-gray-800">{caregiverProfile.specialty || "—"}</p>
                    </div>
                    <div>
                      <p className="text-gray-500 font-medium">License</p>
                      <p className="text-gray-800 font-mono">{caregiverProfile.license_number || "—"}</p>
                    </div>
                    <div>
                      <p className="text-gray-500 font-medium">Availability</p>
                      <p className="text-gray-800 capitalize">{(caregiverProfile.availability || "—").replace(/_/g, " ")}</p>
                    </div>
                    <div>
                      <p className="text-gray-500 font-medium">Consultation Fee</p>
                      <p className="text-gray-800">
                        {caregiverProfile.consultation_fee_aed ? `${caregiverProfile.consultation_fee_aed} AED` : "—"}
                      </p>
                    </div>
                    <div>
                      <p className="text-gray-500 font-medium">Languages</p>
                      <p className="text-gray-800">
                        {caregiverProfile.languages?.length ? caregiverProfile.languages.join(", ") : "—"}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-6">
                    <Building2 className="w-10 h-10 mx-auto mb-3 text-gray-300" />
                    <p className="text-gray-500 text-sm">Professional profile not yet set up.</p>
                    <p className="text-gray-400 text-xs mt-1">Contact your SANAD administrator to complete your professional profile.</p>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Earnings Summary */}
            {earnings.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Card>
                  <CardContent className="p-5">
                    <p className="text-sm text-gray-500">Total Billed (AED)</p>
                    <p className="text-2xl font-bold text-blue-600">
                      {earnings.reduce((s: number, e: any) => s + (e.total_bill_aed || 0), 0).toLocaleString()}
                    </p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-5">
                    <p className="text-sm text-gray-500">My Earnings (AED)</p>
                    <p className="text-2xl font-bold text-emerald-600">
                      {earnings.reduce((s: number, e: any) => s + (e.caregiver_amount_aed || 0), 0).toLocaleString()}
                    </p>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-5">
                    <p className="text-sm text-gray-500">SANAD Fee (20%)</p>
                    <p className="text-2xl font-bold text-gray-500">
                      {earnings.reduce((s: number, e: any) => s + (e.sanadee_earned_aed || 0), 0).toLocaleString()}
                    </p>
                  </CardContent>
                </Card>
              </div>
            )}

            {/* Earnings Table */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <DollarSign className="w-4 h-4 text-green-600" />
                  Earnings History
                </CardTitle>
              </CardHeader>
              <CardContent>
                {earnings.length === 0 ? (
                  <div className="text-center py-8">
                    <DollarSign className="w-10 h-10 mx-auto mb-3 text-gray-300" />
                    <p className="text-gray-500 text-sm">No earnings recorded yet.</p>
                    <p className="text-gray-400 text-xs mt-1">Earnings are recorded when cases are closed by admin.</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="border-b border-gray-100">
                        <tr className="text-left text-xs uppercase tracking-wider text-gray-500">
                          <th className="pb-2 pr-4">Case</th>
                          <th className="pb-2 pr-4">Total Bill</th>
                          <th className="pb-2 pr-4">Your Amount</th>
                          <th className="pb-2 pr-4">SANAD Fee</th>
                          <th className="pb-2 pr-4">Status</th>
                          <th className="pb-2">Date</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-50">
                        {earnings.map((e: any) => (
                          <tr key={e.id} className="hover:bg-gray-50">
                            <td className="py-3 pr-4 text-gray-800">{e.cases?.title || "—"}</td>
                            <td className="py-3 pr-4 font-mono">{e.total_bill_aed?.toLocaleString()} AED</td>
                            <td className="py-3 pr-4 font-mono text-emerald-700">{e.caregiver_amount_aed?.toLocaleString()} AED</td>
                            <td className="py-3 pr-4 font-mono text-gray-500">{e.sanadee_earned_aed?.toLocaleString()} AED</td>
                            <td className="py-3 pr-4">
                              <span className={`text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full ${
                                e.status === "paid" ? "bg-emerald-100 text-emerald-700" :
                                e.status === "processing" ? "bg-blue-100 text-blue-700" :
                                "bg-yellow-100 text-yellow-700"
                              }`}>{e.status}</span>
                            </td>
                            <td className="py-3 text-gray-500">{formatDate(e.created_at)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* My Agreement Tab */}
          <TabsContent value="agreement" className="space-y-6">
            <h2 className="text-2xl font-bold text-gray-900">My SANAD Agreement</h2>
            {contract ? (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <BadgeCheck className="w-5 h-5 text-emerald-600" />
                    Active Service Agreement
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-6">
                    <div>
                      <p className="text-xs text-slate-500 font-medium uppercase tracking-wide">SANAD Fee</p>
                      <p className="text-3xl font-bold text-emerald-700 mt-1">{contract.fee_percentage}%</p>
                      <p className="text-sm text-slate-500">of each case total bill</p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500 font-medium uppercase tracking-wide">Status</p>
                      <span className="mt-1 inline-block px-3 py-1 rounded-full text-sm font-semibold bg-emerald-100 text-emerald-700 capitalize">
                        {contract.status}
                      </span>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500 font-medium uppercase tracking-wide">Start Date</p>
                      <p className="font-medium text-slate-800 mt-1">{contract.start_date ? formatDate(contract.start_date) : "—"}</p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500 font-medium uppercase tracking-wide">End Date</p>
                      <p className="font-medium text-slate-800 mt-1">{contract.end_date ? formatDate(contract.end_date) : "Ongoing"}</p>
                    </div>
                  </div>
                  {contract.notes && (
                    <div className="border-t pt-4">
                      <p className="text-xs text-slate-500 font-medium uppercase tracking-wide mb-1">Terms & Notes</p>
                      <p className="text-sm text-slate-700 whitespace-pre-wrap">{contract.notes}</p>
                    </div>
                  )}
                  <div className="border-t pt-4 text-xs text-slate-400">
                    Agreement created {formatDate(contract.created_at)}. Contact SANAD to modify terms.
                  </div>
                </CardContent>
              </Card>
            ) : (
              <Card>
                <CardContent className="p-12 text-center">
                  <Building2 className="w-12 h-12 mx-auto mb-3 text-slate-300" />
                  <h3 className="text-lg font-semibold text-slate-700 mb-1">No Active Agreement</h3>
                  <p className="text-sm text-slate-500">
                    Your SANAD service agreement will appear here once it has been set up by the SANAD admin team.
                  </p>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {/* Reports Tab */}
          <TabsContent value="reports" className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-semibold text-slate-900">Reports</h2>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  const headers = ["Case,Status,Progress,Patient,Start,Earnings (AED)"];
                  const rows = assignedCases.map((c) =>
                    [
                      (c.title || "").replace(/,/g, " "),
                      c.status || "",
                      `${c.progress || 0}%`,
                      (c.profiles?.full_name || "").replace(/,/g, " "),
                      c.created_at ? new Date(c.created_at).toLocaleDateString() : "",
                      earnings.find((e: any) => e.case_id === c.id)?.caregiver_amount_aed || 0,
                    ].join(",")
                  );
                  const csv = [...headers, ...rows].join("\n");
                  const blob = new Blob([csv], { type: "text/csv" });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = "caregiver-report.csv";
                  a.click();
                  URL.revokeObjectURL(url);
                }}
              >
                <BarChart2 className="w-4 h-4 mr-1" />
                Export CSV
              </Button>
            </div>

            {/* Case history */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Case History</CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 border-b border-slate-200">
                      <tr className="text-left text-xs uppercase tracking-wider text-slate-500">
                        <th className="px-4 py-3 font-semibold">Case</th>
                        <th className="px-4 py-3 font-semibold">Patient</th>
                        <th className="px-4 py-3 font-semibold">Status</th>
                        <th className="px-4 py-3 font-semibold">Progress</th>
                        <th className="px-4 py-3 font-semibold">Earnings</th>
                        <th className="px-4 py-3 font-semibold">Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {assignedCases.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="px-4 py-12 text-center text-slate-400">No cases yet.</td>
                        </tr>
                      ) : (
                        assignedCases.map((c: any) => {
                          const earning = earnings.find((e: any) => e.case_id === c.id);
                          return (
                            <tr key={c.id} className="hover:bg-slate-50">
                              <td className="px-4 py-3 text-slate-800">{c.title}</td>
                              <td className="px-4 py-3 text-slate-600">{c.profiles?.full_name || "—"}</td>
                              <td className="px-4 py-3">
                                <span className={`text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full ${getStatusColor(c.status)}`}>
                                  {c.status}
                                </span>
                              </td>
                              <td className="px-4 py-3 font-mono text-slate-700">{c.progress || 0}%</td>
                              <td className="px-4 py-3 font-mono text-emerald-700">
                                {earning ? `${earning.caregiver_amount_aed?.toLocaleString()} AED` : "—"}
                              </td>
                              <td className="px-4 py-3 text-slate-500">{formatDate(c.created_at)}</td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>

            {/* Financials summary */}
            {earnings.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Financial Transactions</CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-slate-50 border-b border-slate-200">
                        <tr className="text-left text-xs uppercase tracking-wider text-slate-500">
                          <th className="px-4 py-3 font-semibold">Case</th>
                          <th className="px-4 py-3 font-semibold">Total Bill</th>
                          <th className="px-4 py-3 font-semibold">Your Amount</th>
                          <th className="px-4 py-3 font-semibold">Status</th>
                          <th className="px-4 py-3 font-semibold">Date</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {earnings.map((e: any) => (
                          <tr key={e.id} className="hover:bg-slate-50">
                            <td className="px-4 py-3 text-slate-800">{e.cases?.title || "—"}</td>
                            <td className="px-4 py-3 font-mono">{e.total_bill_aed?.toLocaleString()} AED</td>
                            <td className="px-4 py-3 font-mono text-emerald-700">{e.caregiver_amount_aed?.toLocaleString()} AED</td>
                            <td className="px-4 py-3">
                              <span className={`text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full ${
                                e.status === "paid" ? "bg-emerald-100 text-emerald-700" :
                                e.status === "processing" ? "bg-blue-100 text-blue-700" :
                                "bg-yellow-100 text-yellow-700"
                              }`}>{e.status}</span>
                            </td>
                            <td className="px-4 py-3 text-slate-500">{formatDate(e.created_at)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {/* Profile Tab */}
          <TabsContent value="profile" className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-semibold text-slate-900">Professional Profile</h2>
                <p className="text-sm text-slate-500 mt-0.5">
                  Complete your profile so SANAD admin can verify and assign you to cases.
                </p>
              </div>
              {!caregiverProfile?.verified_at && (
                <span className="bg-amber-100 text-amber-700 text-xs font-semibold px-3 py-1.5 rounded-full">
                  Pending verification
                </span>
              )}
              {caregiverProfile?.verified_at && (
                <span className="bg-emerald-100 text-emerald-700 text-xs font-semibold px-3 py-1.5 rounded-full flex items-center gap-1">
                  <BadgeCheck className="w-3.5 h-3.5" /> Verified
                </span>
              )}
            </div>

            <Card>
              <CardContent className="p-6 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium text-slate-700">Specialty</label>
                    <Input
                      placeholder="e.g. Cardiology, General Practice"
                      value={profileForm.specialty}
                      onChange={(e) => setProfileForm((p) => ({ ...p, specialty: e.target.value }))}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium text-slate-700">License Number</label>
                    <Input
                      placeholder="UAE medical license number"
                      value={profileForm.license_number}
                      onChange={(e) => setProfileForm((p) => ({ ...p, license_number: e.target.value }))}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium text-slate-700">Consultation Fee (AED)</label>
                    <Input
                      type="number"
                      placeholder="e.g. 250"
                      value={profileForm.consultation_fee_aed}
                      onChange={(e) => setProfileForm((p) => ({ ...p, consultation_fee_aed: e.target.value }))}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium text-slate-700">Availability</label>
                    <select
                      value={profileForm.availability}
                      onChange={(e) => setProfileForm((p) => ({ ...p, availability: e.target.value }))}
                      className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                    >
                      <option value="">Select availability</option>
                      <option value="full_time">Full-time</option>
                      <option value="part_time">Part-time</option>
                      <option value="on_call">On-call</option>
                      <option value="weekdays_only">Weekdays only</option>
                    </select>
                  </div>
                  <div className="space-y-1.5 md:col-span-2">
                    <label className="text-sm font-medium text-slate-700">Languages spoken (comma-separated)</label>
                    <Input
                      placeholder="e.g. English, Arabic, Hindi"
                      value={profileForm.languages}
                      onChange={(e) => setProfileForm((p) => ({ ...p, languages: e.target.value }))}
                    />
                  </div>
                  <div className="space-y-1.5 md:col-span-2">
                    <label className="text-sm font-medium text-slate-700">Professional Bio</label>
                    <Textarea
                      placeholder="Brief overview of your experience and specialisations…"
                      rows={4}
                      value={profileForm.bio}
                      onChange={(e) => setProfileForm((p) => ({ ...p, bio: e.target.value }))}
                    />
                  </div>
                </div>

                <div className="flex items-center gap-3 pt-2">
                  <Button
                    onClick={handleSaveProfile}
                    disabled={isSavingProfile}
                    className="bg-blue-600 hover:bg-blue-700"
                  >
                    {isSavingProfile ? (
                      <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Saving…</>
                    ) : (
                      <><Save className="w-4 h-4 mr-2" />Save Profile</>
                    )}
                  </Button>
                  {profileSaved && (
                    <span className="text-sm text-emerald-600 flex items-center gap-1">
                      <CheckCircle className="w-4 h-4" /> Saved
                    </span>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      {/* Update Case Modal */}
      {updateCase && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <Card className="w-full max-w-lg">
            <CardHeader>
              <CardTitle>Update case</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="p-4 bg-gray-50 rounded-lg">
                <h4 className="font-medium">{updateCase.title}</h4>
                <p className="text-sm text-gray-600 mt-1">
                  Patient: {updateCase.profiles?.full_name || "Anonymous"}
                </p>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium flex items-center justify-between">
                  Progress
                  <span className="font-mono text-blue-700">
                    {updateProgress}%
                  </span>
                </label>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={updateProgress}
                  onChange={(e) => setUpdateProgress(Number(e.target.value))}
                  className="w-full"
                  disabled={closeCase}
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Next step</label>
                <Input
                  placeholder="e.g. Schedule MRI for next week"
                  value={updateNextStep}
                  onChange={(e) => setUpdateNextStep(e.target.value)}
                  disabled={closeCase}
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">
                  Message to patient (optional)
                </label>
                <Textarea
                  placeholder="Share progress, next steps, or instructions…"
                  value={updateNote}
                  onChange={(e) => setUpdateNote(e.target.value)}
                  rows={3}
                />
              </div>

              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={closeCase}
                  onChange={(e) => setCloseCase(e.target.checked)}
                  className="rounded"
                />
                Mark this case as completed
              </label>

              <div className="flex gap-3 pt-2">
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={() => setUpdateCase(null)}
                  disabled={isUpdating}
                >
                  Cancel
                </Button>
                <Button
                  className="flex-1 bg-blue-600 hover:bg-blue-700"
                  onClick={handleSaveUpdate}
                  disabled={isUpdating}
                >
                  {isUpdating ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Saving…
                    </>
                  ) : closeCase ? (
                    "Close case"
                  ) : (
                    "Save update"
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Message Patient Modal */}
      {messageCase && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <Card className="w-full max-w-lg">
            <CardHeader>
              <CardTitle>Message patient</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="p-4 bg-gray-50 rounded-lg">
                <h4 className="font-medium">{messageCase.title}</h4>
                <p className="text-sm text-gray-600 mt-1">
                  To: {messageCase.profiles?.full_name || "Patient"}
                </p>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Subject</label>
                <Input
                  value={messageSubject}
                  onChange={(e) => setMessageSubject(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Message</label>
                <Textarea
                  placeholder="Type your message here…"
                  value={messageContent}
                  onChange={(e) => setMessageContent(e.target.value)}
                  rows={5}
                />
              </div>

              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={messageUrgent}
                  onChange={(e) => setMessageUrgent(e.target.checked)}
                  className="rounded"
                />
                Mark as urgent
              </label>

              <div className="flex gap-3 pt-2">
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={() => setMessageCase(null)}
                  disabled={isSending}
                >
                  Cancel
                </Button>
                <Button
                  className="flex-1 bg-blue-600 hover:bg-blue-700"
                  onClick={handleSendMessage}
                  disabled={isSending || !messageContent.trim()}
                >
                  {isSending ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Sending…
                    </>
                  ) : (
                    "Send message"
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

    </div>
  );
}
