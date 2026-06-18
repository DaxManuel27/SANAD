"use client";

import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import { Button } from "@/components/ui/button";
import { Download } from "lucide-react";

interface CasesOverTimePoint {
  month: string;
  total: number;
  completed: number;
}

interface CasesByChannelPoint {
  channel: string;
  count: number;
}

interface CaregiverPerfRow {
  id: string;
  name: string;
  total: number;
  completed: number;
  rate: string;
}

interface FinancialRow {
  case_title: string;
  payer_type: string;
  total_bill: string;
  sanad_earned: string;
  hco_earned: string;
  status: string;
}

interface ReportsChartsProps {
  casesOverTime: CasesOverTimePoint[];
  casesByChannel: CasesByChannelPoint[];
  caregiverPerf: CaregiverPerfRow[];
  financialRows: FinancialRow[];
}

function downloadCSV(rows: Record<string, any>[], filename: string) {
  if (!rows.length) return;
  const headers = Object.keys(rows[0]);
  const csv = [
    headers.join(","),
    ...rows.map((r) =>
      headers.map((h) => JSON.stringify(r[h] ?? "")).join(",")
    ),
  ].join("\n");
  const blob = new Blob([csv], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function ReportsCharts({
  casesOverTime,
  casesByChannel,
  caregiverPerf,
  financialRows,
}: ReportsChartsProps) {
  return (
    <div className="space-y-8">
      {/* Cases Over Time */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <h2 className="font-semibold text-slate-900 mb-4">Cases Over Time (Last 12 Months)</h2>
        {casesOverTime.length === 0 ? (
          <div className="h-48 flex items-center justify-center text-slate-400 text-sm">
            No case data yet
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={casesOverTime}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis
                dataKey="month"
                tick={{ fontSize: 11, fill: "#94a3b8" }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fontSize: 11, fill: "#94a3b8" }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                contentStyle={{
                  borderRadius: "8px",
                  border: "1px solid #e2e8f0",
                  fontSize: "12px",
                }}
              />
              <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: "12px" }} />
              <Line
                type="monotone"
                dataKey="total"
                name="Total Cases"
                stroke="#3b82f6"
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4 }}
              />
              <Line
                type="monotone"
                dataKey="completed"
                name="Completed"
                stroke="#10b981"
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4 }}
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Cases by Channel */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <h2 className="font-semibold text-slate-900 mb-4">Cases by Channel</h2>
        {casesByChannel.every((c) => c.count === 0) ? (
          <div className="h-48 flex items-center justify-center text-slate-400 text-sm">
            No channel data yet
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={casesByChannel} barSize={40}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
              <XAxis
                dataKey="channel"
                tick={{ fontSize: 12, fill: "#64748b" }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fontSize: 11, fill: "#94a3b8" }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                contentStyle={{
                  borderRadius: "8px",
                  border: "1px solid #e2e8f0",
                  fontSize: "12px",
                }}
              />
              <Bar dataKey="count" name="Cases" fill="#6366f1" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Caregiver Performance Table */}
      {caregiverPerf.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h2 className="font-semibold text-slate-900">Caregiver Performance</h2>
            <Button
              variant="outline"
              size="sm"
              className="text-xs"
              onClick={() =>
                downloadCSV(
                  caregiverPerf.map((r) => ({
                    Caregiver: r.name,
                    "Total Assigned": r.total,
                    Completed: r.completed,
                    "Completion Rate": r.rate,
                  })),
                  "caregiver-performance.csv"
                )
              }
            >
              <Download className="w-3 h-3 mr-1" />
              Export CSV
            </Button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr className="text-left text-xs uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3 font-semibold">Caregiver</th>
                  <th className="px-4 py-3 font-semibold">Assigned</th>
                  <th className="px-4 py-3 font-semibold">Completed</th>
                  <th className="px-4 py-3 font-semibold">Completion Rate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {caregiverPerf.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium text-slate-800">{row.name}</td>
                    <td className="px-4 py-3 text-slate-600">{row.total}</td>
                    <td className="px-4 py-3 text-emerald-600 font-medium">{row.completed}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden max-w-[80px]">
                          <div
                            className="h-full bg-emerald-500 rounded-full"
                            style={{ width: row.rate }}
                          />
                        </div>
                        <span className="text-xs text-slate-500">{row.rate}</span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Financial Table CSV Export Button */}
      {financialRows.length > 0 && (
        <div className="flex justify-end">
          <Button
            variant="outline"
            size="sm"
            className="text-xs"
            onClick={() =>
              downloadCSV(
                financialRows.map((r) => ({
                  Case: r.case_title,
                  Payer: r.payer_type,
                  "Total Bill (AED)": r.total_bill,
                  "SANAD Earned (AED)": r.sanad_earned,
                  "HCO Earned (AED)": r.hco_earned,
                  Status: r.status,
                })),
                "case-financials.csv"
              )
            }
          >
            <Download className="w-3 h-3 mr-1" />
            Export Financials CSV
          </Button>
        </div>
      )}
    </div>
  );
}
