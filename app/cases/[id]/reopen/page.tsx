"use client";

import { useState, use } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { ArrowLeft, RotateCcw, Loader2, CheckCircle } from "lucide-react";

export default function ReopenCasePage({ params: paramsP }: { params: Promise<{ id: string }> }) {
  const params = use(paramsP);
  const router = useRouter();
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason.trim()) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/cases/${params.id}/reopen`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason }),
      });
      if (res.ok) {
        setDone(true);
        setTimeout(() => router.push(`/cases/${params.id}`), 2500);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50 flex items-center justify-center px-4">
      <div className="w-full max-w-md">
        <Link href={`/cases/${params.id}`} className="inline-flex items-center gap-2 text-sm text-slate-500 hover:text-slate-800 mb-6">
          <ArrowLeft className="w-4 h-4" />
          Back to case
        </Link>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <RotateCcw className="w-5 h-5 text-red-500" />
              Request Case Re-review
            </CardTitle>
          </CardHeader>
          <CardContent>
            {done ? (
              <div className="text-center py-6 space-y-3">
                <CheckCircle className="w-10 h-10 text-emerald-500 mx-auto" />
                <p className="font-semibold text-slate-800">Re-review requested</p>
                <p className="text-sm text-slate-500">The SANAD team will follow up with you shortly.</p>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <p className="text-sm text-slate-500">
                  Please tell us why you are not satisfied with the outcome of your case.
                  Our team will review your concern and get back to you.
                </p>
                <div className="space-y-1.5">
                  <label className="text-sm font-medium text-slate-700">Your reason *</label>
                  <Textarea
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Describe what you were unsatisfied with..."
                    rows={4}
                    required
                  />
                </div>
                <Button
                  type="submit"
                  disabled={loading || !reason.trim()}
                  className="w-full bg-red-500 hover:bg-red-600 text-white"
                >
                  {loading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <RotateCcw className="w-4 h-4 mr-2" />}
                  Submit Request
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
