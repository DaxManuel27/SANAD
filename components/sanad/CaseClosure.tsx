"use client";

import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Checkbox } from "@/components/ui/checkbox";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  CheckCircle,
  Download,
  Star,
  Heart,
  Users,
  FileText,
  Calendar,
  Award,
  Share2,
  Camera,
  Gift,
  Plus
} from "lucide-react";

// Mock case data
const mockCaseData = {
  id: "CASE-001",
  title: "Chronic Back Pain Treatment",
  initialProblem: "Persistent lower back pain affecting daily activities",
  diagnosisReceived: "Herniated disc L4-L5 with nerve compression",
  treatmentProvided: "Physical therapy, medication management, and lifestyle modifications",
  outcomeAchieved: "Significant pain reduction and improved mobility",
  providersInvolved: ["Dr. Sarah Ahmed (Orthopedic)", "Dr. Michael Chen (Physical Therapy)"],
  totalDuration: "6 weeks",
  startDate: "2024-01-15",
  endDate: "2024-02-26",
  patientSatisfaction: 4.8
};

interface OutcomeAssessment {
  treatmentGoalAchieved: string;
  satisfactionWithOutcome: number[];
  wouldUseAgain: string;
  overallExperience: number[];
  additionalComments: string;
}

interface TestimonialData {
  shareStory: boolean;
  permissionToUse: boolean;
  photoPermission: boolean;
  contactForCaseStudy: boolean;
  testimonialText: string;
}

interface ReferralData {
  referFriends: boolean;
  referralContacts: string[];
  socialSharing: boolean;
}

