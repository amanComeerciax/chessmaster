"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import {
  HelpCircle,
  Zap,
  Link2,
  BarChart3,
  Layers,
  Plus,
  Minus,
} from "lucide-react";
import Logo from "@/components/Logo";
import ScrollFloat from "@/components/ui/ScrollFloat";
import { useScrollReveal } from "@/components/landing/useScrollReveal";

interface FaqItem {
  q: string;
  a: string;
  icon: React.ReactNode;
}

export default function FaqSection() {
  const t = useTranslations("landing");
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const listRef = useRef<HTMLDivElement>(null);

  useScrollReveal(listRef, {
    selector: ".faq-card",
    y: 26,
    scale: 0.99,
    stagger: 0.08,
    duration: 0.6,
    start: "top 86%",
  });

  const faqs: FaqItem[] = [
    {
      q: t("faq1Q"),
      a: t("faq1A"),
      icon: <Logo className="h-5 w-5 text-[#dfa868]" />,
    },
    {
      q: t("faq2Q"),
      a: t("faq2A"),
      icon: <Zap className="h-5 w-5 text-[#dfa868]" />,
    },
    {
      q: t("faq3Q"),
      a: t("faq3A"),
      icon: <Link2 className="h-5 w-5 text-[#dfa868]" />,
    },
    {
      q: t("faq4Q"),
      a: t("faq4A"),
      icon: <BarChart3 className="h-5 w-5 text-[#dfa868]" />,
    },
    {
      q: t("faq5Q"),
      a: t("faq5A"),
      icon: <Layers className="h-5 w-5 text-[#dfa868]" />,
    },
  ];

  function toggle(idx: number) {
    setOpenIndex(openIndex === idx ? null : idx);
  }

  return (
    <section
      id="faq"
      className="relative z-20 mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 pt-14 pb-10 lg:pt-16 lg:pb-12"
    >
      {/* Eyebrow & Title */}
      <div className="text-center max-w-2xl mx-auto mb-14 sm:mb-16">
        {/* Eyebrow Pill */}
        <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-[#162330]/80 px-4 py-1.5 text-xs font-medium text-gray-300 shadow-inner backdrop-blur-md mb-4 hover:border-[#dfa868]/40 transition-colors">
          <HelpCircle className="h-3.5 w-3.5 text-[#dfa868]" aria-hidden="true" />
          <span>{t("navFaq")}</span>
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
          {t("faqTitle")}
        </ScrollFloat>

        {/* Subtitle */}
        <p className="mt-3.5 text-sm sm:text-base text-gray-400 leading-relaxed max-w-xl mx-auto">
          {t("faqSubtitle")}
        </p>
      </div>

      {/* Accordion List with Refined Glassmorphism - 100% Always Visible */}
      <div ref={listRef} className="space-y-4">
        {faqs.map((item, idx) => {
          const isOpen = openIndex === idx;

          return (
            <div
              key={item.q}
              className={`faq-card group relative rounded-2xl sm:rounded-3xl transition-all duration-300 overflow-hidden ${
                isOpen
                  ? "border border-[#dfa868]/80 bg-gradient-to-b from-[#141f2c]/95 to-[#0b131c]/95 shadow-[0_20px_50px_rgba(223,168,104,0.12)] -translate-y-0.5"
                  : "border border-white/10 bg-gradient-to-b from-[#0e1824]/85 to-[#080e15]/90 backdrop-blur-xl hover:border-white/20 hover:-translate-y-0.5 shadow-lg"
              }`}
            >
              {/* Top hairline highlight */}
              <div
                className={`absolute top-0 inset-x-8 h-px bg-gradient-to-r from-transparent ${
                  isOpen ? "via-[#dfa868]/50" : "via-white/15"
                } to-transparent`}
              />

              <button
                type="button"
                onClick={() => toggle(idx)}
                className="w-full text-left p-5 sm:p-6 flex items-start gap-4 cursor-pointer select-none"
                aria-expanded={isOpen}
              >
                {/* Left Icon Square */}
                <div
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl shadow-inner transition-transform duration-200 group-hover:scale-105 ${
                    isOpen
                      ? "bg-gradient-to-b from-[#2a2219] to-[#1c1611] border border-[#dfa868]/60 text-[#dfa868]"
                      : "bg-[#14202c] border border-white/10 text-[#dfa868]"
                  }`}
                >
                  {item.icon}
                </div>

                {/* Question & (if open) Answer */}
                <div className="flex-1 pt-1.5">
                  <div className="flex items-center justify-between gap-4">
                    <h3 className="font-sans text-base sm:text-lg font-bold text-white tracking-tight leading-snug">
                      {item.q}
                    </h3>
                    <div className="shrink-0 text-[#dfa868]">
                      {isOpen ? (
                        <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#dfa868]/15 text-[#dfa868]">
                          <Minus className="h-4 w-4" />
                        </div>
                      ) : (
                        <div className="flex h-7 w-7 items-center justify-center rounded-full bg-white/5 text-gray-400 group-hover:text-white transition-colors">
                          <Plus className="h-4 w-4" />
                        </div>
                      )}
                    </div>
                  </div>

                  {isOpen && (
                    <p className="text-xs sm:text-sm text-gray-300 leading-relaxed mt-3 max-w-2xl animate-fade-in">
                      {item.a}
                    </p>
                  )}
                </div>
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
