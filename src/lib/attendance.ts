import type { AttendanceDay, Employee, EmployeeAttendance, FieldMark, HolidayCalendar, Leave, RamadanPeriod } from "./types";
import { localDateKey } from "./utils";

/**
 * Attendance statuses used across the portal.
 * On site: working at a project site. Off site: working, but not at a site (office, supplier, travel).
 * Late: checked in after the shift start plus grace. Absent: marked absent by a supervisor. On leave: approved leave.
 * Every record comes from the database (check-ins, supervisor marks, approved leave). A day with nothing saved has no
 * record: it is never guessed or counted as Absent. Weekends and public holidays have no record either.
 */
export type AttendanceStatus = "On site" | "Off site" | "Late" | "Absent" | "On leave";
export type AttendanceRecord = {
  date: string;            // yyyy-mm-dd
  employeeId: string;
  name: string;
  status: AttendanceStatus;
  checkIn: number | null;  // minutes after midnight
  checkOut: number | null;
  minutes: number;         // worked minutes (0 on leave / absent / not checked in)
  overtime: number;        // minutes worked beyond the day's working hours (set in Settings)
  live?: boolean;          // checked in, not yet out
};

/*
 * Standard working hours a day for all employees, set by Admin in Settings (8 by default).
 * Anything worked beyond it (check-out minus check-in) is overtime. Set once per render by the app shell.
 */
export const DEFAULT_WORK_HOURS = 8;
let currentWorkMinutes = DEFAULT_WORK_HOURS * 60;
export function setWorkHours(hours: number) { if (hours > 0 && hours <= 16) { currentWorkMinutes = Math.round(hours * 60); SITE_SHIFT.regularMinutes = currentWorkMinutes; OFFICE_SHIFT.regularMinutes = currentWorkMinutes; } }
export const workHours = () => currentWorkMinutes / 60;

/** Working hours. Site crews start at 7:00, office staff at 8:00; 15 minutes' grace. */
export const SITE_SHIFT = { start: 7 * 60, graceMinutes: 15, regularMinutes: DEFAULT_WORK_HOURS * 60 };
export const OFFICE_SHIFT = { start: 8 * 60, graceMinutes: 15, regularMinutes: DEFAULT_WORK_HOURS * 60 };
/** Saudi labour law: Muslim employees work at most 6 hours a day during Ramadan. */
export const RAMADAN_MINUTES = 6 * 60;
export type Shift = { start: number; graceMinutes: number; regularMinutes: number; ramadan?: boolean };

/* ---------- Saudi public holidays and Ramadan ---------- */

const addDays = (key: string, n: number) => { const d = new Date(`${key}T00:00:00`); d.setDate(d.getDate() + n); return localDateKey(d); };

/*
 * The calendar in use, set once per render by the app shell (like the WFH days and site marks below),
 * so every attendance table, leave calendar and day count follows the admin's edits.
 */
let currentCalendar: HolidayCalendar = { holidays: [], ramadan: [] };
let holidayByDay: Record<string, string> = {};
let calendarKey = "";
export function setHolidayCalendar(calendar: HolidayCalendar) {
  const key = JSON.stringify(calendar);
  if (key === calendarKey) return;
  calendarKey = key; currentCalendar = calendar; holidayByDay = {};
  for (const h of calendar.holidays) for (let day = h.start; day <= (h.end || h.start); day = addDays(day, 1)) holidayByDay[day] = h.name;
}
export const holidayCalendar = () => currentCalendar;

/** Public holiday name for a date, or undefined. */
export const holidayName = (date: Date): string | undefined => holidayByDay[localDateKey(date)];
export const holidayOn = (key: string): string | undefined => holidayByDay[key];

/** The Ramadan period a date falls in, if any. */
export const ramadanOn = (date: Date): RamadanPeriod | undefined => { const key = localDateKey(date); return currentCalendar.ramadan.find((r) => key >= r.start && key <= r.end); };
/** Ramadan hours apply to Muslim employees. Religion is optional in the employee details; when it is blank the employee counts as Muslim. */
export const keepsRamadanHours = (employee: Pick<Employee, "details">) => (employee.details?.religion ?? "").toLowerCase() !== "non-muslim";

/** Company work week: Saturday to Thursday, with Friday the only weekly day off. Public holidays are off too. */
export const WEEKLY_OFF_DAY = 5; // Friday
export const isWeeklyOff = (date: Date) => date.getDay() === WEEKLY_OFF_DAY;
export const isWorkday = (date: Date) => !isWeeklyOff(date) && !holidayName(date);

/** The shift that applies to someone on a given day: the normal one, or the 6-hour Ramadan day for Muslim employees. */
export function shiftFor(employee: Pick<Employee, "workMode" | "details">, date: Date = new Date()): Shift {
  const normal = employee.workMode === "Site" ? SITE_SHIFT : OFFICE_SHIFT;
  const ramadan = ramadanOn(date);
  if (!ramadan || !keepsRamadanHours(employee)) return normal;
  const start = employee.workMode === "Site" ? ramadan.siteStart : ramadan.officeStart;
  return { start, graceMinutes: normal.graceMinutes, regularMinutes: Math.min(RAMADAN_MINUTES, normal.regularMinutes), ramadan: true };
}
const isLate = (employee: Employee, checkIn: number, date: Date) => { const shift = shiftFor(employee, date); return checkIn > shift.start + shift.graceMinutes; };

