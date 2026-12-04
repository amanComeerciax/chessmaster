"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Link as LocaleLink } from "@/i18n/navigation";
import {
  Infinity as InfinityIcon,
  Layers,
  Zap,
  ShieldCheck,
  Play,
} from "lucide-react";
import Logo from "@/components/Logo";
import ScrollFloat from "@/components/ui/ScrollFloat";
import { playChessClickSound } from "@/lib/chessSound";

const LiquidMetalButton = dynamic(
  () =>
    import("@/components/ui/liquid-metal-button").then(
      (mod) => mod.LiquidMetalButton
    ),
  {
    ssr: false,
    loading: () => (
      <span className="inline-flex h-[48px] w-[184px] items-center justify-center rounded-full border border-white/15 bg-[#121c27] text-xs font-semibold text-gray-200" />
    ),
  }
);

export default function FooterCtaSection() {
  const t = useTranslations("landing");
  const tc = useTranslations("common");
  const router = useRouter();

  return (
    <footer className="relative z-20 w-full overflow-hidden bg-[#070e16]">
      {/* Closing CTA Section with Real Chess Background Image */}
      <div className="relative w-full overflow-hidden bg-[#0a1219]">
        {/* Background Chess Image - Seamlessly Melted into Background */}
        <div
          className="absolute inset-0 bg-cover bg-center bg-no-repeat select-none pointer-events-none"
          style={{
            backgroundImage: "url('/cta-bg.jpg')",
            backgroundPosition: "center 35%",
            opacity: 0.9,
          }}
          aria-hidden="true"
        />

        {/* Soft feather overlays to completely melt all corners & edges */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-44 bg-gradient-to-b from-[#0a1219] via-[#0a1219]/90 to-transparent z-[1]" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-[#070e16] via-[#070e16]/90 to-transparent z-[1]" />
        <div className="pointer-events-none absolute inset-y-0 left-0 w-44 bg-gradient-to-r from-[#0a1219] via-[#0a1219]/80 to-transparent z-[1]" />
        <div className="pointer-events-none absolute inset-y-0 right-0 w-44 bg-gradient-to-l from-[#0a1219] via-[#0a1219]/80 to-transparent z-[1]" />

        {/* Center CTA Content */}
        <div className="relative z-10 mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 pt-20 pb-16 sm:pt-28 sm:pb-24 text-center">
          {/* Main Headline with ScrollFloat */}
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
            {t("closingTitle")}
          </ScrollFloat>

          {/* Subtitle */}
          <p className="mt-3.5 text-sm sm:text-base text-gray-300 leading-relaxed max-w-lg mx-auto drop-shadow-md">
            {t("closingSubtitle")}
          </p>

          {/* Action Buttons */}
          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <LiquidMetalButton
              label={`${tc("getStartedFree")} →`}
              width={184}
              height={48}
              onClick={() => {
                playChessClickSound();
                router.push("/register");
              }}
            />

            <a
              href="#how-it-works"
              className="inline-flex items-center justify-center gap-2.5 rounded-full border border-white/20 bg-[#121c27]/80 hover:bg-[#1a2634] px-6 py-3 text-sm font-medium text-white transition-all backdrop-blur-md shadow-lg"
            >
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white/15 text-white">
                <Play className="h-2.5 w-2.5 fill-white text-white ml-0.5" aria-hidden="true" />
              </span>
              <span>{t("howItWorks")}</span>
            </a>
          </div>

          {/* Trust Features Ribbon */}
          <div className="mt-12 flex flex-wrap items-center justify-center gap-6 sm:gap-10 text-xs sm:text-sm text-gray-200 font-medium drop-shadow-sm">
            <div className="flex items-center gap-2">
              <InfinityIcon className="h-4 w-4 text-[#dfa868] shrink-0" aria-hidden="true" />
              <span>{t("ribbonFree")}</span>
            </div>

            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-[#dfa868] shrink-0" aria-hidden="true" />
              <span>{t("ribbonNoLimit")}</span>
            </div>

            <div className="flex items-center gap-2">
              <Zap className="h-4 w-4 text-[#dfa868] shrink-0" aria-hidden="true" />
              <span>{t("ribbonInBrowser")}</span>
            </div>

            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#dfa868] shrink-0" aria-hidden="true" />
              <span>{t("ribbonNoQueue")}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Clean Divider Line */}
      <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="h-px w-full bg-white/10" />
      </div>

      {/* Multi-Column Footer Bottom Bar */}
      <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-2 md:grid-cols-12 gap-8 items-start">
          {/* Column 1: Brand & Tagline */}
          <div className="col-span-2 md:col-span-4">
            <LocaleLink href="/" className="inline-flex items-center group">
              <Logo
                variant="full"
                className="h-10 w-auto transition-transform duration-200 group-hover:scale-105"
              />
            </LocaleLink>
            <p className="mt-2 text-xs sm:text-sm text-gray-400">
              {t("footerTagline")}
            </p>
          </div>

          {/* Column 2: Product */}
          <div className="col-span-1 md:col-span-3">
            <h5 className="text-xs font-semibold text-[#dfa868] uppercase tracking-wider mb-3.5">
              {t("footerProduct")}
            </h5>
            <ul className="space-y-2.5 text-xs sm:text-sm">
              <li>
                <a href="#features" className="text-gray-400 hover:text-white transition-colors">
                  {t("navFeatures")}
                </a>
              </li>
              <li>
                <a href="#how-it-works" className="text-gray-400 hover:text-white transition-colors">
                  {t("navHowItWorks")}
                </a>
              </li>
              <li>
                <a href="#sample-report" className="text-gray-400 hover:text-white transition-colors">
                  {t("navSampleReport")}
                </a>
              </li>
            </ul>
          </div>

          {/* Column 3: Resources */}
          <div className="col-span-1 md:col-span-3">
            <h5 className="text-xs font-semibold text-[#dfa868] uppercase tracking-wider mb-3.5">
              {t("footerResources")}
            </h5>
            <ul className="space-y-2.5 text-xs sm:text-sm">
              <li>
                <LocaleLink href="/game-review" className="text-gray-400 hover:text-white transition-colors">
                  {t("exploreGameReview")}
                </LocaleLink>
              </li>
              <li>
                <LocaleLink href="/chess-analysis" className="text-gray-400 hover:text-white transition-colors">
                  {t("exploreAnalysis")}
                </LocaleLink>
              </li>
              <li>
                <LocaleLink href="/learn" className="text-gray-400 hover:text-white transition-colors">
                  {t("footerGuides")}
                </LocaleLink>
              </li>
              <li>
                <a href="#faq" className="text-gray-400 hover:text-white transition-colors">
                  {t("navFaq")}
                </a>
              </li>
            </ul>
          </div>

          {/* Column 4: Legal / About */}
          <div className="col-span-2 md:col-span-2">
            <h5 className="text-xs font-semibold text-[#dfa868] uppercase tracking-wider mb-3.5">
              {t("footerLegal")}
            </h5>
            <ul className="space-y-2.5 text-xs sm:text-sm">
              <li>
                <LocaleLink href="/about" className="text-gray-400 hover:text-white transition-colors">
                  {t("footerAbout")}
                </LocaleLink>
              </li>
              <li>
                <LocaleLink href="/about" className="text-gray-400 hover:text-white transition-colors">
                  {t("footerPrivacy")}
                </LocaleLink>
              </li>
              <li>
                <LocaleLink href="/about" className="text-gray-400 hover:text-white transition-colors">
                  {t("footerTerms")}
                </LocaleLink>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </footer>
  );
}
