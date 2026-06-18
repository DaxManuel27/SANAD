import { createClient } from "@/libs/supabase/server";
import { CheckCircle2, Globe2, MapPin, Star } from "lucide-react";
import VerifyToggle from "./VerifyToggle";
import InternationalToggle from "./InternationalToggle";

export const metadata = { title: "Providers · Admin · SANAD" };

type SearchParams = { q?: string; verified?: string; network?: string };

export default async function AdminProvidersPage({
  searchParams: spP,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const searchParams = await spP;
  const supabase = await createClient();

  let query = supabase
    .from("providers")
    .select(
      "id, name, specialty, type, location, emirate, country, rating, review_count, is_verified, is_international"
    )
    .order("rating", { ascending: false, nullsFirst: false })
    .limit(200);

  if (searchParams.verified === "yes") query = query.eq("is_verified", true);
  if (searchParams.verified === "no") query = query.eq("is_verified", false);
  if (searchParams.network === "international")
    query = query.eq("is_international", true);
  if (searchParams.network === "local")
    query = query.or("is_international.is.null,is_international.eq.false");
  if (searchParams.q) query = query.ilike("name", `%${searchParams.q}%`);

  const { data: providers, error } = await query;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Providers</h1>
        <p className="text-sm text-slate-500 mt-1">
          Manage the directory of doctors, clinics & hospitals patients are
          matched with.
        </p>
      </div>

      <form
        method="GET"
        className="flex flex-col sm:flex-row gap-3 bg-white border border-slate-200 rounded-xl p-3"
      >
        <input
          name="q"
          defaultValue={searchParams.q || ""}
          placeholder="Search by name…"
          className="flex-1 h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm"
        />
        <select
          name="verified"
          defaultValue={searchParams.verified || "all"}
          className="h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm"
        >
          <option value="all">All</option>
          <option value="yes">Verified only</option>
          <option value="no">Unverified only</option>
        </select>
        <select
          name="network"
          defaultValue={searchParams.network || "all"}
          className="h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm"
        >
          <option value="all">All networks</option>
          <option value="local">Local network</option>
          <option value="international">International network</option>
        </select>
        <button
          type="submit"
          className="h-10 px-4 rounded-lg bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800"
        >
          Filter
        </button>
      </form>

      {error && (
        <div className="rounded-lg bg-red-50 border border-red-200 text-red-700 px-4 py-3 text-sm">
          {error.message}
        </div>
      )}

      {!error && (!providers || providers.length === 0) ? (
        <div className="rounded-xl border border-slate-200 bg-white py-16 text-center text-slate-500">
          No providers found.
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 gap-4">
          {providers?.map((p) => (
            <div
              key={p.id}
              className="rounded-xl border border-slate-200 bg-white p-5 hover:border-slate-300 transition-colors"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-bold text-slate-900 truncate">
                    {p.name}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {p.specialty || p.type}
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1">
                  {p.is_verified ? (
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">
                      <CheckCircle2 className="w-3 h-3" /> Verified
                    </span>
                  ) : (
                    <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-slate-100 text-slate-500">
                      Pending
                    </span>
                  )}
                  {p.is_international && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700">
                      <Globe2 className="w-3 h-3" /> International
                    </span>
                  )}
                </div>
              </div>

              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-slate-500">
                {(p.location || p.emirate || p.country) && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3 h-3" />
                    {[p.location, p.emirate, p.country].filter(Boolean).join(", ")}
                  </span>
                )}
                {p.rating && (
                  <span className="inline-flex items-center gap-1 text-amber-600 font-semibold">
                    <Star className="w-3 h-3 fill-amber-500" />
                    {Number(p.rating).toFixed(1)}{" "}
                    <span className="text-slate-400 font-normal">
                      ({p.review_count || 0})
                    </span>
                  </span>
                )}
              </div>

              <div className="mt-4 pt-4 border-t border-slate-100 space-y-2">
                <VerifyToggle
                  providerId={p.id}
                  isVerified={!!p.is_verified}
                />
                <InternationalToggle
                  providerId={p.id}
                  isInternational={!!p.is_international}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
