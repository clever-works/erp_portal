import type { AccountType, DemoUser, Employee, ManagerReview } from "./types";
import { DEMO_MANAGER_ID, NEW_USER_PASSWORD, demoUsers } from "./data";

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

/** The first step for a new request, or undefined when the person has no manager (it goes straight to Admin). */
export function newReview(employees: Employee[], employeeId?: string): ManagerReview | undefined {
  const manager = managerOf(employees, employeeId);
  return manager ? { managerId: manager.id, status: "Pending" } : undefined;
}

/** Short line for Admin / HR and the employee: who approved or rejected it at the manager step. */
export function reviewNote(review?: ManagerReview) {
  if (!review || review.status === "Pending") return "";
  return `${review.status === "Approved" ? "Approved" : "Rejected"} by ${review.by ?? "manager"}${review.note ? `: ${review.note}` : ""}`;
}

/**
 * Manager or Site worker: what Admin picked when adding the person. Older records have no choice saved:
 * the demo manager is a Manager, site staff are Site workers, and office staff added before this have no portal type.
 */
export function accountTypeOf(e: Employee): AccountType | "Office staff" {
  if (e.accountType) return e.accountType;
  if (demoUsers.some((u) => u.role === "admin" && u.employeeId === e.id)) return "Admin";
  if (e.id === DEMO_MANAGER_ID) return "Manager";
  return e.workMode === "Site" ? "Site worker" : "Office staff";
}
export const isManager = (e: Employee) => accountTypeOf(e) === "Manager";

/**
 * Sign-in for people Admin added with a user type: their work email and the first password NEW_USER_PASSWORD.
 * Admins open the Admin portal, Managers the Manager portal, site workers the site worker portal.
 */
export function accountFor(employees: Employee[], email: string, password?: string): DemoUser | null {
  const e = employees.find((person) => person.email.toLowerCase() === email.trim().toLowerCase() && person.accountType && person.status !== "Inactive");
  if (!e?.accountType || (password !== undefined && password !== NEW_USER_PASSWORD)) return null;
  return { email: e.email, password: NEW_USER_PASSWORD, name: e.name, role: e.accountType === "Admin" ? "admin" : e.accountType === "Manager" ? "manager" : "worker", department: e.department, jobTitle: e.role, initials: e.initials, employeeId: e.id };
}

/**
 * Admin accounts a manager can report to (R, 2026-12-08: a Manager reports to any one Admin):
 * the built-in Admin plus everyone Admin added with the user type Admin.
 */
export function adminAccounts(employees: Employee[] = []): DemoUser[] {
  const builtIn = demoUsers.filter((u) => u.role === "admin");
  const added = employees
    .filter((e) => e.accountType === "Admin" && e.status !== "Inactive" && !builtIn.some((u) => u.employeeId === e.id))
    .map((e) => accountFor(employees, e.email))
    .filter((u): u is DemoUser => !!u);
  return [...builtIn, ...added];
}
/** The Admin this manager reports to: the one chosen on their record, or the first Admin. */
export function adminFor(e: Employee, employees: Employee[] = []): DemoUser | undefined {
  if (accountTypeOf(e) !== "Manager") return undefined;
  const admins = adminAccounts(employees);
  return admins.find((a) => a.employeeId === e.reportsToAdmin) ?? admins[0];
}
