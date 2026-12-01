"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  Infinity as InfinityIcon,
  Layers,
  Zap,
  ShieldCheck,
  Play,
  ExternalLink,
  Github,
} from "lucide-react";
import Logo from "@/components/Logo";
import ScrollFloat from "@/components/ui/ScrollFloat";
import { LiquidMetalButton } from "@/components/ui/liquid-metal-button";
import { playChessClickSound } from "@/lib/chessSound";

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
            maskImage:
              "linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.2) 10%, black 28%, black 82%, transparent 100%)",
            WebkitMaskImage:
              "linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.2) 10%, black 28%, black 82%, transparent 100%)",
          }}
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
            textClassName="font-display !text-3xl sm:!text-4xl lg:!text-5xl font-bold !text-white tracking-tight !leading-tight text-center"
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
                <Play className="h-2.5 w-2.5 fill-white text-white ml-0.5" />
              </span>
              <span>{t("howItWorks")}</span>
            </a>
          </div>

          {/* Trust Features Ribbon */}
          <div className="mt-12 flex flex-wrap items-center justify-center gap-6 sm:gap-10 text-xs sm:text-sm text-gray-200 font-medium drop-shadow-sm">
            <div className="flex items-center gap-2">
              <InfinityIcon className="h-4 w-4 text-[#dfa868] shrink-0" />
              <span>{t("ribbonFree")}</span>
            </div>

            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-[#dfa868] shrink-0" />
              <span>{t("ribbonNoLimit")}</span>
            </div>

            <div className="flex items-center gap-2">
              <Zap className="h-4 w-4 text-[#dfa868] shrink-0" />
              <span>{t("ribbonInBrowser")}</span>
            </div>

            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#dfa868] shrink-0" />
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
            <Link href="/" className="inline-flex items-center group">
              <Logo
                variant="full"
                className="h-10 w-auto transition-transform duration-200 group-hover:scale-105"
              />
            </Link>
            <p className="mt-2 text-xs sm:text-sm text-gray-400">
              Turn your games into a coach.
            </p>
          </div>

          {/* Column 2: Product */}
          <div className="col-span-1 md:col-span-2">
            <h5 className="text-xs font-semibold text-[#dfa868] uppercase tracking-wider mb-3.5">
              Product
            </h5>
            <ul className="space-y-2.5 text-xs sm:text-sm">
              <li>
                <a href="#features" className="text-gray-400 hover:text-white transition-colors">
                  Features
                </a>
              </li>
              <li>
                <a href="#how-it-works" className="text-gray-400 hover:text-white transition-colors">
                  How it Works
                </a>
              </li>
              <li>
                <a href="#sample-report" className="text-gray-400 hover:text-white transition-colors">
                  Sample Report
                </a>
              </li>
            </ul>
          </div>

          {/* Column 3: Resources */}
          <div className="col-span-1 md:col-span-2">
            <h5 className="text-xs font-semibold text-[#dfa868] uppercase tracking-wider mb-3.5">
              Resources
            </h5>
            <ul className="space-y-2.5 text-xs sm:text-sm">
              <li>
                <a href="#faq" className="text-gray-400 hover:text-white transition-colors">
                  FAQ
                </a>
              </li>
              <li>
                <Link href="/learn" className="text-gray-400 hover:text-white transition-colors">
                  Blog
                </Link>
              </li>
              <li>
                <a
                  href="https://github.com"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-gray-400 hover:text-white transition-colors"
                >
                  <span>GitHub</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </li>
            </ul>
          </div>

          {/* Column 4: Legal */}
          <div className="col-span-1 md:col-span-2">
            <h5 className="text-xs font-semibold text-[#dfa868] uppercase tracking-wider mb-3.5">
              Legal
            </h5>
            <ul className="space-y-2.5 text-xs sm:text-sm">
              <li>
                <Link href="/about" className="text-gray-400 hover:text-white transition-colors">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/about" className="text-gray-400 hover:text-white transition-colors">
                  Terms of Service
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 5: Social Icons */}
          <div className="col-span-1 md:col-span-2 flex items-center justify-start md:justify-end gap-2.5">
            {/* GitHub */}
            <a
              href="https://github.com"
              target="_blank"
              rel="noreferrer"
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#121c27] border border-white/10 text-gray-300 hover:text-white hover:border-[#dfa868]/40 hover:bg-[#182635] transition-all duration-200 shadow-sm"
              aria-label="GitHub"
            >
              <Github className="h-4 w-4" />
            </a>

            {/* X / Twitter */}
            <a
              href="https://x.com"
              target="_blank"
              rel="noreferrer"
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#121c27] border border-white/10 text-gray-300 hover:text-white hover:border-[#dfa868]/40 hover:bg-[#182635] transition-all duration-200 shadow-sm"
              aria-label="X (Twitter)"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
                <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
              </svg>
            </a>

            {/* Discord */}
            <a
              href="https://discord.com"
              target="_blank"
              rel="noreferrer"
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#121c27] border border-white/10 text-gray-300 hover:text-white hover:border-[#dfa868]/40 hover:bg-[#182635] transition-all duration-200 shadow-sm"
              aria-label="Discord"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
                <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994.021-.041.001-.09-.041-.106a13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.929 1.793 8.18 1.793 12.061 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.894.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.028zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
              </svg>
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
