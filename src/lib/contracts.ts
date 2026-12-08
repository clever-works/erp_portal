import type { ContractAttendance, ContractAttendanceStatus, ContractPayment, ContractWorker, WageBasis } from "./types";
import { DEMO_MANAGER_ID } from "./data";
import { isWorkday } from "./attendance";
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

export const seedContractWorkers: ContractWorker[] = [
  { id: "CW-301", name: "Ramesh Kumar", mobile: "+966 55 310 4421", iqamaId: "2491 337 802", nationality: "Indian", wageBasis: "Daily", dayRate: 150, projectId: "PRJ-201", managerId: DEMO_MANAGER_ID, addedBy: "CleversManager", addedOn: day(-20), status: "Active" },
  { id: "CW-302", name: "Abdul Karim", mobile: "+966 56 882 1093", iqamaId: "2510 448 019", nationality: "Bangladeshi", wageBasis: "Weekly", dayRate: 130, projectId: "PRJ-202", managerId: DEMO_MANAGER_ID, addedBy: "CleversManager", addedOn: day(-14), status: "Active" },
  { id: "CW-303", name: "Joel Santos", mobile: "+966 54 207 5530", iqamaId: "2477 105 664", nationality: "Filipino", wageBasis: "Monthly", dayRate: 170, projectId: "PRJ-201", managerId: DEMO_MANAGER_ID, addedBy: "CleversManager", addedOn: day(-40), status: "Active" },
];

export const seedContractPayments: ContractPayment[] = [
  { id: 9001, workerId: "CW-302", from: day(-13), to: day(-7), days: 6, amount: 780, requestedBy: "CleversManager", requestedOn: day(-6), status: "Pending", managerReview: { managerId: DEMO_MANAGER_ID, status: "Approved", by: "CleversManager", on: day(-6) } },
  { id: 9002, workerId: "CW-301", from: day(-1), to: day(-1), days: 1, amount: 150, requestedBy: "CleversManager", requestedOn: day(-1), status: "Pending", managerReview: { managerId: DEMO_MANAGER_ID, status: "Pending" } },
  { id: 9003, workerId: "CW-303", from: day(-40), to: day(-11), days: 26, amount: 4420, requestedBy: "CleversManager", requestedOn: day(-10), status: "Approved", managerReview: { managerId: DEMO_MANAGER_ID, status: "Approved", by: "CleversManager", on: day(-10) }, decidedBy: "CleversAdmin", decidedOn: day(-9) },
];

export const attendanceStatuses: ContractAttendanceStatus[] = ["Present", "Half day", "Absent"];
const dayValue: Record<ContractAttendanceStatus, number> = { Present: 1, "Half day": 0.5, Absent: 0 };

/** Days to pay from the attendance sheet: Present counts 1, Half day 0.5, Absent 0. No overtime. */
export function daysWorked(attendance: ContractAttendance[], workerId: string, from: string, to: string) {
  return attendance.filter((a) => a.workerId === workerId && a.date >= from && a.date <= to).reduce((sum, a) => sum + dayValue[a.status], 0);
}
export const daysLabel = (n: number) => `${Number.isInteger(n) ? n : n.toFixed(1)} ${n === 1 ? "day" : "days"}`;

/** Two weeks of marked days for the sample workers, so the sheet and payments have something to show. */
export const seedContractAttendance: ContractAttendance[] = seedContractWorkers.flatMap((w, wi) => Array.from({ length: 14 }, (_, i): ContractAttendance | null => {
  const d = new Date(); d.setDate(d.getDate() - (i + 1));
  if (!isWorkday(d)) return null;
  const status: ContractAttendanceStatus = (i + wi) % 9 === 4 ? "Absent" : (i + wi) % 7 === 3 ? "Half day" : "Present";
  return { date: localDateKey(d), workerId: w.id, status, projectId: w.projectId, markedBy: "CleversManager" };
}).filter((a): a is ContractAttendance => a !== null));
