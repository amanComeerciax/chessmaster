"use client";

import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useTransition } from "react";
import { Globe } from "lucide-react";
import {
  usePathname as useIntlPathname,
  useRouter as useIntlRouter,
} from "@/i18n/navigation";
import { isPublicPath } from "@/i18n/routing";

const LOCALES = ["en", "hi", "gu"] as const;

/**
 * Language picker. Always writes the chosen locale to the `locale` cookie
 * (read by src/i18n/request.ts). On public pages, the locale also lives in
 * the URL segment, so we navigate to the same page under the new locale
 * ("/about" <-> "/hi/about"). On app/auth pages, which are never
 * locale-prefixed, we refresh so server components re-render with the new
 * cookie.
 */
export default function LanguageSwitcher({ className = "" }: { className?: string }) {
  const router = useRouter();
  const intlRouter = useIntlRouter();
  const intlPathname = useIntlPathname();
  const locale = useLocale();
  const t = useTranslations("language");
  const [, startTransition] = useTransition();

  function change(next: string) {
    document.cookie = `locale=${next};path=/;max-age=31536000;samesite=lax`;

    if (isPublicPath(intlPathname)) {
      startTransition(() => intlRouter.replace(intlPathname, { locale: next }));
    } else {
      startTransition(() => router.refresh());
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
        className="w-full cursor-pointer rounded-lg border border-white/10 bg-[#14202c] px-2.5 py-1.5 text-xs sm:text-sm text-gray-200 hover:border-[#dfa868]/40 focus:border-[#dfa868] focus:outline-none transition-colors"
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
