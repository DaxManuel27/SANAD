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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  ClipboardList,
  Clock,
  CheckCircle,
  AlertTriangle,
  LogOut,
  User as UserIcon,
  Phone,
  Loader2,
  Activity,
  Send,
  MessageSquare,
  CalendarPlus,
} from "lucide-react";
import Link from "next/link";

const SLA_HOURS: Record<string, { nurse: number; cm: number; recommendation: number }> = {
  emergency: { nurse: 4, cm: 12, recommendation: 24 },
  high: { nurse: 8, cm: 24, recommendation: 48 },
  medium: { nurse: 24, cm: 48, recommendation: 120 },
  low: { nurse: 24, cm: 72, recommendation: 168 },
  preventive: { nurse: 48, cm: 96, recommendation: 240 },
};

function getSlaStatus(assignedAt: string | null, targetHours: number) {
  if (!assignedAt) return null;
  const elapsed = (Date.now() - new Date(assignedAt).getTime()) / (1000 * 60 * 60);
  const pct = (elapsed / targetHours) * 100;
  const remaining = targetHours - elapsed;
  return { elapsed, remaining, pct: Math.min(pct, 100), overdue: elapsed > targetHours };
}

function SlaBar({ assignedAt, targetHours, label }: { assignedAt: string | null; targetHours: number; label: string }) {
  const s = getSlaStatus(assignedAt, targetHours);
  if (!s) return null;

  const color = s.overdue ? "bg-red-500" : s.pct > 75 ? "bg-amber-500" : "bg-emerald-500";
  const remaining = s.overdue
    ? `${Math.abs(Math.round(s.remaining))}h overdue`
    : s.remaining < 1
    ? `${Math.round(s.remaining * 60)}m left`
    : `${Math.round(s.remaining)}h left`;

  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs text-slate-500">
        <span>{label}</span>
        <span className={s.overdue ? "text-red-600 font-semibold" : ""}>{remaining}</span>
      </div>
      <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
        <div className={`h-full rounded-full transition-all ${color}`} style={{ width: `${s.pct}%` }} />
      </div>
    </div>
  );
}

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

interface CaseManagerPortalProps {
  user: User;
  profile: any;
  cases: any[];
  slaEvents: any[];
}

