"use client";

import { useTranslations } from "next-intl";
import type { GameFilters } from "@/lib/types";

const PLATFORMS = [
  { value: "", key: "allPlatforms" },
  { value: "chesscom", brand: "Chess.com" },
  { value: "lichess", brand: "Lichess" },
] as const;

const TIME_CLASSES = [
  { value: "", key: "allTimeControls" },
  { value: "bullet", key: "bullet" },
  { value: "blitz", key: "blitz" },
  { value: "rapid", key: "rapid" },
  { value: "classical", key: "classical" },
  { value: "daily", key: "daily" },
] as const;

export default function GameFilterBar({
  filters,
  onChange,
}: {
  filters: GameFilters;
  onChange: (filters: GameFilters) => void;
}) {
  const t = useTranslations("filters");
  return (
    <div className="flex flex-wrap gap-3">
      <select
        aria-label={t("platformLabel")}
        value={filters.platform || ""}
        onChange={(e) =>
          onChange({ ...filters, platform: e.target.value || undefined })
        }
        className="bg-[#16242f] text-gray-300 text-sm rounded-lg px-3 py-2 border border-gray-700 focus:border-accent-500 focus:outline-none"
      >
        {PLATFORMS.map((p) => (
          <option key={p.value} value={p.value}>
            {"brand" in p ? p.brand : t(p.key)}
          </option>
        ))}
      </select>
      <select
        aria-label={t("timeControlLabel")}
        value={filters.time_class || ""}
        onChange={(e) =>
          onChange({ ...filters, time_class: e.target.value || undefined })
        }
        className="bg-[#16242f] text-gray-300 text-sm rounded-lg px-3 py-2 border border-gray-700 focus:border-accent-500 focus:outline-none"
      >
        {TIME_CLASSES.map((t_) => (
          <option key={t_.value} value={t_.value}>
            {t(t_.key)}
          </option>
        ))}
      </select>
    </div>
  );
}
