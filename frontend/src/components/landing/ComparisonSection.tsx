"use client";

import { useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { Scale, BarChart3, X, Check } from "lucide-react";
import Logo from "@/components/Logo";
import ScrollFloat from "@/components/ui/ScrollFloat";

export default function ComparisonSection() {
  const t = useTranslations("landing");
  const sectionRef = useRef<HTMLDivElement>(null);
  const leftCardRef = useRef<HTMLDivElement>(null);
  const rightCardRef = useRef<HTMLDivElement>(null);
  const vsBadgeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    let mm: { revert: () => void } | undefined;

    void Promise.all([import("gsap"), import("gsap/ScrollTrigger")]).then(
      ([{ gsap }, { ScrollTrigger }]) => {
        if (cancelled) return;
        gsap.registerPlugin(ScrollTrigger);
        const matchMedia = gsap.matchMedia();
        mm = matchMedia;

        matchMedia.add("(prefers-reduced-motion: no-preference)", () => {
          if (leftCardRef.current) {
            gsap.from(leftCardRef.current, {
              opacity: 0,
              x: -36,
              y: 24,
              duration: 0.75,
              ease: "power3.out",
              immediateRender: false,
              clearProps: "transform,opacity",
              scrollTrigger: {
                trigger: leftCardRef.current,
                start: "top 86%",
                once: true,
              },
            });
          }

          if (rightCardRef.current) {
            gsap.from(rightCardRef.current, {
              opacity: 0,
              x: 36,
              y: 24,
              duration: 0.75,
              delay: 0.1,
              ease: "power3.out",
              immediateRender: false,
              clearProps: "transform,opacity",
              scrollTrigger: {
                trigger: rightCardRef.current,
                start: "top 86%",
                once: true,
              },
            });
          }

          if (vsBadgeRef.current) {
            gsap.from(vsBadgeRef.current, {
              opacity: 0,
              scale: 0.6,
              duration: 0.55,
              delay: 0.2,
              ease: "back.out(1.7)",
              immediateRender: false,
              scrollTrigger: {
                trigger: sectionRef.current,
                start: "top 75%",
                once: true,
              },
            });

            gsap.to(vsBadgeRef.current, {
              y: -5,
              duration: 2.2,
              repeat: -1,
              yoyo: true,
              ease: "sine.inOut",
            });
          }
        });
      }
    );

    return () => {
      cancelled = true;
      mm?.revert();
    };
  }, []);

  const chesscomPoints = [
    t("compChesscom1"),
    t("compChesscom2"),
    t("compChesscom3"),
    t("compChesscom4"),
  ];

  const chessintPoints = [
    t("compChessint1"),
    t("compChessint2"),
    t("compChessint3"),
    t("compChessint4"),
  ];

  return (
    <section
      ref={sectionRef}
      className="relative z-20 mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 pt-14 pb-10 lg:pt-16 lg:pb-12"
    >
      {/* Header section */}
      <div className="text-center max-w-2xl mx-auto mb-14 sm:mb-16">
        {/* Top Eyebrow Badge with subtle pulse */}
        <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-[#14202d]/80 px-4 py-1.5 text-xs font-medium text-gray-300 shadow-inner backdrop-blur-md mb-5 hover:border-[#dfa868]/40 transition-colors">
          <Scale className="h-3.5 w-3.5 text-[#dfa868]" />
          <span>{t("compBadge")}</span>
        </div>

        {/* Section Title with ScrollFloat */}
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
          {t("compTitle")}
        </ScrollFloat>

        {/* Subtitle */}
        <p className="mt-3.5 text-sm sm:text-base text-gray-400 leading-relaxed max-w-xl mx-auto">
          {t("compSubtitle")}
        </p>
      </div>

      {/* Comparison Container */}
      <div className="relative grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8 items-stretch">
        {/* Central "VS" Circle badge with subtle floating effect */}
        <div
          ref={vsBadgeRef}
          className="hidden md:flex absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-20 h-12 w-12 rounded-full bg-gradient-to-b from-[#35271d] to-[#1e1610] border-2 border-[#dfa868] items-center justify-center font-bold text-xs text-[#dfa868] shadow-[0_8px_24px_rgba(0,0,0,0.6)]"
        >
          {t("compVs")}
        </div>

        {/* 1. Left Card: Chess.com Game Review */}
        <div
          ref={leftCardRef}
          className="group relative rounded-3xl border border-white/10 bg-gradient-to-b from-[#0e1824]/90 via-[#0b131c]/90 to-[#080e15]/95 backdrop-blur-xl p-7 sm:p-9 flex flex-col justify-between shadow-[0_20px_50px_rgba(0,0,0,0.4)] hover:border-white/20 transition-all duration-300 hover:-translate-y-1"
        >
          {/* Subtle top edge highlight */}
          <div className="absolute top-0 inset-x-8 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent" />

          <div>
            {/* Card Header */}
            <div className="flex items-center gap-3 pb-6 mb-6 border-b border-white/5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white/[0.03] border border-white/10 shadow-inner">
                <svg viewBox="0 0 32 32" className="h-6 w-6 shrink-0" aria-hidden="true">
                  <path
                    fill="#81b64c"
                    d="M16 4a4.5 4.5 0 0 0-4.5 4.5c0 1.62.86 3.03 2.14 3.82-.44 1.1-1.68 2.66-2.82 3.98-.82.94-1.32 2.16-1.32 3.47 0 1.64.79 3.1 2 4l-1.5 3.73h16l-1.5-3.73c1.21-.9 2-2.36 2-4 0-1.31-.5-2.53-1.32-3.47-1.14-1.32-2.38-2.88-2.82-3.98A4.48 4.48 0 0 0 20.5 8.5 4.5 4.5 0 0 0 16 4z"
                  />
                  <path fill="#81b64c" d="M8 26.5h16v2H8z" opacity="0.9" />
                </svg>
              </div>
              <h3 className="font-sans text-lg sm:text-xl font-bold text-white tracking-tight">
                {t("compChesscomTitle")}
              </h3>
            </div>

            {/* Points List */}
            <ul className="space-y-4 sm:space-y-4.5">
              {chesscomPoints.map((point) => (
                <li key={point} className="flex items-center gap-3.5">
                  <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white/[0.04] text-gray-500 border border-white/10 shadow-sm">
                    <X className="h-3 w-3 stroke-[2.5]" />
                  </div>
                  <span className="text-sm sm:text-base text-gray-300 font-normal">
                    {point}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Mobile-only "VS" Divider badge */}
        <div className="md:hidden flex justify-center -my-3 z-20">
          <div className="h-10 w-10 rounded-full bg-gradient-to-b from-[#35271d] to-[#1e1610] border-2 border-[#dfa868] flex items-center justify-center font-bold text-xs text-[#dfa868] shadow-lg">
            {t("compVs")}
          </div>
        </div>

        {/* 2. Right Card: ChessInt (Highlighted with Glass Accent) */}
        <div
          ref={rightCardRef}
          className="group relative rounded-3xl border border-[#dfa868]/70 bg-gradient-to-b from-[#141f2c]/95 via-[#0e1722]/95 to-[#091018]/95 backdrop-blur-xl p-7 sm:p-9 flex flex-col justify-between shadow-[0_20px_50px_rgba(223,168,104,0.12)] hover:border-[#dfa868] transition-all duration-300 hover:-translate-y-1"
        >
          {/* Subtle top edge golden highlight */}
          <div className="absolute top-0 inset-x-8 h-px bg-gradient-to-r from-transparent via-[#dfa868]/60 to-transparent" />

          {/* Soft inner radial spotlight */}
          <div className="pointer-events-none absolute inset-0 rounded-3xl bg-[radial-gradient(ellipse_at_top,_rgba(223,168,104,0.08),transparent_70%)]" />

          <div className="relative z-10">
            {/* Card Header */}
            <div className="flex items-center justify-between pb-6 mb-6 border-b border-white/5">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#282119] border border-[#dfa868]/40 shadow-inner">
                  <Logo className="h-6 w-6 text-[#dfa868] shrink-0" />
                </div>
                <h3 className="font-sans text-lg sm:text-xl font-bold text-white tracking-tight">
                  {t("compChessintTitle")}
                </h3>
              </div>

              {/* Pill badge */}
              <div className="inline-flex items-center gap-1.5 rounded-full border border-[#dfa868]/40 bg-[#282017]/90 px-3.5 py-1 text-xs font-medium text-[#dfa868] shadow-sm">
                <BarChart3 className="h-3.5 w-3.5 text-[#dfa868]" />
                <span>{t("compBadge")}</span>
              </div>
            </div>

            {/* Points List */}
            <ul className="space-y-4 sm:space-y-4.5">
              {chessintPoints.map((point) => (
                <li key={point} className="flex items-center gap-3.5">
                  <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#dfa868]/15 text-[#dfa868] border border-[#dfa868]/30 shadow-sm">
                    <Check className="h-3 w-3 stroke-[2.5]" />
                  </div>
                  <span className="text-sm sm:text-base text-gray-100 font-medium">
                    {point}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
