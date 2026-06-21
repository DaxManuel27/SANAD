import { createClient } from "@/libs/supabase/server";
import { LifeBuoy } from "lucide-react";
import SupportActions from "./SupportActions";

export const metadata = { title: "Support Tickets · Admin · SANAD" };
export const dynamic = "force-dynamic";

const STATUS_BADGE: Record<string, string> = {
  open: "bg-amber-100 text-amber-700",
  in_progress: "bg-blue-100 text-blue-700",
  closed: "bg-slate-100 text-slate-500",
};

// Online-support queue (TVCD "Online support"). Tickets filed via the
// SupportWidget (POST /api/support → support_tickets, phase14) land here for
// an admin to work and close. Reads are admin-only via RLS.
export default async function AdminSupportPage() {
  const supabase = await createClient();

  const { data: tickets, error } = await supabase
    .from("support_tickets")
    .select("id, name, email, message, status, created_at")
    .order("created_at", { ascending: false })
    .limit(100);

  const openTickets = (tickets || []).filter((t) => t.status !== "closed");
  const closedTickets = (tickets || []).filter((t) => t.status === "closed");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Support Tickets</h1>
        <p className="text-sm text-slate-500 mt-1">
          Online-support requests submitted from the website. Work a ticket and
          close it once the visitor has been helped.
        </p>
      </div>

      {error && (
        <div className="rounded-lg bg-red-50 border border-red-200 text-red-700 px-4 py-3 text-sm">
          {error.message.includes("support_tickets")
            ? "The support_tickets table is missing — run supabase/phase14-migration.sql first."
            : error.message}
        </div>
      )}

      {!error && openTickets.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white py-16 text-center text-slate-500">
          <LifeBuoy className="w-8 h-8 mx-auto mb-3 text-slate-300" />
          No open support tickets.
        </div>
      ) : (
        <div className="space-y-4">
          {openTickets.map((ticket) => (
            <div
              key={ticket.id}
              className="rounded-xl border border-slate-200 bg-white p-5 space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-bold text-slate-900 truncate">
                    {ticket.name}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {ticket.email} ·{" "}
                    {new Date(ticket.created_at).toLocaleString()}
                  </div>
                </div>
                <span
                  className={`text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                    STATUS_BADGE[ticket.status] || STATUS_BADGE.open
                  }`}
                >
                  {ticket.status.replace("_", " ")}
                </span>
              </div>
              {ticket.message && (
                <p className="text-sm text-slate-600 whitespace-pre-wrap bg-slate-50 rounded-lg p-3">
                  {ticket.message}
                </p>
              )}
              <SupportActions ticketId={ticket.id} status={ticket.status} />
            </div>
          ))}
        </div>
      )}

      {closedTickets.length > 0 && (
        <div>
          <h2 className="text-sm font-semibold text-slate-700 mb-3">
            Recently closed
          </h2>
          <div className="rounded-xl border border-slate-200 bg-white divide-y divide-slate-100">
            {closedTickets.slice(0, 20).map((ticket) => (
              <div
                key={ticket.id}
                className="px-4 py-3 flex items-center justify-between gap-3 text-sm"
              >
                <div className="min-w-0">
                  <span className="font-medium text-slate-800 truncate">
                    {ticket.name}
                  </span>
                  <span className="text-xs text-slate-400 ms-2">
                    {ticket.email}
                  </span>
                </div>
                <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-slate-100 text-slate-500">
                  closed
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
