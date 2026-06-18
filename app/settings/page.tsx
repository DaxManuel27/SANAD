"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  User,
  Bell,
  Shield,
  CreditCard,
  Globe,
  Loader2
} from "lucide-react";
import { createClient } from "@/libs/supabase/client";

export default function AccountSettings() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [user, setUser] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);
  const [message, setMessage] = useState({ type: "", text: "" });

  const [personalInfo, setPersonalInfo] = useState({
    fullName: "",
    email: "",
    phone: "",
    dateOfBirth: "",
    gender: "",
    nationality: "",
    emirate: "",
    cityArea: ""
  });

  const [preferences, setPreferences] = useState({
    language: "english",
    role: "patient"
  });

  const [notifications, setNotifications] = useState({
    careReminders: true,
    caseUpdates: true,
    healthTips: false
  });

  useEffect(() => {
    const fetchUserData = async () => {
      const supabase = createClient();
      
      const { data: { user } } = await supabase.auth.getUser();
      
      if (!user) {
        router.push("/login");
        return;
      }

      setUser(user);

      // Fetch profile from profiles table
      const { data: profileData } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .single();

      if (profileData) {
        setProfile(profileData);
        setPersonalInfo({
          fullName: profileData.full_name || "",
          email: user.email || "",
          phone: profileData.phone || "",
          dateOfBirth: profileData.date_of_birth || "",
          gender: profileData.gender || "",
          nationality: profileData.nationality || "",
          emirate: profileData.emirate || "",
          cityArea: profileData.city_area || ""
        });
        setPreferences({
          language: profileData.preferred_language || "english",
          role: profileData.role || "patient"
        });
      } else {
        // Profile doesn't exist yet, use auth metadata
        setPersonalInfo({
          fullName: user.user_metadata?.full_name || "",
          email: user.email || "",
          phone: user.user_metadata?.phone || "",
          dateOfBirth: "",
          gender: "",
          nationality: "",
          emirate: "",
          cityArea: ""
        });
      }

      setIsLoading(false);
    };

    fetchUserData();
  }, [router]);

  const handleSavePersonalInfo = async () => {
    setIsSaving(true);
    setMessage({ type: "", text: "" });

    try {
      const supabase = createClient();

      const { error } = await supabase
        .from("profiles")
        .upsert({
          id: user.id,
          full_name: personalInfo.fullName,
          phone: personalInfo.phone,
          date_of_birth: personalInfo.dateOfBirth || null,
          gender: personalInfo.gender || null,
          nationality: personalInfo.nationality || null,
          emirate: personalInfo.emirate || null,
          city_area: personalInfo.cityArea || null,
          updated_at: new Date().toISOString()
        });

      if (error) throw error;

      setMessage({ type: "success", text: "Personal information saved successfully!" });
    } catch (error: any) {
      console.error("Error saving:", error);
      setMessage({ type: "error", text: error.message || "Failed to save. Please try again." });
    } finally {
      setIsSaving(false);
    }
  };

  const handleSavePreferences = async () => {
    setIsSaving(true);
    setMessage({ type: "", text: "" });

    try {
      const supabase = createClient();

      const { error } = await supabase
        .from("profiles")
        .update({
          preferred_language: preferences.language,
          updated_at: new Date().toISOString()
        })
        .eq("id", user.id);

      if (error) throw error;

      setMessage({ type: "success", text: "Preferences saved successfully!" });
    } catch (error: any) {
      console.error("Error saving:", error);
      setMessage({ type: "error", text: error.message || "Failed to save. Please try again." });
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <h1 className="text-2xl font-bold text-gray-900">Account Settings</h1>
          <p className="text-gray-600">Manage your personal information and preferences</p>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {message.text && (
          <div className={`mb-6 p-4 rounded-lg ${message.type === "success" ? "bg-green-50 text-green-800 border border-green-200" : "bg-red-50 text-red-800 border border-red-200"}`}>
            {message.text}
          </div>
        )}

        <Tabs defaultValue="personal" className="space-y-6">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="personal">Personal Info</TabsTrigger>
            <TabsTrigger value="preferences">Preferences</TabsTrigger>
            <TabsTrigger value="notifications">Notifications</TabsTrigger>
            <TabsTrigger value="subscription">Subscription</TabsTrigger>
          </TabsList>

          {/* Personal Information */}
          <TabsContent value="personal">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <User className="w-5 h-5 mr-2" />
                  Personal Information
                </CardTitle>
                <CardDescription>Update your personal details and contact information</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="fullName">Full Name</Label>
                    <Input
                      id="fullName"
                      placeholder="Enter your full name"
                      value={personalInfo.fullName}
                      onChange={(e) => setPersonalInfo(prev => ({...prev, fullName: e.target.value}))}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="email">Email Address</Label>
                    <Input
                      id="email"
                      type="email"
                      value={personalInfo.email}
                      disabled
                      className="bg-gray-50"
                    />
                    <p className="text-xs text-gray-500">Email cannot be changed</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="phone">Phone Number</Label>
                    <Input
                      id="phone"
                      placeholder="Enter your phone number"
                      value={personalInfo.phone}
                      onChange={(e) => setPersonalInfo(prev => ({...prev, phone: e.target.value}))}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="dateOfBirth">Date of Birth</Label>
                    <Input
                      id="dateOfBirth"
                      type="date"
                      value={personalInfo.dateOfBirth}
                      onChange={(e) => setPersonalInfo(prev => ({...prev, dateOfBirth: e.target.value}))}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Gender</Label>
                    <Select 
                      value={personalInfo.gender} 
                      onValueChange={(value) => setPersonalInfo(prev => ({...prev, gender: value}))}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select gender" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="male">Male</SelectItem>
                        <SelectItem value="female">Female</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Nationality</Label>
                    <Select 
                      value={personalInfo.nationality} 
                      onValueChange={(value) => setPersonalInfo(prev => ({...prev, nationality: value}))}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select nationality" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="emirati">Emirati</SelectItem>
                        <SelectItem value="indian">Indian</SelectItem>
                        <SelectItem value="pakistani">Pakistani</SelectItem>
                        <SelectItem value="bangladeshi">Bangladeshi</SelectItem>
                        <SelectItem value="filipino">Filipino</SelectItem>
                        <SelectItem value="other">Other</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Emirate</Label>
                    <Select 
                      value={personalInfo.emirate} 
                      onValueChange={(value) => setPersonalInfo(prev => ({...prev, emirate: value}))}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select emirate" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="abu-dhabi">Abu Dhabi</SelectItem>
                        <SelectItem value="dubai">Dubai</SelectItem>
                        <SelectItem value="sharjah">Sharjah</SelectItem>
                        <SelectItem value="ajman">Ajman</SelectItem>
                        <SelectItem value="ras-al-khaimah">Ras Al Khaimah</SelectItem>
                        <SelectItem value="fujairah">Fujairah</SelectItem>
                        <SelectItem value="umm-al-quwain">Umm Al Quwain</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="cityArea">City/Area</Label>
                    <Input
                      id="cityArea"
                      placeholder="Enter your city or area"
                      value={personalInfo.cityArea}
                      onChange={(e) => setPersonalInfo(prev => ({...prev, cityArea: e.target.value}))}
                    />
                  </div>
                </div>

                <Button 
                  className="w-full md:w-auto" 
                  onClick={handleSavePersonalInfo}
                  disabled={isSaving}
                >
                  {isSaving ? "Saving..." : "Save Changes"}
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Preferences */}
          <TabsContent value="preferences">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <Globe className="w-5 h-5 mr-2" />
                  Preferences
                </CardTitle>
                <CardDescription>Customize your platform experience</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Preferred Language</Label>
                    <Select 
                      value={preferences.language} 
                      onValueChange={(value) => setPreferences(prev => ({...prev, language: value}))}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="english">English</SelectItem>
                        <SelectItem value="arabic">Arabic</SelectItem>
                        <SelectItem value="hindi">Hindi</SelectItem>
                        <SelectItem value="urdu">Urdu</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  
                </div>

                <Button onClick={handleSavePreferences} disabled={isSaving}>
                  {isSaving ? "Saving..." : "Save Preferences"}
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Notifications */}
          <TabsContent value="notifications">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <Bell className="w-5 h-5 mr-2" />
                  Notification Settings
                </CardTitle>
                <CardDescription>Manage how you receive notifications</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <Label>Care Reminders</Label>
                      <p className="text-sm text-gray-500">Get reminded about medication refills and upcoming lab tests</p>
                    </div>
                    <Checkbox
                      checked={notifications.careReminders}
                      onCheckedChange={(checked: boolean) => setNotifications(prev => ({...prev, careReminders: checked}))}
                    />
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <div>
                      <Label>Case Updates</Label>
                      <p className="text-sm text-gray-500">Notifications about your case progress</p>
                    </div>
                    <Checkbox 
                      checked={notifications.caseUpdates}
                      onCheckedChange={(checked: boolean) => setNotifications(prev => ({...prev, caseUpdates: checked}))}
                    />
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <div>
                      <Label>Health Tips</Label>
                      <p className="text-sm text-gray-500">Receive health tips and wellness content</p>
                    </div>
                    <Checkbox 
                      checked={notifications.healthTips}
                      onCheckedChange={(checked: boolean) => setNotifications(prev => ({...prev, healthTips: checked}))}
                    />
                  </div>
                </div>

                <Button>Save Notification Settings</Button>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Subscription */}
          <TabsContent value="subscription">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <CreditCard className="w-5 h-5 mr-2" />
                  Subscription Management
                </CardTitle>
                <CardDescription>Manage your subscription plan</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="bg-gray-50 border border-gray-200 rounded-lg p-6 text-center">
                  <h4 className="font-medium text-gray-900 mb-2">Current Plan</h4>
                  <p className="text-gray-600 text-lg mb-4">No active subscription</p>
                  <p className="text-sm text-gray-500 mb-4">
                    Subscribe to a plan to access premium features and priority support.
                  </p>
                  <Button onClick={() => router.push("/plans")}>
                    View Available Plans
                  </Button>
                </div>

                <div className="border-t pt-6">
                  <h4 className="font-medium text-gray-900 mb-4">Plan Features Coming Soon:</h4>
                  <ul className="space-y-2 text-sm text-gray-600">
                    <li>• Priority case review</li>
                    <li>• Extended AI consultations</li>
                    <li>• Family member accounts</li>
                    <li>• Premium provider network access</li>
                  </ul>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        {/* Back to Dashboard */}
        <div className="mt-8 text-center">
          <Button variant="outline" onClick={() => router.push("/dashboard")}>
            Back to Dashboard
          </Button>
        </div>
      </div>
    </div>
  );
}
