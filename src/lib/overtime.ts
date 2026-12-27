import type { AttendanceDay, CrewAssignment, Employee, FieldMark, HolidayCalendar, InboxNotice, Leave, OvertimeApproval, PayrollRecords, TimeFix } from "./types";
import { company } from "./data";
import { awaitingManager, newReview } from "./approvals";
import { recordsBetween } from "./attendance";
import { monthKey, monthLabel, payMonthFor, payrollEntry } from "./finance";
import { overtimeMonthOf, overtimePeriod } from "./payday";
import { hourlyBasic, hoursLabel, OVERTIME_MULTIPLIER, siteDaysBetween } from "./site";

/**
 * Monthly overtime approval (R, 2026-12-27). Overtime is worked out from the check-ins every day; nobody approves single days.
 * From two days before a month's payday the person's manager approves that month once, then Admin; overtime from that day on counts in the next month. Someone without a manager goes straight to Admin.
 * Only overtime approved by Admin is paid and counted in project costs.
 */
export type OvertimeDay = { date: string; checkIn: number | null; checkOut: number | null; minutes: number; overtime: number };
/** One person's month. `worked` is what attendance shows now; `request.minutes` is what was approved (the same until someone decides). */
export type OvertimeLine = { employee: Employee; month: string; days: OvertimeDay[]; worked: number; request: OvertimeApproval; saved: boolean };

/** A month can be approved from two days before its payday (Admin → Settings). By then every day in its overtime period is over. */
export const overtimeIsOpen = (month: string, today = new Date()) => month < overtimeMonthOf(today);
/** The newest month that can be approved. */
export const lastOpenMonth = (today = new Date()) => { const [y, m] = overtimeMonthOf(today).split("-").map(Number); return monthKey(new Date(y, m - 2, 1)); };

/** Days with overtime in one overtime month (see `overtimePeriod`), newest first, from the same records as the Attendance page. A day still running is left out. */
export function overtimeDays(employee: Employee, crew: CrewAssignment[], month: string): OvertimeDay[] {
  const { start, end } = overtimePeriod(month);
  const onSite = siteDaysBetween([employee], crew, start, end);
  const seen = new Set(onSite.map((d) => d.date));
  return [...onSite, ...recordsBetween([employee], start, end).filter((r) => !seen.has(r.date))]
    .filter((d) => d.overtime > 0 && !d.live).sort((a, b) => b.date.localeCompare(a.date))
    .map(({ date, checkIn, checkOut, minutes, overtime }) => ({ date, checkIn, checkOut, minutes, overtime }));
}

const total = (days: OvertimeDay[]) => days.reduce((sum, d) => sum + d.overtime, 0);

/** The saved decision for a person's month, or a new one still waiting for its first approval. */
export const overtimeRequest = (approvals: OvertimeApproval[], employees: Employee[], employeeId: string, month: string, minutes: number): OvertimeApproval =>
  approvals.find((a) => a.employeeId === employeeId && a.month === month) ?? { month, employeeId, minutes, status: "Pending", managerReview: newReview(employees, employeeId) };

/** What the hours are worked out from. A change in any of these means working them out again. */
export type OvertimeSources = { employees: Employee[]; crew: CrewAssignment[]; fieldMarks: FieldMark[]; timeFixes: TimeFix[]; attendanceDays: AttendanceDay[]; leaves: Leave[]; holidayCal: HolidayCalendar; workHours: number };
type Worked = { employee: Employee; month: string; days: OvertimeDay[] };
let cache: { key: unknown[]; value: Worked[] } | null = null;

/** Every person-month with overtime since the first check-in (at most this month and the 12 before it), newest month first. */
function workedMonths(s: OvertimeSources): Worked[] {
  const now = new Date();
  const key = [s.employees, s.crew, s.fieldMarks, s.timeFixes, s.attendanceDays, s.leaves, s.holidayCal, s.workHours, company.payday, company.paydayHistory, now.toDateString()];
  if (cache && cache.key.every((part, i) => part === key[i])) return cache.value;
  const earliest = [...s.fieldMarks, ...s.timeFixes, ...s.attendanceDays].reduce((min, r) => (r.date < min ? r.date : min), "9999-01-01");
  const first = overtimeMonthOf(new Date(`${earliest.slice(0, 10)}T00:00:00`));
  const [year, newest] = overtimeMonthOf(now).split("-").map(Number);
  const months = Array.from({ length: 13 }, (_, i) => monthKey(new Date(year, newest - 1 - i, 1))).filter((m) => m >= first);
  const value = months.flatMap((month) => s.employees.map((employee) => ({ employee, month, days: overtimeDays(employee, s.crew, month) })).filter((w) => w.days.length > 0));
  cache = { key, value };
  return value;
}

