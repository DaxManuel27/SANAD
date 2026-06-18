import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { 
  FileText,
  Shield,
  Users,
  CreditCard,
  AlertTriangle,
  CheckCircle,
  Scale,
  Globe
} from "lucide-react";

const termsSection = [
  {
    title: "Service Agreement",
    icon: FileText,
    content: [
      "SANAD provides healthcare coordination and case management services",
      "We connect patients with licensed healthcare providers",
      "All medical advice comes from qualified, licensed professionals",
      "SANAD does not provide direct medical treatment"
    ]
  },
  {
    title: "User Responsibilities",
    icon: Users,
    content: [
      "Provide accurate and complete medical information",
      "Follow prescribed treatments and attend scheduled consultations",
      "Notify us immediately of any changes in your condition",
      "Respect healthcare providers and SANAD staff"
    ]
  },
  {
    title: "Payment Terms",
    icon: CreditCard,
    content: [
      "Subscription fees are billed monthly or annually as selected",
      "Payment is due in advance for the billing period",
      "Refunds are available within 30 days of initial subscription",
      "Additional fees may apply for specialized services"
    ]
  },
  {
    title: "Privacy & Confidentiality",
    icon: Shield,
    content: [
      "All medical information is kept strictly confidential",
      "Data is shared only with authorized healthcare providers",
      "We comply with UAE data protection laws and HIPAA standards",
      "You control who has access to your medical information"
    ]
  },
  {
    title: "Limitation of Liability",
    icon: AlertTriangle,
    content: [
      "SANAD is not liable for medical outcomes or provider decisions",
      "Emergency situations require immediate medical attention, not platform consultation",
      "Platform availability is subject to maintenance and technical issues",
      "Users are responsible for following medical advice from providers"
    ]
  },
  {
    title: "Intellectual Property",
    icon: Scale,
    content: [
      "SANAD platform and content are protected by intellectual property laws",
      "Users may not reproduce or distribute platform content without permission",
      "Medical content is for informational purposes only",
      "Provider profiles and ratings are proprietary to SANAD"
    ]
  }
];

const userAgreements = [
  "I understand that SANAD is a healthcare coordination platform, not a medical provider",
  "I agree to provide accurate medical information for proper care coordination",
  "I understand that emergency situations require immediate medical attention",
  "I agree to pay subscription fees as outlined in my selected plan",
  "I consent to sharing my medical information with assigned healthcare providers",
  "I understand the limitation of liability as outlined in these terms"
];

export default function TermsOfService() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="text-center">
            <h1 className="text-4xl font-bold text-gray-900 mb-4">Terms of Service</h1>
            <p className="text-xl text-gray-600 max-w-3xl mx-auto">
              Please read these terms carefully. By using SANAD, you agree to these terms and conditions.
            </p>
            <div className="flex items-center justify-center space-x-4 mt-6">
              <Badge variant="secondary">Effective Date: January 1, 2024</Badge>
              <Badge variant="secondary">Version 1.0</Badge>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* Introduction */}
        <Card>
          <CardContent className="p-8">
            <div className="text-center mb-6">
              <Scale className="w-16 h-16 text-blue-600 mx-auto mb-4" />
              <h2 className="text-2xl font-bold text-gray-900 mb-4">Welcome to SANAD</h2>
            </div>
            <p className="text-gray-700 leading-relaxed">
              These Terms of Service (&ldquo;Terms&rdquo;) govern your use of the SANAD healthcare platform and services. 
              SANAD is a healthcare coordination platform that connects patients with qualified healthcare providers, 
              manages medical cases, and facilitates charitable support for healthcare needs.
            </p>
            <div className="mt-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
              <p className="text-blue-800 text-sm">
                <strong>Important:</strong> By creating an account or using our services, you acknowledge that you have read, 
                understood, and agree to be bound by these Terms.
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Terms Sections */}
        <div className="space-y-6">
          {termsSection.map((section, index) => {
            const Icon = section.icon;
            return (
              <Card key={index}>
                <CardHeader>
                  <CardTitle className="flex items-center">
                    <Icon className="w-5 h-5 mr-2" />
                    {section.title}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-3">
                    {section.content.map((item, idx) => (
                      <li key={idx} className="flex items-start space-x-3">
                        <CheckCircle className="w-4 h-4 text-green-500 mt-0.5 flex-shrink-0" />
                        <span className="text-gray-700">{item}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            );
          })}
        </div>

        {/* User Agreements */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <Users className="w-6 h-6 mr-2" />
              User Agreements
            </CardTitle>
            <CardDescription>By using SANAD, you agree to the following:</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {userAgreements.map((agreement, index) => (
                <div key={index} className="flex items-start space-x-3 p-3 bg-gray-50 rounded-lg">
                  <CheckCircle className="w-4 h-4 text-blue-500 mt-0.5 flex-shrink-0" />
                  <span className="text-gray-700 text-sm">{agreement}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Legal Compliance */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <Globe className="w-6 h-6 mr-2" />
              Legal Compliance
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <h4 className="font-medium text-gray-900 mb-3">UAE Compliance</h4>
                <ul className="text-sm text-gray-600 space-y-2">
                  <li>• UAE Healthcare Regulations</li>
                  <li>• Dubai Health Authority Guidelines</li>
                  <li>• UAE Data Protection Law</li>
                  <li>• Medical Practice Standards</li>
                </ul>
              </div>
              <div>
                <h4 className="font-medium text-gray-900 mb-3">International Standards</h4>
                <ul className="text-sm text-gray-600 space-y-2">
                  <li>• HIPAA Privacy Standards</li>
                  <li>• ISO 27001 Security Standards</li>
                  <li>• GDPR Data Protection (where applicable)</li>
                  <li>• Medical Ethics Guidelines</li>
                </ul>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Contact Information */}
        <Card>
          <CardContent className="p-8 text-center">
            <h3 className="text-xl font-semibold text-gray-900 mb-4">Questions About These Terms?</h3>
            <p className="text-gray-600 mb-6">
              If you have questions about these Terms of Service, please contact our legal team.
            </p>
            <div className="flex flex-col sm:flex-row justify-center space-y-4 sm:space-y-0 sm:space-x-4">
              <Button variant="outline">
                legal@sanad.ae
              </Button>
              <Button variant="outline">
                +971-4-123-4567
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}


