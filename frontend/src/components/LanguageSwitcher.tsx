"use client";

import { useLocale, useTranslations } from "next-intl";
import { Globe } from "lucide-react";
import { usePathname as useIntlPathname } from "@/i18n/navigation";
import { isPublicPath } from "@/i18n/routing";

const LOCALES = ["en", "hi", "gu"] as const;

export default function LanguageSwitcher({ className = "" }: { className?: string }) {
  const intlPathname = useIntlPathname();
  const locale = useLocale();
  const t = useTranslations("language");

  function change(next: string) {
    // 1. Set the locale cookie for server components & future requests
    document.cookie = `locale=${next};path=/;max-age=31536000;samesite=lax`;

    // 2. Navigate immediately to the localized public route or reload app route
    if (isPublicPath(intlPathname)) {
      const cleanPath = intlPathname === "/" ? "" : intlPathname;
      const targetUrl = next === "en" ? (cleanPath || "/") : `/${next}${cleanPath}`;
      window.location.href = targetUrl;
    } else {
      window.location.reload();
    }
  }

  return (
    <label className={`relative flex items-center gap-1.5 sm:gap-2 text-sm text-gray-400 ${className}`}>
      <Globe className="h-4 w-4 shrink-0 text-[#dfa868]" aria-hidden />
      <span className="sr-only">{t("label")}</span>
      <select
        value={locale}
        onChange={(e) => change(e.target.value)}
        aria-label={t("label")}
        className="cursor-pointer rounded-lg border border-white/10 bg-[#14202c] px-2.5 py-1.5 text-xs sm:text-sm text-gray-200 hover:border-[#dfa868]/40 focus:border-[#dfa868] focus:outline-none transition-colors"
      >
        {LOCALES.map((l) => (
          <option key={l} value={l} className="bg-[#14202c] text-gray-200">
            {t(l)}
          </option>
        ))}
      </select>
    </label>
  );
}
