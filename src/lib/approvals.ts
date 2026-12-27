import type { AccountType, Employee, ManagerReview } from "./types";

/**
 * Two-step approval (R, 2026-12-08): leave, letter requests and expense claims from someone with a manager
 * go to that manager first. Only after the manager approves do they reach Admin / HR for the final decision.
 * The overall `status` stays "Pending" until the final decision; `managerReview` holds the first step.
 */
type Reviewed = { status: string; managerReview?: ManagerReview };

/** Waiting for the manager (Admin / HR can't decide it yet). */
export const awaitingManager = (item: Reviewed) => item.status === "Pending" && item.managerReview?.status === "Pending";
/** Waiting for Admin / HR: pending, with no manager step left. */
export const awaitingAdmin = (item: Reviewed) => item.status === "Pending" && !awaitingManager(item);

/** The status to show: a pending request says where it is ("With manager" / "Manager approved"). */
export function approvalLabel(item: Reviewed, status = item.status) {
  if (status !== "Pending") return status;
  if (awaitingManager(item)) return "With manager";
  return item.managerReview?.status === "Approved" ? "Manager approved" : "Pending";
}

/** The manager who approves this person's requests (never themselves). */
export function managerOf(employees: Employee[], employeeId?: string) {
  const person = employees.find((e) => e.id === employeeId);
  if (!person?.managerId || person.managerId === person.id) return undefined;
  return employees.find((e) => e.id === person.managerId && e.status !== "Inactive");
}

/**
 * The first step for a new request, or undefined when the person has no manager (it goes straight to Admin).
 * Site workers can't read their manager's record in the database, so the manager set on their own record is enough.
 */
export function newReview(employees: Employee[], employeeId?: string): ManagerReview | undefined {
  const managerId = employees.find((e) => e.id === employeeId)?.managerId;
  if (!managerId || managerId === employeeId || employees.find((e) => e.id === managerId)?.status === "Inactive") return undefined;
  return { managerId, status: "Pending" };
}

/** Short line for Admin / HR and the employee: who approved or rejected it at the manager step. */
export function reviewNote(review?: ManagerReview) {
  if (!review || review.status === "Pending") return "";
  return `${review.status === "Approved" ? "Approved" : "Rejected"} by ${review.by ?? "manager"}${review.note ? `: ${review.note}` : ""}`;
}

/**
 * Admin, Manager or Site worker: what Admin picked when adding the person. Older records have no choice saved:
 * site staff are Site workers, and office staff have no portal type.
 */
export const accountTypeOf = (e: Employee): AccountType | "Office staff" => e.accountType ?? (e.workMode === "Site" ? "Site worker" : "Office staff");
export const isManager = (e: Employee) => accountTypeOf(e) === "Manager";

/** Admins a manager can report to (R, 2026-12-08: a Manager reports to any one Admin): everyone whose record has the user type Admin. */
export const adminAccounts = (employees: Employee[]) => employees.filter((e) => e.accountType === "Admin" && e.status !== "Inactive");
/** The Admin this manager reports to: the one chosen on their record, or the first Admin. Undefined when there is no Admin record to read. */
export function adminFor(e: Employee, employees: Employee[]): Employee | undefined {
  if (accountTypeOf(e) !== "Manager") return undefined;
  const admins = adminAccounts(employees);
  return admins.find((a) => a.id === e.reportsToAdmin) ?? admins[0];
}
