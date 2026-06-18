"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Checkbox } from "@/components/ui/checkbox";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { createClient } from "@/libs/supabase/client";
import { ICD11_CATEGORIES, EMIRATES } from "@sanad/types";
import { useTranslations } from "next-intl";

interface CaseCreationProps {
  onSuccess?: () => void;
}

export default function CaseCreation({ onSuccess }: CaseCreationProps) {
  const t = useTranslations("caseCreation");
  const [step, setStep] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const [formData, setFormData] = useState({
    title: "",
    condition: "",
    icdCategory: "",
    description: "",
    urgency: "medium",
    caseCategory: "cold",
    location: "",
    consultationType: "doctor",
    caseType: "cold",
    paymentType: "self_pay",
    affordabilityLevel: "full",
    consent: false
  });

  const [errors, setErrors] = useState<Record<string, string>>({});

  const updateField = (field: string, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: "" }));
    }
  };

  const validateStep1 = () => {
    const newErrors: Record<string, string> = {};
    if (!formData.title.trim()) newErrors.title = t("errors.title");
    if (!formData.condition) newErrors.condition = t("errors.condition");
    if (!formData.description.trim()) newErrors.description = t("errors.description");
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const validateStep2 = () => {
    const newErrors: Record<string, string> = {};
    if (!formData.location) newErrors.location = t("errors.location");
    if (!formData.consent) newErrors.consent = t("errors.consent");
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleNext = () => {
    if (validateStep1()) {
      setStep(2);
    }
  };

  const handleSubmit = async () => {
    if (!validateStep2()) return;

    setIsSubmitting(true);
    setError("");

    try {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();

      if (!user) {
        setError("Please log in to submit a case.");
        return;
      }

      const selectedIcd = ICD11_CATEGORIES.find((c) => c.code === formData.icdCategory);
      const { data, error: insertError } = await supabase
        .from("cases")
        .insert({
          user_id: user.id,
          title: formData.title,
          medical_condition: formData.condition || selectedIcd?.label || "",
          icd_category: selectedIcd?.label || null,
          icd_code: formData.icdCategory || null,
          case_category: formData.caseCategory || "cold",
          detailed_description: formData.description,
          urgency_level: formData.urgency,
          location_preference: formData.location,
          consultation_type: formData.consultationType,
          case_type: formData.caseType,
          payment_type: formData.paymentType,
          affordability_level: formData.affordabilityLevel,
          needs_charity_matching: formData.affordabilityLevel !== "full",
          status: "pending",
          progress: 10,
          next_step: "Awaiting SANAD review"
        })
        .select()
        .single();

      if (insertError) throw insertError;

      // Log activity
      await supabase.from("activity_log").insert({
        user_id: user.id,
        activity_type: "case_submitted",
        title: "New Case Submitted",
        description: formData.title,
        related_case_id: data.id
      });

      // Fire-and-forget submission confirmation (in-app + email + WhatsApp
      // when configured) — SANADEE: system message ahead of the 24hr nurse SLA
      fetch("/api/cases/notify-submission", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ caseId: data.id }),
      }).catch(() => {});

      setSuccess(true);
      
      setTimeout(() => {
        if (onSuccess) onSuccess();
      }, 2000);

    } catch (err: any) {
      console.error("Error:", err);
      setError(err.message || "Something went wrong. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (success) {
    return (
      <div className="text-center py-12">
        <div className="mx-auto w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mb-4">
          <CheckCircle2 className="w-8 h-8 text-green-600" />
        </div>
        <h3 className="text-xl font-semibold text-gray-900 mb-2">{t("success.title")}</h3>
        <p className="text-gray-600">{t("success.note")}</p>
      </div>
    );
  }

  return (
    <div className="max-w-xl mx-auto">
      {/* Progress indicator */}
      <div className="flex items-center justify-center mb-8">
        <div className="flex items-center">
          <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${step >= 1 ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-600'}`}>
            1
          </div>
          <div className={`w-16 h-1 ${step >= 2 ? 'bg-blue-600' : 'bg-gray-200'}`} />
          <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium ${step >= 2 ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-600'}`}>
            2
          </div>
        </div>
      </div>

      {error && (
        <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
          <p className="text-sm text-red-700">{error}</p>
        </div>
      )}

      {step === 1 && (
        <div className="space-y-6">
          <div className="text-center mb-6">
            <h2 className="text-xl font-semibold text-gray-900">{t("step1Title")}</h2>
            <p className="text-gray-500 text-sm mt-1">{t("step1Note")}</p>
          </div>

          {/* Title */}
          <div className="space-y-2">
            <Label htmlFor="title">{t("titleLabel")}</Label>
            <Input
              id="title"
              placeholder={t("titlePlaceholder")}
              value={formData.title}
              onChange={(e) => updateField("title", e.target.value)}
              className={errors.title ? "border-red-500" : ""}
            />
            {errors.title && <p className="text-sm text-red-500">{errors.title}</p>}
          </div>

          {/* ICD-11 Category */}
          <div className="space-y-2">
            <Label>{t("icdLabel")}</Label>
            <Select value={formData.icdCategory} onValueChange={(v) => {
              const cat = ICD11_CATEGORIES.find((c) => c.code === v);
              updateField("icdCategory", v);
              if (cat) updateField("condition", cat.label);
            }}>
              <SelectTrigger className={errors.condition ? "border-red-500" : ""}>
                <SelectValue placeholder={t("icdPlaceholder")} />
              </SelectTrigger>
              <SelectContent>
                {ICD11_CATEGORIES.map((c) => (
                  <SelectItem key={c.code} value={c.code}>{c.code} — {t(`icd.${c.code}`)}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.condition && <p className="text-sm text-red-500">{errors.condition}</p>}
          </div>

          {/* Case type: Cold vs ER */}
          <div className="space-y-2">
            <Label>{t("caseType")}</Label>
            <div className="grid grid-cols-2 gap-3">
              <label className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-all ${formData.caseCategory === "cold" ? "border-blue-500 bg-blue-50" : "border-gray-200 hover:border-gray-300"}`}>
                <input
                  type="radio"
                  name="caseCategory"
                  value="cold"
                  checked={formData.caseCategory === "cold"}
                  onChange={() => updateField("caseCategory", "cold")}
                  className="accent-blue-600"
                />
                <div>
                  <span className="font-medium text-sm">{t("coldCase")}</span>
                  <p className="text-xs text-gray-500">{t("coldCaseNote")}</p>
                </div>
              </label>
              <label className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-all ${formData.caseCategory === "er" ? "border-red-500 bg-red-50" : "border-gray-200 hover:border-gray-300"}`}>
                <input
                  type="radio"
                  name="caseCategory"
                  value="er"
                  checked={formData.caseCategory === "er"}
                  onChange={() => updateField("caseCategory", "er")}
                  className="accent-red-600"
                />
                <div>
                  <span className="font-medium text-sm">{t("erCase")}</span>
                  <p className="text-xs text-gray-500">{t("erCaseNote")}</p>
                </div>
              </label>
            </div>
          </div>

          {/* Description */}
          <div className="space-y-2">
            <Label htmlFor="description">{t("descriptionLabel")}</Label>
            <Textarea
              id="description"
              placeholder={t("descriptionPlaceholder")}
              value={formData.description}
              onChange={(e) => updateField("description", e.target.value)}
              className={`min-h-[120px] ${errors.description ? "border-red-500" : ""}`}
            />
            {errors.description && <p className="text-sm text-red-500">{errors.description}</p>}
          </div>

          {/* Urgency */}
          <div className="space-y-3">
            <Label>{t("urgencyLabel")}</Label>
            <RadioGroup
              value={formData.urgency}
              onValueChange={(v) => updateField("urgency", v)}
              className="grid grid-cols-2 gap-3"
            >
              <label className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-all ${formData.urgency === 'low' ? 'border-green-500 bg-green-50' : 'border-gray-200 hover:border-gray-300'}`}>
                <RadioGroupItem value="low" id="low" />
                <div>
                  <span className="font-medium text-sm">{t("urgency.low")}</span>
                  <p className="text-xs text-gray-500">{t("urgency.lowNote")}</p>
                </div>
              </label>
              <label className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-all ${formData.urgency === 'medium' ? 'border-yellow-500 bg-yellow-50' : 'border-gray-200 hover:border-gray-300'}`}>
                <RadioGroupItem value="medium" id="medium" />
                <div>
                  <span className="font-medium text-sm">{t("urgency.medium")}</span>
                  <p className="text-xs text-gray-500">{t("urgency.mediumNote")}</p>
                </div>
              </label>
              <label className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-all ${formData.urgency === 'high' ? 'border-orange-500 bg-orange-50' : 'border-gray-200 hover:border-gray-300'}`}>
                <RadioGroupItem value="high" id="high" />
                <div>
                  <span className="font-medium text-sm">{t("urgency.high")}</span>
                  <p className="text-xs text-gray-500">{t("urgency.highNote")}</p>
                </div>
              </label>
              <label className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-all ${formData.urgency === 'emergency' ? 'border-red-500 bg-red-50' : 'border-gray-200 hover:border-gray-300'}`}>
                <RadioGroupItem value="emergency" id="emergency" />
                <div>
                  <span className="font-medium text-sm">{t("urgency.emergency")}</span>
                  <p className="text-xs text-gray-500">{t("urgency.emergencyNote")}</p>
                </div>
              </label>
            </RadioGroup>
          </div>

          <Button onClick={handleNext} className="w-full bg-blue-600 hover:bg-blue-700">
            {t("continue")}
          </Button>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-6">
          <div className="text-center mb-6">
            <h2 className="text-xl font-semibold text-gray-900">{t("step2Title")}</h2>
            <p className="text-gray-500 text-sm mt-1">{t("step2Note")}</p>
          </div>

          {/* Location */}
          <div className="space-y-2">
            <Label>{t("locationLabel")}</Label>
            <Select value={formData.location} onValueChange={(v) => updateField("location", v)}>
              <SelectTrigger className={errors.location ? "border-red-500" : ""}>
                <SelectValue placeholder={t("locationPlaceholder")} />
              </SelectTrigger>
              <SelectContent>
                {EMIRATES.map((e) => (
                  <SelectItem key={e.value} value={e.value}>{t(`emirates.${e.value}`)}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.location && <p className="text-sm text-red-500">{errors.location}</p>}
          </div>

          {/* Case Type */}
          <div className="space-y-3">
            <Label>{t("caseTypeLabel")}</Label>
            <RadioGroup
              value={formData.caseType}
              onValueChange={(v) => updateField("caseType", v)}
              className="grid grid-cols-3 gap-3"
            >
              {[
                { value: "cold", label: t("caseTypes.cold"), desc: t("caseTypes.coldNote") },
                { value: "emergency", label: t("caseTypes.emergency"), desc: t("caseTypes.emergencyNote") },
                { value: "chronic", label: t("caseTypes.chronic"), desc: t("caseTypes.chronicNote") },
              ].map((opt) => (
                <label
                  key={opt.value}
                  className={`flex items-start gap-2 p-3 rounded-lg border cursor-pointer transition-all ${formData.caseType === opt.value ? "border-blue-500 bg-blue-50" : "border-gray-200 hover:border-gray-300"}`}
                >
                  <RadioGroupItem value={opt.value} id={`caseType-${opt.value}`} className="mt-0.5" />
                  <div>
                    <span className="font-medium text-sm">{opt.label}</span>
                    <p className="text-xs text-gray-500">{opt.desc}</p>
                  </div>
                </label>
              ))}
            </RadioGroup>
          </div>

          {/* Payment / Affordability */}
          <div className="space-y-3">
            <Label>{t("paymentLabel")}</Label>
            <RadioGroup
              value={formData.paymentType}
              onValueChange={(v) => updateField("paymentType", v)}
              className="space-y-2"
            >
              {[
                { value: "self_pay", label: t("payment.selfPay"), desc: t("payment.selfPayNote") },
                { value: "insured", label: t("payment.insured"), desc: t("payment.insuredNote") },
                { value: "co_pay", label: t("payment.coPay"), desc: t("payment.coPayNote") },
                { value: "charity_needed", label: t("payment.charity"), desc: t("payment.charityNote") },
              ].map((opt) => (
                <label
                  key={opt.value}
                  className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-all ${formData.paymentType === opt.value ? "border-blue-500 bg-blue-50" : "border-gray-200 hover:border-gray-300"}`}
                >
                  <RadioGroupItem value={opt.value} id={`payType-${opt.value}`} className="mt-0.5" />
                  <div>
                    <span className="font-medium text-sm">{opt.label}</span>
                    <p className="text-xs text-gray-500">{opt.desc}</p>
                  </div>
                </label>
              ))}
            </RadioGroup>
          </div>

          {/* Affordability detail (shown when charity_needed or co_pay) */}
          {(formData.paymentType === "charity_needed" || formData.paymentType === "co_pay") && (
            <div className="space-y-3">
              <Label>{t("affordabilityLabel")}</Label>
              <RadioGroup
                value={formData.affordabilityLevel}
                onValueChange={(v) => updateField("affordabilityLevel", v)}
                className="grid grid-cols-2 gap-3"
              >
                <label className={`flex items-start gap-2 p-3 rounded-lg border cursor-pointer transition-all ${formData.affordabilityLevel === "partial" ? "border-orange-500 bg-orange-50" : "border-gray-200"}`}>
                  <RadioGroupItem value="partial" id="aff-partial" />
                  <div>
                    <span className="font-medium text-sm">{t("affordability.partial")}</span>
                    <p className="text-xs text-gray-500">{t("affordability.partialNote")}</p>
                  </div>
                </label>
                <label className={`flex items-start gap-2 p-3 rounded-lg border cursor-pointer transition-all ${formData.affordabilityLevel === "none" ? "border-red-500 bg-red-50" : "border-gray-200"}`}>
                  <RadioGroupItem value="none" id="aff-none" />
                  <div>
                    <span className="font-medium text-sm">{t("affordability.none")}</span>
                    <p className="text-xs text-gray-500">{t("affordability.noneNote")}</p>
                  </div>
                </label>
              </RadioGroup>
            </div>
          )}

          {/* Consent */}
          <div className="p-4 bg-gray-50 rounded-lg space-y-3">
            <div className="flex items-start gap-3">
              <Checkbox
                id="consent"
                checked={formData.consent}
                onCheckedChange={(checked: boolean) => updateField("consent", checked)}
                className={errors.consent ? "border-red-500" : ""}
              />
              <label htmlFor="consent" className="text-sm text-gray-600 cursor-pointer">
                {t("consentText")}{" "}
                <span className="text-blue-600 hover:underline">{t("consentTerms")}</span>{" "}
                {t("consentAnd")}{" "}
                <span className="text-blue-600 hover:underline">{t("consentPrivacy")}</span>
              </label>
            </div>
            {errors.consent && <p className="text-sm text-red-500">{errors.consent}</p>}
          </div>

          <div className="flex gap-3">
            <Button variant="outline" onClick={() => setStep(1)} className="flex-1">
              {t("back")}
            </Button>
            <Button 
              onClick={handleSubmit} 
              disabled={isSubmitting}
              className="flex-1 bg-blue-600 hover:bg-blue-700"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  {t("submitting")}
                </>
              ) : (
                t("submit")
              )}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
