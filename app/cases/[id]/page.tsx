import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { PrintButton } from "@/components/sanad/PrintButton";
import { ShareButton } from "@/components/sanad/ShareButton";
import { createClient } from "@/libs/supabase/server";
import { decryptContentField } from "@/libs/encryption";
import {
  ArrowLeft,
  Calendar,
  Clock,
  FileText,
  MessageSquare,
  Globe,
  Activity,
  CheckCircle,
  AlertTriangle,
  Star,
  RotateCcw,
  Stethoscope,
} from "lucide-react";

const getStatusColor = (status: string) => {
  switch (status) {
    case "completed": return "bg-green-100 text-green-800";
    case "active": return "bg-blue-100 text-blue-800";
    case "pending": return "bg-yellow-100 text-yellow-800";
    case "in-treatment":
    case "under_review": return "bg-purple-100 text-purple-800";
    default: return "bg-gray-100 text-gray-800";
  }
};

const getStatusIcon = (status: string) => {
  switch (status) {
    case "completed": return <CheckCircle className="w-4 h-4 text-green-600" />;
    case "active": return <Activity className="w-4 h-4 text-blue-600" />;
    case "pending": return <Clock className="w-4 h-4 text-yellow-600" />;
    default: return <AlertTriangle className="w-4 h-4 text-gray-600" />;
  }
};

const reviewTypeLabel: Record<string, string> = {
  internal: "Internal Review",
  external: "External Committee",
  test_request: "Tests Requested",
  assignment: "Caregiver Assigned",
};

