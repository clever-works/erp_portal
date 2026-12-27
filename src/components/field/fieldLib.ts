import type { CrewAssignment, Employee, FieldMark, Leave, Project } from "@/lib/types";
import { isWorkday, shiftFor } from "@/lib/attendance";
import { siteDay, siteDaysBetween, type SiteStatus } from "@/lib/site";
import { localDateKey } from "@/lib/utils";

/** Days of annual leave per year (Saudi labour law: 21, or 30 after five years). */
export const ANNUAL_LEAVE_DAYS = 21;
export const FIELD_LEAVE_KINDS = ["Annual leave", "Sick leave", "Emergency leave"];

export const todayKey = () => localDateKey(new Date());
export const clock = (iso: string) => new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
export const minutesLabel = (minutes: number) => `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, "0")}m`;
/** Today's shift for this worker, e.g. "7:00 AM – 3:00 PM" (or the 6-hour Ramadan day). */
export const shiftLabel = (employee: Employee) => {
  const fmt = (m: number) => new Date(2000, 0, 1, Math.floor(m / 60), m % 60).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  const shift = shiftFor(employee);
  return `${fmt(shift.start)} – ${fmt(shift.start + shift.regularMinutes)}${shift.ramadan ? " (Ramadan)" : ""}`;
};
export const mapLink = (project: Project) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${project.site}, ${project.city}`)}`;

/** The site someone is on today (from the live crew list). */
export const siteOf = (crew: CrewAssignment[], projects: Project[], employeeId: string) => projects.find((p) => p.id === crew.find((c) => c.employeeId === employeeId)?.projectId);

/** Active sites this person runs as main or backup supervisor. */
export const supervisedSites = (projects: Project[], employeeId: string) =>
  projects.filter((p) => p.status === "Active" && (p.supervisorId === employeeId || p.backupSupervisorId === employeeId));

/** Today's site status for one worker (from check-ins, supervisor marks and leave). */
export function todayStatus(employee: Employee, crew: CrewAssignment[]): SiteStatus | "Day off" | "No site" {
  const now = new Date();
  if (!isWorkday(now)) return "Day off";
  return siteDay(employee, now, crew, now)?.status ?? "No site";
}

/** This month so far: days worked and overtime, from the same records the timesheets use. */
export function monthSummary(employee: Employee, crew: CrewAssignment[]) {
  const now = new Date();
  const days = siteDaysBetween([employee], crew, new Date(now.getFullYear(), now.getMonth(), 1), now, now);
  const worked = days.filter((d) => d.status === "On site" || d.status === "Late");
  return { days: worked.length, overtime: worked.reduce((sum, d) => sum + d.overtime, 0) };
}

const workdaysBetween = (start: string, end: string) => {
  let n = 0;
  for (let d = new Date(`${start}T00:00:00`); d <= new Date(`${end}T00:00:00`); d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) if (isWorkday(d)) n++;
  return n;
};
export const leaveDays = (leave: Leave) => (leave.start && leave.end ? workdaysBetween(leave.start, leave.end) : 0);

/** Annual leave left this year: entitlement minus approved and pending annual leave. */
export function leaveBalance(leaves: Leave[], name: string) {
  const year = String(new Date().getFullYear());
  const used = leaves.filter((l) => l.name === name && l.kind === "Annual leave" && l.status !== "Rejected" && l.start?.startsWith(year)).reduce((sum, l) => sum + leaveDays(l), 0);
  return Math.max(0, ANNUAL_LEAVE_DAYS - used);
}

/** The device location for a check-in, or null if the person declines or it takes too long. */
export function getLocation(): Promise<{ lat: number; lng: number } | null> {
  return new Promise((resolve) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) return resolve(null);
    navigator.geolocation.getCurrentPosition((pos) => resolve({ lat: Math.round(pos.coords.latitude * 1e5) / 1e5, lng: Math.round(pos.coords.longitude * 1e5) / 1e5 }), () => resolve(null), { timeout: 8000, maximumAge: 60000 });
  });
}

/** Replace or add marks (one per person per day). */
export const upsertMarks = (all: FieldMark[], changes: FieldMark[]) => [
  ...all.filter((m) => !changes.some((c) => c.employeeId === m.employeeId && c.date === m.date)),
  ...changes,
];
