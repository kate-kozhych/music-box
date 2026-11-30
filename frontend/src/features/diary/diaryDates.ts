export const EARLIEST_DAY = "1900-01-01";
export const EARLIEST_YEAR = 1900;
export const YEAR_PARAM = "year";

export function parseYear(value: string | null, currentYear: number): number | null {
  if (value === null || !/^\d{4}$/.test(value)) {
    return null;
  }
  const year = Number(value);
  return year >= EARLIEST_YEAR && year <= currentYear + 1 ? year : null;
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

export function localToday(now: Date = new Date()): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function dayProblem(day: string, today: string = localToday()): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) {
    return "Choose the day you listened.";
  }
  if (day < EARLIEST_DAY) {
    return "Choose a day from 1900 onwards.";
  }
  if (day > today) {
    return "That day hasn't happened yet.";
  }
  return null;
}

const MONTH = new Intl.DateTimeFormat(undefined, {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});
const DAY = new Intl.DateTimeFormat(undefined, {
  weekday: "short",
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});
const FULL_DAY = new Intl.DateTimeFormat(undefined, { dateStyle: "full", timeZone: "UTC" });

function utc(day: string): Date {
  const [year = 1970, month = 1, date = 1] = day.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, date));
}

export function monthKey(day: string): string {
  return day.slice(0, 7);
}

export function formatMonth(day: string): string {
  return MONTH.format(utc(day));
}

export function formatDay(day: string): string {
  return DAY.format(utc(day));
}

export function formatFullDay(day: string): string {
  return FULL_DAY.format(utc(day));
}
