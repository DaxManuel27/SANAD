"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { User } from "@supabase/supabase-js";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Building2,
  Users,
  FileText,
  DollarSign,
  LogOut,
  Loader2,
  User as UserIcon,
  Phone,
  Mail,
  Calendar,
  CheckCircle,
  XCircle,
  Clock,
  PlusCircle,
  ExternalLink,
  Activity,
  BadgeCheck,
} from "lucide-react";
import Link from "next/link";
import { createClient } from "@/libs/supabase/client";
import { useTranslations } from "next-intl";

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

const AGREEMENT_STATUS_COLORS: Record<string, string> = {
  active: "bg-emerald-100 text-emerald-700",
  suspended: "bg-amber-100 text-amber-700",
  expired: "bg-slate-100 text-slate-600",
};

const formatDate = (d: string | null) =>
  d ? new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "—";

interface InsurancePortalProps {
  user: User;
  profile: any;
  agreements: any[];
  cases: any[];
}

export default function InsurancePortal({ user, profile, agreements, cases }: InsurancePortalProps) {
  const router = useRouter();
  const t = useTranslations("insurance");
  const [activeTab, setActiveTab] = useState("dashboard");

  // Link member modal state
  const [showLinkModal, setShowLinkModal] = useState(false);
  const [linkEmail, setLinkEmail] = useState("");
  const [linkFullName, setLinkFullName] = useState("");
  const [linkPhone, setLinkPhone] = useState("");
  const [linkPolicyNumber, setLinkPolicyNumber] = useState("");
  const [linkAnnualFee, setLinkAnnualFee] = useState("");
  const [linkStartDate, setLinkStartDate] = useState("");
  const [linkEndDate, setLinkEndDate] = useState("");
  const [isLinking, setIsLinking] = useState(false);
  const [linkError, setLinkError] = useState("");

  const companyName = profile?.full_name || user.email || "Insurance Company";

  // Platform contract (from contracts table)
  const [platformContract, setPlatformContract] = useState<any>(null);
  useEffect(() => {
    const supabase = createClient();
    supabase
      .from("contracts")
      .select("id, fee_percentage, start_date, end_date, status, notes, created_at")
      .eq("party_id", user.id)
      .eq("party_type", "insurance_company")
      .eq("status", "active")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle()
      .then(({ data }) => setPlatformContract(data));
  }, [user.id]);

  const activeAgreements = agreements.filter((a) => a.status === "active");
  const activeCases = cases.filter((c) => c.status === "active");
  const totalBilled = cases
    .filter((c) => c.status === "completed")
    .reduce((sum: number, c: any) => sum + (c.total_bill_amount || 0), 0);

  const handleLinkMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkEmail.trim()) return;
    setIsLinking(true);
    setLinkError("");
    try {
      const res = await fetch("/api/insurance/link-member", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: linkEmail,
          fullName: linkFullName,
          phone: linkPhone,
          policyNumber: linkPolicyNumber,
          annualFeeUsd: linkAnnualFee,
          startDate: linkStartDate || null,
          endDate: linkEndDate || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setLinkError(data.error || "Failed to link member");
        return;
      }
      setShowLinkModal(false);
      resetLinkForm();
      router.refresh();
    } catch {
      setLinkError("Network error — please try again");
    } finally {
      setIsLinking(false);
    }
  };

  const resetLinkForm = () => {
    setLinkEmail("");
    setLinkFullName("");
    setLinkPhone("");
    setLinkPolicyNumber("");
    setLinkAnnualFee("");
    setLinkStartDate("");
    setLinkEndDate("");
    setLinkError("");
  };

  // Insurer decision state
  const [decisionCase, setDecisionCase] = useState<any>(null);
  const [decisionType, setDecisionType] = useState<"approved" | "rejected">("approved");
  const [decisionNotes, setDecisionNotes] = useState("");
  const [isDeciding, setIsDeciding] = useState(false);

  const handleDecision = async () => {
    if (!decisionCase) return;
    setIsDeciding(true);
    try {
      const res = await fetch("/api/insurance/case-decision", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          case_id: decisionCase.id,
          decision: decisionType,
          notes: decisionNotes,
        }),
      });
      if (!res.ok) throw new Error("Decision failed");
      setDecisionCase(null);
      setDecisionNotes("");
      router.refresh();
    } catch (err) {
      console.error(err);
    } finally {
      setIsDeciding(false);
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
            <div className="w-9 h-9 rounded-full bg-sky-600 flex items-center justify-center">
              <Building2 className="w-5 h-5 text-white" />
            </div>
            <div className="leading-tight">
              <div className="font-bold text-slate-900 text-sm">{companyName}</div>
              <div className="text-xs text-slate-500">Insurance Portal</div>
            </div>
          </div>
          <Button variant="ghost" size="sm" onClick={handleSignOut}>
            <LogOut className="w-4 h-4 mr-1" />
            Sign out
          </Button>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="grid w-full grid-cols-5">
            <TabsTrigger value="dashboard">{t("tabs.dashboard")}</TabsTrigger>
            <TabsTrigger value="members">{t("tabs.members")} ({agreements.length})</TabsTrigger>
            <TabsTrigger value="cases">{t("tabs.cases")} ({cases.length})</TabsTrigger>
            <TabsTrigger value="financials">{t("tabs.financials")}</TabsTrigger>
            <TabsTrigger value="agreement">{t("tabs.agreement")}</TabsTrigger>
          </TabsList>

          {/* ── Dashboard ── */}
          <TabsContent value="dashboard" className="space-y-6">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <Card>
                <CardContent className="p-5">
                  <p className="text-sm text-slate-500">Total Members</p>
                  <p className="text-3xl font-bold text-sky-600">{agreements.length}</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-5">
                  <p className="text-sm text-slate-500">Active Agreements</p>
                  <p className="text-3xl font-bold text-emerald-600">{activeAgreements.length}</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-5">
                  <p className="text-sm text-slate-500">Active Cases</p>
                  <p className="text-3xl font-bold text-indigo-600">{activeCases.length}</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-5">
                  <p className="text-sm text-slate-500">Total Cases</p>
                  <p className="text-3xl font-bold text-slate-600">{cases.length}</p>
                </CardContent>
              </Card>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Recent Members */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Users className="w-4 h-4 text-sky-500" />
                    Recent Members
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {agreements.length === 0 ? (
                    <div className="text-center py-6">
                      <Users className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                      <p className="text-sm text-slate-400">No members enrolled yet</p>
                      <Button
                        size="sm"
                        className="mt-3 bg-sky-600 hover:bg-sky-700"
                        onClick={() => setShowLinkModal(true)}
                      >
                        <PlusCircle className="w-3.5 h-3.5 mr-1" />
                        Enroll first member
                      </Button>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {agreements.slice(0, 5).map((a: any) => (
                        <div key={a.id} className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50">
                          <div className="flex items-center gap-2">
                            <div className="w-8 h-8 rounded-full bg-sky-100 flex items-center justify-center">
                              <UserIcon className="w-4 h-4 text-sky-600" />
                            </div>
                            <div>
                              <p className="text-sm font-medium text-slate-800">
                                {a.profiles?.full_name || a.profiles?.email || "Member"}
                              </p>
                              {a.policy_number && (
                                <p className="text-xs text-slate-400 font-mono">{a.policy_number}</p>
                              )}
                            </div>
                          </div>
                          <Badge className={AGREEMENT_STATUS_COLORS[a.status] || "bg-gray-100 text-gray-600"}>
                            {a.status}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Active Cases */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Activity className="w-4 h-4 text-indigo-500" />
                    Active Cases
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {activeCases.length === 0 ? (
                    <p className="text-sm text-slate-400 text-center py-6">No active cases at the moment</p>
                  ) : (
                    <div className="space-y-2">
                      {activeCases.slice(0, 5).map((c: any) => (
                        <div key={c.id} className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50">
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium text-slate-800 truncate">{c.title}</p>
                            <p className="text-xs text-slate-500">
                              {c.profiles?.full_name || "Patient"} · {c.medical_condition || "—"}
                            </p>
                          </div>
                          <Link href={`/cases/${c.id}`} className="flex-shrink-0 ml-2">
                            <ExternalLink className="w-3.5 h-3.5 text-slate-400 hover:text-slate-600" />
                          </Link>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* ── Members ── */}
          <TabsContent value="members" className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-slate-900">Enrolled Members</h2>
              <Button className="bg-sky-600 hover:bg-sky-700" onClick={() => setShowLinkModal(true)}>
                <PlusCircle className="w-4 h-4 mr-2" />
                Enroll Member
              </Button>
            </div>

            {agreements.length === 0 ? (
              <Card>
                <CardContent className="p-16 text-center">
                  <Users className="w-12 h-12 mx-auto mb-4 text-slate-300" />
                  <p className="text-slate-500">No members enrolled yet</p>
                  <p className="text-sm text-slate-400 mt-1">Enroll members to link their cases to your insurance agreement</p>
                  <Button className="mt-4 bg-sky-600 hover:bg-sky-700" onClick={() => setShowLinkModal(true)}>
                    <PlusCircle className="w-4 h-4 mr-2" />
                    Enroll First Member
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 border-b border-slate-200">
                    <tr className="text-left text-xs uppercase tracking-wider text-slate-500">
                      <th className="px-4 py-3 font-semibold">Member</th>
                      <th className="px-4 py-3 font-semibold">Policy</th>
                      <th className="px-4 py-3 font-semibold">Annual Fee</th>
                      <th className="px-4 py-3 font-semibold">Agreement Period</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold">Enrolled</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {agreements.map((a: any) => (
                      <tr key={a.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3">
                          <div className="font-medium text-slate-900">
                            {a.profiles?.full_name || "—"}
                          </div>
                          <div className="flex items-center gap-3 text-xs text-slate-500 mt-0.5">
                            {a.profiles?.email && (
                              <span className="flex items-center gap-1">
                                <Mail className="w-3 h-3" />{a.profiles.email}
                              </span>
                            )}
                            {a.profiles?.phone && (
                              <span className="flex items-center gap-1">
                                <Phone className="w-3 h-3" />{a.profiles.phone}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-slate-600">
                          {a.policy_number || "—"}
                        </td>
                        <td className="px-4 py-3 text-slate-700">
                          {a.annual_fee_usd ? `$${a.annual_fee_usd.toLocaleString()}` : "—"}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          <div className="flex items-center gap-1">
                            <Calendar className="w-3 h-3" />
                            {a.start_date ? formatDate(a.start_date) : "—"}
                            {" → "}
                            {a.end_date ? formatDate(a.end_date) : "Ongoing"}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <Badge className={AGREEMENT_STATUS_COLORS[a.status] || "bg-gray-100 text-gray-600"}>
                            {a.status}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-500">
                          {formatDate(a.created_at)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </TabsContent>

          {/* ── Cases ── */}
          <TabsContent value="cases" className="space-y-4">
            <h2 className="text-lg font-semibold text-slate-900">Member Cases</h2>

            {cases.length === 0 ? (
              <Card>
                <CardContent className="p-16 text-center">
                  <FileText className="w-12 h-12 mx-auto mb-4 text-slate-300" />
                  <p className="text-slate-500">No cases linked yet</p>
                  <p className="text-sm text-slate-400 mt-1">
                    Cases submitted by your enrolled members will appear here once linked by SANAD staff
                  </p>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-3">
                {cases.map((c: any) => (
                  <Card key={c.id} className="hover:shadow-sm transition-shadow">
                    <CardContent className="p-5">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1 space-y-2">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="font-semibold text-slate-900">{c.title}</h3>
                            <Badge className={STATUS_COLORS[c.status] || "bg-gray-100 text-gray-800"}>
                              {STATUS_LABELS[c.status] || c.status}
                            </Badge>
                            {c.urgency_level && (
                              <Badge className="bg-slate-100 text-slate-600 capitalize">
                                {c.urgency_level}
                              </Badge>
                            )}
                          </div>
                          <div className="flex flex-wrap gap-4 text-sm text-slate-600">
                            <span className="flex items-center gap-1">
                              <UserIcon className="w-3.5 h-3.5" />
                              {c.profiles?.full_name || "Patient"}
                            </span>
                            {c.medical_condition && (
                              <span className="text-slate-500">{c.medical_condition}</span>
                            )}
                            <span className="flex items-center gap-1 text-xs text-slate-400">
                              <Clock className="w-3.5 h-3.5" />
                              {formatDate(c.created_at)}
                            </span>
                          </div>
                          {c.progress !== null && c.progress !== undefined && (
                            <div className="flex items-center gap-3 pt-1">
                              <div className="flex-1 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                                <div
                                  className="h-full bg-sky-500 rounded-full transition-all"
                                  style={{ width: `${c.progress || 0}%` }}
                                />
                              </div>
                              <span className="text-xs text-slate-500 font-mono w-10">{c.progress || 0}%</span>
                            </div>
                          )}
                        </div>
                        <div className="flex flex-col gap-2">
                          {c.insurer_decision && c.insurer_decision !== "pending" ? (
                            <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${
                              c.insurer_decision === "approved"
                                ? "bg-emerald-100 text-emerald-700"
                                : "bg-red-100 text-red-700"
                            }`}>
                              {c.insurer_decision === "approved" ? "Approved" : "Rejected"}
                            </span>
                          ) : (
                            <>
                              <Button
                                size="sm"
                                className="bg-emerald-600 hover:bg-emerald-700"
                                onClick={() => { setDecisionCase(c); setDecisionType("approved"); setDecisionNotes(""); }}
                              >
                                <CheckCircle className="w-3.5 h-3.5 mr-1" />
                                Approve
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                className="border-red-200 text-red-700 hover:bg-red-50"
                                onClick={() => { setDecisionCase(c); setDecisionType("rejected"); setDecisionNotes(""); }}
                              >
                                <XCircle className="w-3.5 h-3.5 mr-1" />
                                Reject
                              </Button>
                            </>
                          )}
                          <Link href={`/cases/${c.id}`}>
                            <Button size="sm" variant="outline" className="w-full">
                              <ExternalLink className="w-3.5 h-3.5 mr-1" />
                              View
                            </Button>
                          </Link>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          {/* ── Financials ── */}
          <TabsContent value="financials" className="space-y-6">
            <h2 className="text-lg font-semibold text-slate-900">Financial Overview</h2>

            {/* Fee Agreement Summary */}
            <Card className="bg-sky-50 border-sky-200">
              <CardContent className="p-5">
                <div className="flex items-start gap-3">
                  <Building2 className="w-5 h-5 text-sky-600 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-semibold text-sky-900">SANAD Service Agreement</p>
                    <p className="text-sm text-sky-700">
                      SANAD charges a <strong>20% service fee</strong> on all HCO bills for cases managed through the platform. Individual patient subscription is <strong>100 AED / year</strong>.
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Summary Stats */}
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              <Card>
                <CardContent className="p-5">
                  <p className="text-sm text-slate-500">Active Members</p>
                  <p className="text-2xl font-bold text-sky-600">{activeAgreements.length}</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-5">
                  <p className="text-sm text-slate-500">Cases Completed</p>
                  <p className="text-2xl font-bold text-emerald-600">
                    {cases.filter((c: any) => c.status === "completed").length}
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-5">
                  <p className="text-sm text-slate-500">Cases In Progress</p>
                  <p className="text-2xl font-bold text-indigo-600">
                    {cases.filter((c: any) => c.status === "active").length}
                  </p>
                </CardContent>
              </Card>
            </div>

            {/* Agreements Breakdown */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <DollarSign className="w-4 h-4 text-emerald-600" />
                  Agreement Details
                </CardTitle>
              </CardHeader>
              <CardContent>
                {agreements.length === 0 ? (
                  <p className="text-sm text-slate-400 text-center py-6">No agreements to display</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="border-b border-slate-100">
                        <tr className="text-left text-xs uppercase tracking-wider text-slate-500">
                          <th className="pb-2 pr-4">Member</th>
                          <th className="pb-2 pr-4">Policy</th>
                          <th className="pb-2 pr-4">Annual Fee</th>
                          <th className="pb-2 pr-4">Service Fee</th>
                          <th className="pb-2 pr-4">Status</th>
                          <th className="pb-2">Valid Until</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-50">
                        {agreements.map((a: any) => (
                          <tr key={a.id} className="hover:bg-slate-50">
                            <td className="py-3 pr-4 font-medium text-slate-800">
                              {a.profiles?.full_name || "—"}
                            </td>
                            <td className="py-3 pr-4 font-mono text-xs text-slate-600">
                              {a.policy_number || "—"}
                            </td>
                            <td className="py-3 pr-4 text-slate-700">
                              {a.annual_fee_usd ? `$${a.annual_fee_usd.toLocaleString()}` : "—"}
                            </td>
                            <td className="py-3 pr-4 text-slate-500">
                              {a.service_fee_pct}%
                            </td>
                            <td className="py-3 pr-4">
                              <span className={`text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full ${
                                AGREEMENT_STATUS_COLORS[a.status] || "bg-gray-100 text-gray-600"
                              }`}>
                                {a.status}
                              </span>
                            </td>
                            <td className="py-3 text-xs text-slate-500">
                              {a.end_date ? formatDate(a.end_date) : "Ongoing"}
                            </td>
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
            <h2 className="text-lg font-semibold text-slate-900">My SANAD Platform Agreement</h2>
            {platformContract ? (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <BadgeCheck className="w-5 h-5 text-sky-600" />
                    Active Platform Agreement
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-6">
                    <div>
                      <p className="text-xs text-slate-500 font-medium uppercase tracking-wide">SANAD Service Fee</p>
                      <p className="text-3xl font-bold text-sky-700 mt-1">{platformContract.fee_percentage}%</p>
                      <p className="text-sm text-slate-500">of each HCO case bill</p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500 font-medium uppercase tracking-wide">Status</p>
                      <span className="mt-1 inline-block px-3 py-1 rounded-full text-sm font-semibold bg-sky-100 text-sky-700 capitalize">
                        {platformContract.status}
                      </span>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500 font-medium uppercase tracking-wide">Start Date</p>
                      <p className="font-medium text-slate-800 mt-1">
                        {platformContract.start_date ? new Date(platformContract.start_date).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "—"}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500 font-medium uppercase tracking-wide">End Date</p>
                      <p className="font-medium text-slate-800 mt-1">
                        {platformContract.end_date ? new Date(platformContract.end_date).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "Ongoing"}
                      </p>
                    </div>
                  </div>
                  {platformContract.notes && (
                    <div className="border-t pt-4">
                      <p className="text-xs text-slate-500 font-medium uppercase tracking-wide mb-1">Terms & Notes</p>
                      <p className="text-sm text-slate-700 whitespace-pre-wrap">{platformContract.notes}</p>
                    </div>
                  )}
                  <div className="border-t pt-4 text-xs text-slate-400">
                    Agreement created {new Date(platformContract.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}. Contact SANAD to modify terms.
                  </div>
                </CardContent>
              </Card>
            ) : (
              <Card>
                <CardContent className="p-12 text-center">
                  <Building2 className="w-12 h-12 mx-auto mb-3 text-slate-300" />
                  <h3 className="text-lg font-semibold text-slate-700 mb-1">No Active Platform Agreement</h3>
                  <p className="text-sm text-slate-500">
                    Your SANAD platform agreement will appear here once it has been set up by the SANAD admin team.
                  </p>
                </CardContent>
              </Card>
            )}
          </TabsContent>
        </Tabs>
      </div>

      {/* Enroll Member Modal */}
      {showLinkModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <Card className="w-full max-w-lg">
            <CardHeader>
              <CardTitle className="text-base">Enroll Member</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleLinkMember} className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5 col-span-2">
                    <label className="text-sm font-medium text-slate-700">
                      Member email <span className="text-red-500">*</span>
                    </label>
                    <Input
                      type="email"
                      placeholder="member@example.com"
                      value={linkEmail}
                      onChange={(e) => setLinkEmail(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium text-slate-700">Full name</label>
                    <Input
                      placeholder="Full name"
                      value={linkFullName}
                      onChange={(e) => setLinkFullName(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium text-slate-700">Phone</label>
                    <Input
                      placeholder="+971 50 000 0000"
                      value={linkPhone}
                      onChange={(e) => setLinkPhone(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium text-slate-700">Policy number</label>
                    <Input
                      placeholder="POL-0000-0000"
                      value={linkPolicyNumber}
                      onChange={(e) => setLinkPolicyNumber(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium text-slate-700">Annual fee (USD)</label>
                    <Input
                      type="number"
                      placeholder="0.00"
                      min="0"
                      step="0.01"
                      value={linkAnnualFee}
                      onChange={(e) => setLinkAnnualFee(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium text-slate-700">Start date</label>
                    <Input
                      type="date"
                      value={linkStartDate}
                      onChange={(e) => setLinkStartDate(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium text-slate-700">End date</label>
                    <Input
                      type="date"
                      value={linkEndDate}
                      onChange={(e) => setLinkEndDate(e.target.value)}
                    />
                  </div>
                </div>

                {linkError && (
                  <p className="text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2">{linkError}</p>
                )}

                <p className="text-xs text-slate-400">
                  If this email already has a SANAD account, the existing account will be linked. Otherwise a new patient account will be created and an invitation email sent.
                </p>

                <div className="flex gap-3 pt-1">
                  <Button
                    type="button"
                    variant="outline"
                    className="flex-1"
                    onClick={() => { setShowLinkModal(false); resetLinkForm(); }}
                    disabled={isLinking}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    className="flex-1 bg-sky-600 hover:bg-sky-700"
                    disabled={isLinking || !linkEmail.trim()}
                  >
                    {isLinking ? (
                      <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Enrolling…</>
                    ) : (
                      <><PlusCircle className="w-4 h-4 mr-2" />Enroll Member</>
                    )}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Insurer Decision Modal */}
      {decisionCase && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <Card className="w-full max-w-md">
            <CardHeader>
              <CardTitle className={`text-base ${decisionType === "approved" ? "text-emerald-700" : "text-red-700"}`}>
                {decisionType === "approved" ? "Approve Coverage" : "Reject Coverage"}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="p-3 bg-slate-50 rounded-lg text-sm">
                <p className="font-medium text-slate-800">{decisionCase.title}</p>
                <p className="text-slate-500">{decisionCase.profiles?.full_name || "Patient"}</p>
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-slate-700">
                  Decision notes {decisionType === "rejected" ? "(required)" : "(optional)"}
                </label>
                <Textarea
                  placeholder={decisionType === "approved" ? "Coverage approved. Amount limit, conditions…" : "Reason for rejection…"}
                  value={decisionNotes}
                  onChange={(e) => setDecisionNotes(e.target.value)}
                  rows={3}
                />
              </div>
              <div className="flex gap-3">
                <Button variant="outline" className="flex-1" onClick={() => setDecisionCase(null)} disabled={isDeciding}>
                  Cancel
                </Button>
                <Button
                  className={`flex-1 ${decisionType === "approved" ? "bg-emerald-600 hover:bg-emerald-700" : "bg-red-600 hover:bg-red-700"}`}
                  onClick={handleDecision}
                  disabled={isDeciding || (decisionType === "rejected" && !decisionNotes.trim())}
                >
                  {isDeciding ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
                  Confirm {decisionType === "approved" ? "Approval" : "Rejection"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
