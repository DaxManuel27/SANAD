"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/libs/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import {
  FileText,
  PlusCircle,
  Loader2,
  CheckCircle,
  XCircle,
  Clock,
} from "lucide-react";

const STATUS_COLORS: Record<string, string> = {
  active: "bg-emerald-100 text-emerald-700",
  expired: "bg-slate-100 text-slate-600",
  terminated: "bg-red-100 text-red-700",
};

const PARTY_COLORS: Record<string, string> = {
  caregiver: "bg-emerald-100 text-emerald-700",
  charity: "bg-rose-100 text-rose-700",
  insurance_company: "bg-sky-100 text-sky-700",
};

const formatDate = (d: string | null) =>
  d ? new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "—";

export default function AdminContractsPage() {
  const [contracts, setContracts] = useState<any[]>([]);
  const [parties, setParties] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);

  // Form state
  const [partyId, setPartyId] = useState("");
  const [partyType, setPartyType] = useState("");
  const [feePct, setFeePct] = useState("20");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const supabase = createClient();

  useEffect(() => {
    fetchAll();
  }, []);

  const fetchAll = async () => {
    setLoading(true);
    const { data: contractData } = await supabase
      .from("contracts")
      .select("*, profiles!contracts_party_id_fkey(id, full_name, role)")
      .order("created_at", { ascending: false });
    setContracts(contractData || []);

    const { data: partiesData } = await supabase
      .from("profiles")
      .select("id, full_name, role")
      .in("role", ["caregiver", "charity", "insurance_company"])
      .order("full_name");
    setParties(partiesData || []);
    setLoading(false);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!partyId || !partyType) return;
    setSaving(true);
    const { data: me } = await supabase.auth.getUser();
    await supabase.from("contracts").insert({
      party_id: partyId,
      party_type: partyType,
      fee_percentage: parseFloat(feePct) || 20,
      start_date: startDate || null,
      end_date: endDate || null,
      notes: notes.trim() || null,
      status: "active",
      created_by: me.user?.id,
    });
    setShowForm(false);
    setPartyId(""); setPartyType(""); setFeePct("20");
    setStartDate(""); setEndDate(""); setNotes("");
    await fetchAll();
    setSaving(false);
  };

  const updateStatus = async (id: string, status: string) => {
    await supabase.from("contracts").update({ status, updated_at: new Date().toISOString() }).eq("id", id);
    await fetchAll();
  };

  // When partyId changes, auto-fill party_type from parties list
  const handlePartyChange = (id: string) => {
    setPartyId(id);
    const p = parties.find((p) => p.id === id);
    if (p) setPartyType(p.role);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Contracts</h1>
          <p className="text-sm text-slate-500 mt-1">
            Manage SANAD service agreements with caregivers, charities, and insurance companies.
          </p>
        </div>
        <Button className="bg-slate-900 hover:bg-slate-800" onClick={() => setShowForm(true)}>
          <PlusCircle className="w-4 h-4 mr-2" />
          New Contract
        </Button>
      </div>

      {/* Create form */}
      {showForm && (
        <Card className="border-blue-200">
          <CardHeader>
            <CardTitle className="text-base">Create Contract</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5 col-span-2 md:col-span-1">
                <label className="text-sm font-medium text-slate-700">Party</label>
                <Select value={partyId} onValueChange={handlePartyChange}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select caregiver / charity / insurer…" />
                  </SelectTrigger>
                  <SelectContent>
                    {parties.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.full_name} <span className="text-slate-400 capitalize">({p.role.replace(/_/g, " ")})</span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium text-slate-700">SANAD Fee %</label>
                <Input
                  type="number"
                  min="0"
                  max="100"
                  step="0.1"
                  value={feePct}
                  onChange={(e) => setFeePct(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium text-slate-700">Start date</label>
                <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
              </div>

              <div className="space-y-1.5">
                <label className="text-sm font-medium text-slate-700">End date</label>
                <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
              </div>

              <div className="space-y-1.5 col-span-2">
                <label className="text-sm font-medium text-slate-700">Notes</label>
                <Textarea
                  placeholder="Contract terms, special conditions…"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={2}
                />
              </div>

              <div className="col-span-2 flex gap-3">
                <Button type="button" variant="outline" onClick={() => setShowForm(false)} disabled={saving}>
                  Cancel
                </Button>
                <Button type="submit" className="bg-slate-900 hover:bg-slate-800" disabled={saving || !partyId}>
                  {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
                  Create Contract
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Contracts table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="w-6 h-6 animate-spin text-slate-400" />
          </div>
        ) : contracts.length === 0 ? (
          <div className="py-16 text-center">
            <FileText className="w-10 h-10 mx-auto mb-3 text-slate-300" />
            <p className="text-slate-500">No contracts yet</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr className="text-left text-xs uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3 font-semibold">Party</th>
                  <th className="px-4 py-3 font-semibold">Type</th>
                  <th className="px-4 py-3 font-semibold">Fee %</th>
                  <th className="px-4 py-3 font-semibold">Period</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {contracts.map((c: any) => (
                  <tr key={c.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {c.profiles?.full_name || "—"}
                      {c.notes && (
                        <p className="text-xs text-slate-400 mt-0.5 line-clamp-1">{c.notes}</p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <Badge className={PARTY_COLORS[c.party_type] || "bg-gray-100 text-gray-600"}>
                        {(c.party_type || "—").replace(/_/g, " ")}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 font-mono">{c.fee_percentage}%</td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {formatDate(c.start_date)} → {c.end_date ? formatDate(c.end_date) : "Ongoing"}
                    </td>
                    <td className="px-4 py-3">
                      <Badge className={STATUS_COLORS[c.status] || "bg-gray-100 text-gray-600"}>
                        {c.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2">
                        {c.status === "active" && (
                          <>
                            <button
                              onClick={() => updateStatus(c.id, "expired")}
                              className="text-xs text-slate-500 hover:text-slate-800 flex items-center gap-1"
                            >
                              <Clock className="w-3.5 h-3.5" /> Expire
                            </button>
                            <button
                              onClick={() => updateStatus(c.id, "terminated")}
                              className="text-xs text-red-500 hover:text-red-700 flex items-center gap-1"
                            >
                              <XCircle className="w-3.5 h-3.5" /> Terminate
                            </button>
                          </>
                        )}
                        {c.status !== "active" && (
                          <button
                            onClick={() => updateStatus(c.id, "active")}
                            className="text-xs text-emerald-600 hover:text-emerald-800 flex items-center gap-1"
                          >
                            <CheckCircle className="w-3.5 h-3.5" /> Reactivate
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
