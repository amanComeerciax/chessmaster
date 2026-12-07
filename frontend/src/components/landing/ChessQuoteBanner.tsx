"use client";

import { useTranslations } from "next-intl";
import { Brain, Cpu, Target } from "lucide-react";

export default function ChessQuoteBanner() {
  const t = useTranslations("landing");

  return (
    <div className="relative z-20 my-10 sm:my-14 mx-auto max-w-4xl px-4 sm:px-6">
      <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-r from-[#101c28]/95 via-[#152332]/95 to-[#0e1924]/95 p-6 sm:p-8 backdrop-blur-xl shadow-[0_20px_50px_rgba(0,0,0,0.4)]">
        {/* Top edge hairline accent */}
        <div className="absolute top-0 inset-x-12 h-px bg-gradient-to-r from-transparent via-[#dfa868]/50 to-transparent" />

        {/* Ambient subtle warm spotlights */}
        <div className="pointer-events-none absolute -top-12 -left-12 h-40 w-40 rounded-full bg-[#dfa868]/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-12 -right-12 h-44 w-44 rounded-full bg-[#dfa868]/15 blur-3xl" />

        <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-6">
          {/* Left: Chess Grandmaster Insight */}
          <div className="flex items-start gap-4 max-w-lg">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-b from-[#2b2219] to-[#1a1410] border border-[#dfa868]/40 text-[#dfa868] shadow-inner">
              <Brain className="h-5 w-5 text-[#dfa868]" aria-hidden="true" />
            </div>
            <div>
              <p className="text-sm sm:text-base text-gray-200 font-medium italic leading-relaxed">
                {t("quoteBannerText")}
              </p>
              <div className="mt-2.5 flex items-center gap-2 text-xs text-[#dfa868] font-semibold tracking-wide">
                <span>{t("quoteBannerAuthor")}</span>
                <span className="text-gray-600">·</span>
                <span className="text-gray-400 font-normal">{t("quoteBannerSub")}</span>
              </div>
            </div>
          </div>

          {/* Right: Engine & Platform Specs Pill Badges + 3D Golden Chess Piece */}
          <div className="flex items-center gap-4 shrink-0 w-full md:w-auto justify-between md:justify-end">
            <div className="flex flex-col gap-2.5 shrink-0 z-10">
              <div className="flex items-center gap-2 rounded-xl bg-[#0a1219]/85 backdrop-blur-md border border-white/10 px-3.5 py-2 text-xs text-gray-200 shadow-md">
                <Cpu className="h-4 w-4 text-[#dfa868] shrink-0" aria-hidden="true" />
                <span className="font-semibold">{t("quoteBadgeEngine")}</span>
              </div>
              <div className="flex items-center gap-2 rounded-xl bg-[#0a1219]/85 backdrop-blur-md border border-white/10 px-3.5 py-2 text-xs text-gray-200 shadow-md">
                <Target className="h-4 w-4 text-[#dfa868] shrink-0" aria-hidden="true" />
                <span className="font-semibold">{t("quoteBadgePlatforms")}</span>
              </div>
            </div>

            {/* Elegant Golden Chess King Typography */}
            <div className="relative w-20 h-24 sm:w-24 sm:h-28 shrink-0 flex items-center justify-center" aria-hidden="true">
              <div className="absolute inset-0 rounded-full bg-[#dfa868]/15 blur-xl pointer-events-none" />
              <span
                className="relative z-10 text-5xl sm:text-6xl select-none drop-shadow-[0_4px_12px_rgba(223,168,104,0.4)]"
                style={{
                  background: "linear-gradient(180deg, #f7d8a6 0%, #dfa868 50%, #b07840 100%)",
                  WebkitBackgroundClip: "text",
                  WebkitTextFillColor: "transparent",
                  filter: "drop-shadow(0 2px 8px rgba(223,168,104,0.3))",
                }}
              >
                ♔
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