/** Everyone's overtime by month with its approval, newest month first. Decided months stay listed even if the hours later change to nothing. */
export function overtimeLines(sources: OvertimeSources, approvals: OvertimeApproval[]): OvertimeLine[] {
  const saved = new Set(approvals.map((a) => `${a.month}|${a.employeeId}`));
  const lines = workedMonths(sources).map(({ employee, month, days }): OvertimeLine => {
    const worked = total(days);
    return { employee, month, days, worked, request: overtimeRequest(approvals, sources.employees, employee.id, month, worked), saved: saved.has(`${month}|${employee.id}`) };
  });
  const listed = new Set(lines.map((l) => `${l.month}|${l.employee.id}`));
  for (const request of approvals) {
    const employee = sources.employees.find((e) => e.id === request.employeeId);
    if (employee && !listed.has(`${request.month}|${request.employeeId}`)) lines.push({ employee, month: request.month, days: [], worked: 0, request, saved: true });
  }
  return lines.sort((a, b) => b.month.localeCompare(a.month) || a.employee.name.localeCompare(b.employee.name));
}

const REMINDER_KEY = "overtime:";
/** How long after a month opens a manager is still told about it when there is nothing to approve. */
const REMINDER_DAYS = 7;
/** The month an overtime reminder is about, or undefined for any other notice. */
export const overtimeReminderMonth = (notice: InboxNotice) => (notice.key?.startsWith(REMINDER_KEY) ? notice.key.slice(REMINDER_KEY.length).split(":")[0] : undefined);

/**
 * The reminder a manager should have today, for the newest month open for approval. It comes when that month opens, two days before
 * payday (R, 2026-12-27), and everyone with a team gets it, every month. A manager who first signs in later gets it only while some of that month still waits for them.
 * The `key` is one per manager and month, so each is sent once.
 */
export function overtimeReminder(lines: OvertimeLine[], managerId: string, hasTeam: boolean, today: Date): Pick<InboxNotice, "key" | "title" | "body" | "page" | "managerId"> | undefined {
  const month = lastOpenMonth(today);
  const waiting = lines.filter((l) => l.month === month && awaitingManager(l.request) && l.request.managerReview?.managerId === managerId);
  const { opens } = overtimePeriod(month);
  const justOpened = today < new Date(opens.getFullYear(), opens.getMonth(), opens.getDate() + REMINDER_DAYS);
  if (waiting.length === 0 && !(hasTeam && justOpened)) return undefined;
  const body = waiting.length === 0 ? `Your team has no overtime to approve for ${monthLabel(month)}.`
    : `Overtime for ${monthLabel(month)} is ready for your approval: ${waiting.length} ${waiting.length === 1 ? "person" : "people"}, ${hoursLabel(waiting.reduce((sum, l) => sum + l.request.minutes, 0))}.`;
  return { key: `${REMINDER_KEY}${month}:${managerId}`, title: "Overtime approval reminder", body, page: "Attendance", managerId };
}

/** What overtime minutes pay: 1.5 × the basic hourly rate. */
export const overtimeAmount = (employee: Employee, minutes: number) => Math.round((minutes / 60) * hourlyBasic(employee) * OVERTIME_MULTIPLIER * 100) / 100;

/** The salary approved overtime is paid with: its own month's, or the next one not paid yet when that salary has already gone out. */
export function overtimePayMonth(records: PayrollRecords, employeeId: string, month: string, today = new Date()): string {
  const paid = (m: string) => payrollEntry(records, m, employeeId).status === "Paid";
  if (!paid(month)) return month;
  let next = payMonthFor(today);
  while (next <= month || paid(next)) { const [y, m] = next.split("-").map(Number); next = monthKey(new Date(y, m, 1)); }
  return next;
}
