import type { CrewAssignment, Employee, FieldMark, TimeFix, Timesheet } from "./types";
import { fieldMarkFor, formatClock, recordsBetween } from "./attendance";
import { siteDaysBetween } from "./site";
import { localDateKey } from "./utils";

/**
 * Timesheets and time corrections (R, 2026-12-23). A site worker's hours come from their check-ins. When a time is wrong
 * they ask to fix it; the manager approves first, then Admin. After the month ends they send the month's timesheet the same way.
 * An approved fix never changes the saved check-in: it is laid over it, so the original time and location stay on record.
 */

export type TimeFixDraft = Pick<TimeFix, "employeeId" | "date" | "recordedIn" | "recordedOut" | "newIn" | "newOut" | "reason">;
/** One day on a timesheet. `noCheckOut`: they checked in but the day ended without a check-out. */
export type WorkDay = { date: string; status: string; checkIn: number | null; checkOut: number | null; minutes: number; overtime: number; live: boolean; noCheckOut: boolean };
export type SheetTotals = Pick<Timesheet, "days" | "minutes" | "overtime" | "absent" | "leave">;

const MAX_DAY_MINUTES = 16 * 60;

/** Minutes after midnight on a day, as a saved timestamp. */
const isoAt = (date: string, minutes: number) => { const [y, m, d] = date.split("-").map(Number); return new Date(y, m - 1, d, Math.floor(minutes / 60), minutes % 60).toISOString(); };
/** "07:30" ↔ 450, for time inputs. */
export const toTimeInput = (minutes: number | null) => (minutes === null ? "" : `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`);
export const fromTimeInput = (value: string) => { const m = value.match(/^(\d{2}):(\d{2})/); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
/** "7:02 AM – 3:10 PM", or what is missing. */
export const timesLabel = (checkIn: number | null, checkOut: number | null) => (checkIn === null ? "No check-in" : `${formatClock(checkIn)} – ${checkOut === null ? "no check-out" : formatClock(checkOut)}`);

/** The check-ins with every approved fix laid over them (oldest first, so the latest fix wins). */
export function withFixes(marks: FieldMark[], fixes: TimeFix[]): FieldMark[] {
  const approved = fixes.filter((f) => f.status === "Approved").sort((a, b) => a.id - b.id);
  if (!approved.length) return marks;
  const byDay = new Map(marks.map((m) => [`${m.employeeId}|${m.date}`, m]));
  for (const f of approved) {
    const key = `${f.employeeId}|${f.date}`;
    const mark = byDay.get(key);
    byDay.set(key, {
      date: f.date, employeeId: f.employeeId, projectId: mark?.projectId ?? null, location: mark?.location ?? null,
      markedBy: mark?.markedBy ?? f.decidedBy ?? "Admin", self: mark?.self ?? false,
      status: "Present", checkInAt: isoAt(f.date, f.newIn), checkOutAt: isoAt(f.date, f.newOut),
    });
  }
  return [...byDay.values()];
}

/** A person's days between two dates, newest first, from the same records as the Attendance page. */
export function workDays(employee: Employee, crew: CrewAssignment[], start: Date, end: Date, now = new Date()): WorkDay[] {
  const onSite = siteDaysBetween([employee], crew, start, end, now).filter((d) => d.status !== "Not in yet");
  const seen = new Set(onSite.map((d) => d.date));
  // A real check-in on a day without a site still counts.
  const elsewhere = recordsBetween([employee], start, end, undefined, now).filter((r) => !seen.has(r.date) && fieldMarkFor(employee.id, r.date));
  return [...onSite, ...elsewhere].sort((a, b) => b.date.localeCompare(a.date)).map((d) => ({
    date: d.date, status: d.status, checkIn: d.checkIn, checkOut: d.checkOut, minutes: d.minutes, overtime: d.overtime,
    live: !!d.live, noCheckOut: d.checkIn !== null && d.checkOut === null && !d.live,
  }));
}

/** First and last day of a month (yyyy-mm). */
export function monthRange(month: string) {
  const [y, m] = month.split("-").map(Number);
  return { start: new Date(y, m - 1, 1), end: new Date(y, m, 0), nextStart: new Date(y, m, 1) };
}
export const monthDays = (employee: Employee, crew: CrewAssignment[], month: string) => { const { start, end } = monthRange(month); return workDays(employee, crew, start, end); };

export function sheetTotals(days: WorkDay[]): SheetTotals {
  const worked = days.filter((d) => d.checkIn !== null);
  return {
    days: worked.length, minutes: worked.reduce((sum, d) => sum + d.minutes, 0), overtime: worked.reduce((sum, d) => sum + d.overtime, 0),
    absent: days.filter((d) => d.status === "Absent").length, leave: days.filter((d) => d.status === "On leave").length,
  };
}

/** The latest timesheet someone sent for a month (a rejected one can be sent again). */
export const sheetFor = (sheets: Timesheet[], employeeId: string, month: string) =>
  sheets.filter((s) => s.employeeId === employeeId && s.month === month).sort((a, b) => b.id - a.id)[0] as Timesheet | undefined;
/** Sent and not rejected: its days can no longer be changed by the worker. */
export const isLocked = (sheet?: Timesheet) => !!sheet && sheet.status !== "Rejected";
/** The latest fix for one day. */
export const fixFor = (fixes: TimeFix[], employeeId: string, date: string) =>
  fixes.filter((f) => f.employeeId === employeeId && f.date === date).sort((a, b) => b.id - a.id)[0] as TimeFix | undefined;

/** A day can be fixed once it is over, unless they were on leave. */
export const dayIsOver = (day: WorkDay, today = localDateKey(new Date())) => day.status !== "On leave" && (day.date < today || (day.date === today && day.checkOut !== null));

/** Why this correction can't be saved yet, or "" when it's fine. */
export function timeFixError(draft: { date: string; recordedIn: number | null; recordedOut: number | null; newIn: number | null; newOut: number | null; reason: string }, now = new Date()): string {
  if (draft.newIn === null || draft.newOut === null) return "Enter both times.";
  if (draft.newOut <= draft.newIn) return "The check-out must be after the check-in.";
  if (draft.newOut - draft.newIn > MAX_DAY_MINUTES) return "A day can't be longer than 16 hours.";
  if (draft.date === localDateKey(now) && draft.newOut > now.getHours() * 60 + now.getMinutes()) return "The check-out can't be later than now.";
  if (draft.newIn === draft.recordedIn && draft.newOut === draft.recordedOut) return "These are the times already recorded.";
  if (draft.reason.trim().length < 3) return "Say why the time was wrong.";
  return "";
}

/** Why the month's timesheet can't be sent yet, or "" when it's ready. */
export function sheetProblem(month: string, days: WorkDay[], pendingFixes: number, now = new Date()): string {
  const { nextStart } = monthRange(month);
  if (now < nextStart) return `You can send this timesheet from ${nextStart.toLocaleDateString("en-US", { day: "numeric", month: "long" })}.`;
  const missing = days.filter((d) => d.noCheckOut).length;
  if (pendingFixes) return "Wait for an answer to your time corrections first.";
  if (missing) return missing === 1 ? "Fix the day with no check-out first." : `Fix the ${missing} days with no check-out first.`;
  if (!days.length) return "No days recorded for this month.";
  return "";
}
