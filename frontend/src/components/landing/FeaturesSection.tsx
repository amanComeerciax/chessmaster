"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { BarChart3, BookOpen, Brain, Puzzle, Quote, Activity, Cpu } from "lucide-react";
import ScrollFloat from "@/components/ui/ScrollFloat";
import { useScrollReveal } from "@/components/landing/useScrollReveal";

export default function FeaturesSection() {
  const t = useTranslations("landing");
  const sectionRef = useRef<HTMLDivElement>(null);
  const cardsRef = useRef<HTMLDivElement>(null);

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

  // GSAP subtle floating motion + scroll-triggered bento card reveal
  useScrollReveal(cardsRef, {
    selector: ".bento-card",
    y: 36,
    scale: 0.97,
    stagger: 0.12,
    duration: 0.75,
    start: "top 85%",
  });

  useEffect(() => {
    let cancelled = false;
    let ctx: { revert: () => void } | undefined;

    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    void import("gsap").then(({ gsap }) => {
      if (cancelled) return;
      ctx = gsap.context(() => {
        gsap.to(".feature-icon", {
          y: -3,
          duration: 2.5,
          repeat: -1,
          yoyo: true,
          ease: "sine.inOut",
          stagger: 0.25,
        });
      }, sectionRef);
    });

    return () => {
      cancelled = true;
      ctx?.revert();
    };
  }, []);

  return (
    <section
      ref={sectionRef}
      id="features"
      className="relative z-20 mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 pt-14 pb-10 lg:pt-16 lg:pb-12"
    >
      {/* Section Header */}
      <div className="text-center max-w-2xl mx-auto mb-14 sm:mb-16">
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
          {t("featuresHeading")}
        </ScrollFloat>
        <p className="mt-3.5 text-sm sm:text-base text-gray-400 leading-relaxed max-w-xl mx-auto">
          {t("featuresSubtitle")}
        </p>
      </div>

      {/* Asymmetric Bento Grid (Breaks square card monotony) */}
      <div ref={cardsRef} className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
        
        {/* ── CARD 1: Wide Panoramic Weakness Radar (7 Cols) ── */}
        <div className="bento-card lg:col-span-7 group relative rounded-3xl border border-white/10 bg-gradient-to-br from-[#111c2a]/95 via-[#0c1420]/95 to-[#080d14]/98 backdrop-blur-xl p-6 sm:p-8 flex flex-col justify-between shadow-[0_20px_50px_rgba(0,0,0,0.5)] hover:border-[#dfa868]/40 transition-all duration-300 overflow-hidden">
          {/* Subtle tactical graph watermark background */}
          <div
            className="absolute inset-0 opacity-[0.03] pointer-events-none"
            style={{
              backgroundImage: "radial-gradient(#dfa868 1px, transparent 1px)",
              backgroundSize: "20px 20px",
            }}
          />
          {/* Top edge light highlight */}
          <div className="absolute top-0 inset-x-12 h-px bg-gradient-to-r from-transparent via-[#dfa868]/50 to-transparent" />

          <div className="relative z-10">
            {/* Top row: Icon + Title + Pill */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
              <div className="flex items-center gap-3.5">
                <div className="feature-icon w-10 h-10 rounded-xl bg-white/[0.04] border border-white/[0.1] flex items-center justify-center text-gray-200 shrink-0 group-hover:border-[#dfa868]/40 transition-colors">
                  <BarChart3 className="h-5 w-5 text-[#dfa868]" strokeWidth={1.75} />
                </div>
                <div>
                  <h3 className="font-sans text-lg sm:text-xl font-bold text-white tracking-tight">
                    {t("feature2Title")}
                  </h3>
                  <p className="text-xs sm:text-sm text-gray-400 mt-0.5 leading-snug">
                    {t("feature2Body")}
                  </p>
                </div>
              </div>

              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#dfa868]/10 border border-[#dfa868]/30 text-xs font-semibold text-[#dfa868] shrink-0 self-start sm:self-center">
                <Activity className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t("featRadarBadge")}</span>
              </div>
            </div>

            {/* Live Animated Progress Meters with Phase Indicators */}
            <div className="space-y-4 my-6 bg-[#080e16]/60 rounded-2xl p-4 sm:p-5 border border-white/5">
              {/* Opening */}
              <div className="flex items-center gap-3.5">
                <div className="w-24 shrink-0 flex items-center justify-between">
                  <span className="text-xs sm:text-sm text-gray-300 font-medium">{t("opening")}</span>
                </div>
                <div className="relative flex-1 h-3 rounded-full bg-[#14202c] overflow-hidden p-0.5 shadow-inner">
                  <div
                    className="relative h-full rounded-full bg-gradient-to-r from-[#dfa868] to-[#f7d8a6] transition-all duration-1000 ease-in-out shadow-sm"
                    style={{ width: `${openingPct}%` }}
                  >
                    <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/35 to-transparent shimmer-beam pointer-events-none" />
                  </div>
                </div>
                <span className="text-xs sm:text-sm font-semibold text-gray-200 w-12 text-right font-mono tabular-nums">
                  {openingPct}%
                </span>
              </div>

              {/* Middlegame */}
              <div className="flex items-center gap-3.5">
                <div className="w-24 shrink-0 flex items-center justify-between">
                  <span className="text-xs sm:text-sm text-gray-300 font-medium">{t("middlegame")}</span>
                </div>
                <div className="relative flex-1 h-3 rounded-full bg-[#14202c] overflow-hidden p-0.5 shadow-inner">
                  <div
                    className="relative h-full rounded-full bg-gradient-to-r from-[#c49257] to-[#dfa868] transition-all duration-1000 ease-in-out shadow-sm"
                    style={{ width: `${middlePct}%` }}
                  >
                    <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/35 to-transparent shimmer-beam pointer-events-none" />
                  </div>
                </div>
                <span className="text-xs sm:text-sm font-semibold text-gray-200 w-12 text-right font-mono tabular-nums">
                  {middlePct}%
                </span>
              </div>

              {/* Endgame */}
              <div className="flex items-center gap-3.5">
                <div className="w-24 shrink-0 flex items-center justify-between">
                  <span className="text-xs sm:text-sm text-gray-300 font-medium">{t("endgame")}</span>
                </div>
                <div className="relative flex-1 h-3 rounded-full bg-[#14202c] overflow-hidden p-0.5 shadow-inner">
                  <div
                    className="relative h-full rounded-full bg-gradient-to-r from-[#8a6032] to-[#b57f44] transition-all duration-1000 ease-in-out shadow-sm"
                    style={{ width: `${endgamePct}%` }}
                  >
                    <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/35 to-transparent shimmer-beam pointer-events-none" />
                  </div>
                </div>
                <span className="text-xs sm:text-sm font-semibold text-gray-200 w-12 text-right font-mono tabular-nums">
                  {endgamePct}%
                </span>
              </div>
            </div>

            {/* Diagnostic Badges */}
            <div className="flex flex-wrap items-center gap-2 pt-2">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#dfa868]/10 border border-[#dfa868]/25 text-[11px] font-medium text-[#dfa868]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#dfa868] animate-pulse" />
                <span>{t("featTimeTroubleChip")}</span>
              </div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/[0.04] border border-white/10 text-[11px] font-medium text-gray-300">
                <span>{t("featCriticalZoneChip")}</span>
              </div>
            </div>
          </div>
        </div>

        {/* ── CARD 2: Vertical Repertoire Ledger (5 Cols) ── */}
        <div className="bento-card lg:col-span-5 group relative rounded-3xl border border-white/10 bg-gradient-to-b from-[#101925]/95 via-[#0b121b]/95 to-[#080d14]/98 backdrop-blur-xl p-6 sm:p-7 flex flex-col justify-between shadow-[0_20px_50px_rgba(0,0,0,0.5)] hover:border-white/20 transition-all duration-300">
          <div className="absolute top-0 inset-x-8 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent" />

          <div>
            <div className="flex items-start gap-3.5 mb-5">
              <div className="feature-icon w-10 h-10 rounded-xl bg-white/[0.04] border border-white/[0.1] flex items-center justify-center text-gray-200 shrink-0 group-hover:border-[#dfa868]/40 transition-colors">
                <BookOpen className="h-5 w-5 text-[#dfa868]" strokeWidth={1.75} />
              </div>
              <div>
                <h3 className="font-sans text-lg sm:text-xl font-bold text-white tracking-tight">
                  {t("feature3Title")}
                </h3>
                <p className="text-xs text-gray-400 mt-0.5 leading-snug">
                  {t("feature3Body")}
                </p>
              </div>
            </div>

            {/* Distinct Ledger Table with Pill win-rates */}
            <div className="mt-4 overflow-hidden rounded-2xl bg-[#090f17]/80 border border-white/10 divide-y divide-white/5">
              <div className="px-4 py-2.5 bg-white/[0.02] flex items-center justify-between text-[11px] font-semibold text-gray-400 uppercase tracking-wider">
                <span>{t("featRepertoireLine")}</span>
                <span>{t("featWinRate")}</span>
              </div>

              <div className="px-4 py-3 flex items-center justify-between hover:bg-white/[0.03] transition-colors">
                <div>
                  <div className="text-sm font-semibold text-white">{t("tickerOp1Name")}</div>
                  <div className="text-[11px] text-gray-400">{t("featLine1Desc")}</div>
                </div>
                <div className="flex items-center gap-2">
                  <div className="h-2 w-16 bg-[#182330] rounded-full overflow-hidden">
                    <div className="h-full bg-[#dfa868] rounded-full" style={{ width: "64%" }} />
                  </div>
                  <span className="text-xs font-bold text-[#dfa868] font-mono">64%</span>
                </div>
              </div>

              <div className="px-4 py-3 flex items-center justify-between hover:bg-white/[0.03] transition-colors">
                <div>
                  <div className="text-sm font-semibold text-white">{t("tickerOp5Name")}</div>
                  <div className="text-[11px] text-gray-400">{t("featLine2Desc")}</div>
                </div>
                <div className="flex items-center gap-2">
                  <div className="h-2 w-16 bg-[#182330] rounded-full overflow-hidden">
                    <div className="h-full bg-gray-300 rounded-full" style={{ width: "57%" }} />
                  </div>
                  <span className="text-xs font-bold text-gray-300 font-mono">57%</span>
                </div>
              </div>

              <div className="px-4 py-3 flex items-center justify-between hover:bg-white/[0.03] transition-colors">
                <div>
                  <div className="text-sm font-semibold text-white">{t("featLine3Name")}</div>
                  <div className="text-[11px] text-gray-400">{t("featLine3Desc")}</div>
                </div>
                <div className="flex items-center gap-2">
                  <div className="h-2 w-16 bg-[#182330] rounded-full overflow-hidden">
                    <div className="h-full bg-gray-500 rounded-full" style={{ width: "47%" }} />
                  </div>
                  <span className="text-xs font-bold text-gray-400 font-mono">47%</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ── CARD 3: Executive Audio & Coach Directive Memo (5 Cols) ── */}
        <div className="bento-card lg:col-span-5 group relative rounded-3xl border border-white/10 bg-gradient-to-b from-[#101925]/95 via-[#0b121b]/95 to-[#080d14]/98 backdrop-blur-xl p-6 sm:p-7 flex flex-col justify-between shadow-[0_20px_50px_rgba(0,0,0,0.5)] hover:border-white/20 transition-all duration-300">
          <div className="absolute top-0 inset-x-8 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent" />

          <div>
            <div className="flex items-start justify-between gap-3 mb-5">
              <div className="flex items-center gap-3">
                <div className="feature-icon w-10 h-10 rounded-xl bg-white/[0.04] border border-white/[0.1] flex items-center justify-center text-gray-200 shrink-0 group-hover:border-[#dfa868]/40 transition-colors">
                  <Brain className="h-5 w-5 text-[#dfa868]" strokeWidth={1.75} />
                </div>
                <div>
                  <h3 className="font-sans text-lg sm:text-xl font-bold text-white tracking-tight">
                    {t("feature4Title")}
                  </h3>
                  <p className="text-xs text-gray-400 mt-0.5 leading-snug">
                    {t("feature4Body")}
                  </p>
                </div>
              </div>
            </div>

            {/* Coach Speech Ribbon with Waveform Accent */}
            <div className="rounded-2xl bg-[#141f2c]/90 border border-[#dfa868]/30 p-5 shadow-lg relative overflow-hidden">
              <div className="flex items-center justify-between mb-3">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#dfa868]">
                  {t("featCoachSynthesis")}
                </span>
                {/* Subtle animated audio wave lines */}
                <div className="flex items-center gap-1" aria-hidden="true">
                  <span className="w-1 h-3 rounded-full bg-[#dfa868] animate-pulse" />
                  <span className="w-1 h-5 rounded-full bg-[#dfa868]" />
                  <span className="w-1 h-2 rounded-full bg-[#dfa868] animate-pulse" />
                  <span className="w-1 h-4 rounded-full bg-[#dfa868]" />
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Quote className="h-5 w-5 fill-[#dfa868] text-[#dfa868] shrink-0 mt-0.5" aria-hidden="true" />
                <p className="text-sm text-gray-100 font-medium italic leading-relaxed">
                  {t("featCoachSampleQuote")}
                </p>
              </div>
            </div>

            {/* Action Chips */}
            <div className="mt-5 flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/[0.04] border border-white/10 text-xs text-gray-300">
                <span className="w-1.5 h-1.5 rounded-full bg-[#dfa868] animate-pulse" />
                <span>{t("featTiltRadarChip")}</span>
              </div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/[0.04] border border-white/10 text-xs text-gray-300">
                <span>{t("featDailyPlanChip")}</span>
              </div>
            </div>
          </div>
        </div>

        {/* ── CARD 4: Live Engine Console & Tactical Board (7 Cols) ── */}
        <div className="bento-card lg:col-span-7 group relative rounded-3xl border border-white/10 bg-gradient-to-br from-[#111c2a]/95 via-[#0c1420]/95 to-[#080d14]/98 backdrop-blur-xl p-6 sm:p-8 flex flex-col sm:flex-row items-center justify-between gap-6 shadow-[0_20px_50px_rgba(0,0,0,0.5)] hover:border-[#dfa868]/40 transition-all duration-300 overflow-hidden">
          <div className="absolute top-0 inset-x-12 h-px bg-gradient-to-r from-transparent via-[#dfa868]/50 to-transparent" />

          {/* Left Text & Spec Specs */}
          <div className="flex-1">
            <div className="flex items-center gap-3 mb-4">
              <div className="feature-icon w-10 h-10 rounded-xl bg-white/[0.04] border border-white/[0.1] flex items-center justify-center text-gray-200 shrink-0 group-hover:border-[#dfa868]/40 transition-colors">
                <Puzzle className="h-5 w-5 text-[#dfa868]" strokeWidth={1.75} />
              </div>
              <div>
                <h3 className="font-sans text-lg sm:text-xl font-bold text-white tracking-tight">
                  {t("feature1Title")}
                </h3>
                <div className="inline-flex items-center gap-1 text-[11px] text-[#dfa868] font-mono font-medium">
                  <Cpu className="w-3 h-3" aria-hidden="true" />
                  <span>{t("featEngineSub")}</span>
                </div>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-gray-300 leading-relaxed mb-5 max-w-sm">
              {t("feature1Body")}
            </p>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-xl bg-[#090f17] border border-white/10 p-2.5">
                <div className="text-[10px] text-gray-400 uppercase tracking-wider">{t("featEvalLabel")}</div>
                <div className="text-sm font-bold text-white font-mono mt-0.5">{t("featEvalValue")}</div>
              </div>
              <div className="rounded-xl bg-[#090f17] border border-white/10 p-2.5">
                <div className="text-[10px] text-gray-400 uppercase tracking-wider">{t("featDepthLabel")}</div>
                <div className="text-sm font-bold text-[#dfa868] font-mono mt-0.5">{t("featDepthValue")}</div>
              </div>
            </div>
          </div>

          {/* Right Tactically Framed Mini Board */}
          <div className="shrink-0 relative">
            {/* Coordinate label frame */}
            <div className="rounded-2xl p-2 bg-[#090f17] border border-white/15 shadow-2xl group-hover:scale-105 transition-transform duration-300">
              <div className="grid grid-cols-5 grid-rows-5 w-36 h-36 rounded-lg overflow-hidden border border-white/10 text-base font-bold">
                {/* Row 1 */}
                <div className="bg-[#dfa868]/40 flex items-center justify-center text-xs text-white">a5</div>
                <div className="bg-[#241a12] flex items-center justify-center" />
                <div className="bg-[#dfa868]/40 flex items-center justify-center" />
                <div className="bg-[#241a12] flex items-center justify-center" />
                <div className="bg-[#dfa868]/40 flex items-center justify-center" />

                {/* Row 2: Knight on square 4 */}
                <div className="bg-[#241a12] flex items-center justify-center" />
                <div className="bg-[#dfa868]/40 flex items-center justify-center" />
                <div className="bg-[#241a12] flex items-center justify-center" />
                <div className="bg-[#dfa868] flex items-center justify-center text-[#181109] shadow-md">♞</div>
                <div className="bg-[#241a12] flex items-center justify-center" />

                {/* Row 3: Pawn, Bishop */}
                <div className="bg-[#dfa868]/40 flex items-center justify-center" />
                <div className="bg-[#241a12] flex items-center justify-center text-gray-200">♟</div>
                <div className="bg-[#dfa868] flex items-center justify-center text-[#181109] shadow-md">♗</div>
                <div className="bg-[#241a12] flex items-center justify-center" />
                <div className="bg-[#dfa868]/40 flex items-center justify-center" />

                {/* Row 4 */}
                <div className="bg-[#241a12] flex items-center justify-center" />
                <div className="bg-[#dfa868]/40 flex items-center justify-center text-gray-300">♟</div>
                <div className="bg-[#241a12] flex items-center justify-center" />
                <div className="bg-[#dfa868]/40 flex items-center justify-center text-white">♙</div>
                <div className="bg-[#241a12] flex items-center justify-center" />

                {/* Row 5: King on 3 */}
                <div className="bg-[#dfa868]/40 flex items-center justify-center" />
                <div className="bg-[#241a12] flex items-center justify-center" />
                <div className="bg-[#dfa868]/40 flex items-center justify-center text-white">♔</div>
                <div className="bg-[#241a12] flex items-center justify-center" />
                <div className="bg-[#dfa868]/40 flex items-center justify-center" />
              </div>
            </div>

            {/* Tactical float badge */}
            <div className="absolute -bottom-2.5 -right-2.5 rounded-lg bg-[#dfa868] px-2 py-0.5 text-[10px] font-bold text-[#181109] shadow-lg">
              {t("featTacticalFork")}
            </div>
          </div>
        </div>

      </div>
    </section>
  );
}
