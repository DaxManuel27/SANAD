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
import { Progress } from "@/components/ui/progress";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  Calendar,
  Clock,
  TrendingUp,
  Heart,
  Activity,
  FileText,
  Star,
  MessageSquare,
  AlertCircle,
  CheckCircle,
  Plus,
  Download
} from "lucide-react";

// Mock data for progress tracking
const mockProgressData = {
  caseId: "CASE-001",
  caseTitle: "Chronic Back Pain Treatment",
  startDate: "2024-01-15",
  currentStage: "In Treatment",
  overallProgress: 65,
  assignedDoctor: "Dr. Sarah Ahmed"
};

const mockTimeline = [
  { date: "2024-01-15", event: "Case Submitted", status: "completed", description: "Initial case submission with symptoms" },
  { date: "2024-01-16", event: "Medical Review", status: "completed", description: "Case reviewed by medical team" },
  { date: "2024-01-18", event: "Provider Matched", status: "completed", description: "Matched with Dr. Sarah Ahmed" },
  { date: "2024-01-20", event: "First Consultation", status: "completed", description: "Initial consultation completed" },
  { date: "2024-01-22", event: "MRI Ordered", status: "completed", description: "MRI scan scheduled and completed" },
  { date: "2024-01-25", event: "Treatment Plan", status: "active", description: "Treatment plan developed and started" },
  { date: "2024-01-28", event: "Follow-up Consultation", status: "pending", description: "Progress review scheduled" },
  { date: "2024-02-05", event: "Treatment Evaluation", status: "pending", description: "Evaluate treatment effectiveness" }
];

const mockSymptomData = [
  { date: "2024-01-15", painLevel: 8, functionalImpact: 7, mood: 4 },
  { date: "2024-01-18", painLevel: 7, functionalImpact: 6, mood: 5 },
  { date: "2024-01-22", painLevel: 6, functionalImpact: 5, mood: 6 },
  { date: "2024-01-25", painLevel: 4, functionalImpact: 4, mood: 7 },
  { date: "2024-01-28", painLevel: 3, functionalImpact: 3, mood: 8 }
];

