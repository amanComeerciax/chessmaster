"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Link as LocaleLink } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import Logo from "@/components/Logo";
import HeroPreview from "@/components/landing/HeroPreview";
import ComparisonSection from "@/components/landing/ComparisonSection";
import FeaturesSection from "@/components/landing/FeaturesSection";
import HowItWorksSection from "@/components/landing/HowItWorksSection";
import SampleReportSection from "@/components/landing/SampleReportSection";
import TestimonialsSection from "@/components/landing/TestimonialsSection";
import FaqSection from "@/components/landing/FaqSection";
import FooterCtaSection from "@/components/landing/FooterCtaSection";
import LandingBackground from "@/components/landing/LandingBackground";
import ChessDivider from "@/components/landing/ChessDivider";
import ChessTickerRibbon from "@/components/landing/ChessTickerRibbon";
import ChessQuoteBanner from "@/components/landing/ChessQuoteBanner";
import SmoothScroll from "@/components/landing/SmoothScroll";
import { useScrollReveal } from "@/components/landing/useScrollReveal";
import { LiquidMetalButton } from "@/components/ui/liquid-metal-button";
import { playChessClickSound } from "@/lib/chessSound";
import {
  Zap,
  Play,
  Gift,
  Infinity as InfinityIcon,
  Monitor,
  CheckCircle2,
  Sparkles,
  ChevronDown,
  Star,
  Swords,
  TrendingUp,
  Target,
} from "lucide-react";

