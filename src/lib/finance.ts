import type { Employee, ExpenseClaim, Material, OvertimeApproval, PayrollEntry, PayrollRecords } from "./types";
import { paydayOf } from "./payday";
import { breakdown } from "./payroll";
import { localDateKey } from "./utils";

export { paydayOf };

/* ---------- months ---------- */

export const monthKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
export const monthLabel = (month: string) => { const [y, m] = month.split("-").map(Number); return new Date(y, m - 1, 1).toLocaleDateString("en-US", { month: "long", year: "numeric" }); };
export const monthRange = (month: string) => { const [y, m] = month.split("-").map(Number); return { start: new Date(y, m - 1, 1), end: new Date(y, m, 0) }; };
/** The salary an approved claim is paid with: this month's, or next month's once this payday has passed. */
export function payMonthFor(today = new Date()) {
  return localDateKey(today) <= paydayOf(monthKey(today)) ? monthKey(today) : monthKey(new Date(today.getFullYear(), today.getMonth() + 1, 1));
}

/** Months shown on Payroll and Finance, newest first: the next payroll month back to the first one with payroll saved (at most 12). */
export function payrollMonths(records: PayrollRecords, today = new Date()) {
  const first = payMonthFor(today); const [y, m] = first.split("-").map(Number);
  const oldest = Object.keys(records).sort()[0] ?? first;
  return Array.from({ length: 12 }, (_, i) => monthKey(new Date(y, m - 1 - i, 1))).filter((month) => month === first || month >= oldest);
}

/* ---------- payroll ---------- */

/** The saved entry. A month with nothing saved is still pending: it is never assumed to be paid. */
export const payrollEntry = (records: PayrollRecords, month: string, employeeId: string): PayrollEntry => records[month]?.[employeeId] ?? { status: "Pending" };

/** Claim status as people see it: an approved claim becomes Paid once the salary it rides on is paid. */
export function claimStatus(claim: ExpenseClaim, records: PayrollRecords) {
  if (claim.status === "Approved" && claim.payMonth && payrollEntry(records, claim.payMonth, claim.employeeId).status === "Paid") return "Paid";
  return claim.status;
}

export type PayrollLine = { employee: Employee; gross: number; deductions: number; overtime: number; claims: number; net: number; entry: PayrollEntry };

/** Overtime paid with one month's salary: only what Admin has approved. */
export const overtimePaidIn = (approvals: OvertimeApproval[], month: string, employeeId: string) =>
  approvals.filter((a) => a.employeeId === employeeId && a.status === "Approved" && a.payMonth === month).reduce((sum, a) => sum + (a.amount ?? 0), 0);

/**
 * One line per employee for a month: package, GOSI, approved overtime and expense claims, net pay and status.
 * People are left out of the months before they joined, so a new joiner never shows as unpaid in old months.
 * Overtime counts once the manager and Admin have approved it for the month (R, 2026-12-27).
 */
export function payrollLines(employees: Employee[], claims: ExpenseClaim[], records: PayrollRecords, month: string, approvals: OvertimeApproval[]): PayrollLine[] {
  const joined = (e: Employee) => !e.details?.hireDate || e.details.hireDate.slice(0, 7) <= month || !!records[month]?.[e.id];
  return employees.filter((e) => e.status !== "Inactive" && joined(e)).map((employee) => {
    const b = breakdown(employee.salary);
    const claimTotal = claims.filter((c) => c.employeeId === employee.id && c.status === "Approved" && c.payMonth === month).reduce((sum, c) => sum + c.amount, 0);
    const overtime = overtimePaidIn(approvals, month, employee.id);
    return { employee, gross: b.gross, deductions: b.totalDeductions, overtime, claims: claimTotal, net: Math.round((b.gross - b.totalDeductions + overtime + claimTotal) * 100) / 100, entry: payrollEntry(records, month, employee.id) };
  });
}

/** Timesheet approvals are saved per person per month. */
export const timesheetKey = (month: string, employeeId: string) => `${month}|${employeeId}`;

/* ---------- materials ---------- */

export const materialCategories = ["Lift spare parts", "Plumbing", "Electrical", "HVAC", "Civil & finishing", "Consumables"];
export const materialStatus = (m: Material) => (m.inStore <= 0 ? "Out of stock" : m.inStore <= m.minLevel ? "Low stock" : "In stock");

/** Value of materials sent to each site in a month (issued minus returned, at unit cost). */
export function materialCostBySite(materials: Material[], month: string) {
  const cost = new Map<string, number>();
  for (const m of materials) for (const mv of m.movements) {
    if (!mv.projectId || !mv.date.startsWith(month) || mv.kind === "Received") continue;
    cost.set(mv.projectId, (cost.get(mv.projectId) ?? 0) + (mv.kind === "Issued" ? 1 : -1) * mv.qty * m.unitCost);
  }
  return cost;
}

export const expenseCategories = ["Fuel", "Transport", "Parts", "Materials", "Food & water", "Other"];
