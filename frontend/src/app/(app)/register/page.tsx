"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { Mail, Lock, Eye, EyeOff, Check, Swords } from "lucide-react";
import { useTranslations } from "next-intl";
import Logo from "@/components/Logo";
import { api } from "@/lib/api";
import { savePendingPlatform, type SupportedPlatform } from "@/lib/pendingPlatform";
import { trackSignUp } from "@/lib/signupSource";
import { AuthHeroBanner } from "@/components/ui/auth-hero-banner";

export default function RegisterPage() {
  return (
    <Suspense fallback={null}>
      <RegisterForm />
    </Suspense>
  );
}

function RegisterForm() {
  const t = useTranslations("auth");
  const router = useRouter();
  const searchParams = useSearchParams();

  const paramPlatform = searchParams.get("platform");
  const paramUsername = searchParams.get("username")?.trim() ?? "";
  const initialPlatform: SupportedPlatform =
    paramPlatform === "lichess" ? "lichess" : "chesscom";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pendingPlatform] = useState<SupportedPlatform>(initialPlatform);
  const [pendingUsername, setPendingUsername] = useState(paramUsername);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (paramUsername) {
      setPendingUsername(paramUsername);
    }
  }, [paramUsername]);

  const hasMinLength = password.length >= 8;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (password !== confirmPassword) {
      setError(t("passwordsNoMatch"));
      return;
    }
    if (!hasMinLength) {
      setError(t("passwordTooShort"));
      return;
    }

    setSubmitting(true);
    try {
      await api.register({ email, password });
      if (pendingUsername.trim()) {
        savePendingPlatform(pendingPlatform, pendingUsername);
      }
      trackSignUp();
      router.push(`/verify-email?email=${encodeURIComponent(email)}`);
    } catch (err) {
      const message = err instanceof Error ? err.message : "";
      if (
        message.toLowerCase().includes("already exists") ||
        message.toUpperCase().includes("UNIQUE")
      ) {
        setError(t("emailExists"));
      } else {
        setError(message || t("registrationFailed"));
      }
      setSubmitting(false);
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

        {/* Right Side: Register Card */}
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
                {t("createAccountTitle")}
              </h1>
              <p className="text-xs sm:text-sm text-gray-400 mt-1.5 leading-relaxed max-w-[320px] mx-auto">
                {t("createAccountSubtitle")}
              </p>
            </div>

            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              {/* Carried-over platform username from Hero Quick Scan */}
              {pendingUsername && (
                <div className="rounded-xl bg-[#dfa868]/10 border border-[#dfa868]/30 p-3">
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <label htmlFor="pending-platform-username" className="text-xs font-medium text-[#dfa868]">
                      {t("platformUsernameLabel", {
                        platform: pendingPlatform === "lichess" ? "Lichess" : "Chess.com",
                      })}
                    </label>
                    <button
                      type="button"
                      onClick={() => setPendingUsername("")}
                      className="text-[11px] text-gray-400 hover:text-white transition-colors"
                    >
                      {t("clear")}
                    </button>
                  </div>
                  <div className="relative">
                    <Swords className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#dfa868] pointer-events-none" aria-hidden="true" />
                    <input
                      id="pending-platform-username"
                      type="text"
                      value={pendingUsername}
                      onChange={(e) => setPendingUsername(e.target.value)}
                      className="w-full h-9 pl-9 pr-3 rounded-lg bg-[#060a10]/80 border border-white/10 text-white text-xs font-mono focus:outline-none focus:border-[#dfa868]/80"
                    />
                  </div>
                  <p className="mt-1.5 text-[11px] text-gray-300">
                    {t("linkingPlatformHint")}
                  </p>
                </div>
              )}

              {/* Email input */}
              <div>
                <label htmlFor="email" className="block text-xs font-medium text-gray-300 mb-1.5">
                  {t("email")}
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" aria-hidden="true" />
                  <input
                    id="email"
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
                <label htmlFor="password" className="block text-xs font-medium text-gray-300 mb-1.5">
                  {t("password")}
                </label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" aria-hidden="true" />
                  <input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    required
                    placeholder={t("passwordPlaceholderRegister")}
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

              {/* Confirm Password input */}
              <div>
                <label htmlFor="confirm-password" className="block text-xs font-medium text-gray-300 mb-1.5">
                  {t("confirmPassword")}
                </label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" aria-hidden="true" />
                  <input
                    id="confirm-password"
                    type={showConfirmPassword ? "text" : "password"}
                    autoComplete="new-password"
                    required
                    placeholder={t("confirmPasswordPlaceholder")}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full h-11 pl-10 pr-10 rounded-xl bg-[#060a10]/75 border border-white/10 text-white placeholder:text-gray-500 text-sm focus:outline-none focus:border-[#dfa868]/80 focus:ring-1 focus:ring-[#dfa868]/40 transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((s) => !s)}
                    aria-label={showConfirmPassword ? t("hidePassword") : t("showPassword")}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white transition-colors"
                  >
                    {showConfirmPassword ? (
                      <Eye className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <EyeOff className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              {/* Password requirement checklist */}
              <div className="py-1">
                <div
                  className={`flex items-center gap-2 text-xs transition-colors duration-200 ${
                    hasMinLength ? "text-gray-200" : "text-gray-400"
                  }`}
                >
                  <span
                    className={`w-4 h-4 rounded-full flex items-center justify-center border transition-all duration-200 ${
                      hasMinLength
                        ? "border-[#dfa868] bg-[#dfa868]/20 text-[#dfa868]"
                        : "border-gray-500/50 text-gray-500/50"
                    }`}
                  >
                    <Check className="w-2.5 h-2.5 stroke-[2.5]" aria-hidden="true" />
                  </span>
                  <span>{t("ruleMinLength")}</span>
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

              {/* Create account button */}
              <button
                type="submit"
                disabled={submitting}
                className="w-full h-11 mt-2 rounded-xl bg-gradient-to-r from-[#dfa868] via-[#d49957] to-[#c58742] hover:brightness-105 active:scale-[0.99] text-[#160f08] font-bold text-sm shadow-[0_4px_20px_rgba(223,168,104,0.22)] flex items-center justify-center transition-all disabled:opacity-70 disabled:cursor-not-allowed"
              >
                {submitting ? (
                  <span className="w-4 h-4 border-2 border-[#160f08]/60 border-t-transparent rounded-full animate-spin" />
                ) : (
                  <span>{t("createAccount")}</span>
                )}
              </button>

              {/* Footer link to sign in */}
              <p className="text-center text-xs text-gray-400 mt-5 pt-1">
                {t("alreadyHaveAccount")}{" "}
                <Link
                  href="/login"
                  className="text-[#dfa868] hover:text-[#eebc82] hover:underline font-medium transition-colors"
                >
                  {t("signIn")}
                </Link>
              </p>
            </form>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
