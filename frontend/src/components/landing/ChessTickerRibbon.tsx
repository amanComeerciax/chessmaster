"use client";

import { useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { TrendingUp } from "lucide-react";
import type { gsap as GsapType } from "gsap";

interface OpeningItem {
  icon: string;
  nameKey: string;
  moves: string;
  evalScore: string;
  styleKey: string;
}

const OPENINGS: OpeningItem[] = [
  { icon: "♞", nameKey: "tickerOp1Name", moves: "1.e4 c5 2.Nf3 d6", evalScore: "+0.21", styleKey: "tickerOp1Style" },
  { icon: "♚", nameKey: "tickerOp2Name", moves: "1.e4 e5 2.Nf3 Nc6 3.Bb5", evalScore: "+0.35", styleKey: "tickerOp2Style" },
  { icon: "♜", nameKey: "tickerOp3Name", moves: "1.d4 d5 2.c4 e6", evalScore: "+0.42", styleKey: "tickerOp3Style" },
  { icon: "♝", nameKey: "tickerOp4Name", moves: "1.d4 Nf6 2.c4 g6 3.Nc3", evalScore: "+0.18", styleKey: "tickerOp4Style" },
  { icon: "♕", nameKey: "tickerOp5Name", moves: "1.e4 e6 2.d4 d5", evalScore: "+0.25", styleKey: "tickerOp5Style" },
  { icon: "♟", nameKey: "tickerOp6Name", moves: "1.e4 c6 2.d4 d5", evalScore: "+0.22", styleKey: "tickerOp6Style" },
  { icon: "♞", nameKey: "tickerOp7Name", moves: "1.c4 e5 2.Nc3 Nf6", evalScore: "+0.16", styleKey: "tickerOp7Style" },
  { icon: "♖", nameKey: "tickerOp8Name", moves: "1.d4 Nf6 2.c4 g6 3.Nc3 d5", evalScore: "+0.30", styleKey: "tickerOp8Style" },
];

export default function ChessTickerRibbon() {
  const t = useTranslations("landing");
  const trackRef = useRef<HTMLDivElement>(null);
  const tweenRef = useRef<ReturnType<typeof GsapType.to> | null>(null);

  // 2 complete sets of items for seamless infinite 50% loop
  const marqueeItems = [...OPENINGS, ...OPENINGS];

  useEffect(() => {
    if (
      !trackRef.current ||
      (typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches)
    ) {
      return;
    }

    let cancelled = false;

    void import("gsap").then(({ gsap }) => {
      if (cancelled || !trackRef.current) return;
      tweenRef.current = gsap.to(trackRef.current, {
        xPercent: -50,
        duration: 24,
        ease: "none",
        repeat: -1,
      });
    });

    return () => {
      cancelled = true;
      tweenRef.current?.kill();
    };
  }, []);

  return (
    <div
      className="relative z-20 my-6 sm:my-10 w-full overflow-hidden border-y border-white/10 bg-gradient-to-r from-[#091017] via-[#0d1723] to-[#091017] py-3.5 shadow-inner select-none"
      onMouseEnter={() => tweenRef.current?.pause()}
      onMouseLeave={() => tweenRef.current?.play()}
    >
      {/* Edge Blur Masks for smooth fade out on left and right */}
      <div className="pointer-events-none absolute left-0 top-0 bottom-0 w-20 sm:w-32 bg-gradient-to-r from-[#0a1219] to-transparent z-10" />
      <div className="pointer-events-none absolute right-0 top-0 bottom-0 w-20 sm:w-32 bg-gradient-to-l from-[#0a1219] to-transparent z-10" />

      {/* Marquee Track running via GSAP RAF */}
      <div
        ref={trackRef}
        className="flex items-center gap-6 sm:gap-8 will-change-transform cursor-pointer"
        style={{ width: "max-content" }}
      >
        {marqueeItems.map((item, idx) => (
          <div
            key={`${item.nameKey}-${idx}`}
            className="flex items-center gap-3 rounded-full border border-white/10 bg-[#121c27]/85 px-4 py-1.5 backdrop-blur-md hover:border-[#dfa868]/60 hover:bg-[#162332] transition-colors shrink-0 shadow-sm"
          >
            {/* Chess Icon */}
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#dfa868]/15 text-[#dfa868] text-sm font-serif" aria-hidden="true">
              {item.icon}
            </span>

            {/* Opening Name */}
            <span className="text-xs sm:text-sm font-semibold text-white tracking-tight">
              {t(item.nameKey)}
            </span>

            {/* Moves Notation */}
            <span className="text-xs font-mono text-gray-300 bg-white/5 px-2 py-0.5 rounded-md border border-white/5">
              {item.moves}
            </span>

            {/* Stockfish Eval Score */}
            <div className="flex items-center gap-1 text-[11px] font-mono font-medium text-[#dfa868]">
              <TrendingUp className="h-3 w-3" aria-hidden="true" />
              <span>{item.evalScore}</span>
            </div>

            {/* Style Badge */}
            <span className="text-[10px] font-medium text-[#dfa868] bg-[#dfa868]/10 px-2 py-0.5 rounded-full uppercase tracking-wider border border-[#dfa868]/20">
              {t(item.styleKey)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
