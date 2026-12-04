"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { Mail, Lock, Eye, EyeOff, ArrowRight } from "lucide-react";
import { useTranslations } from "next-intl";
import Logo from "@/components/Logo";
import { useAuth, AuthError } from "@/lib/auth";
import { AuthHeroBanner } from "@/components/ui/auth-hero-banner";

export function Component() {
  const router = useRouter();
  const { login } = useAuth();
  const t = useTranslations("auth");

  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [rememberMe, setRememberMe] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isLoading) return;
    setError("");
    setIsLoading(true);
    try {
      await login(email, password);
      router.push("/");
    } catch (err) {
      setError(
        err instanceof AuthError ? t("invalidCredentials") : t("genericError")
      );
      setIsLoading(false);
    }
  }

  return (
    <div
      className="min-h-screen w-full relative overflow-y-auto flex items-center justify-center px-4 sm:px-8 lg:px-12 xl:px-20 py-8 sm:py-10 bg-cover bg-center bg-no-repeat"
      style={{ backgroundImage: `url('/auth-bg.jpg')` }}
    >
      <div className="w-full max-w-7xl mx-auto flex flex-col lg:flex-row items-center justify-between gap-10 lg:gap-8 relative z-10">
        {/* Left Side: Brand & Feature Highlights */}
        <AuthHeroBanner />

        {/* Right Side: Sign In Card */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          className="w-full max-w-[420px] relative z-10 shrink-0"
        >
          {/* Frosted Glass Card matching reference mockup with golden top glow */}
          <div className="relative rounded-2xl sm:rounded-[28px] border border-white/10 bg-[#090f17]/85 backdrop-blur-2xl p-6 sm:p-8 shadow-[0_0_50px_rgba(223,168,104,0.1),0_25px_60px_rgba(0,0,0,0.85)] overflow-hidden before:absolute before:inset-x-0 before:top-0 before:h-px before:bg-gradient-to-r before:from-transparent before:via-[#dfa868]/70 before:to-transparent">
            {/* Brand header */}
            <div className="flex items-center justify-center mb-6">
              <Logo variant="full" className="h-11 sm:h-12 w-auto" />
            </div>

            {/* Heading & Subtitle */}
            <div className="text-center mb-6">
              <h1 className="font-bold text-2xl text-white tracking-tight">
                {t("signInWelcomeTitle")}
              </h1>
              <p className="text-xs sm:text-sm text-gray-400 mt-1.5 leading-relaxed max-w-[320px] mx-auto">
                {t("signInCardSubtitle")}
              </p>
            </div>

            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              {/* Email input */}
              <div>
                <label htmlFor="login-email" className="block text-xs font-medium text-gray-300 mb-1.5">
                  {t("email")}
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" aria-hidden="true" />
                  <input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    required
                    placeholder={t("emailPlaceholderRegister")}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full h-11 pl-10 pr-4 rounded-xl bg-[#060a10]/75 border border-white/10 text-white placeholder:text-gray-500 text-sm focus:outline-none focus:border-[#dfa868]/80 focus:ring-1 focus:ring-[#dfa868]/40 transition-all"
                  />
                </div>
              </div>

              {/* Password input */}
              <div>
                <label htmlFor="login-password" className="block text-xs font-medium text-gray-300 mb-1.5">
                  {t("password")}
                </label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" aria-hidden="true" />
                  <input
                    id="login-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    required
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full h-11 pl-10 pr-10 rounded-xl bg-[#060a10]/75 border border-white/10 text-white placeholder:text-gray-500 text-sm focus:outline-none focus:border-[#dfa868]/80 focus:ring-1 focus:ring-[#dfa868]/40 transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label={showPassword ? t("hidePassword") : t("showPassword")}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white transition-colors"
                  >
                    {showPassword ? (
                      <Eye className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <EyeOff className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              {/* Error banner */}
              <AnimatePresence>
                {error && (
                  <motion.p
                    role="alert"
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className="text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg p-2.5"
                  >
                    {error}
                  </motion.p>
                )}
              </AnimatePresence>

              {/* Remember me & Forgot password */}
              <div className="flex items-center justify-between text-xs pt-0.5">
                <label className="flex items-center gap-2 cursor-pointer select-none text-gray-300">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="h-4 w-4 rounded border-white/20 bg-black/40 accent-[#dfa868] focus:ring-0 cursor-pointer"
                  />
                  <span>{t("rememberMe")}</span>
                </label>
                <Link
                  href="/forgot-password"
                  className="text-[#dfa868] hover:text-[#eebc82] hover:underline transition-colors"
                >
                  {t("forgotPassword")}
                </Link>
              </div>

              {/* Sign in button in golden gradient */}
              <button
                type="submit"
                disabled={isLoading}
                className="w-full h-11 mt-1 rounded-xl bg-gradient-to-r from-[#dfa868] via-[#d49957] to-[#c58742] hover:brightness-105 active:scale-[0.99] text-[#160f08] font-bold text-sm shadow-[0_4px_20px_rgba(223,168,104,0.22)] flex items-center justify-center gap-1.5 transition-all disabled:opacity-70 disabled:cursor-not-allowed"
              >
                {isLoading ? (
                  <span className="w-4 h-4 border-2 border-[#160f08]/60 border-t-transparent rounded-full animate-spin" />
                ) : (
                  <>
                    <span>{t("signIn")}</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>

              {/* Footer */}
              <p className="text-center text-xs text-gray-400 mt-5 pt-1">
                {t("newToChessInt")}{" "}
                <Link
                  href="/register"
                  className="text-[#dfa868] hover:text-[#eebc82] hover:underline font-medium transition-colors"
                >
                  {t("createAnAccount")}
                </Link>
              </p>
            </form>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
