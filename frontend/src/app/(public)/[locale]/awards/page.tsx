import type { Metadata } from "next";
import AwardsHub from "@/components/awards/AwardsHub";
import { getCatalog } from "@/lib/awards/catalog";
import { getTranslations, setRequestLocale } from "next-intl/server";

const URL = "https://chessmaster.cyou/awards";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "awards" });
  return {
    title: t("metaTitle"),
    description: t("metaDescription"),
    alternates: { canonical: "/awards" },
    keywords: [
      "chess.com awards",
      "chess.com achievements list",
      "chess.com achievements tracker",
      "chess.com passport awards",
      "chess.com books unlock",
    ],
    openGraph: {
      title: t("metaOgTitle"),
      description: t("metaOgDescription"),
      url: URL,
      type: "website",
    },
  };
}

export default async function AwardsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("awards");
  const achievementsCount = getCatalog("achievements").length;
  const booksCount = getCatalog("books").length;
  const passportsCount = getCatalog("passports").length;

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "ChessInt", item: "https://chessmaster.cyou/" },
          { "@type": "ListItem", position: 2, name: "Awards", item: URL },
        ],
      },
      {
        "@type": "ItemList",
        name: "Chess.com award categories",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Achievements", url: `${URL}/achievements` },
          { "@type": "ListItem", position: 2, name: "Books", url: `${URL}/books` },
          { "@type": "ListItem", position: 3, name: "Passports", url: `${URL}/passports` },
          { "@type": "ListItem", position: 4, name: "Badges", url: `${URL}/badges` },
          { "@type": "ListItem", position: 5, name: "Cheers", url: `${URL}/cheers` },
          { "@type": "ListItem", position: 6, name: "Medals", url: `${URL}/medals` },
        ],
      },
    ],
  };

  return (
    <main className="mx-auto max-w-4xl px-6 py-16">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <p className="font-mono text-xs uppercase tracking-[0.25em] text-accent-400">
        {t("freeNoAccount")}
      </p>
      <h1 className="font-display mt-3 text-4xl font-semibold text-white sm:text-5xl">
        {t("hubTitle")}
      </h1>
      <p className="mt-6 max-w-2xl text-lg leading-relaxed text-gray-400">
        {t("hubIntro", {
          achievements: achievementsCount,
          books: booksCount,
          passports: passportsCount,
        })}
      </p>

      <div className="mt-10">
        <AwardsHub />
      </div>
    </main>
  );
}
