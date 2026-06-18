"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { AlertCircle, Building2, Loader2, Send } from "lucide-react";
import { ICD11_CATEGORIES } from "@sanad/types";

interface HcoReferralFormProps {
  patients: { id: string; full_name: string | null; phone: string | null }[];
  providers: { id: string; name: string; type: string; location: string | null }[];
}

export default function HcoReferralForm({ patients, providers }: HcoReferralFormProps) {
  const router = useRouter();
  const [patientId, setPatientId] = useState("");
  const [providerId, setProviderId] = useState("");
  const [title, setTitle] = useState("");
  const [icdCode, setIcdCode] = useState("");
  const [caseCategory, setCaseCategory] = useState("cold");
  const [urgency, setUrgency] = useState("medium");
  const [affordabilityLevel, setAffordabilityLevel] = useState("none");
  const [description, setDescription] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async () => {
    setError("");
    if (!patientId || !providerId || !title.trim()) {
      setError("Patient, referring HCO, and case title are required.");
      return;
    }
    setIsSubmitting(true);
    try {
      const icd = ICD11_CATEGORIES.find((c) => c.code === icdCode);
      const res = await fetch("/api/admin/create-case", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          patientId,
          providerId,
          title: title.trim(),
          icdCategory: icd?.label || "",
          icdCode,
          caseCategory,
          urgency,
          affordabilityLevel,
          description: description.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to create case.");
      router.push(`/admin/cases/${json.caseId}`);
    } catch (e: any) {
      setError(e.message);
      setIsSubmitting(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <Building2 className="w-4 h-4 text-blue-600" />
          Referral details
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="grid sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label>Patient *</Label>
            <Select value={patientId} onValueChange={setPatientId}>
              <SelectTrigger>
                <SelectValue placeholder="Select patient" />
              </SelectTrigger>
              <SelectContent>
                {patients.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.full_name || p.id.slice(0, 8)}
                    {p.phone ? ` · ${p.phone}` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-slate-500">
              The patient must already be registered. Create the account first from Users if
              needed.
            </p>
          </div>
          <div className="space-y-1.5">
            <Label>Referring HCO *</Label>
            <Select value={providerId} onValueChange={setProviderId}>
              <SelectTrigger>
                <SelectValue placeholder="Select hospital / clinic" />
              </SelectTrigger>
              <SelectContent>
                {providers.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name} ({p.type}){p.location ? ` · ${p.location}` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="space-y-1.5">
          <Label>Case title *</Label>
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Cardiac surgery support for low-income patient"
          />
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label>ICD-11 Disease Category</Label>
            <Select value={icdCode} onValueChange={setIcdCode}>
              <SelectTrigger>
                <SelectValue placeholder="Select ICD-11 category" />
              </SelectTrigger>
              <SelectContent>
                {ICD11_CATEGORIES.map((c) => (
                  <SelectItem key={c.code} value={c.code}>
                    {c.code} — {c.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Case type</Label>
            <Select value={caseCategory} onValueChange={setCaseCategory}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="cold">Cold Case (elective)</SelectItem>
                <SelectItem value="er">ER Case (emergency)</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label>Urgency</Label>
            <Select value={urgency} onValueChange={setUrgency}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="low">Low</SelectItem>
                <SelectItem value="medium">Medium</SelectItem>
                <SelectItem value="high">High</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Patient affordability</Label>
            <Select value={affordabilityLevel} onValueChange={setAffordabilityLevel}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">None — cannot cover any costs</SelectItem>
                <SelectItem value="partial">Partial — can co-pay</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="space-y-1.5">
          <Label>Medical details</Label>
          <Textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Condition summary, treatment required, estimated cost…"
            rows={4}
          />
        </div>

        {error && (
          <div className="flex items-center gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {error}
          </div>
        )}

        <div className="flex justify-end gap-3">
          <Button variant="outline" onClick={() => router.back()} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={isSubmitting}
            className="bg-blue-600 hover:bg-blue-700"
          >
            {isSubmitting ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <Send className="w-4 h-4 mr-2" />
            )}
            Create case
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
