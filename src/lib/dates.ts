/** Parses "2023", "2023-01" or "2023-01-15" (also sloppy "2026-04-1") to a UTC date. */
export const parseLooseDate = (value: string) => {
  const [y, m = "1", d = "1"] = value.split("-");
  return new Date(Date.UTC(Number(y), Number(m) - 1, Number(d)));
};

const monthYear = (value: string, locale: string) =>
  parseLooseDate(value)
    .toLocaleDateString(locale === "id" ? "id-ID" : "en-US", { month: "short", year: "numeric", timeZone: "UTC" })
    .replace(".", "");

/** "Jan 2023 — Jan 2025" (or "Jan 2020 — Present"). */
export const formatRange = (start: string, end: string | null, locale: string, present: string) =>
  `${monthYear(start, locale)} — ${end ? monthYear(end, locale) : present}`;

/** "2 yrs 1 mo" / "2 thn 1 bln" between two loose dates (end defaults to now). */
export const formatDuration = (start: string, end: string | null, locale: string) => {
  const a = parseLooseDate(start);
  const b = end ? parseLooseDate(end) : new Date();
  const months = Math.max(0, (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + b.getUTCMonth() - a.getUTCMonth());
  const y = Math.floor(months / 12);
  const m = months % 12;
  const [yr, mo] = locale === "id" ? ["thn", "bln"] : [y === 1 ? "yr" : "yrs", "mo"];
  return [y && `${y} ${yr}`, m && `${m} ${mo}`].filter(Boolean).join(" ") || `0 ${mo}`;
};
