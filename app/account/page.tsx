"use client";

import { useState, useEffect } from "react";
import { createClient } from "@/libs/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

export default function AccountSettings() {
  const supabase = createClient();
  const router = useRouter();
  const [userType, setUserType] = useState<string>("patient");
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [user, setUser] = useState<any>(null);
  const [message, setMessage] = useState({ type: "", text: "" });

  useEffect(() => {
    const fetchUserAndDetails = async () => {
      // Get current user
      const { data: { user } } = await supabase.auth.getUser();
      
      if (!user) {
        router.push("/login");
        return;
      }
      
      setUser(user);

      // Get user profile from profiles table
      const { data: profile } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .single();
      
      if (profile?.role) {
        setUserType(profile.role);
      }
      
      setIsLoading(false);
    };

    fetchUserAndDetails();
  }, [supabase, router]);

  const handleUpdateUserType = async () => {
    setIsSaving(true);
    setMessage({ type: "", text: "" });
    
    try {
      if (!user) {
        throw new Error("User not authenticated");
      }

      // Update role in profiles table
      const { error } = await supabase
        .from("profiles")
        .upsert({
          id: user.id,
          role: userType,
          full_name: user.user_metadata?.full_name || "",
          phone: user.user_metadata?.phone || "",
          updated_at: new Date().toISOString()
        });
      
      if (error) {
        throw error;
      }
      
      setMessage({ type: "success", text: "User role updated successfully!" });
      
      // Redirect to dashboard after a delay
      setTimeout(() => {
        router.push("/dashboard");
      }, 1500);
    } catch (error: any) {
      console.error("Error updating user role:", error);
      setMessage({ type: "error", text: error.message || "Failed to update. Please try again." });
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <main className="min-h-screen py-10 px-4 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </main>
    );
  }

  return (
    <main className="min-h-screen py-10 px-4 bg-gradient-to-br from-slate-50 to-blue-50">
      <div className="max-w-2xl mx-auto">
        <h1 className="text-3xl font-bold mb-8">Account Settings</h1>
        
        {message.text && (
          <div className={`mb-6 p-4 rounded-lg ${message.type === "success" ? "bg-green-50 text-green-800 border border-green-200" : "bg-red-50 text-red-800 border border-red-200"}`}>
            {message.text}
          </div>
        )}
        
        <Card className="mb-8">
          <CardHeader>
            <CardTitle>User Profile</CardTitle>
            <CardDescription>
              Set your user type to access the appropriate dashboard view.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-6">
              <div>
                <h3 className="text-lg font-medium mb-3">User Type</h3>
                <p className="text-gray-500 mb-4">
                  Select your user type in the SANAD healthcare platform.
                </p>
                
                <div className="space-y-4">
                  <label className={`flex items-start space-x-3 p-4 rounded-md border cursor-pointer transition-all duration-200 ${userType === "patient" ? "bg-blue-50 border-blue-200 shadow-sm" : "bg-white border-gray-200 hover:bg-gray-50"}`}>
                    <input
                      type="radio"
                      name="userType"
                      value="patient"
                      checked={userType === "patient"}
                      onChange={() => setUserType("patient")}
                      className="mt-1 h-4 w-4 text-blue-600 border-gray-300 focus:ring-blue-500"
                    />
                    <div className="space-y-1.5">
                      <span className="text-base font-medium">Patient</span>
                      <p className="text-sm text-gray-500">
                        Register as a patient to receive medical care and support.
                      </p>
                    </div>
                  </label>
                  
                  <label className={`flex items-start space-x-3 p-4 rounded-md border cursor-pointer transition-all duration-200 ${userType === "caregiver" ? "bg-blue-50 border-blue-200 shadow-sm" : "bg-white border-gray-200 hover:bg-gray-50"}`}>
                    <input
                      type="radio"
                      name="userType"
                      value="caregiver"
                      checked={userType === "caregiver"}
                      onChange={() => setUserType("caregiver")}
                      className="mt-1 h-4 w-4 text-blue-600 border-gray-300 focus:ring-blue-500"
                    />
                    <div className="space-y-1.5">
                      <span className="text-base font-medium">Doctor / Caregiver</span>
                      <p className="text-sm text-gray-500">
                        Register as a doctor, nurse, or healthcare professional to provide care.
                      </p>
                    </div>
                  </label>
                  
                  <label className={`flex items-start space-x-3 p-4 rounded-md border cursor-pointer transition-all duration-200 ${userType === "charity" ? "bg-blue-50 border-blue-200 shadow-sm" : "bg-white border-gray-200 hover:bg-gray-50"}`}>
                    <input
                      type="radio"
                      name="userType"
                      value="charity"
                      checked={userType === "charity"}
                      onChange={() => setUserType("charity")}
                      className="mt-1 h-4 w-4 text-blue-600 border-gray-300 focus:ring-blue-500"
                    />
                    <div className="space-y-1.5">
                      <span className="text-base font-medium">Charity Organization</span>
                      <p className="text-sm text-gray-500">
                        Register as a charity to provide financial support for healthcare services.
                      </p>
                    </div>
                  </label>
                </div>
              </div>
              
              <Button 
                onClick={handleUpdateUserType} 
                className="w-full bg-blue-600 hover:bg-blue-700"
                disabled={isSaving}
              >
                {isSaving ? (
                  <div className="flex items-center">
                    <Loader2 className="animate-spin -ml-1 mr-3 h-5 w-5" />
                    Updating...
                  </div>
                ) : "Save User Type"}
              </Button>
            </div>
          </CardContent>
        </Card>

        <div className="text-center">
          <Button variant="outline" onClick={() => router.push("/dashboard")}>
            Back to Dashboard
          </Button>
        </div>
      </div>
    </main>
  );
}
