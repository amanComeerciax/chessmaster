import en from "@/messages/en.json";
import hi from "@/messages/hi.json";
import gu from "@/messages/gu.json";

// Keys read by AwardsHub.tsx via useTranslations("awards"). They must live
// under `awards`, not `learn`.
const AWARDS_HUB_KEYS = [
  "hubBlurbAchievements",
  "hubBlurbBooks",
  "hubBlurbPassports",
  "hubBlurbBadges",
  "hubBlurbCheers",
  "hubBlurbMedals",
  "hubTrackedTitle",
  "hubStubTitle",
  "hubStubDesc",
  "hubOverallFor",
  "hubCatEarned",
  "hubCatTotal",
];

const locales = { en, hi, gu } as const;

describe("awards hub message keys", () => {
  for (const [locale, messages] of Object.entries(locales)) {
    const awards = (messages as Record<string, unknown>).awards as Record<string, unknown>;

    it(`${locale}: every hub key exists under awards as a non-empty string`, () => {
      for (const key of AWARDS_HUB_KEYS) {
        const value = awards[key];
        expect({ key, type: typeof value }).toEqual({ key, type: "string" });
        expect({ key, empty: (value as string).trim() === "" }).toEqual({ key, empty: false });
      }
    });
  }
});
