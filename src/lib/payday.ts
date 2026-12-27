import { company } from "./data";
import type { CompanySettings } from "./types";
import { localDateKey } from "./utils";

/**
 * Payday (R, 2026-12-27): Admin sets the day of the month in Settings. Everything that shows or uses a payday reads it from here.
 *
 * Overtime approval opens two days before each month's payday. Overtime from that day on belongs to the next month, so every day
 * is in exactly one overtime month: with payday 27, January 2027 is Dec 25 to Jan 24 and opens on Jan 25.
 * November 2026 was approved before this rule, up to Nov 27, so its `opensBefore` in the database keeps that and December starts on Nov 28.
 * Once a month has opened its payday stays as it was (`paydayHistory`). A new payday applies from the first month not open yet,
 * so changing it never moves a day out of a month people may already have approved, or into two months.
 */
const OPENS_BEFORE_PAYDAY = 2;

const keyOf = (date: Date) => localDateKey(date).slice(0, 7);
const addMonths = (month: string, n: number) => { const [y, m] = month.split("-").map(Number); return keyOf(new Date(y, m - 1 + n, 1)); };
const addDays = (date: Date, n: number) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + n);

const keptFor = (month: string, settings: CompanySettings) => settings.paydayHistory.find((h) => month <= h.until);
/** The payday (1 to 31) that applies to a month: the one kept for it, or the current setting. */
export const paydayNumber = (month: string, settings: CompanySettings = company) => keptFor(month, settings)?.payday ?? settings.payday;

/** The date salaries are paid for a month. In a month too short for the chosen day it is the month's last day. */
export function paydayDate(month: string, settings: CompanySettings = company): Date {
  const [y, m] = month.split("-").map(Number);
  return new Date(y, m - 1, Math.min(paydayNumber(month, settings), new Date(y, m, 0).getDate()));
}
export const paydayOf = (month: string) => localDateKey(paydayDate(month));

const overtimeOpens = (month: string, settings: CompanySettings = company) => addDays(paydayDate(month, settings), -(keptFor(month, settings)?.opensBefore ?? OPENS_BEFORE_PAYDAY));

/** The month a day's overtime is approved with: the first one that opens after that day. */
export function overtimeMonthOf(date: Date, settings: CompanySettings = company): string {
  const day = addDays(date, 0);
  let month = keyOf(day);
  while (overtimeOpens(month, settings) <= day) month = addMonths(month, 1);
  return month;
}

/** First and last day of an overtime month, and `opens`, the day it can be approved from. */
export function overtimePeriod(month: string) {
  const opens = overtimeOpens(month);
  return { start: overtimeOpens(addMonths(month, -1)), end: addDays(opens, -1), opens };
}

/** The first month a payday chosen today applies to. */
export const paydayAppliesFrom = (settings: CompanySettings, today = new Date()) => overtimeMonthOf(today, settings);

/** The settings with a new payday; months already open keep the old one. */
export function withPayday(settings: CompanySettings, payday: number, today = new Date()): CompanySettings {
  if (payday === settings.payday) return settings;
  const until = addMonths(paydayAppliesFrom(settings, today), -1);
  const kept = settings.paydayHistory.at(-1);
  const paydayHistory = kept && kept.until >= until ? settings.paydayHistory : [...settings.paydayHistory, { until, payday: settings.payday }];
  return { ...settings, payday, paydayHistory };
}
