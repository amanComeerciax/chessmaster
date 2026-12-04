/** Locale-aware short date. Pass the app locale (next-intl useLocale), never the browser default. */
export function fmtDate(value: string | Date | null | undefined, locale: string): string | undefined {
  if (!value) return undefined;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? undefined : d.toLocaleDateString(locale);
}
