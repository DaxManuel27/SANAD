"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { User } from "@supabase/supabase-js";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Search,
  Heart,
  FileText,
  DollarSign,
  Users,
  User as UserIcon,
  LogOut,
  Loader2,
  HandHeart,
  TrendingUp,
  Plus,
  CheckCircle,
  CheckCircle2,
  AlertCircle,
  BadgeCheck,
  Building2,
} from "lucide-react";
import { createClient } from "@/libs/supabase/client";
import { useTranslations } from "next-intl";

interface CharityPortalProps {
  user: User;
  profile: any;
  allCases: any[];
  myPatients: any[];
}

const getUrgencyColor = (urgency: string) => {
  switch (urgency) {
    case "emergency": return "bg-red-100 text-red-800";
    case "high": return "bg-orange-100 text-orange-800";
    case "medium": return "bg-yellow-100 text-yellow-800";
    case "low": return "bg-green-100 text-green-800";
    default: return "bg-gray-100 text-gray-800";
  }
};

const formatDate = (dateString: string) => {
  if (!dateString) return "";
  return new Date(dateString).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
};

export default function CharityPortal({ user, profile, allCases, myPatients }: CharityPortalProps) {
  const router = useRouter();
  const t = useTranslations("charity");
  const [activeTab, setActiveTab] = useState("dashboard");
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCase, setSelectedCase] = useState<any>(null);
  const [isSupporting, setIsSupporting] = useState(false);
  const [supportAmount, setSupportAmount] = useState("");
  const [sponsorType, setSponsorType] = useState<"charity" | "corporate_sponsor" | "government">("charity");
  const [sponsorName, setSponsorName] = useState("");

  // Preferences state
  const [prefs, setPrefs] = useState({
    disease_areas: "",
    emirates: [] as string[],
    max_support_amount_aed: "",
    support_types: [] as string[],
    is_active: true,
  });
  const [prefsSaved, setPrefsSaved] = useState(false);
  const [isSavingPrefs, setIsSavingPrefs] = useState(false);

  // Fund disbursement state
  const [supportHistory, setSupportHistory] = useState<any[]>([]);
  useEffect(() => {
    if (activeTab !== "reports") return;
    const supabase = createClient();
    supabase
      .from("charity_support")
      .select("id, amount_aed, support_type, status, created_at, cases(title, medical_condition, status)")
      .eq("charity_id", user.id)
      .order("created_at", { ascending: false })
      .limit(200)
      .then(({ data }) => setSupportHistory(data || []));
  }, [activeTab, user.id]);

  useEffect(() => {
    if (activeTab !== "preferences") return;
    fetch("/api/charity/update-preferences")
      .then((r) => r.json())
      .then(({ data }) => {
        if (data) {
          setPrefs({
            disease_areas: (data.disease_areas || []).join(", "),
            emirates: data.emirates || [],
            max_support_amount_aed: data.max_support_amount_aed || "",
            support_types: data.support_types || [],
            is_active: data.is_active !== false,
          });
        }
      });
  }, [activeTab]);

  const handleSavePrefs = async () => {
    setIsSavingPrefs(true);
    try {
      await fetch("/api/charity/update-preferences", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...prefs,
          disease_areas: prefs.disease_areas.split(",").map((s) => s.trim()).filter(Boolean),
        }),
      });
      setPrefsSaved(true);
      setTimeout(() => setPrefsSaved(false), 3000);
    } finally {
      setIsSavingPrefs(false);
    }
  };

  const toggleArrayItem = (arr: string[], item: string) =>
    arr.includes(item) ? arr.filter((v) => v !== item) : [...arr, item];

  const EMIRATES_LIST = ["Dubai","Abu Dhabi","Sharjah","Ajman","Ras Al Khaimah","Fujairah","Umm Al Quwain"];
  const SUPPORT_TYPE_LIST = ["full","partial","medication","transport","accommodation"];

  // Add patient state
  const [showAddPatient, setShowAddPatient] = useState(false);
  const [isAddingPatient, setIsAddingPatient] = useState(false);
  const [addPatientError, setAddPatientError] = useState("");
  const [addPatientSuccess, setAddPatientSuccess] = useState(false);
  const [patientForm, setPatientForm] = useState({
    fullName: "",
    email: "",
    phone: "",
    notes: "",
  });

  const charityName = profile?.full_name || "Charity Organization";

  // Contract
  const [contract, setContract] = useState<any>(null);
  useEffect(() => {
    const supabase = createClient();
    supabase
      .from("contracts")
      .select("id, fee_percentage, start_date, end_date, status, notes, created_at")
      .eq("party_id", user.id)
      .eq("party_type", "charity")
      .eq("status", "active")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle()
      .then(({ data }) => setContract(data));
  }, [user.id]);

  const filteredCases = allCases.filter(
    (c) =>
      c.title?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.medical_condition?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const urgentCases = allCases.filter(
    (c) => c.urgency_level === "high" || c.urgency_level === "emergency"
  );
  const pendingCases = allCases.filter((c) => c.status === "pending");

  const handleSignOut = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
  };

  const handleSupportCase = async () => {
    if (!selectedCase || !supportAmount) return;
    setIsSupporting(true);
    try {
      const supabase = createClient();

      await supabase.from("charity_support").insert({
        case_id: selectedCase.id,
        charity_id: user.id,
        amount_aed: parseFloat(supportAmount),
        support_type: "full",
        status: "approved",
        sponsor_type: sponsorType,
        sponsor_name: sponsorType !== "charity" ? sponsorName || null : null,
      });

      await supabase.from("messages").insert({
        user_id: selectedCase.user_id,
        from_name: charityName,
        from_user_id: user.id,
        subject: "Financial Support Approved",
        content: `Great news! ${charityName} has approved financial support of AED ${supportAmount} for your medical case. Our team will be in touch with more details.`,
        is_urgent: false,
        related_case_id: selectedCase.id,
      });

      await supabase.from("activity_log").insert({
        user_id: selectedCase.user_id,
        activity_type: "charity_support",
        title: "Financial Support Received",
        description: `${charityName} approved AED ${supportAmount} support`,
        related_case_id: selectedCase.id,
      });

      setSelectedCase(null);
      setSupportAmount("");
      router.refresh();
    } catch (err) {
      console.error("Error supporting case:", err);
    } finally {
      setIsSupporting(false);
    }
  };

  // HCO→Charity flow: charity endorses a case referred by an HCO so SANAD can
  // close it once the patient is accepted at the HCO.
  const handleEndorseCase = async () => {
    if (!selectedCase) return;
    setIsSupporting(true);
    try {
      const supabase = createClient();

      await supabase.from("charity_support").insert({
        case_id: selectedCase.id,
        charity_id: user.id,
        amount_aed: supportAmount ? parseFloat(supportAmount) : null,
        support_type: "full",
        status: "endorsed",
        endorsed_at: new Date().toISOString(),
        sponsor_type: sponsorType,
        sponsor_name: sponsorType !== "charity" ? sponsorName || null : null,
      });

      await supabase.from("messages").insert({
        user_id: selectedCase.user_id,
        from_name: charityName,
        from_user_id: user.id,
        subject: "Your case has been endorsed",
        content: `${charityName} has endorsed your medical case. SANAD will coordinate with your healthcare provider on next steps.`,
        is_urgent: false,
        related_case_id: selectedCase.id,
      });

      await supabase.from("activity_log").insert({
        user_id: selectedCase.user_id,
        activity_type: "charity_support",
        title: "Case Endorsed by Charity",
        description: `${charityName} endorsed this case`,
        related_case_id: selectedCase.id,
      });

      setSelectedCase(null);
      setSupportAmount("");
      router.refresh();
    } catch (err) {
      console.error("Error endorsing case:", err);
    } finally {
      setIsSupporting(false);
    }
  };

  const handleAddPatient = async () => {
    if (!patientForm.fullName.trim() || !patientForm.email.trim()) {
      setAddPatientError("Name and email are required.");
      return;
    }
    setIsAddingPatient(true);
    setAddPatientError("");
    try {
      const res = await fetch("/api/charity/create-patient", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: patientForm.fullName,
          email: patientForm.email,
          phone: patientForm.phone,
          notes: patientForm.notes,
          charityId: user.id,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to add patient");
      setAddPatientSuccess(true);
      setPatientForm({ fullName: "", email: "", phone: "", notes: "" });
      setTimeout(() => {
        setAddPatientSuccess(false);
        setShowAddPatient(false);
        router.refresh();
      }, 2000);
    } catch (err: any) {
      setAddPatientError(err.message);
    } finally {
      setIsAddingPatient(false);
    }
  };

  return (
    <div className="min-h-screen">
      {/* Header */}
      <div className="bg-white border-b shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-6">
            <div className="flex items-center space-x-4">
              <div className="h-12 w-12 rounded-full bg-emerald-600 flex items-center justify-center">
                <Heart className="h-6 w-6 text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-gray-900">{charityName}</h1>
                <p className="text-sm text-gray-600">Charity Organization Dashboard</p>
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
          <TabsList className="grid w-full grid-cols-7">
            <TabsTrigger value="dashboard">{t("tabs.dashboard")}</TabsTrigger>
            <TabsTrigger value="cases">{t("tabs.cases")} ({allCases.length})</TabsTrigger>
            <TabsTrigger value="urgent">Urgent ({urgentCases.length})</TabsTrigger>
            <TabsTrigger value="patients">{t("tabs.patients")} ({myPatients.length})</TabsTrigger>
            <TabsTrigger value="preferences">{t("tabs.preferences")}</TabsTrigger>
            <TabsTrigger value="reports">{t("tabs.reports")}</TabsTrigger>
            <TabsTrigger value="agreement">{t("tabs.agreement")}</TabsTrigger>
          </TabsList>

          {/* Dashboard */}
          <TabsContent value="dashboard" className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-600">Total Cases</p>
                      <p className="text-3xl font-bold text-blue-600">{allCases.length}</p>
                    </div>
                    <FileText className="h-8 w-8 text-blue-600" />
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-600">Urgent Cases</p>
                      <p className="text-3xl font-bold text-red-600">{urgentCases.length}</p>
                    </div>
                    <TrendingUp className="h-8 w-8 text-red-600" />
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-600">My Patients</p>
                      <p className="text-3xl font-bold text-purple-600">{myPatients.length}</p>
                    </div>
                    <Users className="h-8 w-8 text-purple-600" />
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-600">Active Support</p>
                      <p className="text-3xl font-bold text-green-600">
                        {allCases.filter((c) => c.status === "active").length}
                      </p>
                    </div>
                    <HandHeart className="h-8 w-8 text-green-600" />
                  </div>
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center text-lg">
                  <Heart className="w-5 h-5 mr-2 text-red-500" />
                  Cases Needing Urgent Support
                </CardTitle>
              </CardHeader>
              <CardContent>
                {urgentCases.length > 0 ? (
                  <div className="space-y-3">
                    {urgentCases.slice(0, 5).map((c: any) => (
                      <div key={c.id} className="flex items-center justify-between p-4 bg-red-50 rounded-lg">
                        <div className="flex-1">
                          <h4 className="font-medium">{c.title}</h4>
                          <p className="text-sm text-gray-600">
                            {c.profiles?.full_name || "Patient"} • {c.medical_condition || "Medical case"}
                          </p>
                        </div>
                        <div className="flex items-center gap-3">
                          <Badge className={getUrgencyColor(c.urgency_level)}>{c.urgency_level}</Badge>
                          <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700" onClick={() => setSelectedCase(c)}>
                            Support
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-gray-500 text-center py-8">No urgent cases at the moment</p>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* All Cases */}
          <TabsContent value="cases" className="space-y-6">
            <div className="flex justify-between items-center">
              <h2 className="text-xl font-semibold">All Patient Cases</h2>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                <Input
                  placeholder="Search cases..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10 w-64"
                />
              </div>
            </div>

            {filteredCases.length > 0 ? (
              <div className="space-y-4">
                {filteredCases.map((c: any) => (
                  <Card key={c.id} className="hover:shadow-md transition-shadow">
                    <CardContent className="p-6">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-3 mb-2">
                            <h3 className="font-semibold text-lg">{c.title}</h3>
                            <Badge className={getUrgencyColor(c.urgency_level)}>
                              {c.urgency_level || "medium"}
                            </Badge>
                            {c.needs_charity_matching && (
                              <Badge className="bg-pink-100 text-pink-800">Charity Needed</Badge>
                            )}
                            {c.referral_source === "hco" && (
                              <Badge className="bg-blue-100 text-blue-800">
                                HCO referral — endorsement requested
                              </Badge>
                            )}
                          </div>
                          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm text-gray-600 mb-3">
                            <div><span className="font-medium">Patient:</span> {c.profiles?.full_name || "Anonymous"}</div>
                            <div><span className="font-medium">Condition:</span> {c.medical_condition || "Not specified"}</div>
                            <div><span className="font-medium">Location:</span> {c.location_preference || "Any"}</div>
                            <div><span className="font-medium">Submitted:</span> {formatDate(c.submitted_at)}</div>
                          </div>
                          {c.detailed_description && (
                            <p className="text-sm text-gray-600 line-clamp-2">{c.detailed_description}</p>
                          )}
                        </div>
                        <Button className="bg-emerald-600 hover:bg-emerald-700 ml-4" onClick={() => setSelectedCase(c)}>
                          <DollarSign className="w-4 h-4 mr-1" />
                          Support
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : (
              <Card>
                <CardContent className="p-12 text-center">
                  <FileText className="w-12 h-12 mx-auto mb-4 text-gray-300" />
                  <h3 className="text-lg font-medium text-gray-700">No Cases Found</h3>
                  <p className="text-gray-500">Try adjusting your search</p>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {/* Urgent Cases */}
          <TabsContent value="urgent" className="space-y-6">
            <h2 className="text-xl font-semibold">Urgent Cases Needing Support</h2>
            {urgentCases.length > 0 ? (
              <div className="space-y-4">
                {urgentCases.map((c: any) => (
                  <Card key={c.id} className="border-l-4 border-l-red-500">
                    <CardContent className="p-6">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-3 mb-2">
                            <h3 className="font-semibold text-lg">{c.title}</h3>
                            <Badge className={getUrgencyColor(c.urgency_level)}>{c.urgency_level}</Badge>
                          </div>
                          <div className="grid grid-cols-2 md:grid-cols-3 gap-4 text-sm text-gray-600 mb-3">
                            <div><span className="font-medium">Patient:</span> {c.profiles?.full_name || "Anonymous"}</div>
                            <div><span className="font-medium">Condition:</span> {c.medical_condition || "Not specified"}</div>
                            <div><span className="font-medium">Submitted:</span> {formatDate(c.submitted_at)}</div>
                          </div>
                          {c.detailed_description && (
                            <p className="text-sm text-gray-600">{c.detailed_description}</p>
                          )}
                        </div>
                        <Button className="bg-emerald-600 hover:bg-emerald-700 ml-4" onClick={() => setSelectedCase(c)}>
                          <Heart className="w-4 h-4 mr-1" />
                          Support Now
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : (
              <Card>
                <CardContent className="p-12 text-center">
                  <Heart className="w-12 h-12 mx-auto mb-4 text-gray-300" />
                  <h3 className="text-lg font-medium text-gray-700">No Urgent Cases</h3>
                  <p className="text-gray-500">All urgent cases have been addressed</p>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {/* My Patients */}
          <TabsContent value="patients" className="space-y-6">
            <div className="flex justify-between items-center">
              <h2 className="text-xl font-semibold">My Registered Patients</h2>
              <Button className="bg-emerald-600 hover:bg-emerald-700" onClick={() => setShowAddPatient(true)}>
                <Plus className="w-4 h-4 mr-2" />
                Add Patient
              </Button>
            </div>

            {myPatients.length > 0 ? (
              <div className="space-y-4">
                {myPatients.map((p: any) => (
                  <Card key={p.id}>
                    <CardContent className="p-6">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-4">
                          <div className="h-10 w-10 rounded-full bg-emerald-100 flex items-center justify-center">
                            <UserIcon className="h-5 w-5 text-emerald-600" />
                          </div>
                          <div>
                            <p className="font-semibold">{p.full_name}</p>
                            <p className="text-sm text-gray-500">Registered {formatDate(p.created_at)}</p>
                          </div>
                        </div>
                        <Badge className="bg-emerald-100 text-emerald-800">Active</Badge>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : (
              <Card>
                <CardContent className="p-12 text-center">
                  <Users className="w-12 h-12 mx-auto mb-4 text-gray-300" />
                  <h3 className="text-lg font-medium text-gray-700">No Patients Yet</h3>
                  <p className="text-gray-500 mb-4">Add patients from your organization to manage their cases.</p>
                  <Button className="bg-emerald-600 hover:bg-emerald-700" onClick={() => setShowAddPatient(true)}>
                    <Plus className="w-4 h-4 mr-2" />
                    Add First Patient
                  </Button>
                </CardContent>
              </Card>
            )}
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
                      <p className="text-sm text-slate-500">of each case supported</p>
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

            {/* D.8 — SANAD as Financial Controller */}
            <Card className="bg-blue-50 border-blue-200">
              <CardContent className="p-5">
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <Building2 className="w-4 h-4 text-white" />
                  </div>
                  <div>
                    <p className="font-semibold text-blue-900 text-sm">SANAD as Financial Controller</p>
                    <p className="text-sm text-blue-800 mt-1">
                      SANAD serves as the financial controller for all charity-supported cases, ensuring optimal cost
                      allocation between your organisation and contracted healthcare providers. All disbursements are
                      tracked, reported, and auditable through your SANAD portal in real time.
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Preferences Tab */}
          <TabsContent value="preferences" className="space-y-6">
            <div>
              <h2 className="text-xl font-semibold text-slate-900">Case Selection Preferences</h2>
              <p className="text-sm text-slate-500 mt-0.5">Configure which cases your charity prefers to support.</p>
            </div>
            <Card>
              <CardContent className="p-6 space-y-5">
                <div className="space-y-1.5">
                  <Label>Disease Areas (comma-separated)</Label>
                  <Input
                    placeholder="e.g. Diabetes, Cancer, Cardiology"
                    value={prefs.disease_areas}
                    onChange={(e) => setPrefs((p) => ({ ...p, disease_areas: e.target.value }))}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Emirates covered</Label>
                  <div className="flex flex-wrap gap-2">
                    {EMIRATES_LIST.map((em) => (
                      <button
                        key={em}
                        type="button"
                        onClick={() => setPrefs((p) => ({ ...p, emirates: toggleArrayItem(p.emirates, em) }))}
                        className={`px-3 py-1.5 rounded-full text-sm font-medium border transition-colors ${
                          prefs.emirates.includes(em)
                            ? "bg-rose-600 text-white border-rose-600"
                            : "bg-white text-slate-600 border-slate-200 hover:border-slate-300"
                        }`}
                      >
                        {em}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label>Max support per case (AED)</Label>
                  <Input
                    type="number"
                    placeholder="e.g. 10000"
                    value={prefs.max_support_amount_aed}
                    onChange={(e) => setPrefs((p) => ({ ...p, max_support_amount_aed: e.target.value }))}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Support types offered</Label>
                  <div className="flex flex-wrap gap-2">
                    {SUPPORT_TYPE_LIST.map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setPrefs((p) => ({ ...p, support_types: toggleArrayItem(p.support_types, st) }))}
                        className={`px-3 py-1.5 rounded-full text-sm font-medium border capitalize transition-colors ${
                          prefs.support_types.includes(st)
                            ? "bg-rose-600 text-white border-rose-600"
                            : "bg-white text-slate-600 border-slate-200 hover:border-slate-300"
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="is_active"
                    checked={prefs.is_active}
                    onChange={(e) => setPrefs((p) => ({ ...p, is_active: e.target.checked }))}
                    className="rounded"
                  />
                  <label htmlFor="is_active" className="text-sm text-slate-700">
                    Show our charity to SANAD admin for case matching
                  </label>
                </div>
                <div className="flex items-center gap-3 pt-1">
                  <Button
                    onClick={handleSavePrefs}
                    disabled={isSavingPrefs}
                    className="bg-rose-600 hover:bg-rose-700"
                  >
                    {isSavingPrefs ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
                    Save Preferences
                  </Button>
                  {prefsSaved && (
                    <span className="text-sm text-emerald-600 flex items-center gap-1">
                      <CheckCircle className="w-4 h-4" /> Saved
                    </span>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Reports Tab */}
          <TabsContent value="reports" className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-semibold text-slate-900">Fund Disbursement Report</h2>
                <p className="text-sm text-slate-500 mt-0.5">All cases your charity has supported.</p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  const headers = ["Case,Medical Condition,Case Status,Amount (AED),Support Type,Status,Date"];
                  const rows = supportHistory.map((s) =>
                    [
                      (s.cases?.title || "").replace(/,/g, " "),
                      (s.cases?.medical_condition || "").replace(/,/g, " "),
                      s.cases?.status || "",
                      s.amount_aed || 0,
                      s.support_type || "",
                      s.status || "",
                      new Date(s.created_at).toLocaleDateString(),
                    ].join(",")
                  );
                  const csv = [...headers, ...rows].join("\n");
                  const blob = new Blob([csv], { type: "text/csv" });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = "charity-fund-report.csv";
                  a.click();
                  URL.revokeObjectURL(url);
                }}
              >
                Export CSV
              </Button>
            </div>

            {/* Totals */}
            <div className="grid grid-cols-3 gap-4">
              <Card>
                <CardContent className="p-5">
                  <p className="text-sm text-slate-500">Total Disbursed</p>
                  <p className="text-2xl font-bold text-rose-600">
                    {supportHistory.reduce((s, r) => s + (r.amount_aed || 0), 0).toLocaleString()} AED
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-5">
                  <p className="text-sm text-slate-500">Cases Supported</p>
                  <p className="text-2xl font-bold text-slate-700">{supportHistory.length}</p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-5">
                  <p className="text-sm text-slate-500">Avg Per Case</p>
                  <p className="text-2xl font-bold text-slate-700">
                    {supportHistory.length
                      ? Math.round(supportHistory.reduce((s, r) => s + (r.amount_aed || 0), 0) / supportHistory.length).toLocaleString()
                      : 0} AED
                  </p>
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 border-b border-slate-200">
                      <tr className="text-left text-xs uppercase tracking-wider text-slate-500">
                        <th className="px-4 py-3 font-semibold">Case</th>
                        <th className="px-4 py-3 font-semibold">Condition</th>
                        <th className="px-4 py-3 font-semibold">Support Type</th>
                        <th className="px-4 py-3 font-semibold">Amount</th>
                        <th className="px-4 py-3 font-semibold">Status</th>
                        <th className="px-4 py-3 font-semibold">Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {supportHistory.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="px-4 py-12 text-center text-slate-400">
                            No support records yet.
                          </td>
                        </tr>
                      ) : (
                        supportHistory.map((s) => (
                          <tr key={s.id} className="hover:bg-slate-50">
                            <td className="px-4 py-3 text-slate-800">{s.cases?.title || "—"}</td>
                            <td className="px-4 py-3 text-slate-600">{s.cases?.medical_condition || "—"}</td>
                            <td className="px-4 py-3 capitalize text-slate-600">{s.support_type || "—"}</td>
                            <td className="px-4 py-3 font-mono text-slate-800">{(s.amount_aed || 0).toLocaleString()} AED</td>
                            <td className="px-4 py-3">
                              <span className={`text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full ${
                                s.status === "approved" ? "bg-emerald-100 text-emerald-700" :
                                s.status === "endorsed" ? "bg-blue-100 text-blue-700" :
                                s.status === "pending" ? "bg-yellow-100 text-yellow-700" :
                                "bg-slate-100 text-slate-600"
                              }`}>{s.status}</span>
                            </td>
                            <td className="px-4 py-3 text-slate-500">{formatDate(s.created_at)}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      {/* Support Case Modal */}
      {selectedCase && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <Card className="w-full max-w-lg">
            <CardHeader>
              <CardTitle className="flex items-center">
                <Heart className="w-5 h-5 mr-2 text-emerald-600" />
                Support This Case
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="p-4 bg-gray-50 rounded-lg">
                <h4 className="font-medium">{selectedCase.title}</h4>
                <p className="text-sm text-gray-600 mt-1">Patient: {selectedCase.profiles?.full_name || "Anonymous"}</p>
                <p className="text-sm text-gray-600">Condition: {selectedCase.medical_condition || "Not specified"}</p>
                <Badge className={`mt-2 ${getUrgencyColor(selectedCase.urgency_level)}`}>
                  {selectedCase.urgency_level || "medium"} priority
                </Badge>
              </div>
              <div className="space-y-2">
                <Label>Support Amount (AED)</Label>
                <div className="relative">
                  <DollarSign className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                  <Input
                    type="number"
                    placeholder="Enter amount"
                    value={supportAmount}
                    onChange={(e) => setSupportAmount(e.target.value)}
                    className="pl-10"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Funder Type</Label>
                <select
                  value={sponsorType}
                  onChange={(e) => setSponsorType(e.target.value as typeof sponsorType)}
                  className="w-full h-10 px-3 rounded-lg border border-gray-200 bg-white text-sm"
                >
                  <option value="charity">Charity Organisation</option>
                  <option value="corporate_sponsor">Corporate Sponsor</option>
                  <option value="government">Government Body</option>
                </select>
              </div>
              {sponsorType !== "charity" && (
                <div className="space-y-2">
                  <Label>{sponsorType === "government" ? "Government Body Name" : "Corporate Sponsor Name"}</Label>
                  <Input
                    placeholder="Funder name"
                    value={sponsorName}
                    onChange={(e) => setSponsorName(e.target.value)}
                  />
                </div>
              )}
              {selectedCase.referral_source === "hco" && (
                <p className="text-xs text-blue-700 bg-blue-50 border border-blue-200 rounded-lg p-3">
                  This case was referred by a healthcare organization. Endorsing it tells SANAD
                  your charity will stand behind the case so the patient can be accepted at the HCO.
                </p>
              )}
              <div className="flex flex-col sm:flex-row gap-3">
                <Button variant="outline" className="flex-1" onClick={() => { setSelectedCase(null); setSupportAmount(""); setSponsorType("charity"); setSponsorName(""); }}>
                  Cancel
                </Button>
                <Button variant="outline" className="flex-1 border-blue-300 text-blue-700 hover:bg-blue-50" onClick={handleEndorseCase} disabled={isSupporting}>
                  {isSupporting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <CheckCircle2 className="w-4 h-4 mr-2" />}
                  Endorse Case
                </Button>
                <Button className="flex-1 bg-emerald-600 hover:bg-emerald-700" onClick={handleSupportCase} disabled={isSupporting || !supportAmount}>
                  {isSupporting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Heart className="w-4 h-4 mr-2" />}
                  Approve Support
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Add Patient Modal */}
      {showAddPatient && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <Card className="w-full max-w-lg">
            <CardHeader>
              <CardTitle className="flex items-center">
                <Plus className="w-5 h-5 mr-2 text-emerald-600" />
                Register a Patient
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {addPatientSuccess ? (
                <div className="text-center py-8">
                  <CheckCircle className="w-12 h-12 text-green-500 mx-auto mb-3" />
                  <p className="font-semibold text-gray-900">Patient added successfully!</p>
                  <p className="text-sm text-gray-500">An invitation email has been sent to the patient.</p>
                </div>
              ) : (
                <>
                  {addPatientError && (
                    <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-lg">
                      <AlertCircle className="w-4 h-4 text-red-600" />
                      <p className="text-sm text-red-700">{addPatientError}</p>
                    </div>
                  )}
                  <div className="space-y-2">
                    <Label>Full Name *</Label>
                    <Input
                      placeholder="Patient full name"
                      value={patientForm.fullName}
                      onChange={(e) => setPatientForm((p) => ({ ...p, fullName: e.target.value }))}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Email Address *</Label>
                    <Input
                      type="email"
                      placeholder="patient@email.com"
                      value={patientForm.email}
                      onChange={(e) => setPatientForm((p) => ({ ...p, email: e.target.value }))}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Phone</Label>
                    <Input
                      placeholder="+971 50 000 0000"
                      value={patientForm.phone}
                      onChange={(e) => setPatientForm((p) => ({ ...p, phone: e.target.value }))}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Notes (optional)</Label>
                    <Textarea
                      placeholder="Any notes about this patient..."
                      value={patientForm.notes}
                      onChange={(e) => setPatientForm((p) => ({ ...p, notes: e.target.value }))}
                      rows={2}
                    />
                  </div>
                  <div className="flex gap-3">
                    <Button variant="outline" className="flex-1" onClick={() => { setShowAddPatient(false); setAddPatientError(""); }}>
                      Cancel
                    </Button>
                    <Button className="flex-1 bg-emerald-600 hover:bg-emerald-700" onClick={handleAddPatient} disabled={isAddingPatient}>
                      {isAddingPatient ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Plus className="w-4 h-4 mr-2" />}
                      Register Patient
                    </Button>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