export default function ProgressTracking() {
  const [activeTab, setActiveTab] = useState("overview");
  const [dailyLog, setDailyLog] = useState({
    feeling: 7,
    followingTreatment: "yes",
    newSymptoms: "",
    concerns: "",
    needSupport: "no"
  });
  const [feedback, setFeedback] = useState({
    providerSatisfaction: 5,
    sanadServiceQuality: 5,
    communicationEffectiveness: 5,
    overallSatisfaction: 5,
    npsScore: 9,
    comments: ""
  });

  const handleDailyLogSubmit = () => {
    // TODO(deploy): persist dailyLog to Supabase (do not log PHI to the console)
    alert("Daily progress logged successfully!");
  };

  const handleFeedbackSubmit = () => {
    // TODO(deploy): persist feedback to Supabase case_feedback (no PHI in logs)
    alert("Thank you for your feedback!");
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed': return 'text-green-600';
      case 'active': return 'text-blue-600';
      case 'pending': return 'text-yellow-600';
      default: return 'text-gray-600';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'completed': return <CheckCircle className="w-4 h-4 text-green-600" />;
      case 'active': return <Activity className="w-4 h-4 text-blue-600" />;
      case 'pending': return <Clock className="w-4 h-4 text-yellow-600" />;
      default: return <AlertCircle className="w-4 h-4 text-gray-600" />;
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Treatment Progress Tracking</h1>
              <p className="text-gray-600">Case: {mockProgressData.caseTitle} (ID: {mockProgressData.caseId})</p>
            </div>
            <div className="text-right">
              <div className="text-lg font-semibold text-blue-600">{mockProgressData.overallProgress}% Complete</div>
              <p className="text-sm text-gray-500">Started {mockProgressData.startDate}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="grid w-full grid-cols-5">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="timeline">Timeline</TabsTrigger>
            <TabsTrigger value="symptoms">Symptom Tracker</TabsTrigger>
            <TabsTrigger value="daily-log">Daily Check-in</TabsTrigger>
            <TabsTrigger value="feedback">Feedback</TabsTrigger>
          </TabsList>

          {/* Overview Tab */}
          <TabsContent value="overview" className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center">
                    <TrendingUp className="w-5 h-5 mr-2" />
                    Overall Progress
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="flex justify-between text-sm">
                      <span>Treatment Progress</span>
                      <span>{mockProgressData.overallProgress}%</span>
                    </div>
                    <Progress value={mockProgressData.overallProgress} className="h-3" />
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span>Current Stage:</span>
                        <Badge variant="secondary">{mockProgressData.currentStage}</Badge>
                      </div>
                      <div className="flex justify-between">
                        <span>Assigned Doctor:</span>
                        <span>{mockProgressData.assignedDoctor}</span>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center">
                    <Heart className="w-5 h-5 mr-2" />
                    Health Metrics
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="flex justify-between items-center">
                      <span className="text-sm">Pain Level Trend</span>
                      <div className="flex items-center space-x-1">
                        <TrendingUp className="w-4 h-4 text-green-500" />
                        <span className="text-green-600 font-medium">Improving</span>
                      </div>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-sm">Functional Impact</span>
                      <div className="flex items-center space-x-1">
                        <TrendingUp className="w-4 h-4 text-green-500" />
                        <span className="text-green-600 font-medium">Better</span>
                      </div>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-sm">Treatment Adherence</span>
                      <span className="text-blue-600 font-medium">95%</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-sm">Last Check-in</span>
                      <span className="text-gray-600">Today</span>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center">
                    <Calendar className="w-5 h-5 mr-2" />
                    Upcoming Activities
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <div className="flex items-center space-x-3 p-2 bg-blue-50 rounded-lg">
                      <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                      <div className="flex-1">
                        <p className="text-sm font-medium">Follow-up Consultation</p>
                        <p className="text-xs text-gray-500">Jan 28, 2:00 PM</p>
                      </div>
                    </div>
                    <div className="flex items-center space-x-3 p-2 bg-green-50 rounded-lg">
                      <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                      <div className="flex-1">
                        <p className="text-sm font-medium">Physical Therapy</p>
                        <p className="text-xs text-gray-500">Jan 30, 10:00 AM</p>
                      </div>
                    </div>
                    <div className="flex items-center space-x-3 p-2 bg-purple-50 rounded-lg">
                      <div className="w-2 h-2 bg-purple-500 rounded-full"></div>
                      <div className="flex-1">
                        <p className="text-sm font-medium">Progress Evaluation</p>
                        <p className="text-xs text-gray-500">Feb 5, 11:00 AM</p>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Timeline Tab */}
          <TabsContent value="timeline" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <Clock className="w-5 h-5 mr-2" />
                  Treatment Timeline
                </CardTitle>
                <CardDescription>Complete history of your case progress</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {mockTimeline.map((event: any, index: number) => (
                    <div key={index} className="flex items-start space-x-4">
                      <div className="flex flex-col items-center">
                        {getStatusIcon(event.status)}
                        {index < mockTimeline.length - 1 && (
                          <div className="w-px h-12 bg-gray-200 mt-2"></div>
                        )}
                      </div>
                      <div className="flex-1 pb-4">
                        <div className="flex items-center space-x-2 mb-1">
                          <h4 className="font-medium text-gray-900">{event.event}</h4>
                          <span className={`text-xs font-medium ${getStatusColor(event.status)}`}>
                            {event.status.toUpperCase()}
                          </span>
                        </div>
                        <p className="text-sm text-gray-600 mb-1">{event.description}</p>
                        <p className="text-xs text-gray-500">{event.date}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Symptom Tracker Tab */}
          <TabsContent value="symptoms" className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center">
                    <Activity className="w-5 h-5 mr-2" />
                    Symptom Trends
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div>
                      <div className="flex justify-between text-sm mb-2">
                        <span>Pain Level Trend</span>
                        <span className="text-green-600 font-medium">Improving ↓</span>
                      </div>
                      <div className="h-24 bg-gradient-to-r from-red-100 via-yellow-100 to-green-100 rounded-lg flex items-end p-2 space-x-1">
                        {mockSymptomData.map((data: any, index: number) => (
                          <div
                            key={index}
                            className="flex-1 bg-blue-500 rounded-sm"
                            style={{ height: `${(10 - data.painLevel) * 8}%` }}
                            title={`${data.date}: Pain Level ${data.painLevel}`}
                          ></div>
                        ))}
                      </div>
                      <div className="flex justify-between text-xs text-gray-500 mt-1">
                        <span>Jan 15</span>
                        <span>Jan 28</span>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Log Today&apos;s Symptoms</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <Label>Current Pain Level (0-10)</Label>
                    <Slider
                      defaultValue={[3]}
                      max={10}
                      min={0}
                      step={1}
                      className="w-full"
                    />
                    <div className="flex justify-between text-xs text-gray-500 mt-1">
                      <span>0 = No pain</span>
                      <span>10 = Worst pain</span>
                    </div>
                  </div>

                  <div>
                    <Label>Medication Adherence</Label>
                    <RadioGroup defaultValue="yes" className="flex space-x-6">
                      <div className="flex items-center space-x-2">
                        <RadioGroupItem value="yes" id="yes" />
                        <Label htmlFor="yes">Yes</Label>
                      </div>
                      <div className="flex items-center space-x-2">
                        <RadioGroupItem value="partially" id="partially" />
                        <Label htmlFor="partially">Partially</Label>
                      </div>
                      <div className="flex items-center space-x-2">
                        <RadioGroupItem value="no" id="no" />
                        <Label htmlFor="no">No</Label>
                      </div>
                    </RadioGroup>
                  </div>

                  <div>
                    <Label htmlFor="sideEffects">Side Effects or New Symptoms</Label>
                    <Textarea
                      id="sideEffects"
                      placeholder="Report any side effects or new symptoms..."
                      className="min-h-20"
                    />
                  </div>

                  <Button className="w-full">
                    <Plus className="w-4 h-4 mr-2" />
                    Log Todays Progress
                  </Button>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Daily Check-in Tab */}
          <TabsContent value="daily-log" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <Heart className="w-5 h-5 mr-2" />
                  Daily Check-in Form
                </CardTitle>
                <CardDescription>Help us monitor your progress with a quick daily update</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="space-y-2">
                  <Label>How are you feeling today? (Scale 1-10)</Label>
                  <Slider
                    value={[dailyLog.feeling]}
                    onValueChange={(value) => setDailyLog(prev => ({...prev, feeling: value[0]}))}
                    max={10}
                    min={1}
                    step={1}
                    className="w-full"
                  />
                  <div className="flex justify-between text-xs text-gray-500">
                    <span>1 = Very poor</span>
                    <span className="font-medium">Current: {dailyLog.feeling}</span>
                    <span>10 = Excellent</span>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Are you following your treatment plan?</Label>
                  <RadioGroup
                    value={dailyLog.followingTreatment}
                    onValueChange={(value) => setDailyLog(prev => ({...prev, followingTreatment: value}))}
                    className="flex space-x-6"
                  >
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="yes" id="following-yes" />
                      <Label htmlFor="following-yes">Yes</Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="partially" id="following-partially" />
                      <Label htmlFor="following-partially">Partially</Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="no" id="following-no" />
                      <Label htmlFor="following-no">No</Label>
                    </div>
                  </RadioGroup>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="newSymptoms">Any new symptoms?</Label>
                  <Textarea
                    id="newSymptoms"
                    placeholder="Describe any new symptoms or changes..."
                    value={dailyLog.newSymptoms}
                    onChange={(e) => setDailyLog(prev => ({...prev, newSymptoms: e.target.value}))}
                    className="min-h-20"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="concerns">Any concerns?</Label>
                  <Textarea
                    id="concerns"
                    placeholder="Share any concerns or questions..."
                    value={dailyLog.concerns}
                    onChange={(e) => setDailyLog(prev => ({...prev, concerns: e.target.value}))}
                    className="min-h-20"
                  />
                </div>

                <div className="space-y-2">
                  <Label>Do you need additional support?</Label>
                  <RadioGroup
                    value={dailyLog.needSupport}
                    onValueChange={(value) => setDailyLog(prev => ({...prev, needSupport: value}))}
                    className="flex space-x-6"
                  >
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="yes" id="support-yes" />
                      <Label htmlFor="support-yes">Yes</Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="no" id="support-no" />
                      <Label htmlFor="support-no">No</Label>
                    </div>
                  </RadioGroup>
                </div>

                <Button onClick={handleDailyLogSubmit} className="w-full">
                  Submit Daily Check-in
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Feedback Tab */}
          <TabsContent value="feedback" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <Star className="w-5 h-5 mr-2" />
                  Treatment Experience Feedback
                </CardTitle>
                <CardDescription>Help us improve by sharing your experience</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <Label>Provider Satisfaction (1-5 stars)</Label>
                    <div className="flex space-x-1">
                      {[1, 2, 3, 4, 5].map((star: number) => (
                        <button
                          key={star}
                          onClick={() => setFeedback(prev => ({...prev, providerSatisfaction: star}))}
                          className={`w-8 h-8 ${star <= feedback.providerSatisfaction ? 'text-yellow-500' : 'text-gray-300'}`}
                        >
                          <Star className="w-full h-full fill-current" />
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label>SANAD Service Quality (1-5 stars)</Label>
                    <div className="flex space-x-1">
                      {[1, 2, 3, 4, 5].map((star: number) => (
                        <button
                          key={star}
                          onClick={() => setFeedback(prev => ({...prev, sanadServiceQuality: star}))}
                          className={`w-8 h-8 ${star <= feedback.sanadServiceQuality ? 'text-yellow-500' : 'text-gray-300'}`}
                        >
                          <Star className="w-full h-full fill-current" />
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label>Communication Effectiveness (1-5 stars)</Label>
                    <div className="flex space-x-1">
                      {[1, 2, 3, 4, 5].map((star: number) => (
                        <button
                          key={star}
                          onClick={() => setFeedback(prev => ({...prev, communicationEffectiveness: star}))}
                          className={`w-8 h-8 ${star <= feedback.communicationEffectiveness ? 'text-yellow-500' : 'text-gray-300'}`}
                        >
                          <Star className="w-full h-full fill-current" />
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Overall Journey Satisfaction (1-5 stars)</Label>
                  <div className="flex space-x-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        onClick={() => setFeedback(prev => ({...prev, overallSatisfaction: star}))}
                        className={`w-10 h-10 ${star <= feedback.overallSatisfaction ? 'text-yellow-500' : 'text-gray-300'}`}
                      >
                        <Star className="w-full h-full fill-current" />
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Likelihood to Recommend SANAD (0-10)</Label>
                  <Slider
                    value={[feedback.npsScore]}
                    onValueChange={(value) => setFeedback(prev => ({...prev, npsScore: value[0]}))}
                    max={10}
                    min={0}
                    step={1}
                    className="w-full"
                  />
                  <div className="flex justify-between text-xs text-gray-500">
                    <span>0 = Not likely</span>
                    <span className="font-medium">Score: {feedback.npsScore}</span>
                    <span>10 = Extremely likely</span>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="comments">Additional Comments</Label>
                  <Textarea
                    id="comments"
                    placeholder="Share any additional feedback or suggestions..."
                    value={feedback.comments}
                    onChange={(e) => setFeedback(prev => ({...prev, comments: e.target.value}))}
                    className="min-h-24"
                  />
                </div>

                <Button onClick={handleFeedbackSubmit} className="w-full">
                  Submit Feedback
                </Button>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}

