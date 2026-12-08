import type { CrewAssignment, Employee, Project } from "./types";
import { fieldMarkFor, isoToMinutes, isWorkday, seeded, shiftFor, SITE_SHIFT, workHours } from "./attendance";
import { localDateKey } from "./utils";

/** Site working day (defined in attendance.ts): shift starts 7:00 AM, 15 minutes' grace, the working hours set in Settings (8 by default; 6 in Ramadan for Muslim workers); anything over is overtime. */
export { SITE_SHIFT };
/** Overtime is paid at 1.5 × the basic hourly rate; basic hourly = basic ÷ 30 days ÷ the daily working hours (Settings). */
export const OVERTIME_MULTIPLIER = 1.5;
export const hourlyBasic = (employee: Employee) => employee.salary.basic / 30 / workHours();
/** Labour cost of one day on site (gross monthly package ÷ 30). */
export const dailyCost = (employee: Employee) => (employee.salary.basic + employee.salary.housing + employee.salary.transport + employee.salary.other) / 30;

export type SiteStatus = "On site" | "Late" | "Absent" | "On leave" | "Not in yet";
export type SiteDay = {
  date: string; employeeId: string; projectId: string; status: SiteStatus;
  checkIn: number | null; checkOut: number | null; minutes: number; overtime: number; live?: boolean;
};

/** The project a worker was on, on a given day (yyyy-mm-dd), from the assignment history. */
export function projectOn(crew: CrewAssignment[], employeeId: string, day: string) {
  return crew.find((c) => c.employeeId === employeeId && c.since <= day && (!c.until || day < c.until))?.projectId ?? null;
}

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

/** Demo site record for one worker on one workday (deterministic, so it is the same on every visit). Null when not on a site. */
export function siteDay(employee: Employee, date: Date, crew: CrewAssignment[], now = new Date()): SiteDay | null {
  if (!isWorkday(date) || employee.status === "Inactive") return null;
  const key = localDateKey(date);
  const projectId = projectOn(crew, employee.id, key);
  if (!projectId) return null;
  const base = { date: key, employeeId: employee.id, projectId, checkIn: null, checkOut: null, minutes: 0, overtime: 0 };
  // Normal site shift, or the 6-hour Ramadan day for Muslim workers.
  const shift = shiftFor(employee, date);
  const daysAgo = Math.round((startOfDay(now).getTime() - startOfDay(date).getTime()) / 86400000);
  if (daysAgo < 0) return null;
  // A real check-in or supervisor mark from the site portals wins over the demo data.
  const mark = fieldMarkFor(employee.id, key);
  if (mark) {
    if (mark.status === "Absent" || !mark.checkInAt) return { ...base, status: "Absent" };
    const checkIn = isoToMinutes(mark.checkInAt);
    const checkOut = mark.checkOutAt ? isoToMinutes(mark.checkOutAt) : null;
    const live = !checkOut && daysAgo === 0;
    const minutes = Math.max(0, (checkOut ?? (live ? now.getHours() * 60 + now.getMinutes() : checkIn)) - checkIn);
    const status: SiteStatus = checkIn > shift.start + shift.graceMinutes ? "Late" : "On site";
    return { ...base, status, checkIn, checkOut, minutes, overtime: checkOut ? Math.max(0, minutes - shift.regularMinutes) : 0, live };
  }
  if (employee.status === "On leave" && daysAgo < 8) return { ...base, status: "On leave" };
  const roll = seeded(`${employee.id}${key}site`);
  if (roll < 0.04) return { ...base, status: "On leave" };
  if (roll < 0.09) return { ...base, status: "Absent" };

  const late = seeded(`${key}${employee.id}late`) < 0.15;
  const checkIn = late ? shift.start + shift.graceMinutes + 1 + Math.floor(seeded(`${key}${employee.id}in`) * 70) // up to ~1h25 late
    : shift.start - 20 + Math.floor(seeded(`${key}${employee.id}in`) * 35);                                                // 20 min early to on time
  const extra = seeded(`${key}${employee.id}ot`) < 0.35 ? 60 + Math.floor(seeded(`${key}${employee.id}otlen`) * 150) : Math.floor(seeded(`${key}${employee.id}out`) * 20);
  const checkOut = Math.max(checkIn, shift.start) + shift.regularMinutes + extra;
  const status: SiteStatus = late ? "Late" : "On site";

  if (daysAgo === 0) {
    const nowMin = now.getHours() * 60 + now.getMinutes();
    if (nowMin < checkIn) return { ...base, status: nowMin >= shift.absentAfter ? "Absent" : "Not in yet" };
    if (nowMin < checkOut) return { ...base, status, checkIn, minutes: nowMin - checkIn, live: true };
  }
  const minutes = checkOut - checkIn;
  return { ...base, status, checkIn, checkOut, minutes, overtime: Math.max(0, minutes - shift.regularMinutes) };
}

