import { EXPIRY_NOTICE_DAYS, EXPIRY_WARNING_DAYS } from "./data";
import type { Employee, WorkerDocument } from "./types";
import { localDateKey } from "./utils";

/**
 * Expired: past the date (red). Expiring soon: within 30 days, renew now (amber).
 * Renew soon: within 60 days, the early reminder (yellow). Valid: more than 60 days left.
 */
export type ExpiryStatus = "Expired" | "Expiring soon" | "Renew soon" | "Valid";
/**
 * Where a row comes from: one of the worker's own documents (editable on Employee documents),
 * a date in the employee details (Qiwa contract end, medical insurance expiry), or a dependent's Iqama / insurance.
 */
export type DocumentSource = "document" | "employee" | "dependent";
/** One document together with the worker who holds it. `holder` names the dependent for dependent rows. */
export type DocumentRow = { employee: Employee; doc: WorkerDocument; daysLeft: number; status: ExpiryStatus; source: DocumentSource; holder?: string };

/** Whole days from today until `date` (yyyy-mm-dd); negative once it has passed. */
export function daysUntil(date: string, today = localDateKey(new Date())) {
  const [y1, m1, d1] = today.split("-").map(Number);
  const [y2, m2, d2] = date.split("-").map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000);
}

export function expiryStatus(daysLeft: number): ExpiryStatus {
  return daysLeft < 0 ? "Expired" : daysLeft <= EXPIRY_WARNING_DAYS ? "Expiring soon" : daysLeft <= EXPIRY_NOTICE_DAYS ? "Renew soon" : "Valid";
}

/** CSS tone for tags, cells and banners: danger (expired), warning (30 days), caution (60 days). */
export const expiryTone = (status: ExpiryStatus) => (status === "Expired" ? "danger" : status === "Expiring soon" ? "warning" : status === "Renew soon" ? "caution" : "success");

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

const isDate = (value?: string): value is string => !!value && /^\d{4}-\d{2}-\d{2}$/.test(value);

/** Document types that come from the employee details and dependents (not editable on Employee documents). */
export const linkedDocumentTypes = ["Qiwa contract", "Medical insurance", "Dependent Iqama", "Dependent insurance"];

/** The worker's own documents plus the expiry dates kept in their details and dependents, as rows (unsorted). */
function rowsFor(employee: Employee, today: string): DocumentRow[] {
  const row = (doc: WorkerDocument, source: DocumentSource, holder?: string): DocumentRow => { const daysLeft = daysUntil(doc.expires, today); return { employee, doc, daysLeft, status: expiryStatus(daysLeft), source, holder }; };
  const d = employee.details ?? {};
  return [
    ...(employee.documents ?? []).filter((doc) => isDate(doc.expires)).map((doc) => row(doc, "document")),
    ...(isDate(d.qiwaEnd) ? [row({ id: -1, type: "Qiwa contract", number: employee.id, expires: d.qiwaEnd }, "employee")] : []),
    ...(isDate(d.insuranceExpiry) ? [row({ id: -2, type: "Medical insurance", number: d.insuranceNo || "—", expires: d.insuranceExpiry }, "employee")] : []),
    ...(employee.dependents ?? []).flatMap((dep, i) => [
      ...(isDate(dep.iqamaExpiry) ? [row({ id: -(1000 + i * 2), type: "Dependent Iqama", number: dep.iqamaNo || "—", expires: dep.iqamaExpiry }, "dependent", `${dep.name}${dep.relation ? `, ${dep.relation.toLowerCase()}` : ""}`)] : []),
      ...(isDate(dep.insuranceExpiry) ? [row({ id: -(1001 + i * 2), type: "Dependent insurance", number: dep.insuranceNo || "—", expires: dep.insuranceExpiry }, "dependent", `${dep.name}${dep.relation ? `, ${dep.relation.toLowerCase()}` : ""}`)] : []),
    ]),
  ];
}

/** "Iqama" or "Dependent Iqama (Sara, wife)". */
export const rowLabel = (row: Pick<DocumentRow, "doc" | "holder">) => (row.holder ? `${row.doc.type} (${row.holder})` : row.doc.type);

/** Every document of every non-inactive employee (with Qiwa, insurance and dependents' dates), most urgent first. */
export function documentRows(employees: Employee[]): DocumentRow[] {
  const today = localDateKey(new Date());
  return employees.filter((e) => e.status !== "Inactive").flatMap((employee) => rowsFor(employee, today)).sort((a, b) => a.daysLeft - b.daysLeft);
}

/** One employee's rows that need attention (expired or within 60 days), most urgent first. */
export function documentAlertsFor(employee: Employee): DocumentRow[] {
  return documentRows([{ ...employee, status: "Active" }]).filter((r) => r.status !== "Valid");
}

/** The worker's most urgent expired / expiring document, or null when everything is valid. */
export function documentIssue(employee: Employee): DocumentRow | null {
  return documentAlertsFor(employee)[0] ?? null;
}

/** How many documents are expired or expiring within 60 days (for the menu badge and dashboard). */
export function documentAlertCount(employees: Employee[]) {
  return documentRows(employees).filter((row) => row.status !== "Valid").length;
}

/** Reminder stage of a row: a new notice is sent each time a document enters the 60-day, 30-day or expired stage. */
export const reminderStage = (status: ExpiryStatus) => (status === "Expired" ? "expired" : status === "Expiring soon" ? "30" : status === "Renew soon" ? "60" : null);
