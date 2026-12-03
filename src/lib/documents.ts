import { EXPIRY_WARNING_DAYS } from "./data";
import type { Employee, WorkerDocument } from "./types";
import { localDateKey } from "./utils";

export type ExpiryStatus = "Expired" | "Expiring soon" | "Valid";
/** One document together with the worker who holds it. */
export type DocumentRow = { employee: Employee; doc: WorkerDocument; daysLeft: number; status: ExpiryStatus };

/** Whole days from today until `date` (yyyy-mm-dd); negative once it has passed. */
export function daysUntil(date: string, today = localDateKey(new Date())) {
  const [y1, m1, d1] = today.split("-").map(Number);
  const [y2, m2, d2] = date.split("-").map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000);
}

export function expiryStatus(daysLeft: number): ExpiryStatus {
  return daysLeft < 0 ? "Expired" : daysLeft <= EXPIRY_WARNING_DAYS ? "Expiring soon" : "Valid";
}

/** "Expired 6 days ago", "Expires today", "12 days left". */
export function daysLeftLabel(daysLeft: number) {
  if (daysLeft < 0) return `Expired ${-daysLeft} day${daysLeft === -1 ? "" : "s"} ago`;
  if (daysLeft === 0) return "Expires today";
  return `${daysLeft} day${daysLeft === 1 ? "" : "s"} left`;
}

export function formatDate(date: string) {
  if (!date) return "—";
  const [y, m, d] = date.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

/** Every document of every non-inactive employee, most urgent first. */
export function documentRows(employees: Employee[]): DocumentRow[] {
  const today = localDateKey(new Date());
  return employees.filter((e) => e.status !== "Inactive")
    .flatMap((employee) => (employee.documents ?? []).map((doc) => { const daysLeft = daysUntil(doc.expires, today); return { employee, doc, daysLeft, status: expiryStatus(daysLeft) }; }))
    .sort((a, b) => a.daysLeft - b.daysLeft);
}

/** The worker's most urgent expired / expiring document, or null when everything is valid. */
export function documentIssue(employee: Employee): DocumentRow | null {
  const rows = documentRows([{ ...employee, status: "Active" }]);
  return rows[0] && rows[0].status !== "Valid" ? rows[0] : null;
}

/** How many documents are expired or expiring soon (for the menu badge and dashboard). */
export function documentAlertCount(employees: Employee[]) {
  return documentRows(employees).filter((row) => row.status !== "Valid").length;
}
