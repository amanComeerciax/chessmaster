"use client";

import React from "react";
import Link from "next/link";
import Logo from "@/components/Logo";
import { AuthHeroBanner } from "@/components/ui/auth-hero-banner";

/* Shared field + button styles so every auth screen matches the login and register cards. */
export const authInputClass =
  "w-full h-11 px-4 rounded-xl bg-[#060a10]/75 border border-white/10 text-white placeholder:text-gray-500 text-sm focus:outline-none focus:border-[#dfa868]/80 focus:ring-1 focus:ring-[#dfa868]/40 transition-all";

export const authLabelClass =
  "block text-xs font-medium text-gray-400 mb-1.5 tracking-wide";

export function AuthButton({
  children,
  className = "",
  ...props
}: React.ComponentProps<"button">) {
  return (
    <button
      className={
        "w-full h-11 rounded-xl bg-gradient-to-r from-[#dfa868] via-[#d49957] to-[#c58742] hover:brightness-105 active:scale-[0.99] text-[#160f08] font-bold text-sm shadow-[0_4px_20px_rgba(223,168,104,0.22)] flex items-center justify-center transition-all disabled:opacity-70 disabled:cursor-not-allowed " +
        className
      }
      {...props}
    >
      {children}
    </button>
  );
}

/** Success / info callout in the warm golden accent. */
export function AuthNotice({ children }: { children: React.ReactNode }) {
  return (
    <div className="bg-[#dfa868]/10 border border-[#dfa868]/25 rounded-xl p-4 text-[#eec79a] text-sm">
      {children}
    </div>
  );
}

/** Error callout. */
export function AuthError({ children }: { children: React.ReactNode }) {
  return (
    <div
      role="alert"
      className="bg-red-500/10 border border-red-500/25 rounded-xl p-4 text-red-300 text-sm"
    >
      {children}
    </div>
  );
}

export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div
      className="min-h-screen w-full relative overflow-y-auto flex items-center justify-center px-4 sm:px-8 lg:px-12 xl:px-20 py-10 bg-cover bg-center bg-no-repeat"
      style={{ backgroundImage: `url('/auth-bg.jpg')` }}
    >
      <div className="w-full max-w-7xl mx-auto flex flex-col lg:flex-row items-center justify-between gap-12 lg:gap-8 relative z-10">
        {/* Left Side: Brand & Feature Highlights */}
        <AuthHeroBanner />

        {/* Right Side: Auth Form Card */}
        <div className="w-full max-w-[420px] relative z-10 shrink-0 animate-fade-in-up">
          <div className="relative rounded-[28px] border border-white/10 bg-[#090f17]/85 backdrop-blur-2xl p-7 sm:p-8 shadow-[0_0_50px_rgba(223,168,104,0.1),0_25px_60px_rgba(0,0,0,0.85)] overflow-hidden before:absolute before:inset-x-0 before:top-0 before:h-px before:bg-gradient-to-r before:from-transparent before:via-[#dfa868]/70 before:to-transparent">
            {/* Brand header */}
            <div className="flex items-center justify-center mb-6">
              <Logo variant="full" className="h-11 sm:h-12 w-auto" />
            </div>

            <div className="text-center mb-6">
              <h1 className="font-bold text-2xl text-white tracking-tight">{title}</h1>
              {subtitle && (
                <p className="text-xs sm:text-sm text-gray-400 mt-1.5 leading-relaxed max-w-[320px] mx-auto">
                  {subtitle}
                </p>
              )}
            </div>

            {children}

            {footer && (
              <p className="mt-5 text-center text-xs text-gray-400">{footer}</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/** A footer link styled with golden accent. */
export function AuthLink({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className="text-[#dfa868] hover:text-[#eebc82] hover:underline font-medium transition-colors"
    >
      {children}
    </Link>
  );
}
