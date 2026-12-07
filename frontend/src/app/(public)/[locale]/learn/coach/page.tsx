import type { Metadata } from "next";
import { Link } from "@/i18n/navigation";
import CoachPlay from "./CoachPlay";
import { getTranslations, setRequestLocale } from "next-intl/server";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "learn" });
  return {
    title: t("coachPageMetaTitle"),
    description: t("coachPageMetaDescription"),
    alternates: { canonical: "/learn/coach" },
    keywords: [
      "play chess with coaching",
      "chess coach app",
      "play chess bot for beginners",
      "guided chess practice",
      "capablanca training",
    ],
  };
}

export default async function CoachPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("learn");
  return (
    <main className="mx-auto max-w-5xl px-6 py-12">
      <p className="font-mono text-xs uppercase tracking-[0.25em] text-accent-400">
        {t("coachTitle")}
      </p>
      <h1 className="font-display mt-3 text-4xl font-semibold text-white sm:text-5xl">
        {t("coachPageTitle")}
      </h1>
      <p className="mt-4 max-w-2xl text-base leading-relaxed text-gray-400">
        {t.rich("coachPageIntro", {
          link: (chunks) => (
            <Link href="/learn/capablanca" className="text-accent-300 underline underline-offset-4 hover:text-accent-200">
              {chunks}
            </Link>
          ),
        })}
      </p>

      <div className="mt-8">
        <CoachPlay />
      </div>
    </main>
  );
}
