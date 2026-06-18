"use client";

import { useState } from "react";
import { User } from "@supabase/supabase-js";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import CaseCreation from "./CaseCreation";
import CaseChat from "./CaseChat";
import {
  Calendar,
  Clock,
  FileText,
  Heart,
  MessageSquare,
  Plus,
  Settings,
  User as UserIcon,
  AlertCircle,
  CheckCircle,
  XCircle,
  Activity,
  LogOut,
  Pill,
  TestTube2,
  ExternalLink,
  Upload,
  FolderOpen,
} from "lucide-react";
import { createClient } from "@/libs/supabase/client";
import { fileHref } from "@/libs/fileUrl";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";

interface PatientDashboardProps {
  user?: User;
  profile?: any;
  cases?: any[];
  messages?: any[];
  activities?: any[];
  prescriptions?: any[];
  labSchedules?: any[];
  documents?: any[];
  hasAccess?: boolean;
}

const getStatusColor = (status: string) => {
  switch (status) {
    case 'active': return 'bg-blue-100 text-blue-800';
    case 'completed': return 'bg-green-100 text-green-800';
    case 'pending': return 'bg-yellow-100 text-yellow-800';
    case 'under_review': return 'bg-blue-100 text-blue-800';
    case 'external_review': return 'bg-purple-100 text-purple-800';
    case 'cancelled': return 'bg-red-100 text-red-800';
    case 'confirmed': return 'bg-green-100 text-green-800';
    default: return 'bg-gray-100 text-gray-800';
  }
};

const getUrgencyColor = (urgency: string) => {
  switch (urgency) {
    case 'high': 
    case 'emergency': return 'text-red-600';
    case 'medium': return 'text-yellow-600';
    case 'low': 
    case 'preventive': return 'text-green-600';
    default: return 'text-gray-600';
  }
};

const STATUS_LABELS: Record<string, string> = {
  pending: "Pending",
  under_review: "Under Review",
  external_review: "Specialist Review",
  active: "Active",
  completed: "Completed",
  cancelled: "Cancelled",
};

const getStatusIcon = (status: string) => {
  switch (status) {
    case 'active': return <Activity className="w-4 h-4" />;
    case 'completed': return <CheckCircle className="w-4 h-4" />;
    case 'pending': return <Clock className="w-4 h-4" />;
    case 'under_review': return <Clock className="w-4 h-4" />;
    case 'external_review': return <Clock className="w-4 h-4" />;
    case 'cancelled': return <XCircle className="w-4 h-4" />;
    default: return <FileText className="w-4 h-4" />;
  }
};

const formatDate = (dateString: string) => {
  if (!dateString) return '';
  const date = new Date(dateString);
  return date.toLocaleDateString('en-US', { 
    year: 'numeric', 
    month: 'short', 
    day: 'numeric' 
  });
};


