"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import ScrollFloat from "@/components/ui/ScrollFloat";
import { useScrollReveal } from "@/components/landing/useScrollReveal";
import {
  TrendingUp,
  Target,
  Quote,
  BarChart3,
  Calendar,
  FileText,
} from "lucide-react";

export default function SampleReportSection() {
  const t = useTranslations("landing");
  const dossierRef = useRef<HTMLDivElement>(null);

  useScrollReveal(dossierRef, {
    selector: ".dossier-pillar",
    y: 34,
    scale: 0.98,
    stagger: 0.14,
    duration: 0.75,
    start: "top 85%",
  });

  // Live dynamic animated states for the progress bars & percentages
  const [openingPct, setOpeningPct] = useState(72);
  const [middlePct, setMiddlePct] = useState(58);
  const [endgamePct, setEndgamePct] = useState(44);

  useEffect(() => {
    let tick = 0;
    const interval = setInterval(() => {
      tick = (tick + 1) % 4;
      if (tick === 0) {
        setOpeningPct(72);
        setMiddlePct(58);
        setEndgamePct(44);
      } else if (tick === 1) {
        setOpeningPct(75);
        setMiddlePct(61);
        setEndgamePct(46);
      } else if (tick === 2) {
        setOpeningPct(69);
        setMiddlePct(56);
        setEndgamePct(42);
      } else {
        setOpeningPct(74);
        setMiddlePct(60);
        setEndgamePct(45);
      }
    }, 2200);

    return () => clearInterval(interval);
  }, []);

  return (
    <section
      id="sample-report"
      className="relative z-20 mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 pt-14 pb-10 lg:pt-16 lg:pb-12"
    >
      {/* Eyebrow & Title */}
      <div className="text-center max-w-2xl mx-auto mb-14 sm:mb-16">
        {/* Eyebrow Pill */}
        <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-[#162330]/80 px-4 py-1.5 text-xs font-medium text-gray-300 shadow-inner backdrop-blur-md mb-4 hover:border-[#dfa868]/40 transition-colors">
          <TrendingUp className="h-3.5 w-3.5 text-[#dfa868]" aria-hidden="true" />
          <span>{t("sampleBadge")}</span>
        </div>

        {/* Section Heading with ScrollFloat */}
        <ScrollFloat
          effect="float"
          splitBy="chars"
          direction="up"
          order="start"
          fromColor="#dfa868"
          animationDuration={1}
          ease="back.inOut(2)"
          scrollStart="center bottom+=50%"
          scrollEnd="bottom bottom-=40%"
          stagger={0.03}
          distance={100}
          stretch={2.2}
          containerClassName="my-0"
          textClassName="font-sans !text-3xl sm:!text-4xl lg:!text-5xl font-bold !text-white tracking-tight !leading-tight text-center"
        >
          {t("sampleReportTitle")}
        </ScrollFloat>

        {/* Subtitle */}
        <p className="mt-3.5 text-sm sm:text-base text-gray-400 leading-relaxed max-w-xl mx-auto">
          {t("sampleReportSubtitle")}
        </p>
      </div>

      {/* ── EXECUTIVE GRANDMASTER DOSSIER CONTAINER (Breaks plain square card look) ── */}
      <div
        ref={dossierRef}
        className="relative rounded-3xl border border-white/15 bg-gradient-to-b from-[#111c2a]/95 via-[#0c1420]/95 to-[#080d14]/98 p-1 sm:p-2 backdrop-blur-2xl shadow-[0_30px_70px_rgba(0,0,0,0.6)] overflow-hidden"
      >
        
        {/* Top Dossier Document Ribbon Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 sm:px-7 py-3.5 border-b border-white/10 bg-[#090f17]/90 rounded-t-2xl">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#dfa868]/15 border border-[#dfa868]/30 text-[11px] font-bold text-[#dfa868] font-mono tracking-wider">
              <FileText className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t("sampleDocTitle")}</span>
            </div>
            <span className="hidden sm:inline text-xs text-gray-400 font-mono">
              {t("sampleVerified")}
            </span>
          </div>

          <div className="flex items-center gap-4 text-xs font-mono text-gray-400">
            <span className="text-[#dfa868] font-semibold">{t("sampleTelemetry")}</span>
          </div>
        </div>

        {/* Dossier Document Body (2 Unified Pillars) */}
        <div className="p-5 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          
          {/* ── LEFT PILLAR: Diagnostic Insights & Coach Directive (7 Cols) ── */}
          <div className="dossier-pillar lg:col-span-7 flex flex-col justify-between">
            <div>
              {/* Header */}
              <div className="flex items-center gap-3 mb-6">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/[0.04] border border-white/[0.1] text-[#dfa868]">
                  <Target className="h-4.5 w-4.5 text-[#dfa868]" strokeWidth={1.75} aria-hidden="true" />
                </div>
                <div>
                  <h3 className="font-sans text-base sm:text-lg font-bold text-white tracking-tight">
                    {t("keyInsights")}
                  </h3>
                  <p className="text-xs text-gray-400">{t("sampleKeySubtitle")}</p>
                </div>
              </div>

              {/* Coach Highlight Callout Box */}
              <div className="rounded-2xl bg-[#080e16]/80 border border-[#dfa868]/30 p-5 mb-6 relative overflow-hidden">
                <div className="absolute top-0 right-0 w-24 h-24 bg-[#dfa868]/5 rounded-full blur-xl pointer-events-none" />
                <div className="flex items-start gap-3.5">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#dfa868]/20 text-[#dfa868]">
                    <Quote className="h-4 w-4 fill-[#dfa868]" aria-hidden="true" />
                  </div>
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#dfa868]">
                      {t("sampleDirectiveLabel")}
                    </span>
                    <p className="text-sm text-gray-100 font-medium italic mt-1 leading-relaxed">
                      {t("sampleQuote")}
                    </p>
                  </div>
                </div>
              </div>

              {/* Diagnostic Findings Rows with Category Badges */}
              <div className="space-y-3">
                <div className="rounded-xl bg-[#090f17]/60 border border-white/5 p-3.5 flex items-center justify-between hover:bg-white/[0.02] transition-colors">
                  <div className="flex items-center gap-3">
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold font-mono uppercase bg-[#dfa868]/15 text-[#dfa868] border border-[#dfa868]/30">
                      {t("sampleTagEndgame")}
                    </span>
                    <span className="text-xs sm:text-sm text-gray-200">
                      {t("sampleFinding1")}
                    </span>
                  </div>
                </div>

                <div className="rounded-xl bg-[#090f17]/60 border border-white/5 p-3.5 flex items-center justify-between hover:bg-white/[0.02] transition-colors">
                  <div className="flex items-center gap-3">
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold font-mono uppercase bg-white/10 text-gray-300 border border-white/15">
                      {t("sampleTagBlack")}
                    </span>
                    <span className="text-xs sm:text-sm text-gray-200">
                      {t("sampleFinding2")}
                    </span>
                  </div>
                </div>

                <div className="rounded-xl bg-[#090f17]/60 border border-white/5 p-3.5 flex items-center justify-between hover:bg-white/[0.02] transition-colors">
                  <div className="flex items-center gap-3">
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold font-mono uppercase bg-[#dfa868]/15 text-[#dfa868] border border-[#dfa868]/30">
                      {t("sampleTagOpening")}
                    </span>
                    <span className="text-xs sm:text-sm text-gray-200">
                      {t("sampleFinding3")}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ── RIGHT PILLAR: Phase Accuracy Matrix & Prescriptive Action Plan (5 Cols) ── */}
          <div className="dossier-pillar lg:col-span-5 flex flex-col justify-between gap-6 bg-[#090f17]/80 rounded-2xl p-5 sm:p-6 border border-white/10">
            <div>
              {/* Performance by Game Phase */}
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <BarChart3 className="h-4 w-4 text-[#dfa868]" aria-hidden="true" />
                  <h4 className="font-sans text-sm font-bold text-white tracking-tight">
                    {t("perfByPhase")}
                  </h4>
                </div>
                <span className="text-[11px] font-mono text-gray-400">{t("sampleBenchmarked")}</span>
              </div>

              {/* Progress Bars */}
              <div className="space-y-3 mb-6 bg-[#0c1420] rounded-xl p-3.5 border border-white/5">
                {/* Opening */}
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-gray-300 font-medium">{t("opening")}</span>
                  <span className="font-mono font-bold text-[#dfa868]">{openingPct}%</span>
                </div>
                <div className="h-2 w-full bg-[#182330] rounded-full overflow-hidden p-0.5 mb-3">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#dfa868] to-[#f7d8a6] transition-all duration-1000"
                    style={{ width: `${openingPct}%` }}
                  />
                </div>

                {/* Middlegame */}
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-gray-300 font-medium">{t("middlegame")}</span>
                  <span className="font-mono font-bold text-gray-200">{middlePct}%</span>
                </div>
                <div className="h-2 w-full bg-[#182330] rounded-full overflow-hidden p-0.5 mb-3">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#c49257] to-[#dfa868] transition-all duration-1000"
                    style={{ width: `${middlePct}%` }}
                  />
                </div>

                {/* Endgame */}
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="text-gray-300 font-medium">{t("endgame")}</span>
                  <span className="font-mono font-bold text-gray-400">{endgamePct}%</span>
                </div>
                <div className="h-2 w-full bg-[#182330] rounded-full overflow-hidden p-0.5">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#8a6032] to-[#b57f44] transition-all duration-1000"
                    style={{ width: `${endgamePct}%` }}
                  />
                </div>
              </div>

              {/* Prescriptive Action Plan */}
              <div className="pt-2">
                <div className="flex items-center gap-2 mb-3">
                  <Calendar className="h-4 w-4 text-[#dfa868]" aria-hidden="true" />
                  <h4 className="font-sans text-sm font-bold text-white tracking-tight">
                    {t("samplePlanTitle")}
                  </h4>
                </div>

                <div className="space-y-2 text-xs">
                  <div className="flex items-center gap-2.5 p-2 rounded-lg bg-white/[0.02] border border-white/5 text-gray-200">
                    <div className="flex h-4 w-4 shrink-0 items-center justify-center rounded bg-[#dfa868] text-[#181109] font-bold text-[10px]">
                      ✓
                    </div>
                    <span>{t("samplePlan1")}</span>
                  </div>
                  <div className="flex items-center gap-2.5 p-2 rounded-lg bg-white/[0.02] border border-white/5 text-gray-200">
                    <div className="flex h-4 w-4 shrink-0 items-center justify-center rounded bg-[#dfa868] text-[#181109] font-bold text-[10px]">
                      ✓
                    </div>
                    <span>{t("samplePlan2")}</span>
                  </div>
                  <div className="flex items-center gap-2.5 p-2 rounded-lg bg-white/[0.02] border border-white/5 text-gray-200">
                    <div className="flex h-4 w-4 shrink-0 items-center justify-center rounded bg-[#dfa868] text-[#181109] font-bold text-[10px]">
                      ✓
                    </div>
                    <span>{t("samplePlan3")}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-white/5 flex items-center justify-between text-[11px] text-gray-400">
              <span className="text-[#dfa868] font-medium">{t("samplePlanTag")}</span>
            </div>
          </div>

        </div>

        {/* Dossier Footer Security & Engine Verification Seal */}
        <div className="px-5 sm:px-7 py-3 border-t border-white/5 bg-[#080d14] flex flex-wrap items-center justify-between text-[11px] text-gray-500 font-mono">
          <span>{t("sampleFooterLeft")}</span>
          <span className="text-[#dfa868]/70">{t("sampleFooterRight")}</span>
        </div>

      </div>
    </section>
  );
}
