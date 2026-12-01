"use client";

import { useRef } from "react";
import { useTranslations } from "next-intl";
import { Star, TrendingUp, CheckCircle2 } from "lucide-react";
import { playChessClickSound } from "@/lib/chessSound";
import ScrollFloat from "@/components/ui/ScrollFloat";
import { useScrollReveal } from "@/components/landing/useScrollReveal";

interface Testimonial {
  name: string;
  avatarText: string;
  platform: "Chess.com" | "Lichess";
  ratingFrom: number;
  ratingTo: number;
  mode: string;
  gain: string;
  quote: string;
  highlight: string;
}

const TESTIMONIALS: Testimonial[] = [
  {
    name: "Alexey Kozlov",
    avatarText: "AK",
    platform: "Chess.com",
    ratingFrom: 1240,
    ratingTo: 1420,
    mode: "Rapid",
    gain: "+180",
    quote:
      "ChessInt showed me that 65% of my losses were happening in time trouble after move 28. Fixing my clock discipline gained me nearly 200 rating points in 3 weeks.",
    highlight: "Fixed Time Trouble",
  },
  {
    name: "Priya Mehta",
    avatarText: "PM",
    platform: "Lichess",
    ratingFrom: 1510,
    ratingTo: 1680,
    mode: "Blitz",
    gain: "+170",
    quote:
      "The Tilt Detector is scary accurate. It warned me that I lose 4× more games when I immediately queue after a blunder. Now I take a 5-minute break and my win-rate soared.",
    highlight: "Tilt Prevention",
  },
  {
    name: "David S.",
    avatarText: "DS",
    platform: "Chess.com",
    ratingFrom: 1800,
    ratingTo: 1940,
    mode: "Rapid",
    gain: "+140",
    quote:
      "Unlike standard game reviews that only look at one match, ChessInt scanned 500 games and found I always misplay the French Defense endgame. Total game changer.",
    highlight: "Deep Pattern Scan",
  },
];

export default function TestimonialsSection() {
  const t = useTranslations("landing");
  const cardsRef = useRef<HTMLDivElement>(null);

  useScrollReveal(cardsRef, {
    selector: ".testimonial-card",
    y: 36,
    scale: 0.97,
    stagger: 0.12,
    duration: 0.7,
    start: "top 85%",
  });

  return (
    <section
      id="testimonials"
      className="relative z-20 mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 pt-14 pb-10 lg:pt-16 lg:pb-12"
    >
      {/* Header */}
      <div className="text-center max-w-2xl mx-auto mb-12 sm:mb-16">
        <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-[#14202d]/80 px-4 py-1.5 text-xs font-medium text-gray-300 shadow-inner backdrop-blur-md mb-4 hover:border-[#dfa868]/40 transition-colors">
          <TrendingUp className="h-3.5 w-3.5 text-[#dfa868]" />
          <span>{t("testimonialsBadge")}</span>
        </div>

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
          textClassName="font-display !text-3xl sm:!text-4xl lg:!text-5xl font-bold !text-white tracking-tight !leading-tight text-center"
        >
          {t("testimonialsTitle")}
        </ScrollFloat>

        <p className="mt-3.5 text-sm sm:text-base text-gray-400 leading-relaxed max-w-xl mx-auto">
          {t("testimonialsSubtitle")}
        </p>
      </div>

      {/* Testimonials 3-Card Grid */}
      <div ref={cardsRef} className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8 items-stretch">
        {TESTIMONIALS.map((item) => (
          <div
            key={item.name}
            onMouseEnter={playChessClickSound}
            className="testimonial-card group relative rounded-3xl border border-white/10 bg-gradient-to-b from-[#0e1824]/90 via-[#0b131c]/90 to-[#080e15]/95 backdrop-blur-xl p-6 sm:p-7 shadow-[0_20px_50px_rgba(0,0,0,0.4)] flex flex-col justify-between hover:border-[#dfa868]/50 transition-all duration-300 hover:-translate-y-1.5 cursor-default"
          >
            {/* Top edge light highlight */}
            <div className="absolute top-0 inset-x-8 h-px bg-gradient-to-r from-transparent via-[#dfa868]/40 to-transparent" />

            <div>
              {/* Top rating badge & stars */}
              <div className="flex items-center justify-between gap-2 mb-4 pb-4 border-b border-white/5">
                <div className="inline-flex items-center gap-1.5 rounded-lg bg-[#dfa868]/15 border border-[#dfa868]/30 px-2.5 py-1 text-xs font-bold font-mono text-[#dfa868]">
                  <span>{item.ratingFrom}</span>
                  <span className="text-gray-400">➔</span>
                  <span className="text-white">{item.ratingTo}</span>
                  <span className="text-[#dfa868]/80 text-[11px] font-semibold">({item.gain})</span>
                </div>

                {/* 5 Golden Stars */}
                <div className="flex items-center gap-0.5 text-[#dfa868]">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} className="h-3.5 w-3.5 fill-[#dfa868] text-[#dfa868]" />
                  ))}
                </div>
              </div>

              {/* Highlight Tag */}
              <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#dfa868] uppercase tracking-wider mb-3">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#dfa868]" />
                <span>{item.highlight}</span>
              </div>

              {/* Quote */}
              <p className="text-xs sm:text-sm text-gray-300 leading-relaxed italic">
                “{item.quote}”
              </p>
            </div>

            {/* Author Footer */}
            <div className="mt-6 pt-4 border-t border-white/5 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-b from-[#2a2219] to-[#1c1611] border border-[#dfa868]/40 text-[#dfa868] font-bold text-xs shadow-inner">
                  {item.avatarText}
                </div>
                <div>
                  <h4 className="text-xs sm:text-sm font-bold text-white tracking-tight">
                    {item.name}
                  </h4>
                  <span className="text-[11px] text-gray-400">
                    {item.mode} Player
                  </span>
                </div>
              </div>

              {/* Platform Tag */}
              <span className="text-[11px] font-medium text-gray-400 bg-white/5 px-2.5 py-1 rounded-full border border-white/5">
                {item.platform}
              </span>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