export default function Landing() {
  const t = useTranslations("landing");
  const tc = useTranslations("common");
  const router = useRouter();

  const [quickPlatform, setQuickPlatform] = useState<"chesscom" | "lichess">("chesscom");
  const [quickUser, setQuickUser] = useState("");
  const metricsRef = useRef<HTMLDivElement>(null);

  useScrollReveal(metricsRef, { y: 24, stagger: 0.08, duration: 0.65, start: "top 92%" });

  function handleQuickScan(e: React.FormEvent) {
    e.preventDefault();
    playChessClickSound();
    const trimmed = quickUser.trim();
    if (trimmed) {
      router.push(`/register?platform=${quickPlatform}&username=${encodeURIComponent(trimmed)}`);
    } else {
      router.push("/register");
    }
  }

  const features = [1, 2, 3, 4].map((n) => ({
    title: t(`feature${n}Title`),
    body: t(`feature${n}Body`),
  }));
  const steps = [
    { n: "01", title: t("step1Title"), body: t("step1Body") },
    { n: "02", title: t("step2Title"), body: t("step2Body") },
    { n: "03", title: t("step3Title"), body: t("step3Body") },
  ];
  const faq = [1, 2, 3, 4, 5].map((n) => ({
    q: t(`faq${n}Q`),
    a: t(`faq${n}A`),
  }));

  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faq.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };

  return (
    <SmoothScroll>
      <div className="relative min-h-screen w-full bg-[#0a1219] text-white selection:bg-[#dfa868]/30 selection:text-white overflow-x-hidden">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />

      {/* Rich Atmospheric Chess Background Layers */}
      <LandingBackground />

      {/* Top Navigation & Hero Stage with Knight + King Rim-Lit Backdrop */}
      <div className="relative overflow-hidden">
        {/* Hero Background Image - Zoomed Edge-to-Edge & Blended Seamlessly into #0a1219 */}
        <div
          className="pointer-events-none absolute inset-0 z-0 bg-no-repeat mix-blend-lighten opacity-90 select-none bg-cover md:bg-[length:110%_auto] lg:bg-[length:108%_auto]"
          style={{
            backgroundImage: "url('/hero-bg.jpg')",
            backgroundPosition: "center 10%",
            maskImage:
              "radial-gradient(ellipse 100% 85% at 50% 42%, black 58%, transparent 96%)",
            WebkitMaskImage:
              "radial-gradient(ellipse 100% 85% at 50% 42%, black 58%, transparent 96%)",
          }}
          aria-hidden="true"
        />
        {/* Soft Bottom Feather Overlay so floor light rays melt into the trust bar */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-48 bg-gradient-to-t from-[#0a1219] via-[#0a1219]/80 to-transparent z-[1]" />

        {/* Top Navbar */}
      <nav className="relative z-30 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-4 sm:py-5 flex items-center justify-between border-b border-white/5">
        {/* Brand */}
        <Link href="/" className="flex items-center group">
          <Logo
            variant="full"
            className="h-10 sm:h-11 w-auto transition-transform duration-200 group-hover:scale-105"
          />
        </Link>

        {/* Center Nav Links */}
        <div className="hidden md:flex items-center gap-8">
          <a
            href="#features"
            className="text-sm font-medium text-gray-300 hover:text-white transition-colors"
          >
            {t("navFeatures")}
          </a>
          <a
            href="#how-it-works"
            className="text-sm font-medium text-gray-300 hover:text-white transition-colors"
          >
            {t("navHowItWorks")}
          </a>
          <a
            href="#sample-report"
            className="text-sm font-medium text-gray-300 hover:text-white transition-colors"
          >
            {t("navSampleReport")}
          </a>
          <a
            href="#testimonials"
            className="text-sm font-medium text-gray-300 hover:text-white transition-colors"
          >
            {t("navTestimonials")}
          </a>
          <a
            href="#faq"
            className="text-sm font-medium text-gray-300 hover:text-white transition-colors"
          >
            {t("navFaq")}
          </a>
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-2 sm:gap-3">
          <LanguageSwitcher />

          <Link
            href="/login"
            className="rounded-xl border border-white/10 bg-[#121c27]/80 px-3 py-1.5 sm:px-4 sm:py-2 text-xs sm:text-sm font-medium text-gray-200 hover:bg-white/5 hover:text-white transition-all whitespace-nowrap"
          >
            {tc("signIn")}
          </Link>

          <Link
            href="/register"
            className="sm:hidden rounded-xl bg-[#dfa868] hover:bg-[#d49954] px-3 py-1.5 text-xs font-semibold text-[#181109] transition-all shadow-sm hover:shadow whitespace-nowrap"
          >
            {tc("getStartedFree")}
          </Link>

          <div className="hidden sm:inline-flex items-center">
            <LiquidMetalButton
              label={tc("getStartedFree")}
              width={164}
              height={40}
              onClick={() => {
                playChessClickSound();
                router.push("/register");
              }}
            />
          </div>
        </div>
      </nav>

      {/* Centered High-Impact Hero Container (inspired by modern SaaS template) */}
      <div className="relative z-20 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-12 pb-16 flex flex-col items-center text-center">
        {/* Large Gradient Headline */}
        <h1
          className="text-4xl sm:text-6xl lg:text-7xl font-bold max-w-4xl px-4 leading-[1.08] mb-4 tracking-tight text-center"
          style={{
            background: "linear-gradient(to bottom, #ffffff, #ffffff 65%, rgba(255, 255, 255, 0.65))",
            WebkitBackgroundClip: "text",
            WebkitTextFillColor: "transparent",
            backgroundClip: "text",
            letterSpacing: "-0.04em",
          }}
        >
          Give your chess games <br className="hidden sm:inline" />
          the intelligence they deserve.
        </h1>

        {/* Subtitle */}
        <p className="text-sm sm:text-base text-center max-w-xl px-4 mb-8 text-gray-400 leading-relaxed">
          {t("heroBody")}
        </p>

        {/* 1. Chess Review Showcase Card - Placed directly after "deserve" */}
        <div className="w-full max-w-4xl relative mb-8">
          {/* Subtle Ambient Radial Spotlight behind the preview */}
          <div
            className="absolute left-1/2 -top-12 w-3/4 h-56 pointer-events-none rounded-full blur-3xl opacity-30"
            style={{
              background: "radial-gradient(circle, rgba(223, 168, 104, 0.3) 0%, transparent 70%)",
              transform: "translateX(-50%)",
            }}
            aria-hidden="true"
          />

          <div className="relative z-10 shadow-2xl">
            <HeroPreview />
          </div>
        </div>

        {/* 2. Clean Unified Instant Account Scanner - Placed below the Chess Review Card */}
        <div className="w-full max-w-xl mx-auto mb-4 flex flex-col items-center">
          <div className="w-full flex flex-col sm:flex-row items-stretch sm:items-center gap-2 rounded-2xl border border-white/10 bg-[#101924]/90 p-2 backdrop-blur-xl shadow-2xl focus-within:border-white/30 transition-all">
            {/* Platform Toggle */}
            <div className="flex items-center gap-1 bg-[#080d14] rounded-xl p-1 border border-white/5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setQuickPlatform("chesscom");
                  playChessClickSound();
                }}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  quickPlatform === "chesscom"
                    ? "bg-[#dfa868] text-[#181109] shadow-sm font-bold"
                    : "text-gray-400 hover:text-gray-200"
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[#181109]" />
                <span>Chess.com</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setQuickPlatform("lichess");
                  playChessClickSound();
                }}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  quickPlatform === "lichess"
                    ? "bg-[#dfa868] text-[#181109] shadow-sm font-bold"
                    : "text-gray-400 hover:text-gray-200"
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[#181109]" />
                <span>Lichess</span>
              </button>
            </div>

            {/* Form Input & Action */}
            <form
              onSubmit={handleQuickScan}
              className="flex-1 flex items-center gap-2"
            >
              <input
                type="text"
                value={quickUser}
                onChange={(e) => setQuickUser(e.target.value)}
                placeholder={
                  quickPlatform === "chesscom"
                    ? t("quickScanPlaceholderChesscom")
                    : t("quickScanPlaceholderLichess")
                }
                className="w-full rounded-xl bg-transparent px-3 py-2 text-xs sm:text-sm text-white placeholder-gray-500 focus:outline-none transition-colors"
              />
              <LiquidMetalButton
                type="submit"
                label={`${t("analyzeFreeBtn")} →`}
                width={156}
                height={42}
              />
            </form>
          </div>

          {/* Quick Demo Autofill Pills & Trust Info */}
          <div className="flex flex-wrap items-center justify-center gap-3 mt-3 text-xs text-gray-400">
            <span className="text-gray-500 text-[11px]">Try demo:</span>
            {["MagnusCarlsen", "Hikaru", "GothamChess"].map((name) => (
              <button
                key={name}
                type="button"
                onClick={() => {
                  setQuickUser(name);
                  playChessClickSound();
                }}
                className="px-2 py-0.5 rounded-md bg-white/[0.04] hover:bg-[#dfa868]/15 hover:text-[#dfa868] border border-white/[0.06] text-gray-300 transition-colors cursor-pointer text-[10px] font-mono"
              >
                @{name}
              </button>
            ))}
            <span className="text-white/20 select-none">·</span>
            <span className="text-gray-500 text-[11px]">No password required</span>
            <span className="text-white/20 select-none">·</span>
            <span className="text-gray-500 text-[11px]">Rated 4.9/5 by 15,000+ players</span>
          </div>
        </div>
      </div>
      </div>

      {/* High-Impact Trust Metric Cards - Unified Champagne Gold & Studio Theme */}
      <section className="relative z-20 border-y border-white/[0.08] bg-[#0c1420]/75 backdrop-blur-xl py-6">
        <div ref={metricsRef} className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            <div className="reveal-card p-4 rounded-2xl bg-white/[0.02] border border-white/[0.06] flex items-center gap-3.5">
              <div className="w-9 h-9 rounded-lg bg-white/[0.04] border border-white/[0.08] flex items-center justify-center text-gray-300 shrink-0">
                <Swords className="w-4 h-4 text-[#dfa868]" strokeWidth={1.75} />
              </div>
              <div>
                <div className="text-xl sm:text-2xl font-bold font-mono text-white tracking-tight">1.2M+</div>
                <div className="text-xs text-gray-400">Games Analyzed</div>
              </div>
            </div>

            <div className="reveal-card p-4 rounded-2xl bg-white/[0.02] border border-white/[0.06] flex items-center gap-3.5">
              <div className="w-9 h-9 rounded-lg bg-white/[0.04] border border-white/[0.08] flex items-center justify-center text-gray-300 shrink-0">
                <TrendingUp className="w-4 h-4 text-[#dfa868]" strokeWidth={1.75} />
              </div>
              <div>
                <div className="text-xl sm:text-2xl font-bold font-mono text-white tracking-tight">+145 ELO</div>
                <div className="text-xs text-gray-400">Avg Rating Gain</div>
              </div>
            </div>

            <div className="reveal-card p-4 rounded-2xl bg-white/[0.02] border border-white/[0.06] flex items-center gap-3.5">
              <div className="w-9 h-9 rounded-lg bg-white/[0.04] border border-white/[0.08] flex items-center justify-center text-gray-300 shrink-0">
                <Target className="w-4 h-4 text-[#dfa868]" strokeWidth={1.75} />
              </div>
              <div>
                <div className="text-xl sm:text-2xl font-bold font-mono text-white tracking-tight">Stockfish 18</div>
                <div className="text-xs text-gray-400">30 Move Deep Engine</div>
              </div>
            </div>

            <div className="reveal-card p-4 rounded-2xl bg-white/[0.02] border border-white/[0.06] flex items-center gap-3.5">
              <div className="w-9 h-9 rounded-lg bg-white/[0.04] border border-white/[0.08] flex items-center justify-center text-gray-300 shrink-0">
                <Zap className="w-4 h-4 text-[#dfa868]" strokeWidth={1.75} />
              </div>
              <div>
                <div className="text-xl sm:text-2xl font-bold font-mono text-white tracking-tight">0s Delay</div>
                <div className="text-xs text-gray-400">Instant Free Cloud Sync</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Chess Divider 01 */}
      <ChessDivider piece="knight" tag="01 · Comparison" />

      {/* Comparison Section (Why use ChessInt?) */}
      <ComparisonSection />

      {/* Chess Intelligence Stream Ticker */}
      <ChessTickerRibbon />

      {/* Chess Divider 02 */}
      <ChessDivider piece="king" tag="02 · Features" />

      {/* Features Section (Everything you need to improve) */}
      <FeaturesSection />

      {/* Chess Grandmaster Principle & Engine Specs Banner */}
      <ChessQuoteBanner />

      {/* Chess Divider 03 */}
      <ChessDivider piece="queen" tag="03 · Workflow" />

      {/* How it works Section (Connect -> Analyze -> Improve) */}
      <HowItWorksSection />

      {/* Chess Divider 04 */}
      <ChessDivider piece="rook" tag="04 · Sample Report" />

      {/* Sample AI Coaching Report Section */}
      <SampleReportSection />

      {/* Chess Divider 05 */}
      <ChessDivider piece="queen" tag="05 · Testimonials" />

      {/* Testimonials & Social Proof */}
      <TestimonialsSection />

      {/* Chess Divider 06 */}
      <ChessDivider piece="knight" tag="06 · FAQ" />

      {/* FAQ Accordion Section */}
      <FaqSection />

      {/* Closing CTA & Multi-column Footer */}
      <FooterCtaSection />
    </div>
  </SmoothScroll>
  );
}
