import type { Metadata } from "next";
import { AwardGrid } from "@/components/awards/AwardGrid";
import { getCatalog } from "@/lib/awards/catalog";
import { getTranslations, setRequestLocale } from "next-intl/server";

const URL = "https://chessmaster.cyou/awards/achievements";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "awards" });
  return {
    title: t("achievementsMetaTitle"),
    description: t("achievementsMetaDescription"),
    alternates: { canonical: "/awards/achievements" },
    openGraph: {
      title: t("achievementsMetaOgTitle"),
      description: t("achievementsMetaOgDescription"),
      url: URL,
      type: "website",
    },
  };
}

export default async function AchievementsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("awards");
  const catalog = getCatalog("achievements");

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Awards", item: "https://chessmaster.cyou/awards" },
          { "@type": "ListItem", position: 2, name: "Achievements", item: URL },
        ],
      },
      {
        "@type": "ItemList",
        name: "Chess.com achievements",
        numberOfItems: catalog.length,
        itemListElement: catalog.map((a, i) => ({
          "@type": "ListItem",
          position: i + 1,
          name: a.name,
          url: `${URL}/${a.slug}`,
        })),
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
        {t("achievementsEyebrow")}
      </p>
      <h1 className="font-display mt-3 text-4xl font-semibold text-white sm:text-5xl">
        {t("achievementsTitle")}
      </h1>
      <p className="mt-6 max-w-2xl text-lg leading-relaxed text-gray-400">
        {t("achievementsIntro", { count: catalog.length })}
      </p>

      <div className="mt-10">
        <AwardGrid catalog={catalog} basePath="/awards/achievements" />
      </div>
    </main>
  );
}