const pad = (n: number) => String(n).padStart(2, "0");
export const formatClock = (minutes: number | null) => {
  if (minutes === null) return "—";
  const h = Math.floor(minutes / 60) % 24; const m = minutes % 60;
  return `${pad(((h + 11) % 12) + 1)}:${pad(m)} ${h >= 12 ? "PM" : "AM"}`;
};
export const formatHours = (minutes: number) => (minutes > 0 ? `${Math.floor(minutes / 60)}h ${pad(minutes % 60)}m` : "—");
export const formatDay = (key: string) => new Date(`${key}T00:00:00`).toLocaleDateString("en-US", { weekday: "short", day: "numeric", month: "short", year: "numeric" });

const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());
const minutesNow = (now: Date) => now.getHours() * 60 + now.getMinutes();

/*
 * What the database holds about attendance, set once per render by the app shell (like the WFH days below):
 * site check-ins and supervisor marks, office check-ins, and approved leave.
 */
let markByDay = new Map<string, FieldMark>();
let checkInByDay = new Map<string, AttendanceDay>();
let leaveByEmployee = new Map<string, { start: string; end: string }[]>();
const dayKey = (employeeId: string, date: string) => `${employeeId}|${date}`;
export function setFieldMarks(marks: FieldMark[]) { markByDay = new Map(marks.map((m) => [dayKey(m.employeeId, m.date), m])); }
export function setAttendanceDays(days: AttendanceDay[]) { checkInByDay = new Map(days.map((d) => [dayKey(d.employeeId, d.date), d])); }
export function setApprovedLeave(leaves: Leave[]) {
  leaveByEmployee = new Map();
  for (const l of leaves) if (l.status === "Approved" && l.employeeId && l.start && l.end) leaveByEmployee.set(l.employeeId, [...(leaveByEmployee.get(l.employeeId) ?? []), { start: l.start, end: l.end }]);
}
export const fieldMarkFor = (employeeId: string, date: string) => markByDay.get(dayKey(employeeId, date));
/** On approved leave that day. A person whose status is "On leave" counts for today only: the status has no dates. */
export const onLeaveOn = (employee: Pick<Employee, "id" | "status">, date: string, today = localDateKey(new Date())) =>
  (employee.status === "On leave" && date === today) || !!leaveByEmployee.get(employee.id)?.some((l) => date >= l.start && date <= l.end);
export const isoToMinutes = (iso: string) => { const d = new Date(iso); return d.getHours() * 60 + d.getMinutes(); };

/** A real site mark as an attendance record. */
function markRecord(employee: Employee, mark: FieldMark, now: Date): AttendanceRecord {
  const base = { date: mark.date, employeeId: employee.id, name: employee.name };
  if (mark.status === "Absent" || !mark.checkInAt) return { ...base, status: "Absent", checkIn: null, checkOut: null, minutes: 0, overtime: 0 };
  const checkIn = isoToMinutes(mark.checkInAt);
  const checkOut = mark.checkOutAt ? isoToMinutes(mark.checkOutAt) : null;
  const live = checkOut === null && mark.date === localDateKey(now);
  const end = checkOut ?? (live ? minutesNow(now) : checkIn);
  return { ...base, status: isLate(employee, checkIn, new Date(`${mark.date}T00:00:00`)) ? "Late" : "On site", checkIn, checkOut, minutes: Math.max(0, end - checkIn), overtime: 0, live };
}

/** Where someone works, from the work mode on their record: site crews On site, office staff Off site. */
const usualPlace = (employee: Employee): "On site" | "Off site" => (employee.workMode === "Site" ? "On site" : "Off site");

/** A saved office check-in as an attendance record. */
function checkInRecord(employee: Employee, day: EmployeeAttendance, now: Date): AttendanceRecord {
  const checkIn = isoToMinutes(day.checkInAt);
  const checkOut = day.checkOutAt ? isoToMinutes(day.checkOutAt) : null;
  const live = checkOut === null && day.date === localDateKey(now);
  const end = checkOut ?? (live ? minutesNow(now) : checkIn);
  const status: AttendanceStatus = isLate(employee, checkIn, new Date(`${day.date}T00:00:00`)) ? "Late" : usualPlace(employee);
  return { date: day.date, employeeId: employee.id, name: employee.name, status, checkIn, checkOut, minutes: Math.max(0, end - checkIn), overtime: 0, live };
}