export default function PatientDashboard({
  user,
  profile,
  cases = [],
  messages = [],
  activities = [],
  prescriptions = [],
  labSchedules = [],
  documents = [],
  hasAccess = false,
}: PatientDashboardProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState("overview");
  const [showCaseCreation, setShowCaseCreation] = useState(false);
  const [openMessageId, setOpenMessageId] = useState<string | null>(null);
  const [chatCaseId, setChatCaseId] = useState<string | null>(null);

  // Document upload state
  const [docList, setDocList] = useState<any[]>(documents);
  const [uploading, setUploading] = useState(false);
  const [uploadCaseId, setUploadCaseId] = useState(cases[0]?.id ?? "");
  const [uploadDocType, setUploadDocType] = useState("other");
  const [uploadError, setUploadError] = useState<string | null>(null);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setUploadError(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      if (uploadCaseId) fd.append("case_id", uploadCaseId);
      fd.append("document_type", uploadDocType);
      const res = await fetch("/api/documents/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");
      const caseTitle = cases.find((c) => c.id === uploadCaseId)?.title;
      setDocList((prev) => [
        { ...data, file_name: file.name, document_type: uploadDocType, created_at: new Date().toISOString(), cases: { title: caseTitle } },
        ...prev,
      ]);
    } catch (err: any) {
      setUploadError(err.message);
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const markMessageRead = async (messageId: string) => {
    const supabase = createClient();
    await supabase
      .from("messages")
      .update({ is_read: true })
      .eq("id", messageId);
    router.refresh();
  };

  const markAllMessagesRead = async () => {
    if (!user) return;
    const supabase = createClient();
    await supabase
      .from("messages")
      .update({ is_read: true })
      .eq("user_id", user.id)
      .eq("is_read", false);
    router.refresh();
  };

  const handleSignOut = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  };

  // Calculate stats
  const activeCases = cases.filter(c => c.status === 'active' || c.status === 'pending').length;
  const unreadMessages = messages.filter(m => !m.is_read).length;
  const profileComplete = profile?.profile_complete || 20;

  // Get patient name
  const patientName = profile?.full_name || user?.user_metadata?.full_name || "Patient";
  const patientId = profile?.id?.substring(0, 8).toUpperCase() || "N/A";

  const t = useTranslations("dashboard");

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-6">
            <div className="flex items-center space-x-4">
              <div className="h-12 w-12 rounded-full bg-gradient-to-r from-blue-600 to-cyan-600 flex items-center justify-center">
                <UserIcon className="h-6 w-6 text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-gray-900">{t("welcome", { name: patientName })}</h1>
                <p className="text-sm text-gray-600">{t("patientId")}: PAT-{patientId}</p>
              </div>
            </div>
            <div className="flex items-center space-x-4">
              <Button variant="outline" size="sm" onClick={() => router.push("/settings")}>
                <Settings className="w-4 h-4 mr-2" />
                {t("settings")}
              </Button>
              <Button
                className="bg-blue-600 hover:bg-blue-700"
                onClick={() => setShowCaseCreation(true)}
              >
                <Plus className="w-4 h-4 mr-2" />
                {t("newCase")}
              </Button>
              <Button variant="ghost" size="sm" onClick={handleSignOut}>
                <LogOut className="w-4 h-4 mr-2" />
                {t("signOut")}
              </Button>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Upgrade banner for unsubscribed patients */}
        {!hasAccess && (
          <div className="mb-6 flex items-center justify-between gap-4 rounded-xl border border-amber-200 bg-amber-50 px-5 py-4">
            <div className="flex items-center gap-3">
              <AlertCircle className="h-5 w-5 shrink-0 text-amber-600" />
              <div>
                <p className="font-semibold text-amber-800">{t("subscription.title")}</p>
                <p className="text-sm text-amber-700">{t("subscription.note")}</p>
              </div>
            </div>
            <a
              href="/plans"
              className="shrink-0 rounded-lg bg-amber-600 px-4 py-2 text-sm font-bold text-white hover:bg-amber-700 transition"
            >
              {t("subscription.cta")}
            </a>
          </div>
        )}

        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="grid w-full grid-cols-4 md:grid-cols-7">
            <TabsTrigger value="overview">{t("tabs.overview")}</TabsTrigger>
            <TabsTrigger value="cases">{t("tabs.cases")}</TabsTrigger>
            <TabsTrigger value="messages">{t("tabs.messages")}</TabsTrigger>
            <TabsTrigger value="progress">{t("tabs.progress")}</TabsTrigger>
            <TabsTrigger value="medications">{t("tabs.medications")}</TabsTrigger>
            <TabsTrigger value="lab-tests">{t("tabs.labTests")}</TabsTrigger>
            <TabsTrigger value="documents">{t("tabs.documents")}</TabsTrigger>
          </TabsList>

          {/* Overview Tab */}
          <TabsContent value="overview" className="space-y-6">
            {/* Quick Stats */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-600">{t("overview.activeCases")}</p>
                      <p className="text-3xl font-bold text-blue-600">{activeCases}</p>
                    </div>
                    <FileText className="h-8 w-8 text-blue-600" />
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-600">{t("overview.activeMedications")}</p>
                      <p className="text-3xl font-bold text-green-600">{prescriptions.length}</p>
                    </div>
                    <Heart className="h-8 w-8 text-green-600" />
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-600">{t("overview.unreadMessages")}</p>
                      <p className="text-3xl font-bold text-yellow-600">{unreadMessages}</p>
                    </div>
                    <MessageSquare className="h-8 w-8 text-yellow-600" />
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-600">{t("overview.profileComplete")}</p>
                      <p className="text-3xl font-bold text-purple-600">{profileComplete}%</p>
                    </div>
                    <Heart className="h-8 w-8 text-purple-600" />
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Recent Activity & Upcoming Lab Tests */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center">
                    <Clock className="w-5 h-5 mr-2" />
                    {t("overview.recentActivity")}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {activities.length > 0 ? (
                    activities.map((activity: any) => (
                      <div key={activity.id} className="flex items-start space-x-3">
                        <div className="w-2 h-2 bg-blue-500 rounded-full mt-2"></div>
                        <div className="flex-1">
                          <p className="text-sm font-medium">{activity.title}</p>
                          <p className="text-xs text-gray-500">
                            {activity.description} • {formatDate(activity.created_at)}
                          </p>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="text-center py-8 text-gray-500">
                      <Activity className="w-12 h-12 mx-auto mb-2 opacity-50" />
                      <p>{t("overview.noRecentActivity")}</p>
                      <p className="text-sm">{t("overview.noRecentActivityNote")}</p>
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center">
                    <Calendar className="w-5 h-5 mr-2" />
                    {t("overview.upcomingLabs")}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {labSchedules.length > 0 ? (
                    labSchedules.slice(0, 3).map((lab: any) => (
                      <div key={lab.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                        <div>
                          <p className="text-sm font-medium">{lab.test_type}</p>
                          <p className="text-xs text-gray-500">{lab.cases?.title || ""}</p>
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-medium">{formatDate(lab.due_date)}</p>
                          <p className="text-xs text-gray-500 capitalize">{lab.status}</p>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="text-center py-8 text-gray-500">
                      <Calendar className="w-12 h-12 mx-auto mb-2 opacity-50" />
                      <p>{t("overview.noUpcomingLabs")}</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Cases Tab */}
          <TabsContent value="cases" className="space-y-6">
            <div className="flex justify-between items-center">
              <h2 className="text-2xl font-bold text-gray-900">{t("cases.title")}</h2>
              <Button
                className="bg-blue-600 hover:bg-blue-700"
                onClick={() => setShowCaseCreation(true)}
              >
                <Plus className="w-4 h-4 mr-2" />
                {t("cases.submitNew")}
              </Button>
            </div>

            {cases.length > 0 ? (
              <div className="grid gap-6">
                {cases.map((caseItem: any) => (
                  <Card key={caseItem.id} className="hover:shadow-lg transition-shadow">
                    <CardContent className="p-6">
                      <div className="flex items-start justify-between mb-4">
                        <div className="flex-1">
                          <div className="flex items-center space-x-3 mb-2">
                            <h3 className="text-lg font-semibold text-gray-900">{caseItem.title}</h3>
                            <Badge className={getStatusColor(caseItem.status)}>
                              {getStatusIcon(caseItem.status)}
                              <span className="ml-1">{STATUS_LABELS[caseItem.status] || caseItem.status}</span>
                            </Badge>
                            {caseItem.urgency_level && (
                              <span className={`text-sm font-medium ${getUrgencyColor(caseItem.urgency_level)}`}>
                                {t("cases.priority", { level: caseItem.urgency_level.toUpperCase() })}
                              </span>
                            )}
                          </div>
                          <p className="text-sm text-gray-600 mb-2">
                            <strong>{t("cases.condition")}:</strong> {caseItem.medical_condition || t("cases.notSpecified")} • <strong>{t("cases.caseId")}:</strong> {caseItem.case_number}
                          </p>
                          <p className="text-sm text-gray-600">
                            <strong>{t("cases.submitted")}:</strong> {formatDate(caseItem.submitted_at)} • <strong>{t("cases.lastUpdate")}:</strong> {formatDate(caseItem.last_update)}
                          </p>
                          {caseItem.assigned_doctor_name && (
                            <p className="text-sm text-gray-600">
                              <strong>{t("cases.assignedDoctor")}:</strong> {caseItem.assigned_doctor_name}
                            </p>
                          )}
                        </div>
                        <div className="flex gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setChatCaseId(chatCaseId === caseItem.id ? null : caseItem.id)}
                          >
                            <MessageSquare className="w-3.5 h-3.5 mr-1" />
                            {chatCaseId === caseItem.id ? t("cases.closeChat") : t("cases.chat")}
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => router.push(`/cases/${caseItem.id}`)}
                          >
                            {t("cases.viewDetails")}
                          </Button>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <div className="flex justify-between text-sm">
                          <span>{t("cases.progress")}</span>
                          <span>{caseItem.progress || 10}%</span>
                        </div>
                        <Progress value={caseItem.progress || 10} className="h-2" />
                        <p className="text-sm text-blue-600 font-medium">
                          {t("cases.next")}: {caseItem.next_step || t("cases.awaitingReview")}
                        </p>
                      </div>

                      {chatCaseId === caseItem.id && (
                        <div className="mt-4 border-t pt-4">
                          <CaseChat
                            caseId={caseItem.id}
                            userId={user?.id || ""}
                            userName={profile?.full_name || user?.email || "Patient"}
                          />
                        </div>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : (
              <Card>
                <CardContent className="p-12 text-center">
                  <FileText className="w-16 h-16 mx-auto mb-4 text-gray-300" />
                  <h3 className="text-xl font-semibold text-gray-700 mb-2">{t("cases.noCases")}</h3>
                  <p className="text-gray-500 mb-6">
                    {t("cases.noCasesNote")}
                  </p>
                  <Button
                    className="bg-blue-600 hover:bg-blue-700"
                    onClick={() => setShowCaseCreation(true)}
                  >
                    <Plus className="w-4 h-4 mr-2" />
                    {t("cases.submitFirst")}
                  </Button>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {/* Messages Tab */}
          <TabsContent value="messages" className="space-y-6">
            <div className="flex justify-between items-center">
              <h2 className="text-2xl font-bold text-gray-900">{t("messages.title")}</h2>
              {unreadMessages > 0 && (
                <Button variant="outline" onClick={markAllMessagesRead}>
                  {t("messages.markAllRead")}
                </Button>
              )}
            </div>

            {messages.length > 0 ? (
              <div className="grid gap-4">
                {messages.map((message: any) => {
                  const open = openMessageId === message.id;
                  return (
                    <Card
                      key={message.id}
                      className={`transition-shadow ${
                        !message.is_read ? "ring-2 ring-blue-200" : ""
                      }`}
                    >
                      <CardContent className="p-6">
                        <div className="flex items-start justify-between">
                          <div className="flex items-start space-x-4 flex-1 min-w-0">
                            <div className="h-10 w-10 rounded-full bg-gradient-to-r from-blue-100 to-cyan-100 flex items-center justify-center flex-shrink-0">
                              <MessageSquare className="h-5 w-5 text-blue-600" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center space-x-2 mb-1">
                                <h3
                                  className={`text-sm font-semibold ${
                                    !message.is_read
                                      ? "text-gray-900"
                                      : "text-gray-700"
                                  }`}
                                >
                                  {message.subject}
                                </h3>
                                {message.is_urgent && (
                                  <AlertCircle className="h-4 w-4 text-red-500" />
                                )}
                                {!message.is_read && (
                                  <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                                )}
                              </div>
                              <p className="text-sm text-gray-600 mb-1">
                                {t("messages.from")}: {message.from_name}
                              </p>
                              {open ? (
                                <p className="text-sm text-gray-700 whitespace-pre-wrap mt-2">
                                  {message.content}
                                </p>
                              ) : (
                                <p className="text-sm text-gray-500 line-clamp-2">
                                  {message.preview ||
                                    message.content?.substring(0, 120)}
                                </p>
                              )}
                            </div>
                          </div>
                          <div className="text-right flex-shrink-0 ml-4">
                            <p className="text-sm text-gray-500">
                              {formatDate(message.created_at)}
                            </p>
                            <Button
                              variant="outline"
                              size="sm"
                              className="mt-2"
                              onClick={() => {
                                setOpenMessageId(open ? null : message.id);
                                if (!open && !message.is_read)
                                  markMessageRead(message.id);
                              }}
                            >
                              {open ? t("messages.hide") : t("messages.view")}
                            </Button>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            ) : (
              <Card>
                <CardContent className="p-12 text-center">
                  <MessageSquare className="w-16 h-16 mx-auto mb-4 text-gray-300" />
                  <h3 className="text-xl font-semibold text-gray-700 mb-2">{t("messages.noMessages")}</h3>
                  <p className="text-gray-500">
                    {t("messages.noMessagesNote")}
                  </p>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {/* Progress Tab */}
          <TabsContent value="progress" className="space-y-6">
            <h2 className="text-2xl font-bold text-gray-900">{t("progressTab.title")}</h2>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle>{t("progressTab.profileCompletion")}</CardTitle>
                  <CardDescription>{t("progressTab.profileCompletionNote")}</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="flex justify-between text-sm">
                      <span>{t("progressTab.overallProgress")}</span>
                      <span>{profileComplete}%</span>
                    </div>
                    <Progress value={profileComplete} className="h-3" />
                    <div className="space-y-2 text-sm">
                      <div className="flex items-center justify-between">
                        <span>✓ {t("progressTab.basicInfo")}</span>
                        <span className="text-green-600">{t("progressTab.complete")}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>{profile?.date_of_birth ? '✓' : '⚠'} {t("progressTab.dateOfBirth")}</span>
                        <span className={profile?.date_of_birth ? "text-green-600" : "text-yellow-600"}>
                          {profile?.date_of_birth ? t("progressTab.complete") : t("progressTab.incomplete")}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>{profile?.gender ? '✓' : '⚠'} {t("progressTab.gender")}</span>
                        <span className={profile?.gender ? "text-green-600" : "text-yellow-600"}>
                          {profile?.gender ? t("progressTab.complete") : t("progressTab.incomplete")}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>{profile?.emirate ? '✓' : '⚠'} {t("progressTab.locationDetails")}</span>
                        <span className={profile?.emirate ? "text-green-600" : "text-yellow-600"}>
                          {profile?.emirate ? t("progressTab.complete") : t("progressTab.incomplete")}
                        </span>
                      </div>
                    </div>
                    <Button variant="outline" className="w-full mt-4" onClick={() => router.push("/settings")}>
                      {t("progressTab.completeProfile")}
                    </Button>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>{t("progressTab.treatmentProgress")}</CardTitle>
                  <CardDescription>{t("progressTab.treatmentProgressNote")}</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {cases.length > 0 ? (
                      cases.slice(0, 3).map((caseItem: any) => (
                        <div key={caseItem.id} className="flex items-center space-x-3">
                          {caseItem.status === 'completed' ? (
                            <CheckCircle className="h-5 w-5 text-green-500" />
                          ) : caseItem.status === 'active' ? (
                            <Activity className="h-5 w-5 text-blue-500" />
                          ) : (
                            <Clock className="h-5 w-5 text-yellow-500" />
                          )}
                          <div className="flex-1">
                            <p className="text-sm font-medium">{caseItem.title}</p>
                            <p className="text-xs text-gray-500">
                              {caseItem.status === 'completed'
                                ? t("progressTab.completedOn", { date: formatDate(caseItem.updated_at) })
                                : caseItem.next_step || t("progressTab.inProgress")}
                            </p>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="text-center py-4 text-gray-500">
                        <p>{t("progressTab.noProgress")}</p>
                        <p className="text-sm">{t("progressTab.noProgressNote")}</p>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Medications Tab */}
          <TabsContent value="medications" className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-semibold text-gray-900 flex items-center gap-2">
                <Pill className="w-5 h-5 text-violet-600" />
                Medications
              </h2>
              {prescriptions.length > 0 && (
                <Badge variant="secondary">{prescriptions.length} active</Badge>
              )}
            </div>
            {prescriptions.length === 0 ? (
              <Card>
                <CardContent className="py-12 text-center">
                  <Pill className="w-10 h-10 text-gray-300 mx-auto mb-3" />
                  <p className="text-gray-500">No medications prescribed yet.</p>
                  <p className="text-sm text-gray-400 mt-1">
                    Your SANAD care team will add medications here when needed.
                  </p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {prescriptions.map((rx: any) => {
                  const nextDue = rx.next_due_at ? new Date(rx.next_due_at) : null;
                  const daysLeft = nextDue
                    ? Math.ceil((nextDue.getTime() - Date.now()) / 86400000)
                    : null;
                  const urgencyBg =
                    daysLeft == null
                      ? "bg-white"
                      : daysLeft <= 0
                      ? "bg-red-50 border-red-200"
                      : daysLeft <= 3
                      ? "bg-amber-50 border-amber-200"
                      : "bg-green-50 border-green-100";
                  return (
                    <Card key={rx.id} className={`border ${urgencyBg}`}>
                      <CardContent className="p-5">
                        <div className="flex items-start justify-between mb-3">
                          <div>
                            <h3 className="font-semibold text-gray-900">{rx.medication}</h3>
                            <p className="text-sm text-gray-500">{rx.dosage}</p>
                            {rx.instructions && (
                              <p className="text-xs text-gray-400 mt-1">{rx.instructions}</p>
                            )}
                          </div>
                          {rx.cases?.title && (
                            <Badge variant="outline" className="text-xs flex-shrink-0">
                              {rx.cases.title}
                            </Badge>
                          )}
                        </div>
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-gray-500">
                            Refill every {rx.refill_frequency_days} days
                          </span>
                          {nextDue && (
                            <span
                              className={`font-semibold ${
                                daysLeft != null && daysLeft <= 0
                                  ? "text-red-600"
                                  : daysLeft != null && daysLeft <= 3
                                  ? "text-amber-600"
                                  : "text-green-600"
                              }`}
                            >
                              {daysLeft != null && daysLeft <= 0
                                ? "Refill overdue"
                                : daysLeft === 0
                                ? "Due today"
                                : daysLeft === 1
                                ? "Due tomorrow"
                                : `Refill in ${daysLeft} days`}
                            </span>
                          )}
                        </div>
                        {rx.last_dispensed_at && (
                          <p className="text-xs text-gray-400 mt-1">
                            Last dispensed: {new Date(rx.last_dispensed_at).toLocaleDateString()}
                          </p>
                        )}
                        {(() => {
                          const deliveries: any[] = rx.prescription_deliveries || [];
                          const latest = deliveries.sort((a: any, b: any) =>
                            new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
                          )[0];
                          if (!latest) return null;
                          const map: Record<string, { label: string; cls: string }> = {
                            pending: { label: "Delivery pending", cls: "bg-amber-50 text-amber-700" },
                            dispatched: { label: "Out for delivery", cls: "bg-blue-50 text-blue-700" },
                            delivered: { label: "Delivered", cls: "bg-emerald-50 text-emerald-700" },
                            failed: { label: "Delivery failed", cls: "bg-red-50 text-red-700" },
                          };
                          const d = map[latest.status] || map.pending;
                          return (
                            <div className={`mt-2 text-xs font-medium px-2 py-1 rounded inline-flex items-center gap-1 ${d.cls}`}>
                              <span className="w-1.5 h-1.5 rounded-full bg-current opacity-70" />
                              {d.label}
                              {latest.delivery_date && ` · ${new Date(latest.delivery_date).toLocaleDateString()}`}
                            </div>
                          );
                        })()}
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </TabsContent>

          {/* Lab Tests Tab */}
          <TabsContent value="lab-tests" className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-semibold text-gray-900 flex items-center gap-2">
                <TestTube2 className="w-5 h-5 text-cyan-600" />
                Lab Tests
              </h2>
              {labSchedules.filter((l: any) => l.status === "pending").length > 0 && (
                <Badge className="bg-cyan-100 text-cyan-800">
                  {labSchedules.filter((l: any) => l.status === "pending").length} upcoming
                </Badge>
              )}
            </div>
            {labSchedules.length === 0 ? (
              <Card>
                <CardContent className="py-12 text-center">
                  <TestTube2 className="w-10 h-10 text-gray-300 mx-auto mb-3" />
                  <p className="text-gray-500">No lab tests scheduled yet.</p>
                  <p className="text-sm text-gray-400 mt-1">
                    Your SANAD care team will schedule tests here when needed.
                  </p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {labSchedules.map((lab: any) => {
                  const dueDate = new Date(lab.due_date);
                  const isPast = dueDate < new Date();
                  const daysUntil = Math.ceil(
                    (dueDate.getTime() - new Date().setHours(0, 0, 0, 0)) / 86400000
                  );
                  const statusBg =
                    lab.status === "completed"
                      ? "bg-green-50 border-green-200"
                      : lab.status === "overdue" || (isPast && lab.status !== "completed")
                      ? "bg-red-50 border-red-200"
                      : daysUntil <= 3
                      ? "bg-amber-50 border-amber-200"
                      : "bg-white";
                  return (
                    <Card key={lab.id} className={`border ${statusBg}`}>
                      <CardContent className="p-5">
                        <div className="flex items-start justify-between mb-3">
                          <div>
                            <h3 className="font-semibold text-gray-900">{lab.test_type}</h3>
                            {lab.notes && (
                              <p className="text-xs text-gray-500 mt-1">{lab.notes}</p>
                            )}
                          </div>
                          <Badge
                            className={
                              lab.status === "completed"
                                ? "bg-green-100 text-green-800"
                                : lab.status === "overdue"
                                ? "bg-red-100 text-red-800"
                                : "bg-cyan-100 text-cyan-800"
                            }
                          >
                            {lab.status}
                          </Badge>
                        </div>
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-gray-500">
                            Due: {new Date(lab.due_date).toLocaleDateString()}
                          </span>
                          {lab.status !== "completed" && (
                            <span
                              className={`font-semibold ${
                                isPast ? "text-red-600" : daysUntil <= 3 ? "text-amber-600" : "text-cyan-700"
                              }`}
                            >
                              {isPast
                                ? "Overdue"
                                : daysUntil === 0
                                ? "Due today"
                                : daysUntil === 1
                                ? "Due tomorrow"
                                : `In ${daysUntil} days`}
                            </span>
                          )}
                        </div>
                        {lab.results_url && (
                          <a
                            href={lab.results_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-2 flex items-center gap-1 text-xs text-blue-600 hover:underline"
                          >
                            <ExternalLink className="w-3 h-3" />
                            View Results
                          </a>
                        )}
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </TabsContent>

          {/* Documents Tab */}
          <TabsContent value="documents" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FolderOpen className="w-5 h-5" />
                  {t("documents.title")}
                </CardTitle>
                <CardDescription>{t("documents.description")}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Upload form */}
                <div className="rounded-xl border border-dashed border-gray-300 bg-gray-50 p-6 space-y-4">
                  <p className="text-sm font-semibold text-gray-700">{t("documents.upload")}</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">{t("documents.relatedCase")}</label>
                      <select
                        value={uploadCaseId}
                        onChange={(e) => setUploadCaseId(e.target.value)}
                        className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                      >
                        <option value="">{t("documents.noSpecificCase")}</option>
                        {cases.map((c) => (
                          <option key={c.id} value={c.id}>{c.title}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">{t("documents.documentType")}</label>
                      <select
                        value={uploadDocType}
                        onChange={(e) => setUploadDocType(e.target.value)}
                        className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                      >
                        <option value="lab-results">{t("documents.types.labResults")}</option>
                        <option value="imaging">{t("documents.types.imaging")}</option>
                        <option value="prescriptions">{t("documents.types.prescriptions")}</option>
                        <option value="other">{t("documents.types.other")}</option>
                      </select>
                    </div>
                  </div>
                  <label className="block">
                    <span className="sr-only">Choose file</span>
                    <div className="flex items-center gap-3">
                      <label
                        htmlFor="doc-upload"
                        className={`cursor-pointer inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
                          uploading
                            ? "bg-gray-200 text-gray-400 cursor-not-allowed"
                            : "bg-blue-600 hover:bg-blue-700 text-white"
                        }`}
                      >
                        <Upload className="w-4 h-4" />
                        {uploading ? t("documents.uploading") : t("documents.chooseFile")}
                      </label>
                      <input
                        id="doc-upload"
                        type="file"
                        className="hidden"
                        accept=".pdf,.jpg,.jpeg,.png,.webp,.heic"
                        disabled={uploading}
                        onChange={handleUpload}
                      />
                      <span className="text-xs text-gray-500">{t("documents.fileHint")}</span>
                    </div>
                  </label>
                  {uploadError && (
                    <p className="text-sm text-red-600 flex items-center gap-1">
                      <AlertCircle className="w-4 h-4" /> {uploadError}
                    </p>
                  )}
                </div>

                {/* Document list */}
                {docList.length === 0 ? (
                  <div className="text-center py-8 text-gray-400">
                    <FolderOpen className="w-10 h-10 mx-auto mb-2 opacity-40" />
                    <p className="text-sm">{t("documents.empty")}</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {docList.map((doc, i) => (
                      <div key={doc.id ?? i} className="flex items-center justify-between gap-4 rounded-xl border border-gray-200 bg-white px-4 py-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <FileText className="w-5 h-5 text-blue-500 shrink-0" />
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-gray-900 truncate">{doc.file_name}</p>
                            <p className="text-xs text-gray-500">
                              {doc.document_type?.replace(/-/g, " ")}
                              {doc.cases?.title ? ` · ${doc.cases.title}` : ""}
                              {" · "}
                              {new Date(doc.created_at).toLocaleDateString()}
                            </p>
                          </div>
                        </div>
                        <a
                          href={fileHref("documents", doc.file_url)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="shrink-0 flex items-center gap-1 text-xs text-blue-600 hover:underline font-medium"
                        >
                          <ExternalLink className="w-3 h-3" />
                          {t("documents.view")}
                        </a>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      {/* Case Creation Modal */}
      {showCaseCreation && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto animate-in fade-in zoom-in-95 duration-200">
            <div className="sticky top-0 bg-white border-b px-6 py-4 flex justify-between items-center rounded-t-2xl">
              <h2 className="text-xl font-semibold text-gray-900">{t("newCaseModal")}</h2>
              <button 
                onClick={() => setShowCaseCreation(false)}
                className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center transition-colors"
              >
                <span className="text-gray-500 text-lg">×</span>
              </button>
            </div>
            <div className="p-6">
              <CaseCreation onSuccess={() => {
                setShowCaseCreation(false);
                router.refresh();
              }} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