export default async function CaseStatus({ params: paramsP }: { params: Promise<{ id: string }> }) {
  const params = await paramsP;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: caseData } = await supabase
    .from("cases")
    .select("*, profiles!cases_user_id_fkey(full_name, phone)")
    .eq("id", params.id)
    .eq("user_id", user.id)
    .single();

  if (!caseData) notFound();

  const { data: reviews } = await supabase
    .from("case_reviews")
    .select("review_type, notes, created_at")
    .eq("case_id", params.id)
    .order("created_at", { ascending: true });

  const { data: messages } = await supabase
    .from("messages")
    .select("from_name, content, created_at, subject")
    .eq("related_case_id", params.id)
    .order("created_at", { ascending: false })
    .limit(10);
  if (messages) decryptContentField(messages as any[]);

  // Check if low feedback was given (for re-review CTA)
  const { data: feedback } = await supabase
    .from("case_feedback")
    .select("caregiver_rating, care_quality_rating")
    .eq("case_id", params.id)
    .eq("patient_id", user.id)
    .maybeSingle();

  const avgRating = feedback
    ? (feedback.caregiver_rating + feedback.care_quality_rating) / 2
    : null;
  const showReReview = caseData.status === "completed" && avgRating !== null && avgRating < 3;

  // International referral details (SANADEE international affiliation network)
  let referredProvider: { name: string; country: string | null } | null = null;
  if (caseData.referral_network === "international" && caseData.referred_provider_id) {
    const { data } = await supabase
      .from("providers")
      .select("name, country")
      .eq("id", caseData.referred_provider_id)
      .maybeSingle();
    referredProvider = data;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 print:bg-white print:min-h-0">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 shadow-sm print:shadow-none">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <Link href="/dashboard" className="print:hidden">
                <Button variant="outline" size="sm">
                  <ArrowLeft className="w-4 h-4 mr-2" />
                  Back to Dashboard
                </Button>
              </Link>
              <div>
                <h1 className="text-2xl font-bold text-gray-900">Case Details</h1>
                <p className="text-gray-600">
                  {caseData.title} • {caseData.id.slice(0, 8).toUpperCase()}
                </p>
              </div>
            </div>
            <div className="flex items-center space-x-3">
              <Badge className={getStatusColor(caseData.status)}>
                {caseData.status.replace(/_/g, " ").toUpperCase()}
              </Badge>
              <ShareButton caseTitle={caseData.title} caseStatus={caseData.status.replace(/_/g, " ")} />
              <PrintButton />
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Case Information */}
          <div className="lg:col-span-2 space-y-6">
            {/* Case Overview */}
            <Card className="print:shadow-none print:border-gray-300">
              <CardHeader>
                <CardTitle className="flex items-center">
                  <FileText className="w-5 h-5 mr-2" />
                  Case Overview
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="font-medium text-gray-600">Submitted:</span>
                    <p>{new Date(caseData.created_at).toLocaleDateString()}</p>
                  </div>
                  <div>
                    <span className="font-medium text-gray-600">Last Update:</span>
                    <p>{new Date(caseData.updated_at || caseData.created_at).toLocaleDateString()}</p>
                  </div>
                  <div>
                    <span className="font-medium text-gray-600">Assigned Doctor:</span>
                    <p>{caseData.assigned_doctor_name || "Pending assignment"}</p>
                    {referredProvider && (
                      <Badge className="mt-1 bg-indigo-100 text-indigo-700 hover:bg-indigo-100">
                        International network
                        {referredProvider.country ? ` · ${referredProvider.country}` : ""}
                      </Badge>
                    )}
                  </div>
                  <div>
                    <span className="font-medium text-gray-600">Urgency Level:</span>
                    <Badge variant="secondary">{caseData.urgency_level || "normal"}</Badge>
                  </div>
                  {caseData.medical_condition && (
                    <div>
                      <span className="font-medium text-gray-600">Condition:</span>
                      <p>{caseData.medical_condition}</p>
                    </div>
                  )}
                  {caseData.case_type && (
                    <div>
                      <span className="font-medium text-gray-600">Case Type:</span>
                      <p className="capitalize">{caseData.case_type}</p>
                    </div>
                  )}
                </div>

                {caseData.detailed_description && (
                  <div>
                    <span className="font-medium text-gray-600">Description:</span>
                    <p className="mt-1 text-gray-800">{caseData.detailed_description}</p>
                  </div>
                )}

                {caseData.progress != null && (
                  <div>
                    <div className="flex justify-between text-sm mb-2">
                      <span className="font-medium text-gray-600">Treatment Progress</span>
                      <span>{caseData.progress}%</span>
                    </div>
                    <Progress value={caseData.progress} className="h-3" />
                    {caseData.next_step && (
                      <p className="text-sm text-gray-600 mt-1">Next: {caseData.next_step}</p>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Case Timeline */}
            <Card className="print:shadow-none print:border-gray-300">
              <CardHeader>
                <CardTitle className="flex items-center">
                  <Clock className="w-5 h-5 mr-2" />
                  Case Timeline
                </CardTitle>
                <CardDescription>Complete history of your case progress</CardDescription>
              </CardHeader>
              <CardContent>
                {reviews && reviews.length > 0 ? (
                  <div className="space-y-4">
                    {/* Case submitted */}
                    <div className="flex items-start space-x-4">
                      <div className="flex flex-col items-center">
                        <CheckCircle className="w-4 h-4 text-green-600" />
                        {reviews.length > 0 && <div className="w-px h-12 bg-gray-200 mt-2" />}
                      </div>
                      <div className="flex-1 pb-4">
                        <div className="flex items-center space-x-2 mb-1">
                          <h4 className="font-medium text-gray-900">Case Submitted</h4>
                          <Badge variant="secondary" className="text-xs">completed</Badge>
                        </div>
                        <p className="text-xs text-gray-500">
                          {new Date(caseData.created_at).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                    {reviews.map((review, index) => (
                      <div key={index} className="flex items-start space-x-4">
                        <div className="flex flex-col items-center">
                          {getStatusIcon("completed")}
                          {index < reviews.length - 1 && (
                            <div className="w-px h-12 bg-gray-200 mt-2" />
                          )}
                        </div>
                        <div className="flex-1 pb-4">
                          <div className="flex items-center space-x-2 mb-1">
                            <h4 className="font-medium text-gray-900">
                              {reviewTypeLabel[review.review_type] || review.review_type}
                            </h4>
                            <Badge variant="secondary" className="text-xs">completed</Badge>
                          </div>
                          {review.notes && (
                            <p className="text-sm text-gray-600 mb-1">{review.notes}</p>
                          )}
                          <p className="text-xs text-gray-500">
                            {new Date(review.created_at).toLocaleDateString()}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-gray-500">
                    Your case has been submitted and is awaiting review.
                  </p>
                )}
              </CardContent>
            </Card>

            {/* Direct medical advice (case closed without referral) */}
            {caseData.status === "completed" && !caseData.assigned_doctor_name && (
              <Card className="bg-teal-50 border-teal-200 print:bg-white print:border-gray-300">
                <CardContent className="p-5 flex items-start gap-3">
                  <Stethoscope className="w-5 h-5 text-teal-600 mt-0.5 shrink-0" />
                  <div>
                    <h3 className="font-semibold text-slate-900">SANAD Medical Advice</h3>
                    <p className="text-sm text-slate-600 mt-1">
                      A SANAD doctor reviewed this case and provided direct medical advice — no
                      caregiver referral was required. The full advice is in the communications
                      below.
                    </p>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Government TTT — Treatment Travel Abroad */}
            {caseData.is_travel_abroad && (
              <Card className="bg-teal-50 border-teal-200 print:bg-white print:border-gray-300">
                <CardContent className="p-5 flex items-start gap-3">
                  <Globe className="w-5 h-5 text-teal-600 mt-0.5 shrink-0" />
                  <div>
                    <h3 className="font-semibold text-slate-900">Treatment Travel Abroad</h3>
                    <p className="text-sm text-slate-600 mt-1">
                      SANAD is arranging government-covered treatment abroad
                      {caseData.treatment_country ? ` in ${caseData.treatment_country}` : ""}.
                      Status: <span className="font-medium capitalize">{(caseData.ttt_status || "proposed").replace(/_/g, " ")}</span>.
                      Your case manager will guide you through the next steps.
                    </p>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Communications */}
            <Card className="print:shadow-none print:border-gray-300">
              <CardHeader>
                <CardTitle className="flex items-center">
                  <MessageSquare className="w-5 h-5 mr-2" />
                  Communications
                </CardTitle>
              </CardHeader>
              <CardContent>
                {messages && messages.length > 0 ? (
                  <div className="space-y-4">
                    {messages.map((msg, index) => (
                      <div key={index} className="p-4 bg-gray-50 rounded-lg print:bg-white print:border print:border-gray-200">
                        <div className="flex items-center justify-between mb-2">
                          <span className="font-medium text-gray-900">{msg.from_name}</span>
                          <span className="text-xs text-gray-500">
                            {new Date(msg.created_at).toLocaleString()}
                          </span>
                        </div>
                        <p className="text-gray-700">{msg.content}</p>
                        {msg.subject && (
                          <Badge variant="outline" className="mt-2 text-xs">{msg.subject}</Badge>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-gray-500">No messages yet for this case.</p>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Feedback CTA for completed cases */}
            {caseData.status === "completed" && (
              <Card className="bg-amber-50 border-amber-200 print:hidden">
                <CardContent className="p-5 text-center">
                  <Star className="w-8 h-8 text-amber-400 mx-auto mb-2" />
                  <h3 className="font-semibold text-slate-900 mb-1">Rate your experience</h3>
                  <p className="text-sm text-slate-500 mb-3">
                    Your feedback helps us improve SANAD for everyone.
                  </p>
                  <Link href={`/cases/${caseData.id}/feedback`}>
                    <Button className="w-full bg-amber-500 hover:bg-amber-600 text-white" size="sm">
                      Leave Feedback
                    </Button>
                  </Link>
                </CardContent>
              </Card>
            )}
            {/* Re-review CTA for low-rated completed cases */}
            {showReReview && (
              <Card className="bg-red-50 border-red-200 print:hidden">
                <CardContent className="p-5 text-center">
                  <RotateCcw className="w-8 h-8 text-red-400 mx-auto mb-2" />
                  <h3 className="font-semibold text-slate-900 mb-1">Not satisfied?</h3>
                  <p className="text-sm text-slate-500 mb-3">
                    Request a re-review and our team will follow up to resolve your concern.
                  </p>
                  <Link href={`/cases/${caseData.id}/reopen`}>
                    <Button className="w-full bg-red-500 hover:bg-red-600 text-white" size="sm">
                      Request Re-review
                    </Button>
                  </Link>
                </CardContent>
              </Card>
            )}

            {/* Quick Actions */}
            <Card className="print:hidden">
              <CardHeader>
                <CardTitle>Quick Actions</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <Button variant="outline" className="w-full justify-start">
                  <MessageSquare className="w-4 h-4 mr-2" />
                  Message Doctor
                </Button>
                <Button variant="outline" className="w-full justify-start">
                  <FileText className="w-4 h-4 mr-2" />
                  Upload Documents
                </Button>
                <Button variant="outline" className="w-full justify-start">
                  <Activity className="w-4 h-4 mr-2" />
                  Update Progress
                </Button>
                <Button variant="outline" className="w-full justify-start">
                  <Calendar className="w-4 h-4 mr-2" />
                  Schedule Follow-up
                </Button>
              </CardContent>
            </Card>

            {/* Case Summary */}
            <Card className="print:shadow-none print:border-gray-300">
              <CardHeader>
                <CardTitle>Case Summary</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-600">Status:</span>
                  <span className="font-medium capitalize">{caseData.status.replace(/_/g, " ")}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Case Type:</span>
                  <span className="font-medium capitalize">{caseData.case_type || "—"}</span>
                </div>
                {caseData.progress != null && (
                  <div className="flex justify-between">
                    <span className="text-gray-600">Progress:</span>
                    <span className="font-medium">{caseData.progress}%</span>
                  </div>
                )}
                {caseData.is_chronic && (
                  <div className="flex justify-between">
                    <span className="text-gray-600">Chronic Management:</span>
                    <Badge className="bg-orange-100 text-orange-800 text-xs">Active</Badge>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-gray-600">Payment:</span>
                  <span className="font-medium capitalize">{caseData.payment_type?.replace(/_/g, " ") || "—"}</span>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      <style>{`@page { margin: 20mm; }`}</style>
    </div>
  );
}