/** All site records between two dates (inclusive), newest first. */
export function siteDaysBetween(employees: Employee[], crew: CrewAssignment[], start: Date, end: Date, now = new Date()) {
  const out: SiteDay[] = [];
  const last = startOfDay(end > now ? now : end);
  for (let day = last; day >= startOfDay(start); day = new Date(day.getFullYear(), day.getMonth(), day.getDate() - 1)) {
    for (const employee of employees) { const record = siteDay(employee, day, crew, now); if (record) out.push(record); }
  }
  return out;
}

export type MonthOption = { value: string; label: string; start: Date; end: Date };
/** This month and the 11 before it. `value` is yyyy-mm. */
export function monthOptions(now = new Date()): MonthOption[] {
  return Array.from({ length: 12 }, (_, i) => {
    const start = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const end = new Date(start.getFullYear(), start.getMonth() + 1, 0);
    return { value: `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, "0")}`, label: start.toLocaleDateString("en-US", { month: "long", year: "numeric" }) + (i === 0 ? " (so far)" : ""), start, end };
  });
}

export type TimesheetRow = {
  employee: Employee; project: Project | undefined; projectId: string;
  daysWorked: number; late: number; absent: number; leave: number;
  regularMinutes: number; overtimeMinutes: number; overtimePay: number; labourCost: number;
};

/** One row per worker per site for the period: days, regular hours, overtime hours and overtime pay. */
export function timesheetRows(employees: Employee[], projects: Project[], crew: CrewAssignment[], start: Date, end: Date, now = new Date()): TimesheetRow[] {
  const rows = new Map<string, TimesheetRow>();
  for (const day of siteDaysBetween(employees, crew, start, end, now)) {
    if (day.status === "Not in yet") continue;
    const employee = employees.find((e) => e.id === day.employeeId)!;
    const id = `${day.employeeId}|${day.projectId}`;
    const row = rows.get(id) ?? { employee, project: projects.find((p) => p.id === day.projectId), projectId: day.projectId, daysWorked: 0, late: 0, absent: 0, leave: 0, regularMinutes: 0, overtimeMinutes: 0, overtimePay: 0, labourCost: 0 };
    if (day.status === "On site" || day.status === "Late") {
      row.daysWorked++; if (day.status === "Late") row.late++;
      row.regularMinutes += day.minutes - day.overtime;
      row.overtimeMinutes += day.overtime;
    }
    if (day.status === "Absent") row.absent++;
    if (day.status === "On leave") row.leave++;
    rows.set(id, row);
  }
  return [...rows.values()].map((row) => {
    const overtimePay = Math.round((row.overtimeMinutes / 60) * hourlyBasic(row.employee) * OVERTIME_MULTIPLIER * 100) / 100;
    return { ...row, overtimePay, labourCost: Math.round((row.daysWorked * dailyCost(row.employee) + overtimePay) * 100) / 100 };
  }).sort((a, b) => a.employee.name.localeCompare(b.employee.name) || (a.project?.name ?? "").localeCompare(b.project?.name ?? ""));
}

export const hoursLabel = (minutes: number) => `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, "0")}m`;
export const hoursDecimal = (minutes: number) => (minutes / 60).toFixed(2);