/** What is saved for one employee on one workday, or null when there is nothing. */
function savedRecord(employee: Employee, date: string, now: Date, live?: LiveAttendance): AttendanceRecord | null {
  const mark = fieldMarkFor(employee.id, date);
  if (mark) return markRecord(employee, mark, now);
  // The signed-in person's own check-in today, which may be a moment ahead of the database.
  const own = live && live.employeeId === employee.id && live.attendance?.date === date ? live.attendance : undefined;
  const day = own ?? checkInByDay.get(dayKey(employee.id, date));
  if (day) return checkInRecord(employee, day, now);
  if (onLeaveOn(employee, date, localDateKey(now))) return { date, employeeId: employee.id, name: employee.name, status: "On leave", checkIn: null, checkOut: null, minutes: 0, overtime: 0 };
  return null;
}

export type LiveAttendance = { employeeId: string; attendance: EmployeeAttendance | null };
/** employeeId → yyyy-mm-dd days with approved work-from-home (On site days show as Off site). */
export type RemoteDays = Record<string, string[]>;

/** All records between two dates (inclusive), newest first. Future days, weekends and public holidays are never included. */
export function recordsBetween(employees: Employee[], start: Date, end: Date, live?: LiveAttendance, now = new Date(), remote: RemoteDays = currentRemoteDays): AttendanceRecord[] {
  const out: AttendanceRecord[] = [];
  const last = startOfDay(end > now ? now : end);
  for (let day = last; day >= startOfDay(start); day = new Date(day.getFullYear(), day.getMonth(), day.getDate() - 1)) {
    if (!isWorkday(day)) continue;
    for (const employee of employees) {
      if (employee.status === "Inactive") continue;
      const record = savedRecord(employee, localDateKey(day), now, live);
      if (!record) continue;
      // Overtime: everything worked beyond that day's working hours (6 in Ramadan for Muslim employees).
      record.overtime = overtimeMinutes(record.minutes, shiftFor(employee, day));
      if (record.status === "On site" && remote[employee.id]?.includes(record.date)) record.status = "Off site";
      out.push(record);
    }
  }
  return out;
}

/*
 * Approved WFH days, set once by the app shell whenever requests change.
 * (A module-level value keeps every attendance table in sync without threading a prop through each one.)
 */
let currentRemoteDays: RemoteDays = {};
export function setRemoteDays(days: RemoteDays) { currentRemoteDays = days; }

export type PeriodKind = "week" | "month" | "year";
export type Period = { value: string; label: string; start: Date; end: Date };

/** Selectable periods, newest first: 12 weeks, 12 months or 3 years. */
export function periodOptions(kind: PeriodKind, now = new Date()): Period[] {
  const today = startOfDay(now);
  if (kind === "week") {
    const sunday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - today.getDay());
    return Array.from({ length: 12 }, (_, i) => {
      const start = new Date(sunday.getFullYear(), sunday.getMonth(), sunday.getDate() - i * 7);
      const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
      const short = (d: Date) => d.toLocaleDateString("en-US", { day: "numeric", month: "short" });
      return { value: localDateKey(start), label: i === 0 ? `This week (${short(start)} – ${short(end)})` : i === 1 ? `Last week (${short(start)} – ${short(end)})` : `${short(start)} – ${short(end)}, ${end.getFullYear()}`, start, end };
    });
  }
  if (kind === "month") {
    return Array.from({ length: 12 }, (_, i) => {
      const start = new Date(today.getFullYear(), today.getMonth() - i, 1);
      const end = new Date(start.getFullYear(), start.getMonth() + 1, 0);
      return { value: localDateKey(start), label: start.toLocaleDateString("en-US", { month: "long", year: "numeric" }) + (i === 0 ? " (this month)" : ""), start, end };
    });
  }
  return Array.from({ length: 3 }, (_, i) => {
    const year = today.getFullYear() - i;
    return { value: String(year), label: `${year}${i === 0 ? " (this year)" : ""}`, start: new Date(year, 0, 1), end: new Date(year, 11, 31) };
  });
}

/** The current Sunday–Saturday week. */
export function thisWeek(now = new Date()) { return periodOptions("week", now)[0]; }

/** Public holidays (on workdays of the week) between two dates, for showing "why no records" notes. */
export function holidaysBetween(start: Date, end: Date) {
  const out: { date: string; name: string }[] = [];
  for (let d = startOfDay(start); d <= end; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) {
    const name = holidayName(d);
    if (name && !isWeeklyOff(d)) out.push({ date: localDateKey(d), name });
  }
  return out;
}

/** Minutes worked beyond the shift's working hours (0 when not over). */
export const overtimeMinutes = (worked: number, shift: Pick<Shift, "regularMinutes">) => Math.max(0, worked - shift.regularMinutes);

export function summarize(records: AttendanceRecord[]) {
  const count = (status: AttendanceStatus) => records.filter((r) => r.status === status).length;
  const worked = records.filter((r) => r.minutes > 0);
  const total = worked.reduce((sum, r) => sum + r.minutes, 0);
  return { onSite: count("On site"), offSite: count("Off site"), late: count("Late"), absent: count("Absent"), leave: count("On leave"), totalMinutes: total, overtimeMinutes: records.reduce((sum, r) => sum + (r.overtime || 0), 0), averageMinutes: worked.length ? Math.round(total / worked.length) : 0 };
}
