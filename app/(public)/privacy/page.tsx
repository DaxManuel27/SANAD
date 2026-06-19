"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { 
  Shield,
  Lock,
  Eye,
  FileText,
  Users,
  Globe,
  AlertTriangle,
  Mail,
  Phone
} from "lucide-react";
import { useState } from "react";

const privacyPrinciples = [
  {
    title: "Data Minimization",
    description: "We only collect information necessary for providing healthcare services",
    icon: Shield
  },
  {
    title: "Encryption & Security", 
    description: "All data is encrypted in transit and at rest using industry-standard protocols",
    icon: Lock
  },
  {
    title: "Transparency",
    description: "Clear information about how your data is used and shared",
    icon: Eye
  },
  {
    title: "User Control",
    description: "You control your data and can modify or delete it at any time",
    icon: Users
  }
];

const dataTypes = [
  {
    category: "Personal Information",
    items: ["Name, date of birth, contact details", "Emirates ID and nationality", "Emergency contact information"],
    purpose: "Account creation and identity verification",
    retention: "Retained while account is active"
  },
  {
    category: "Medical Information",
    items: ["Symptoms and medical history", "Current medications and allergies", "Test results and medical documents"],
    purpose: "Providing appropriate healthcare services",
    retention: "Retained for 7 years as per UAE healthcare regulations"
  },
  {
    category: "Usage Data",
    items: ["Platform usage patterns", "Feature interactions", "Performance analytics"],
    purpose: "Improving platform functionality and user experience",
    retention: "Aggregated data retained indefinitely, personal identifiers removed after 2 years"
  }
];

export default function PrivacyPolicy() {
  const [consentSettings, setConsentSettings] = useState({
    dataProcessing: true,
    marketingCommunications: false,
    dataSharing: false,
    analyticsTracking: true,
    thirdPartyIntegration: true
  });

  const handleConsentUpdate = () => {
    // TODO(deploy): persist consentSettings to Supabase (no PHI/PII in logs)
    alert("Your privacy preferences have been updated successfully.");
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="text-center">
            <h1 className="text-4xl font-bold text-gray-900 mb-4">Privacy Policy</h1>
            <p className="text-xl text-gray-600 max-w-3xl mx-auto">
              Your privacy and data security are our top priorities. Learn how we protect and use your information.
            </p>
            <p className="text-sm text-gray-500 mt-4">Last updated: January 2024</p>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* Privacy Principles */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <Shield className="w-6 h-6 mr-2" />
              Our Privacy Principles
            </CardTitle>
            <CardDescription>The core principles that guide our data protection practices</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {privacyPrinciples.map((principle, index) => {
                const Icon = principle.icon;
                return (
                  <div key={index} className="flex items-start space-x-4 p-4 bg-blue-50 rounded-lg">
                    <div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center">
                      <Icon className="w-5 h-5 text-blue-600" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-gray-900 mb-1">{principle.title}</h3>
                      <p className="text-gray-600 text-sm">{principle.description}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Data We Collect */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <FileText className="w-6 h-6 mr-2" />
              Data We Collect
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-6">
              {dataTypes.map((dataType, index) => (
                <div key={index} className="border-l-4 border-blue-200 pl-6">
                  <h3 className="font-semibold text-gray-900 mb-2">{dataType.category}</h3>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                    <div>
                      <p className="font-medium text-gray-700 mb-1">What we collect:</p>
                      <ul className="text-gray-600 space-y-1">
                        {dataType.items.map((item, idx) => (
                          <li key={idx}>• {item}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <p className="font-medium text-gray-700 mb-1">Purpose:</p>
                      <p className="text-gray-600">{dataType.purpose}</p>
                    </div>
                    <div>
                      <p className="font-medium text-gray-700 mb-1">Retention:</p>
                      <p className="text-gray-600">{dataType.retention}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Consent Management */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <Users className="w-6 h-6 mr-2" />
              Manage Your Consent
            </CardTitle>
            <CardDescription>Control how your data is used and shared</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                <div>
                  <Label className="font-medium">Data Processing for Healthcare Services</Label>
                  <p className="text-sm text-gray-600">Required for providing medical care and case management</p>
                </div>
                <Checkbox 
                  checked={consentSettings.dataProcessing}
                  onCheckedChange={(checked: boolean) => setConsentSettings(prev => ({...prev, dataProcessing: checked}))}
                  disabled
                />
              </div>

              <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                <div>
                  <Label>Marketing Communications</Label>
                  <p className="text-sm text-gray-600">Receive health tips, newsletters, and promotional content</p>
                </div>
                <Checkbox 
                  checked={consentSettings.marketingCommunications}
                  onCheckedChange={(checked: boolean) => setConsentSettings(prev => ({...prev, marketingCommunications: checked}))}
                />
              </div>

              <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                <div>
                  <Label>Data Sharing with Healthcare Partners</Label>
                  <p className="text-sm text-gray-600">Share relevant data with healthcare providers for better care</p>
                </div>
                <Checkbox 
                  checked={consentSettings.dataSharing}
                  onCheckedChange={(checked: boolean) => setConsentSettings(prev => ({...prev, dataSharing: checked}))}
                />
              </div>

              <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                <div>
                  <Label>Analytics and Usage Tracking</Label>
                  <p className="text-sm text-gray-600">Help us improve the platform through anonymous usage analytics</p>
                </div>
                <Checkbox 
                  checked={consentSettings.analyticsTracking}
                  onCheckedChange={(checked: boolean) => setConsentSettings(prev => ({...prev, analyticsTracking: checked}))}
                />
              </div>
            </div>

            <Button onClick={handleConsentUpdate} className="w-full">
              Update Privacy Preferences
            </Button>
          </CardContent>
        </Card>

        {/* Your Rights */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <AlertTriangle className="w-6 h-6 mr-2" />
              Your Privacy Rights
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-3">
                <h4 className="font-medium text-gray-900">Data Access Rights</h4>
                <ul className="text-sm text-gray-600 space-y-2">
                  <li>• Request a copy of your personal data</li>
                  <li>• Access your medical records and case history</li>
                  <li>• Download your data in portable format</li>
                </ul>
              </div>
              <div className="space-y-3">
                <h4 className="font-medium text-gray-900">Data Control Rights</h4>
                <ul className="text-sm text-gray-600 space-y-2">
                  <li>• Correct inaccurate information</li>
                  <li>• Delete your account and data</li>
                  <li>• Restrict data processing</li>
                </ul>
              </div>
            </div>
            
            <div className="mt-6 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
              <p className="text-sm text-yellow-800">
                <strong>Note:</strong> Some medical data may be retained longer due to UAE healthcare regulations and legal requirements.
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Contact for Privacy */}
        <Card>
          <CardHeader>
            <CardTitle>Privacy Questions?</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-center">
              <p className="text-gray-600 mb-6">
                If you have questions about our privacy practices or want to exercise your rights, contact our Data Protection Officer.
              </p>
              <div className="flex flex-col sm:flex-row justify-center space-y-4 sm:space-y-0 sm:space-x-4">
                <Button variant="outline">
                  <Mail className="w-4 h-4 mr-2" />
                  privacy@sanad.ae
                </Button>
                <Button variant="outline">
                  <Phone className="w-4 h-4 mr-2" />
                  +971-4-123-4567
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}


