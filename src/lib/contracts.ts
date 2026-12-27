import type { ContractAttendance, ContractAttendanceStatus, ContractPayment, ContractWorker, WageBasis } from "./types";
import { localDateKey } from "./utils";

/**
 * Contract workers (R, 2026-12-08): temporary site workers that a manager adds. They are paid a per-day rate on a
 * daily, weekly or monthly basis, with no overtime. Each payment needs the manager's approval, then Admin's.
 */
export const wageBases: WageBasis[] = ["Daily", "Weekly", "Monthly"];
export const contractNationalities = ["Indian", "Pakistani", "Bangladeshi", "Nepali", "Filipino", "Egyptian", "Sudanese", "Yemeni", "Sri Lankan", "Saudi", "Other"];

const day = (offset: number) => { const d = new Date(); d.setDate(d.getDate() + offset); return localDateKey(d); };

/** The pay period a new payment starts with: today, the last 7 days, or this month so far. */
export function defaultPeriod(basis: WageBasis): { from: string; to: string } {
  const today = new Date();
  if (basis === "Daily") return { from: localDateKey(today), to: localDateKey(today) };
  if (basis === "Weekly") return { from: day(-6), to: localDateKey(today) };
  return { from: localDateKey(new Date(today.getFullYear(), today.getMonth(), 1)), to: localDateKey(today) };
}

/** Calendar days from one date to another, both included (the manager can lower it for days off). */
export function daysBetween(from: string, to: string) {
  if (!from || !to) return 0;
  const ms = new Date(`${to}T00:00:00`).getTime() - new Date(`${from}T00:00:00`).getTime();
  return ms < 0 ? 0 : Math.round(ms / 86400000) + 1;
}

export const nextContractId = (workers: ContractWorker[]) => `CW-${String(workers.reduce((max, w) => Math.max(max, Number(w.id.replace(/\D/g, "")) || 0), 300) + 1)}`;

export const attendanceStatuses: ContractAttendanceStatus[] = ["Present", "Half day", "Absent"];
const dayValue: Record<ContractAttendanceStatus, number> = { Present: 1, "Half day": 0.5, Absent: 0 };

/** Days to pay from the attendance sheet: Present counts 1, Half day 0.5, Absent 0. No overtime. */
export function daysWorked(attendance: ContractAttendance[], workerId: string, from: string, to: string) {
  return attendance.filter((a) => a.workerId === workerId && a.date >= from && a.date <= to).reduce((sum, a) => sum + dayValue[a.status], 0);
}
export const daysLabel = (n: number) => `${Number.isInteger(n) ? n : n.toFixed(1)} ${n === 1 ? "day" : "days"}`;
