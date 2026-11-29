const MONTH = new Intl.DateTimeFormat(undefined, {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});
const DAY = new Intl.DateTimeFormat(undefined, { dateStyle: "long", timeZone: "UTC" });
const SHORT_DAY = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });

const TYPE_LABELS: Record<string, string> = { ALBUM: "Album", EP: "EP" };

export function releaseTypeLabel(type: string, secondary: string[] = []): string {
  const primary = TYPE_LABELS[type] ?? type;
  return [primary, ...secondary].join(" · ");
}

export function formatReleaseDate(date: string | null, precision: string | null): string | null {
  if (date === null) {
    return null;
  }
  const [year, month = "01", day = "01"] = date.split("-");
  const parsed = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  if (Number.isNaN(parsed.getTime())) {
    return date;
  }
  switch ((precision ?? "DAY").toUpperCase()) {
    case "YEAR":
      return year ?? date;
    case "MONTH":
      return MONTH.format(parsed);
    default:
      return DAY.format(parsed);
  }
}

export function formatAverage(average: number | null): string | null {
  return average === null ? null : average.toFixed(1);
}

export function formatShortDate(iso: string): string {
  return SHORT_DAY.format(new Date(iso));
}

export function bucketRating(index: number): number {
  return (index + 1) / 2;
}

export function formatStars(value: number): string {
  return `${value.toFixed(1)} ★`;
}