export default function CaseManagerPortal({ user, profile, cases, slaEvents }: CaseManagerPortalProps) {
  const router = useRouter();
  const t = useTranslations("caseManager");
  const [activeTab, setActiveTab] = useState("overview");
  const [logCase, setLogCase] = useState<any>(null);
  const [logType, setLogType] = useState<string>("cm_responded");
  const [logNote, setLogNote] = useState("");
  const [isLogging, setIsLogging] = useState(false);

  // Schedule Call state
  const [scheduleCase, setScheduleCase] = useState<any>(null);
  const [callDate, setCallDate] = useState("");
  const [callTime, setCallTime] = useState("");
  const [callType, setCallType] = useState("call");
  const [callNotes, setCallNotes] = useState("");
  const [isScheduling, setIsScheduling] = useState(false);

  const handleScheduleCall = async () => {
    if (!scheduleCase || !callDate || !callTime) return;
    setIsScheduling(true);
    const supabase = createClient();
    try {
      await supabase.from("follow_ups").insert({
        case_id: scheduleCase.id,
        scheduled_at: new Date(`${callDate}T${callTime}`).toISOString(),
        type: callType,
        notes: callNotes.trim() || null,
        status: "pending",
        created_by: user.id,
      });
      await supabase.from("case_sla_events").insert({
        case_id: scheduleCase.id,
        event_type: "call_scheduled",
        actor_id: user.id,
        notes: `Call scheduled for ${callDate} at ${callTime}${callNotes ? ". " + callNotes : ""}`,
      });
      await postMessage({
        user_id: scheduleCase.user_id,
        from_name: cmName,
        from_user_id: user.id,
        subject: "Your call has been scheduled",
        content: `Your case manager has scheduled a call on ${callDate} at ${callTime}. ${callNotes || ""}`.trim(),
        is_urgent: false,
        related_case_id: scheduleCase.id,
      });
      setScheduleCase(null);
      setCallDate("");
      setCallTime("");
      setCallType("call");
      setCallNotes("");
      router.refresh();
    } catch (err) {
      console.error(err);
    } finally {
      setIsScheduling(false);
    }
  };

  const cmName = profile?.full_name || user.email || "Case Manager";

  const slaEventsByCase = slaEvents.reduce((acc: Record<string, any[]>, e: any) => {
    if (!acc[e.case_id]) acc[e.case_id] = [];
    acc[e.case_id].push(e);
    return acc;
  }, {});

  const overdueCount = cases.filter((c) => {
    const sla = getSlaStatus(c.cm_assigned_at, SLA_HOURS[c.urgency_level || "medium"].cm);
    return sla?.overdue && c.status !== "completed" && c.status !== "cancelled";
  }).length;

  const activeCases = cases.filter((c) => c.status === "active");
  const completedCases = cases.filter((c) => c.status === "completed");

  const handleLogEvent = async () => {
    if (!logCase) return;
    setIsLogging(true);
    const supabase = createClient();
    try {
      await supabase.from("case_sla_events").insert({
        case_id: logCase.id,
        event_type: logType,
        actor_id: user.id,
        notes: logNote.trim() || null,
      });
      await supabase.from("activity_log").insert({
        user_id: logCase.user_id,
        activity_type: "case_updated",
        title: `SLA milestone: ${logType.replace(/_/g, " ")}`,
        description: logNote || `Case manager logged: ${logType.replace(/_/g, " ")}`,
        related_case_id: logCase.id,
      });
      setLogCase(null);
      setLogNote("");
      setLogType("cm_responded");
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
            <div className="w-9 h-9 rounded-full bg-indigo-600 flex items-center justify-center">
              <ClipboardList className="w-5 h-5 text-white" />
            </div>
            <div className="leading-tight">
              <div className="font-bold text-slate-900 text-sm">Case Manager</div>
              <div className="text-xs text-slate-500">{cmName}</div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/admin/cases">
              <Button variant="outline" size="sm">Admin Cases</Button>
            </Link>
            <Button variant="ghost" size="sm" onClick={handleSignOut}>
              <LogOut className="w-4 h-4 mr-1" />
              Sign out
            </Button>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card>
            <CardContent className="p-5">
              <p className="text-sm text-slate-500">My Cases</p>
              <p className="text-3xl font-bold text-indigo-600">{cases.length}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5">
              <p className="text-sm text-slate-500">Active</p>
              <p className="text-3xl font-bold text-emerald-600">{activeCases.length}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5">
              <p className="text-sm text-slate-500">Overdue SLAs</p>
              <p className={`text-3xl font-bold ${overdueCount > 0 ? "text-red-600" : "text-slate-400"}`}>
                {overdueCount}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-5">
              <p className="text-sm text-slate-500">Completed</p>
              <p className="text-3xl font-bold text-slate-600">{completedCases.length}</p>
            </CardContent>
          </Card>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList>
            <TabsTrigger value="overview">{t("tabs.allCases")}</TabsTrigger>
            <TabsTrigger value="overdue">
              {t("tabs.overdue")} {overdueCount > 0 && <span className="ml-1 bg-red-500 text-white text-[10px] rounded-full px-1.5">{overdueCount}</span>}
            </TabsTrigger>
            <TabsTrigger value="abnormal">{t("tabs.abnormalLabs")}</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-4 mt-4">
            {cases.length === 0 ? (
              <Card>
                <CardContent className="p-16 text-center">
                  <ClipboardList className="w-12 h-12 mx-auto mb-4 text-slate-300" />
                  <p className="text-slate-500">No cases assigned yet</p>
                  <p className="text-sm text-slate-400 mt-1">Admin will assign cases to you from the case review panel</p>
                </CardContent>
              </Card>
            ) : (
              cases.map((c) => <CaseCard key={c.id} caseData={c} events={slaEventsByCase[c.id] || []} onLog={() => setLogCase(c)} onScheduleCall={() => setScheduleCase(c)} />)
            )}
          </TabsContent>

          <TabsContent value="overdue" className="space-y-4 mt-4">
            {(() => {
              const overdueCases = cases.filter((c) => {
                const sla = getSlaStatus(c.cm_assigned_at, SLA_HOURS[c.urgency_level || "medium"].cm);
                return sla?.overdue && c.status !== "completed" && c.status !== "cancelled";
              });
              return overdueCases.length === 0 ? (
                <Card>
                  <CardContent className="p-16 text-center">
                    <CheckCircle className="w-12 h-12 mx-auto mb-4 text-emerald-400" />
                    <p className="text-slate-500">No overdue SLAs</p>
                  </CardContent>
                </Card>
              ) : (
                overdueCases.map((c) => <CaseCard key={c.id} caseData={c} events={slaEventsByCase[c.id] || []} onLog={() => setLogCase(c)} onScheduleCall={() => setScheduleCase(c)} />)
              );
            })()}
          </TabsContent>

          <TabsContent value="abnormal" className="space-y-4 mt-4">
            <p className="text-sm text-slate-500">Cases with abnormal lab results requiring follow-up.</p>
            {cases.filter((c) => (slaEventsByCase[c.id] || []).some((e: any) => e.event_type === "abnormal_lab_flagged")).length === 0 ? (
              <Card>
                <CardContent className="p-16 text-center">
                  <AlertTriangle className="w-12 h-12 mx-auto mb-4 text-slate-300" />
                  <p className="text-slate-500">No abnormal lab alerts</p>
                </CardContent>
              </Card>
            ) : (
              cases
                .filter((c) => (slaEventsByCase[c.id] || []).some((e: any) => e.event_type === "abnormal_lab_flagged"))
                .map((c) => (
                  <Card key={c.id} className="border-red-200">
                    <CardContent className="p-5">
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <div className="flex items-center gap-2 mb-1">
                            <h3 className="font-semibold text-slate-900">{c.title}</h3>
                            <span className="text-xs font-bold bg-red-100 text-red-700 px-2 py-0.5 rounded-full">Abnormal Lab</span>
                          </div>
                          <p className="text-sm text-slate-500">{c.profiles?.full_name || "Patient"}</p>
                          {(slaEventsByCase[c.id] || [])
                            .filter((e: any) => e.event_type === "abnormal_lab_flagged")
                            .map((e: any) => (
                              <p key={e.id} className="text-xs text-slate-400 mt-1">{e.notes} — {new Date(e.created_at).toLocaleDateString()}</p>
                            ))}
                        </div>
                        <Button size="sm" variant="outline" className="border-red-200 text-red-700" onClick={() => setScheduleCase(c)}>
                          Schedule Follow-up Call
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))
            )}
          </TabsContent>
        </Tabs>
      </div>

      {/* Schedule Call Modal */}
      {scheduleCase && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <Card className="w-full max-w-md">
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <CalendarPlus className="w-4 h-4 text-indigo-600" />
                Schedule Call
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="p-3 bg-slate-50 rounded-lg text-sm">
                <p className="font-medium text-slate-800">{scheduleCase.title}</p>
                <p className="text-slate-500">{scheduleCase.profiles?.full_name || "Patient"}</p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-sm font-medium text-slate-700">Date</label>
                  <input
                    type="date"
                    value={callDate}
                    min={new Date().toISOString().split("T")[0]}
                    onChange={(e) => setCallDate(e.target.value)}
                    className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-medium text-slate-700">Time</label>
                  <input
                    type="time"
                    value={callTime}
                    onChange={(e) => setCallTime(e.target.value)}
                    className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-slate-700">Type</label>
                <select
                  value={callType}
                  onChange={(e) => setCallType(e.target.value)}
                  className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  <option value="call">Call</option>
                  <option value="email">Email</option>
                  <option value="message">Message</option>
                  <option value="satisfaction_check">Satisfaction check</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-slate-700">Notes (optional)</label>
                <Textarea
                  placeholder="Agenda or topics to cover…"
                  value={callNotes}
                  onChange={(e) => setCallNotes(e.target.value)}
                  rows={3}
                />
              </div>
              <div className="flex gap-3">
                <Button variant="outline" className="flex-1" onClick={() => setScheduleCase(null)} disabled={isScheduling}>
                  Cancel
                </Button>
                <Button
                  className="flex-1 bg-indigo-600 hover:bg-indigo-700"
                  onClick={handleScheduleCall}
                  disabled={isScheduling || !callDate || !callTime}
                >
                  {isScheduling ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Send className="w-4 h-4 mr-2" />}
                  Schedule Call
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Log SLA Event Modal */}
      {logCase && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <Card className="w-full max-w-md">
            <CardHeader>
              <CardTitle className="text-base">Log SLA Event</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="p-3 bg-slate-50 rounded-lg text-sm">
                <p className="font-medium text-slate-800">{logCase.title}</p>
                <p className="text-slate-500">{logCase.profiles?.full_name || "Patient"}</p>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">Event type</label>
                <Select value={logType} onValueChange={setLogType}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="cm_responded">CM Responded</SelectItem>
                    <SelectItem value="recommendation_sent">Recommendation Sent</SelectItem>
                    <SelectItem value="note">General Note</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">Notes (optional)</label>
                <Textarea
                  placeholder="Add context or details…"
                  value={logNote}
                  onChange={(e) => setLogNote(e.target.value)}
                  rows={3}
                />
              </div>

              <div className="flex gap-3">
                <Button variant="outline" className="flex-1" onClick={() => setLogCase(null)} disabled={isLogging}>
                  Cancel
                </Button>
                <Button className="flex-1 bg-indigo-600 hover:bg-indigo-700" onClick={handleLogEvent} disabled={isLogging}>
                  {isLogging ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Send className="w-4 h-4 mr-2" />}
                  Log event
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}

function CaseCard({ caseData: c, events, onLog, onScheduleCall }: { caseData: any; events: any[]; onLog: () => void; onScheduleCall?: () => void }) {
  const urgency = c.urgency_level || "medium";
  const slas = SLA_HOURS[urgency] || SLA_HOURS.medium;
  const lastEvent = events[0];

  return (
    <Card className="hover:shadow-sm transition-shadow">
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 min-w-0 space-y-3">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-semibold text-slate-900 truncate">{c.title}</h3>
              <Badge className={STATUS_COLORS[c.status] || "bg-gray-100 text-gray-800"}>
                {STATUS_LABELS[c.status] || c.status}
              </Badge>
              <Badge className="bg-slate-100 text-slate-700 capitalize">{urgency}</Badge>
              {c.referral_network && (
                <Badge
                  className={
                    c.referral_network === "international"
                      ? "bg-indigo-100 text-indigo-700"
                      : "bg-emerald-50 text-emerald-700"
                  }
                >
                  {c.referral_network === "international"
                    ? "International network"
                    : "Local network"}
                </Badge>
              )}
            </div>

            <div className="flex items-center gap-4 text-sm text-slate-600">
              <span className="flex items-center gap-1">
                <UserIcon className="w-3.5 h-3.5" />
                {c.profiles?.full_name || "Patient"}
              </span>
              {c.profiles?.phone && (
                <span className="flex items-center gap-1">
                  <Phone className="w-3.5 h-3.5" />
                  {c.profiles.phone}
                </span>
              )}
              {c.cm_assigned_at && (
                <span className="flex items-center gap-1 text-xs text-slate-400">
                  <Clock className="w-3.5 h-3.5" />
                  Assigned {new Date(c.cm_assigned_at).toLocaleDateString()}
                </span>
              )}
            </div>

            {/* SLA Bars */}
            {c.cm_assigned_at && c.status !== "completed" && c.status !== "cancelled" && (
              <div className="space-y-2 pt-1">
                <SlaBar assignedAt={c.cm_assigned_at} targetHours={slas.cm} label="CM Response SLA" />
                <SlaBar assignedAt={c.cm_assigned_at} targetHours={slas.recommendation} label="Recommendation SLA" />
              </div>
            )}

            {/* Last event */}
            {lastEvent && (
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <Activity className="w-3.5 h-3.5" />
                Last: {lastEvent.event_type.replace(/_/g, " ")} ·{" "}
                {new Date(lastEvent.created_at).toLocaleDateString()}
                {lastEvent.notes && ` — ${lastEvent.notes.slice(0, 60)}${lastEvent.notes.length > 60 ? "…" : ""}`}
              </div>
            )}
          </div>

          <div className="flex flex-col gap-2 flex-shrink-0">
            {onScheduleCall && (
              <Button size="sm" variant="outline" onClick={onScheduleCall}>
                <CalendarPlus className="w-3.5 h-3.5 mr-1" />
                Schedule Call
              </Button>
            )}
            <Button size="sm" className="bg-indigo-600 hover:bg-indigo-700" onClick={onLog}>
              <MessageSquare className="w-3.5 h-3.5 mr-1" />
              Log event
            </Button>
            <Link href={`/admin/cases/${c.id}`}>
              <Button size="sm" variant="outline" className="w-full">
                Review
              </Button>
            </Link>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
