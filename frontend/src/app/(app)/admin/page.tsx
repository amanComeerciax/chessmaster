"use client";

// Owner-only admin page: hardcoded English by design (not translated).
import { useEffect, useState } from "react";
import { notFound } from "next/navigation";
import { api } from "@/lib/api";
import type { AdminSummary, AdminUserPage, AdminUserRow } from "@/lib/types";

type Filter = "all" | "paid" | "free" | "abandoned";
const FILTERS: { key: Filter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "paid", label: "Paid" },
  { key: "free", label: "Free" },
  { key: "abandoned", label: "Abandoned" },
];

const IST = "Asia/Kolkata";
function istDate(v: string | null | undefined): string {
  if (!v) return "—";
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: IST, day: "numeric", month: "short", year: "numeric",
  }).format(d);
}
function istDateTime(v: string | null | undefined): string {
  if (!v) return "—";
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return "—";
  const time = new Intl.DateTimeFormat("en-GB", {
    timeZone: IST, hour: "2-digit", minute: "2-digit", hour12: false,
  }).format(d);
  return `${istDate(v)} ${time}`;
}
const rupees = (paise: number) => `₹${(paise / 100).toLocaleString("en-IN")}`;

function sourceOf(r: AdminUserRow): string {
  const s = r.signup_source as Record<string, unknown> | null;
  const v = s?.utm_source || s?.ref;
  return typeof v === "string" && v ? v : "—";
}
function premiumOf(r: AdminUserRow): string {
  if (r.premium_active) return `Active until ${istDate(r.premium_expires_at)}`;
  return r.is_premium ? "Expired" : "—";
}

function Tile({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-xl border border-white/6 bg-ink-900/60 p-4">
      <p className="text-xs uppercase tracking-wide text-gray-500">{label}</p>
      <p className="mt-1 text-2xl font-semibold text-white">{value}</p>
    </div>
  );
}

export default function AdminPage() {
  const [denied, setDenied] = useState(false);
  const [summary, setSummary] = useState<AdminSummary | null>(null);
  const [data, setData] = useState<AdminUserPage | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [allowed, setAllowed] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const me = await api.getMe();
        if (!live) return;
        if (me?.is_superuser !== true) return setDenied(true);
        const s = await api.adminSummary();
        if (!live) return;
        setSummary(s);
        setAllowed(true);
      } catch (err) {
        if (!live) return;
        if ((err as { status?: number })?.status === 404) setDenied(true);
        else setError(true);
      }
    })();
    return () => { live = false; };
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      setQ(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    if (!allowed) return;
    let live = true;
    api.adminUsers({ filter, q, page })
      .then((d) => live && setData(d))
      .catch(() => live && setError(true));
    return () => { live = false; };
  }, [allowed, filter, q, page]);

  if (denied) notFound();
  if (denied) return null;

  const pageSize = data?.page_size || 50;
  const lastPage = data ? Math.max(1, Math.ceil(data.total / pageSize)) : 1;
  const th = "px-3 py-2 text-left text-xs uppercase tracking-wide text-gray-500 whitespace-nowrap";
  const td = "px-3 py-2 text-sm text-gray-300 whitespace-nowrap";

  return (
    <div className="space-y-8">
      <h1 className="font-display text-2xl font-semibold text-white">Admin</h1>
      {error && <p role="alert" className="text-sm text-red-400">Could not load admin data.</p>}

      {summary && (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Tile label="Users" value={summary.total_users} />
            <Tile label="Signups 7d" value={summary.signups_7d} />
            <Tile label="Signups 30d" value={summary.signups_30d} />
            <Tile label="Paying now" value={summary.paying_users_active} />
            <Tile label="Paid ever" value={summary.paying_users_ever} />
            <Tile label="Revenue" value={rupees(summary.revenue_paise)} />
            <Tile label="Conversion" value={`${summary.conversion_pct}%`} />
            <Tile label="Abandoned checkouts" value={summary.abandoned_checkouts} />
            <Tile label="Own-key users" value={summary.byok_users} />
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            <section>
              <h2 className="mb-2 text-sm font-medium text-white">Signups by source</h2>
              <div className="overflow-x-auto rounded-xl border border-white/6">
                <table className="w-full">
                  <thead><tr><th className={th}>Source</th><th className={th}>Signups</th><th className={th}>Paid</th></tr></thead>
                  <tbody>
                    {summary.signups_by_source.map((s) => (
                      <tr key={s.source} className="border-t border-white/6">
                        <td className={td}>{s.source}</td><td className={td}>{s.signups}</td><td className={td}>{s.paid}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
            <section>
              <h2 className="mb-2 text-sm font-medium text-white">Last 8 weeks</h2>
              <div className="overflow-x-auto rounded-xl border border-white/6">
                <table className="w-full">
                  <thead><tr><th className={th}>Week of</th><th className={th}>Signups</th><th className={th}>Paid</th></tr></thead>
                  <tbody>
                    {summary.weekly.map((w) => (
                      <tr key={w.week_start} className="border-t border-white/6">
                        <td className={td}>{istDate(`${w.week_start}T00:00:00+05:30`)}</td><td className={td}>{w.signups}</td><td className={td}>{w.paid}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        </>
      )}

      <section className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              onClick={() => { setFilter(f.key); setPage(1); }}
              className={`rounded-lg px-3 py-1.5 text-sm ${
                filter === f.key ? "bg-accent-500/15 text-accent-300" : "text-gray-400 hover:bg-white/5"
              }`}
            >
              {f.label}
            </button>
          ))}
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search email or username"
            aria-label="Search users"
            className="ml-auto rounded-lg border border-white/10 bg-transparent px-3 py-1.5 text-sm text-white"
          />
        </div>

        <div className="overflow-x-auto rounded-xl border border-white/6">
          <table className="w-full">
            <thead>
              <tr>
                {["Email", "Lichess", "Chess.com", "Joined (IST)", "Verified", "Source", "Premium", "Paid", "Games", "Last sync (IST)"].map((h) => (
                  <th key={h} className={th}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data?.items.map((r) => (
                <tr key={r.id} className="border-t border-white/6">
                  <td className={td}>{r.email}</td>
                  <td className={td}>{r.lichess_username || "—"}</td>
                  <td className={td}>{r.chesscom_username || "—"}</td>
                  <td className={td}>{istDateTime(r.created_at)}</td>
                  <td className={td}>{r.is_verified ? "Yes" : "No"}</td>
                  <td className={td}>{sourceOf(r)}</td>
                  <td className={td}>{premiumOf(r)}</td>
                  <td className={td}>{r.paid_total_paise ? rupees(r.paid_total_paise) : "—"}</td>
                  <td className={td}>{r.games_count}</td>
                  <td className={td}>{istDateTime(r.last_synced_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between text-sm text-gray-400">
          <span>{data ? `${data.total} users · page ${page} of ${lastPage}` : ""}</span>
          <div className="flex gap-2">
            <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="rounded-lg px-3 py-1.5 hover:bg-white/5 disabled:opacity-40">Prev</button>
            <button disabled={page >= lastPage} onClick={() => setPage((p) => p + 1)} className="rounded-lg px-3 py-1.5 hover:bg-white/5 disabled:opacity-40">Next</button>
          </div>
        </div>
      </section>
    </div>
  );
}
