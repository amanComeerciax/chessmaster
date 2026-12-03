"use client";

import { useState, useEffect, useCallback } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Download } from "lucide-react";
import { api } from "@/lib/api";
import type { GameFilters } from "@/lib/types";
import GameFilterBar from "@/components/GameFilterBar";
import { PageHeader, EmptyState, Stat } from "@/components/ui/page-kit";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api";

export default function ExportPage() {
  const t = useTranslations("export");
  const locale = useLocale();
  const [loadFailed, setLoadFailed] = useState(false);
  const [downloadFailed, setDownloadFailed] = useState(false);
  const [filters, setFilters] = useState<GameFilters>({});
  const [summary, setSummary] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);

  const loadSummary = useCallback(() => {
    setLoading(true);
    setLoadFailed(false);
    api.getExportSummary(filters)
      .then(setSummary)
      .catch(() => setLoadFailed(true))
      .finally(() => setLoading(false));
  }, [filters]);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  const buildQuery = () => {
    const params = new URLSearchParams();
    if (filters.platform) params.set("platform", filters.platform);
    if (filters.time_class) params.set("time_class", filters.time_class);
    return params.toString() ? `?${params.toString()}` : "";
  };

  const open = (url: string) => {
    // window.open returns null when the browser blocks the new tab.
    let win: Window | null = null;
    try {
      win = window.open(url, "_blank");
    } catch {
      win = null;
    }
    setDownloadFailed(!win);
  };

  const downloadCsv = (type: "games" | "analysis") =>
    open(`${API_BASE}/export/${type}/csv${buildQuery()}`);

  const downloadJson = () => open(`${API_BASE}/export/games/json${buildQuery()}`);

  const formatDate = (iso?: string) =>
    iso ? new Date(iso).toLocaleDateString(locale) : "";

  const s = summary as Record<string, number | string | string[] | Record<string, string>> | null;
  const avgLoss =
    typeof s?.avg_cpl === "number" ? (s.avg_cpl / 100).toFixed(2) : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("title")}
        subtitle={t("subtitle")}
        action={<GameFilterBar filters={filters} onChange={setFilters} />}
      />

      {/* Summary */}
      {s && (s.total_games as number) > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 stagger-children">
          <Stat label={t("totalGames")} value={s.total_games as number} />
          <Stat
            label={t("winRate")}
            value={`${s.win_rate}%`}
            valueClassName={
              (s.win_rate as number) >= 50 ? "text-green-400" : "text-red-400"
            }
          />
          <Stat label={t("currentRating")} value={s.current_rating as number} />
          <Stat label={t("gamesAnalyzed")} value={s.games_analyzed as number} />
        </div>
      )}

      {loadFailed && (
        <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-red-400">
          <span>{t("loadFailed")}</span>
          <button
            type="button"
            onClick={loadSummary}
            className="min-h-11 px-3 text-accent-300 underline underline-offset-2 hover:text-accent-200"
          >
            {t("retry")}
          </button>
        </div>
      )}
      {downloadFailed && (
        <p role="alert" className="text-sm text-red-400">
          {t("downloadFailed")}
        </p>
      )}

      {/* Export options */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 stagger-children">
        <ExportCard
          title={t("gamesCsvTitle")}
          description={t("gamesCsvBody")}
          downloadLabel={t("download")}
          format="CSV"
          onClick={() => downloadCsv("games")}
        />
        <ExportCard
          title={t("analysisCsvTitle")}
          description={t("analysisCsvBody")}
          downloadLabel={t("download")}
          format="CSV"
          onClick={() => downloadCsv("analysis")}
        />
        <ExportCard
          title={t("gamesJsonTitle")}
          description={t("gamesJsonBody")}
          downloadLabel={t("download")}
          format="JSON"
          onClick={() => downloadJson()}
        />
      </div>

      {/* Data preview */}
      {s && (s.total_games as number) > 0 && (
        <div className="surface-card p-6 animate-fade-in-up">
          <h2 className="text-base font-semibold text-white mb-4">{t("previewTitle")}</h2>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-ink-800 border border-white/5 rounded-lg p-4">
              <p className="text-[0.7rem] uppercase tracking-wider text-gray-500 font-medium mb-2">{t("record")}</p>
              <p className="text-sm font-mono text-gray-300">
                {t("recordValue", {
                  wins: s.wins as number,
                  losses: s.losses as number,
                  draws: s.draws as number,
                })}
              </p>
            </div>
            <div className="bg-ink-800 border border-white/5 rounded-lg p-4">
              <p className="text-[0.7rem] uppercase tracking-wider text-gray-500 font-medium mb-2">{t("peakRating")}</p>
              <p className="text-sm font-mono text-yellow-400">{s.peak_rating as number}</p>
            </div>
            <div className="bg-ink-800 border border-white/5 rounded-lg p-4">
              <p className="text-[0.7rem] uppercase tracking-wider text-gray-500 font-medium mb-2">{t("avgLoss")}</p>
              <p className="text-sm font-mono text-gray-300">
                {avgLoss !== null ? t("avgLossValue", { value: avgLoss }) : "–"}
              </p>
            </div>
            <div className="bg-ink-800 border border-white/5 rounded-lg p-4">
              <p className="text-[0.7rem] uppercase tracking-wider text-gray-500 font-medium mb-2">{t("blunders")}</p>
              <p className="text-sm font-mono text-red-400">{s.total_blunders as number}</p>
            </div>
          </div>
          {s.date_range && (
            <p className="text-xs text-white/45 mt-4">
              {t("dateRange", {
                from: formatDate((s.date_range as Record<string, string>).from),
                to: formatDate((s.date_range as Record<string, string>).to),
              })}
            </p>
          )}
        </div>
      )}

      {!loading && !loadFailed && s && (s.total_games as number) === 0 && (
        <EmptyState
          icon={Download}
          title={t("emptyTitle")}
          description={t("emptyBody")}
        />
      )}
    </div>
  );
}

function ExportCard({
  title,
  description,
  format,
  downloadLabel,
  onClick,
}: {
  title: string;
  description: string;
  format: string;
  downloadLabel: string;
  onClick: () => void;
}) {
  return (
    <div className="surface-card p-5 card-hover animate-fade-in-up flex flex-col">
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="min-w-0">
          <p className="text-white font-medium">{title}</p>
          <p className="text-xs text-white/45 mt-1">{description}</p>
        </div>
        <span className="shrink-0 text-xs px-2 py-0.5 rounded bg-accent-500/15 text-accent-300 font-mono">
          {format}
        </span>
      </div>
      <button
        onClick={onClick}
        aria-label={`${downloadLabel}: ${title}`}
        className="w-full mt-auto min-h-11 px-4 py-2 bg-accent-600 hover:bg-accent-500 text-white text-sm font-medium rounded-lg btn-press flex items-center justify-center gap-2"
      >
        <Download className="w-4 h-4" aria-hidden="true" />
        {downloadLabel}
      </button>
    </div>
  );
}
