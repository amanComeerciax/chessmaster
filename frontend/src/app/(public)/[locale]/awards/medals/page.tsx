import type { Metadata } from "next";
import { Link } from "@/i18n/navigation";
import { ArrowLeft } from "lucide-react";
import { getTranslations, setRequestLocale } from "next-intl/server";

const URL = "https://chessmaster.cyou/awards/medals";
const SUPPORT_URL = "https://support.chess.com/en/articles/8724664-what-are-medals-on-chess-com";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "awards" });
  return {
    title: t("medalsMetaTitle"),
    description: t("medalsMetaDescription"),
    alternates: { canonical: "/awards/medals" },
    openGraph: {
      title: t("medalsMetaOgTitle"),
      description: t("medalsMetaOgDescription"),
      url: URL,
      type: "website",
    },
  };
}

/**
 * Explainer stub (plan Task 12). Unlike badges/cheers, this isn't a visibility
 * gap — Chess.com's own support docs say medals use per-tournament custom art
 * rather than a fixed catalog, so there is no stable list to ever enumerate.
 */
export default async function MedalsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("awards");

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Awards", item: "https://chessmaster.cyou/awards" },
      { "@type": "ListItem", position: 2, name: "Medals", item: URL },
    ],
  };

  return (
    <main className="mx-auto max-w-3xl px-6 py-16">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <nav className="text-xs text-gray-500">
        <Link href="/awards" className="hover:text-gray-300">
          {t("navAwards")}
        </Link>
      </nav>

      <p className="font-mono mt-4 text-xs uppercase tracking-[0.25em] text-accent-400">
        {t("eyebrow")}
      </p>
      <h1 className="font-display mt-3 text-4xl font-semibold text-white sm:text-5xl">
        {t("medalsTitle")}
      </h1>
      <p className="mt-6 max-w-2xl text-lg leading-relaxed text-gray-400">
        {t("medalsIntro")}
      </p>

      <div className="surface-card mt-10 p-6">
        <h2 className="font-display text-xl font-semibold text-white">
          {t("medalsWhyHeading")}
        </h2>
        <p className="mt-3 leading-relaxed text-gray-400">
          {t("medalsWhyBody")}
        </p>
      </div>

      <div className="surface-card mt-6 p-6">
        <h2 className="font-display text-xl font-semibold text-white">
          {t("howToEarnHeading")}
        </h2>
        <p className="mt-3 leading-relaxed text-gray-400">
          {t("medalsHowBody")}
        </p>
        <a
          href={SUPPORT_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-4 inline-block text-sm text-accent-300 underline underline-offset-4 hover:text-accent-200"
        >
          {t("medalsHelpLink")}
        </a>
      </div>

      <div className="mt-10 border-t border-ink-600 pt-8">
        <Link
          href="/awards"
          className="inline-flex items-center gap-1.5 text-sm text-accent-300 underline underline-offset-4 hover:text-accent-200"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
          {t("backToAwards")}
        </Link>
      </div>
    </main>
  );
}
