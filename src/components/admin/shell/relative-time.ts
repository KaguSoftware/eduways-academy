/** "۳ ساعت پیش" / "3 hours ago" — falls back to a plain date past a week. */
export function relativeTime(iso: string | undefined, locale: string): string {
  if (!iso) return "";
  const diff = new Date(iso).getTime() - Date.now();
  const rtf = new Intl.RelativeTimeFormat(locale === "fa" ? "fa" : "en", { numeric: "auto" });
  const abs = Math.abs(diff);
  const units: [Intl.RelativeTimeFormatUnit, number][] = [["minute", 60e3], ["hour", 3600e3], ["day", 86400e3], ["week", 604800e3], ["month", 2592000e3]];
  if (abs < 60e3) return rtf.format(0, "second");
  let best = units[0];
  for (const u of units) if (abs >= u[1]) best = u;
  return rtf.format(Math.round(diff / best[1]), best[0]);
}
