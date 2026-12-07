import type { Metadata } from "next";
import { AwardGrid } from "@/components/awards/AwardGrid";
import { getCatalog } from "@/lib/awards/catalog";
import { getTranslations, setRequestLocale } from "next-intl/server";

const URL = "https://chessmaster.cyou/awards/books";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "awards" });
  const count = getCatalog("books").length;
  return {
    title: t("booksMetaTitle", { count }),
    description: t("booksMetaDescription", { count }),
    alternates: { canonical: "/awards/books" },
    openGraph: {
      title: t("booksMetaOgTitle", { count }),
      description: t("booksMetaOgDescription", { count }),
      url: URL,
      type: "website",
    },
  };
}

export default async function BooksPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("awards");
  const catalog = getCatalog("books");

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Awards", item: "https://chessmaster.cyou/awards" },
          { "@type": "ListItem", position: 2, name: "Books", item: URL },
        ],
      },
      {
        "@type": "ItemList",
        name: "Chess.com opening books",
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
        {t("booksEyebrow")}
      </p>
      <h1 className="font-display mt-3 text-4xl font-semibold text-white sm:text-5xl">
        {t("booksTitle")}
      </h1>
      <p className="mt-6 max-w-2xl text-lg leading-relaxed text-gray-400">
        {t("booksIntro", { count: catalog.length })}
      </p>

      <div className="mt-10">
        <AwardGrid catalog={catalog} basePath="/awards/books" />
      </div>
    </main>
  );
}
