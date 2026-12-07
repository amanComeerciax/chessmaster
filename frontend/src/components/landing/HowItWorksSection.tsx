"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import {
  Check,
  Loader2,
  TrendingUp,
  ShieldCheck,
  Cpu,
} from "lucide-react";
import ScrollFloat from "@/components/ui/ScrollFloat";
import { useScrollReveal } from "@/components/landing/useScrollReveal";

export default function HowItWorksSection() {
  const t = useTranslations("landing");
  const sectionRef = useRef<HTMLDivElement>(null);
  const pipelineRef = useRef<HTMLDivElement>(null);
  const conduitRef = useRef<HTMLDivElement>(null);

  useScrollReveal(pipelineRef, {
    selector: ".stage-card",
    y: 40,
    scale: 0.97,
    stagger: 0.14,
    duration: 0.75,
    start: "top 84%",
  });

  useEffect(() => {
    const conduit = conduitRef.current;
    if (!conduit) return;

    let cancelled = false;
    let mm: { revert: () => void } | undefined;

    void Promise.all([import("gsap"), import("gsap/ScrollTrigger")]).then(
      ([{ gsap }, { ScrollTrigger }]) => {
        if (cancelled) return;
        gsap.registerPlugin(ScrollTrigger);
        const matchMedia = gsap.matchMedia();
        mm = matchMedia;
        matchMedia.add("(prefers-reduced-motion: no-preference)", () => {
          gsap.from(conduit, {
            scaleX: 0,
            transformOrigin: "left center",
            duration: 0.95,
            ease: "power2.out",
            immediateRender: false,
            scrollTrigger: {
              trigger: conduit,
              start: "top 84%",
              once: true,
            },
          });
        });
      }
    );

    return () => {
      cancelled = true;
      mm?.revert();
    };
  }, []);

  // Live continuous simulated analysis progress state
  const [progress, setProgress] = useState(72);

  useEffect(() => {
    const timer = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          return 15;
        }
        return prev + 1;
      });
    }, 110);

    return () => clearInterval(timer);
  }, []);

  return (
    <section
      ref={sectionRef}
      id="how-it-works"
      className="relative z-20 mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 pt-14 pb-10 lg:pt-16 lg:pb-12"
    >
      {/* Decorative Title Header */}
      <div className="text-center max-w-2xl mx-auto mb-14 sm:mb-16">
        <div className="flex items-center justify-center gap-4 mb-3">
          <div className="h-px w-10 sm:w-16 bg-gradient-to-r from-transparent to-[#dfa868]/70" />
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
            {t("howItWorks")}
          </ScrollFloat>
          <div className="h-px w-10 sm:w-16 bg-gradient-to-l from-transparent to-[#dfa868]/70" />
        </div>
        <p className="text-sm sm:text-base text-gray-400 leading-relaxed max-w-xl mx-auto">
          {t("howItWorksSubtitle")}
        </p>
      </div>

      {/* Connected 3-Stage Workflow Pipeline (Breaks repetitive box look) */}
      <div ref={pipelineRef} className="relative">
        {/* Horizontal glowing conduit line linking the steps (desktop only) */}
        <div
          ref={conduitRef}
          className="hidden lg:block absolute top-28 left-[12%] right-[12%] h-[2px] bg-gradient-to-r from-[#dfa868]/20 via-[#dfa868]/50 to-[#dfa868]/20 z-0 pointer-events-none"
        />

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8 items-stretch">
          
          {/* ── STAGE 01: Account Linker Station ── */}
          <div className="stage-card group relative rounded-3xl border border-white/10 bg-gradient-to-b from-[#111c2a]/95 via-[#0c1420]/95 to-[#080d14]/98 p-6 sm:p-7 backdrop-blur-xl shadow-[0_20px_50px_rgba(0,0,0,0.5)] flex flex-col justify-between hover:border-[#dfa868]/40 transition-all duration-300">
            <div>
              {/* Station Step Badge */}
              <div className="flex items-center justify-between mb-5">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-[#dfa868] text-[#181109] font-bold text-xs font-mono shadow-md">
                    01
                  </span>
                  <span className="text-xs font-bold uppercase tracking-wider text-[#dfa868]">
                    {t("step1Title")}
                  </span>
                </div>
                <div className="text-[11px] font-mono text-gray-500">{t("howSyncTag")}</div>
              </div>

              <h4 className="text-base sm:text-lg font-bold text-white tracking-tight mb-2">
                {t("howStage1Heading")}
              </h4>
              <p className="text-xs text-gray-400 leading-relaxed mb-6">
                {t("step1Body")}
              </p>

              {/* Embedded Platform Pills */}
              <div className="space-y-3">
                <div className="rounded-xl bg-[#090f17] border border-white/10 p-3 flex items-center justify-between hover:border-white/20 transition-all">
                  <div className="flex items-center gap-2.5">
                    <svg viewBox="0 0 32 32" className="h-5 w-5 shrink-0" aria-hidden="true">
                      <path
                        fill="#81b64c"
                        d="M16 4a4.5 4.5 0 0 0-4.5 4.5c0 1.62.86 3.03 2.14 3.82-.44 1.1-1.68 2.66-2.82 3.98-.82.94-1.32 2.16-1.32 3.47 0 1.64.79 3.1 2 4l-1.5 3.73h16l-1.5-3.73c1.21-.9 2-2.36 2-4 0-1.31-.5-2.53-1.32-3.47-1.14-1.32-2.38-2.88-2.82-3.98A4.48 4.48 0 0 0 20.5 8.5 4.5 4.5 0 0 0 16 4z"
                      />
                      <path fill="#81b64c" d="M8 26.5h16v2H8z" opacity="0.9" />
                    </svg>
                    <span className="text-xs sm:text-sm font-semibold text-white">Chess.com</span>
                  </div>
                  <span className="text-[11px] font-bold text-[#dfa868] bg-[#dfa868]/10 px-2.5 py-1 rounded-md border border-[#dfa868]/20">
                    {t("howPlatformReady")}
                  </span>
                </div>

                <div className="rounded-xl bg-[#090f17] border border-white/10 p-3 flex items-center justify-between hover:border-white/20 transition-all">
                  <div className="flex items-center gap-2.5">
                    <svg viewBox="0 0 32 32" className="h-5 w-5 shrink-0" fill="white" aria-hidden="true">
                      <path d="M8.5 5.5c-.3 0-.5.2-.7.5-.4.6-.8 1.5-.8 2.8 0 2.4 1.1 4.7 3 6.2.4.4.5 1 .4 1.5-.4 1.6-.7 3.4-.7 5.2 0 1.7.5 3.3 1.3 4.7l-2.9 2h16.2l-1.4-5.6c-.4-1.7-1.2-3.3-2.4-4.7-.8-1-1.2-2.2-1.2-3.4 0-1.1.3-2.1 1-3.1.5-.8.8-1.8.7-2.8-.3-1.7-1.6-3.1-3.4-3.2-1.5-.1-2.8.5-3.6 1.7-.3.4-.8.7-1.3.7-.4 0-.8-.3-1.1-.5-.8-.8-1.9-1.2-3-1.2z" />
                    </svg>
                    <span className="text-xs sm:text-sm font-semibold text-white">Lichess.org</span>
                  </div>
                  <span className="text-[11px] font-bold text-[#dfa868] bg-[#dfa868]/10 px-2.5 py-1 rounded-md border border-[#dfa868]/20">
                    {t("howPlatformReady")}
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-6 pt-3 border-t border-white/5 flex items-center gap-2 text-[11px] text-gray-400">
              <ShieldCheck className="w-3.5 h-3.5 text-[#dfa868]" aria-hidden="true" />
              <span>{t("howStage1Note")}</span>
            </div>
          </div>

          {/* ── STAGE 02: Engine Review Chamber ── */}
          <div className="stage-card group relative rounded-3xl border border-[#dfa868]/40 bg-gradient-to-b from-[#141f2c]/95 via-[#0e1722]/95 to-[#091018]/98 p-6 sm:p-7 backdrop-blur-xl shadow-[0_20px_50px_rgba(223,168,104,0.12)] flex flex-col justify-between hover:border-[#dfa868] transition-all duration-300">
            {/* Top gold highlight beam */}
            <div className="absolute top-0 inset-x-8 h-px bg-gradient-to-r from-transparent via-[#dfa868] to-transparent" />

            <div>
              <div className="flex items-center justify-between mb-5">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-[#dfa868] text-[#181109] font-bold text-xs font-mono shadow-md">
                    02
                  </span>
                  <span className="text-xs font-bold uppercase tracking-wider text-[#dfa868]">
                    {t("step2Title")}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-[11px] font-mono text-[#dfa868]">
                  <Cpu className="w-3.5 h-3.5 animate-pulse" aria-hidden="true" />
                  <span>{t("previewEngineBadge")}</span>
                </div>
              </div>

              <h4 className="text-base sm:text-lg font-bold text-white tracking-tight mb-2">
                {t("howStage2Heading")}
              </h4>
              <p className="text-xs text-gray-400 leading-relaxed mb-5">
                {t("step2Body")}
              </p>

              {/* Real-time Progress Bar */}
              <div className="mb-5 bg-[#090f17] rounded-xl p-3 border border-white/10">
                <div className="flex items-center justify-between text-xs font-medium text-gray-300 mb-2">
                  <span>{t("howAnalyzingArchive")}</span>
                  <span className="font-mono text-[#dfa868] font-bold">{progress}%</span>
                </div>
                <div className="h-2.5 w-full bg-[#182330] rounded-full overflow-hidden p-0.5">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#dfa868] to-[#f7d8a6] transition-all duration-150 ease-linear"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>

              {/* Dynamic Live Step Checklist */}
              <div className="space-y-2 text-xs">
                <div className={`flex items-center gap-2.5 transition-colors ${progress >= 40 ? "text-gray-200" : "text-[#dfa868]"}`}>
                  {progress >= 40 ? (
                    <Check className="h-3.5 w-3.5 text-[#dfa868] shrink-0 stroke-[3]" />
                  ) : (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#dfa868] shrink-0" />
                  )}
                  <span>{t("howCheck1")}</span>
                </div>

                <div className={`flex items-center gap-2.5 transition-colors ${progress >= 80 ? "text-gray-200" : progress >= 40 ? "text-[#dfa868]" : "text-gray-500"}`}>
                  {progress >= 80 ? (
                    <Check className="h-3.5 w-3.5 text-[#dfa868] shrink-0 stroke-[3]" />
                  ) : progress >= 40 ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#dfa868] shrink-0" />
                  ) : (
                    <div className="h-3.5 w-3.5 rounded-full border border-gray-600 shrink-0" />
                  )}
                  <span>{t("howCheck2")}</span>
                </div>

                <div className={`flex items-center gap-2.5 transition-colors ${progress >= 100 ? "text-gray-200" : progress >= 80 ? "text-[#dfa868]" : "text-gray-500"}`}>
                  {progress >= 100 ? (
                    <Check className="h-3.5 w-3.5 text-[#dfa868] shrink-0 stroke-[3]" />
                  ) : progress >= 80 ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#dfa868] shrink-0" />
                  ) : (
                    <div className="h-3.5 w-3.5 rounded-full border border-gray-600 shrink-0" />
                  )}
                  <span>{t("howCheck3")}</span>
                </div>
              </div>
            </div>

            <div className="mt-6 pt-3 border-t border-white/5 flex items-center justify-between text-[11px] text-[#dfa868]">
              <span>{t("howEngineMode")}</span>
              <span>{t("previewDepth")}</span>
            </div>
          </div>

          {/* ── STAGE 03: Personalized Mastery Blueprint ── */}
          <div className="stage-card group relative rounded-3xl border border-white/10 bg-gradient-to-b from-[#111c2a]/95 via-[#0c1420]/95 to-[#080d14]/98 p-6 sm:p-7 backdrop-blur-xl shadow-[0_20px_50px_rgba(0,0,0,0.5)] flex flex-col justify-between hover:border-[#dfa868]/40 transition-all duration-300">
            <div>
              <div className="flex items-center justify-between mb-5">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-[#dfa868] text-[#181109] font-bold text-xs font-mono shadow-md">
                    03
                  </span>
                  <span className="text-xs font-bold uppercase tracking-wider text-[#dfa868]">
                    {t("step3Title")}
                  </span>
                </div>
                <div className="text-[11px] font-mono text-gray-500">{t("howStage3Badge")}</div>
              </div>

              <h4 className="text-base sm:text-lg font-bold text-white tracking-tight mb-2">
                {t("howStage3Heading")}
              </h4>
              <p className="text-xs text-gray-400 leading-relaxed mb-6">
                {t("step3Body")}
              </p>

              {/* Action items with mini board illustration */}
              <div className="rounded-2xl bg-[#090f17] border border-white/10 p-4 flex items-center gap-4">
                {/* Mini board thumbnail */}
                <div className="w-16 h-16 shrink-0 rounded-lg overflow-hidden border border-white/10 grid grid-cols-3 grid-rows-3 text-xs">
                  <div className="bg-[#dfa868]/40" />
                  <div className="bg-[#241a12] flex items-center justify-center text-white">♜</div>
                  <div className="bg-[#dfa868]/40" />
                  <div className="bg-[#241a12] flex items-center justify-center text-black">♟</div>
                  <div className="bg-[#dfa868] flex items-center justify-center text-[#181109] font-bold">✓</div>
                  <div className="bg-[#241a12]" />
                  <div className="bg-[#dfa868]/40 flex items-center justify-center text-white">♔</div>
                  <div className="bg-[#241a12]" />
                  <div className="bg-[#dfa868]/40" />
                </div>

                <div className="space-y-1.5 text-xs text-gray-300">
                  <div className="flex items-center gap-1.5 text-white font-semibold">
                    <Check className="w-3.5 h-3.5 text-[#dfa868]" aria-hidden="true" />
                    <span>{t("howFocus1")}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5 text-[#dfa868]" aria-hidden="true" />
                    <span>{t("howFocus2")}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5 text-[#dfa868]" aria-hidden="true" />
                    <span>{t("howFocus3")}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-6 pt-3 border-t border-white/5 flex items-center justify-between text-[11px] text-gray-400">
              <span className="flex items-center gap-1 text-[#dfa868]">
                <TrendingUp className="w-3.5 h-3.5" strokeWidth={1.75} aria-hidden="true" />
                <span>{t("howStage3Left")}</span>
              </span>
              <span>{t("howStage3Right")}</span>
            </div>
          </div>

        </div>
      </div>
    </section>
  );
}