export default function CaseClosure() {
  const [activeTab, setActiveTab] = useState("summary");
  const [outcomeAssessment, setOutcomeAssessment] = useState<OutcomeAssessment>({
    treatmentGoalAchieved: "",
    satisfactionWithOutcome: [8],
    wouldUseAgain: "",
    overallExperience: [5],
    additionalComments: ""
  });
  const [testimonialData, setTestimonialData] = useState<TestimonialData>({
    shareStory: false,
    permissionToUse: false,
    photoPermission: false,
    contactForCaseStudy: false,
    testimonialText: ""
  });
  const [referralData, setReferralData] = useState<ReferralData>({
    referFriends: false,
    referralContacts: [],
    socialSharing: false
  });
  const [ongoingCare, setOngoingCare] = useState({
    needed: "",
    followUpSchedule: "",
    subscriptionContinuation: "",
    specialistReferral: "",
    preventiveCare: ""
  });

  const handleOutcomeSubmit = () => {
    // TODO(deploy): persist outcomeAssessment to Supabase (no PHI in logs)
    alert("Thank you for your feedback! Your case outcome has been recorded.");
  };

  const handleTestimonialSubmit = () => {
    // TODO(deploy): persist testimonialData to Supabase (no PHI in logs)
    alert("Thank you for sharing your story! It helps other patients feel confident about choosing SANAD.");
  };

  const downloadCaseSummary = () => {
    alert("Downloading comprehensive case summary PDF...");
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <div className="h-12 w-12 rounded-full bg-gradient-to-r from-green-600 to-emerald-600 flex items-center justify-center">
                <CheckCircle className="h-6 w-6 text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-gray-900">Case Completion</h1>
                <p className="text-gray-600">{mockCaseData.title} • {mockCaseData.id}</p>
              </div>
            </div>
            <div className="flex items-center space-x-4">
              <Badge className="bg-green-100 text-green-800 px-4 py-2">
                <CheckCircle className="w-4 h-4 mr-2" />
                Case Completed Successfully
              </Badge>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="grid w-full grid-cols-5">
            <TabsTrigger value="summary">Case Summary</TabsTrigger>
            <TabsTrigger value="outcome">Outcome Assessment</TabsTrigger>
            <TabsTrigger value="future-care">Future Care</TabsTrigger>
            <TabsTrigger value="testimonial">Share Story</TabsTrigger>
            <TabsTrigger value="referral">Refer Others</TabsTrigger>
          </TabsList>

          {/* Case Summary Tab */}
          <TabsContent value="summary" className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center">
                    <FileText className="w-5 h-5 mr-2" />
                    Treatment Outcome Summary
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <Label className="font-medium text-gray-900">Initial Presenting Problem</Label>
                    <p className="text-gray-600 mt-1">{mockCaseData.initialProblem}</p>
                  </div>
                  <div>
                    <Label className="font-medium text-gray-900">Diagnosis Received</Label>
                    <p className="text-gray-600 mt-1">{mockCaseData.diagnosisReceived}</p>
                  </div>
                  <div>
                    <Label className="font-medium text-gray-900">Treatment Provided</Label>
                    <p className="text-gray-600 mt-1">{mockCaseData.treatmentProvided}</p>
                  </div>
                  <div>
                    <Label className="font-medium text-gray-900">Outcome Achieved</Label>
                    <p className="text-green-600 mt-1 font-medium">{mockCaseData.outcomeAchieved}</p>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center">
                    <Calendar className="w-5 h-5 mr-2" />
                    Case Details
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <Label className="font-medium text-gray-900">Start Date</Label>
                      <p className="text-gray-600">{mockCaseData.startDate}</p>
                    </div>
                    <div>
                      <Label className="font-medium text-gray-900">End Date</Label>
                      <p className="text-gray-600">{mockCaseData.endDate}</p>
                    </div>
                    <div>
                      <Label className="font-medium text-gray-900">Total Duration</Label>
                      <p className="text-gray-600">{mockCaseData.totalDuration}</p>
                    </div>
                    <div>
                      <Label className="font-medium text-gray-900">Satisfaction Score</Label>
                      <div className="flex items-center space-x-1">
                        <Star className="w-4 h-4 text-yellow-500 fill-current" />
                        <span className="text-gray-600">{mockCaseData.patientSatisfaction}/5</span>
                      </div>
                    </div>
                  </div>
                  <div>
                    <Label className="font-medium text-gray-900">Providers Involved</Label>
                    <div className="mt-1 space-y-1">
                      {mockCaseData.providersInvolved.map((provider, index) => (
                        <Badge key={index} variant="secondary" className="mr-2">
                          {provider}
                        </Badge>
                      ))}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <Download className="w-5 h-5 mr-2" />
                  Final Documentation
                </CardTitle>
                <CardDescription>Download your complete case documentation</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <Button variant="outline" onClick={downloadCaseSummary} className="flex items-center">
                    <FileText className="w-4 h-4 mr-2" />
                    Case Summary PDF
                  </Button>
                  <Button variant="outline" className="flex items-center">
                    <FileText className="w-4 h-4 mr-2" />
                    Medical Timeline
                  </Button>
                  <Button variant="outline" className="flex items-center">
                    <FileText className="w-4 h-4 mr-2" />
                    Treatment Plan
                  </Button>
                  <Button variant="outline" className="flex items-center">
                    <FileText className="w-4 h-4 mr-2" />
                    Test Results
                  </Button>
                  <Button variant="outline" className="flex items-center">
                    <FileText className="w-4 h-4 mr-2" />
                    Provider Notes
                  </Button>
                  <Button variant="outline" className="flex items-center">
                    <FileText className="w-4 h-4 mr-2" />
                    Follow-up Instructions
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Outcome Assessment Tab */}
          <TabsContent value="outcome" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <Award className="w-5 h-5 mr-2" />
                  Outcome Assessment Form
                </CardTitle>
                <CardDescription>Help us understand the success of your treatment</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="space-y-2">
                  <Label>Was your treatment goal achieved?</Label>
                  <RadioGroup
                    value={outcomeAssessment.treatmentGoalAchieved}
                    onValueChange={(value) => setOutcomeAssessment(prev => ({...prev, treatmentGoalAchieved: value}))}
                    className="space-y-2"
                  >
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="yes" id="goal-yes" />
                      <Label htmlFor="goal-yes">Yes - Treatment goal fully achieved</Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="partially" id="goal-partially" />
                      <Label htmlFor="goal-partially">Partially - Some improvement but not fully resolved</Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="no" id="goal-no" />
                      <Label htmlFor="goal-no">No - Treatment goal not achieved</Label>
                    </div>
                  </RadioGroup>
                </div>

                <div className="space-y-2">
                  <Label>Satisfaction with outcome (1-10 scale)</Label>
                  <Slider
                    value={outcomeAssessment.satisfactionWithOutcome}
                    onValueChange={(value) => setOutcomeAssessment(prev => ({...prev, satisfactionWithOutcome: value}))}
                    max={10}
                    min={1}
                    step={1}
                    className="w-full"
                  />
                  <div className="flex justify-between text-xs text-gray-500">
                    <span>1 = Very dissatisfied</span>
                    <span className="font-medium">Score: {outcomeAssessment.satisfactionWithOutcome[0]}</span>
                    <span>10 = Extremely satisfied</span>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Would you use SANAD again?</Label>
                  <RadioGroup
                    value={outcomeAssessment.wouldUseAgain}
                    onValueChange={(value) => setOutcomeAssessment(prev => ({...prev, wouldUseAgain: value}))}
                    className="flex space-x-6"
                  >
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="yes" id="use-again-yes" />
                      <Label htmlFor="use-again-yes">Yes</Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="no" id="use-again-no" />
                      <Label htmlFor="use-again-no">No</Label>
                    </div>
                  </RadioGroup>
                </div>

                <div className="space-y-2">
                  <Label>Overall experience rating (1-5 stars)</Label>
                  <div className="flex space-x-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        onClick={() => setOutcomeAssessment(prev => ({...prev, overallExperience: [star]}))}
                        className={`w-10 h-10 ${star <= outcomeAssessment.overallExperience[0] ? 'text-yellow-500' : 'text-gray-300'}`}
                      >
                        <Star className="w-full h-full fill-current" />
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="additionalComments">Additional Comments</Label>
                  <Textarea
                    id="additionalComments"
                    placeholder="Share any additional thoughts about your experience..."
                    value={outcomeAssessment.additionalComments}
                    onChange={(e) => setOutcomeAssessment(prev => ({...prev, additionalComments: e.target.value}))}
                    className="min-h-24"
                  />
                </div>

                <Button onClick={handleOutcomeSubmit} className="w-full">
                  Submit Outcome Assessment
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Future Care Tab */}
          <TabsContent value="future-care" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <Calendar className="w-5 h-5 mr-2" />
                  Future Care Planning
                </CardTitle>
                <CardDescription>Plan your ongoing healthcare needs</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="space-y-2">
                  <Label>Do you need ongoing care?</Label>
                  <RadioGroup
                    value={ongoingCare.needed}
                    onValueChange={(value) => setOngoingCare(prev => ({...prev, needed: value}))}
                    className="space-y-2"
                  >
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="yes" id="ongoing-yes" />
                      <Label htmlFor="ongoing-yes">Yes - I need continued medical care</Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="no" id="ongoing-no" />
                      <Label htmlFor="ongoing-no">No - My treatment is complete</Label>
                    </div>
                  </RadioGroup>
                </div>

                <div className="space-y-2">
                  <Label>Preferred follow-up schedule</Label>
                  <Select 
                    value={ongoingCare.followUpSchedule} 
                    onValueChange={(value) => setOngoingCare(prev => ({...prev, followUpSchedule: value}))}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select follow-up frequency" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="weekly">Weekly check-ins</SelectItem>
                      <SelectItem value="biweekly">Every 2 weeks</SelectItem>
                      <SelectItem value="monthly">Monthly follow-ups</SelectItem>
                      <SelectItem value="quarterly">Quarterly reviews</SelectItem>
                      <SelectItem value="as-needed">As needed basis</SelectItem>
                      <SelectItem value="none">No follow-up needed</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>Subscription continuation</Label>
                  <RadioGroup
                    value={ongoingCare.subscriptionContinuation}
                    onValueChange={(value) => setOngoingCare(prev => ({...prev, subscriptionContinuation: value}))}
                    className="space-y-2"
                  >
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="continue" id="sub-continue" />
                      <Label htmlFor="sub-continue">Continue current subscription</Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="upgrade" id="sub-upgrade" />
                      <Label htmlFor="sub-upgrade">Upgrade subscription plan</Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="downgrade" id="sub-downgrade" />
                      <Label htmlFor="sub-downgrade">Downgrade subscription plan</Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="cancel" id="sub-cancel" />
                      <Label htmlFor="sub-cancel">Cancel subscription</Label>
                    </div>
                  </RadioGroup>
                </div>

                <div className="space-y-2">
                  <Label>Referral to other specialists needed?</Label>
                  <Textarea
                    placeholder="Describe any additional specialist referrals you might need..."
                    value={ongoingCare.specialistReferral}
                    onChange={(e) => setOngoingCare(prev => ({...prev, specialistReferral: e.target.value}))}
                    className="min-h-20"
                  />
                </div>

                <div className="space-y-2">
                  <Label>Preventive care recommendations</Label>
                  <Textarea
                    placeholder="Any preventive care measures you&apos;d like to discuss..."
                    value={ongoingCare.preventiveCare}
                    onChange={(e) => setOngoingCare(prev => ({...prev, preventiveCare: e.target.value}))}
                    className="min-h-20"
                  />
                </div>

                <Button className="w-full">
                  Save Future Care Plan
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Testimonial Tab */}
          <TabsContent value="testimonial" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <Heart className="w-5 h-5 mr-2" />
                  Share Your Success Story
                </CardTitle>
                <CardDescription>Help other patients by sharing your experience</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                  <h4 className="font-medium text-blue-900 mb-2">Why share your story?</h4>
                  <ul className="text-sm text-blue-800 space-y-1">
                    <li>• Help other patients feel confident about choosing SANAD</li>
                    <li>• Inspire others facing similar medical challenges</li>
                    <li>• Contribute to improving healthcare accessibility</li>
                    <li>• Build trust in our healthcare community</li>
                  </ul>
                </div>

                <div className="space-y-4">
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="shareStory"
                      checked={testimonialData.shareStory}
                      onCheckedChange={(checked: boolean) => setTestimonialData(prev => ({...prev, shareStory: checked}))}
                    />
                    <Label htmlFor="shareStory">I would like to share my success story</Label>
                  </div>

                  {testimonialData.shareStory && (
                    <>
                      <div className="space-y-2">
                        <Label htmlFor="testimonialText">Your Success Story</Label>
                        <Textarea
                          id="testimonialText"
                          placeholder="Share your experience with SANAD - how we helped you, what the outcome was, and how you feel about the service..."
                          value={testimonialData.testimonialText}
                          onChange={(e) => setTestimonialData(prev => ({...prev, testimonialText: e.target.value}))}
                          className="min-h-32"
                          maxLength={1000}
                        />
                        <p className="text-xs text-gray-500">{testimonialData.testimonialText.length}/1000 characters</p>
                      </div>

                      <div className="space-y-3">
                        <div className="flex items-center space-x-2">
                          <Checkbox
                            id="permissionToUse"
                            checked={testimonialData.permissionToUse}
                            onCheckedChange={(checked: boolean) => setTestimonialData(prev => ({...prev, permissionToUse: checked}))}
                          />
                          <Label htmlFor="permissionToUse">I give permission to use my testimonial on SANAD&apos;s website and marketing materials</Label>
                        </div>

                        <div className="flex items-center space-x-2">
                          <Checkbox
                            id="photoPermission"
                            checked={testimonialData.photoPermission}
                            onCheckedChange={(checked: boolean) => setTestimonialData(prev => ({...prev, photoPermission: checked}))}
                          />
                          <Label htmlFor="photoPermission">I give permission to use my photo with the testimonial</Label>
                        </div>

                        <div className="flex items-center space-x-2">
                          <Checkbox
                            id="contactForCaseStudy"
                            checked={testimonialData.contactForCaseStudy}
                            onCheckedChange={(checked: boolean) => setTestimonialData(prev => ({...prev, contactForCaseStudy: checked}))}
                          />
                          <Label htmlFor="contactForCaseStudy">I&apos;m open to being contacted for a detailed case study</Label>
                        </div>
                      </div>
                    </>
                  )}
                </div>

                <Button onClick={handleTestimonialSubmit} className="w-full" disabled={!testimonialData.shareStory}>
                  <Heart className="w-4 h-4 mr-2" />
                  Share My Story
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Referral Tab */}
          <TabsContent value="referral" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <Users className="w-5 h-5 mr-2" />
                  Refer Friends & Family
                </CardTitle>
                <CardDescription>Help others discover quality healthcare through SANAD</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                  <h4 className="font-medium text-green-900 mb-2">Referral Rewards Program</h4>
                  <ul className="text-sm text-green-800 space-y-1">
                    <li>• Get AED 100 credit for each successful referral</li>
                    <li>• Your friend gets 50% off their first consultation</li>
                    <li>• Unlimited referrals with no cap on rewards</li>
                    <li>• Track your referrals in your dashboard</li>
                  </ul>
                </div>

                <div className="space-y-4">
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="referFriends"
                      checked={referralData.referFriends}
                      onCheckedChange={(checked: boolean) => setReferralData(prev => ({...prev, referFriends: checked}))}
                    />
                    <Label htmlFor="referFriends">I would like to refer friends and family to SANAD</Label>
                  </div>

                  {referralData.referFriends && (
                    <>
                      <div className="space-y-2">
                        <Label>Referral Contacts</Label>
                        <div className="space-y-2">
                          <Input placeholder="Friend's name and email" />
                          <Input placeholder="Family member's name and email" />
                          <Button variant="outline" size="sm">
                            <Plus className="w-4 h-4 mr-2" />
                            Add Another Contact
                          </Button>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <Label>Share on Social Media</Label>
                        <div className="flex space-x-4">
                          <Button variant="outline" className="flex items-center">
                            <Share2 className="w-4 h-4 mr-2" />
                            WhatsApp
                          </Button>
                          <Button variant="outline" className="flex items-center">
                            <Share2 className="w-4 h-4 mr-2" />
                            Facebook
                          </Button>
                          <Button variant="outline" className="flex items-center">
                            <Share2 className="w-4 h-4 mr-2" />
                            LinkedIn
                          </Button>
                        </div>
                      </div>
                    </>
                  )}
                </div>

                <Button className="w-full" disabled={!referralData.referFriends}>
                  <Gift className="w-4 h-4 mr-2" />
                  Send Referrals
                </Button>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}

