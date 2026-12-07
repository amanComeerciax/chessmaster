import type { Metadata } from "next";
import { AwardGrid } from "@/components/awards/AwardGrid";
import { getCatalog } from "@/lib/awards/catalog";
import { getTranslations, setRequestLocale } from "next-intl/server";

const URL = "https://chessmaster.cyou/awards/passports";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "awards" });
  return {
    title: t("passportsMetaTitle"),
    description: t("passportsMetaDescription"),
    alternates: { canonical: "/awards/passports" },
    openGraph: {
      title: t("passportsMetaOgTitle"),
      description: t("passportsMetaOgDescription"),
      url: URL,
      type: "website",
    },
  };
}

export default async function PassportsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("awards");
  const catalog = getCatalog("passports");

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Awards", item: "https://chessmaster.cyou/awards" },
          { "@type": "ListItem", position: 2, name: "Passports", item: URL },
        ],
      },
      {
        "@type": "ItemList",
        name: "Chess.com passport countries",
        numberOfItems: catalog.length,
      },
    ],
  };

  return (
    <main className="mx-auto max-w-6xl px-6 py-16">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <p className="font-mono text-xs uppercase tracking-[0.25em] text-accent-400">
        {t("passportsEyebrow")}
      </p>
      <h1 className="font-display mt-3 text-4xl font-semibold text-white sm:text-5xl">
        {t("passportsTitle")}
      </h1>
      <p className="mt-6 max-w-2xl text-lg leading-relaxed text-gray-400">
        {t("passportsIntro", { count: catalog.length })}
      </p>

      <div className="mt-10">
        <AwardGrid catalog={catalog} />
      </div>
    </main>
  );
}
