import type { CrewAssignment, Employee, ExpenseClaim, Material, PayrollEntry, PayrollRecords, Project, StoredFile } from "./types";
import { company } from "./data";
import { breakdown } from "./payroll";
import { timesheetRows } from "./site";
import { localDateKey } from "./utils";

/* ---------- months ---------- */

export const monthKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
export const monthLabel = (month: string) => { const [y, m] = month.split("-").map(Number); return new Date(y, m - 1, 1).toLocaleDateString("en-US", { month: "long", year: "numeric" }); };
export const monthRange = (month: string) => { const [y, m] = month.split("-").map(Number); return { start: new Date(y, m - 1, 1), end: new Date(y, m, 0) }; };
export const paydayOf = (month: string) => { const [y, m] = month.split("-").map(Number); return localDateKey(new Date(y, m - 1, company.payday)); };

/** The salary an approved claim is paid with: this month's, or next month's once this payday has passed. */
export function payMonthFor(today = new Date()) {
  return today.getDate() <= company.payday ? monthKey(today) : monthKey(new Date(today.getFullYear(), today.getMonth() + 1, 1));
}

/** Months shown on Payroll and Finance, newest first: next payroll month, then the five before it. */
export function payrollMonths(today = new Date()) {
  const first = payMonthFor(today); const [y, m] = first.split("-").map(Number);
  return Array.from({ length: 6 }, (_, i) => monthKey(new Date(y, m - 1 - i, 1)));
}

/* ---------- payroll ---------- */

/** Saved entry, or the default: months whose payday has passed count as paid on payday, the rest are pending. */
export function payrollEntry(records: PayrollRecords, month: string, employeeId: string, today = new Date()): PayrollEntry {
  const saved = records[month]?.[employeeId];
  if (saved) return saved;
  const payday = paydayOf(month);
  return payday < localDateKey(today) ? { status: "Paid", approvedOn: payday, paidOn: payday } : { status: "Pending" };
}

/** Claim status as people see it: an approved claim becomes Paid once the salary it rides on is paid. */
export function claimStatus(claim: ExpenseClaim, records: PayrollRecords) {
  if (claim.status === "Approved" && claim.payMonth && payrollEntry(records, claim.payMonth, claim.employeeId).status === "Paid") return "Paid";
  return claim.status;
}

export type PayrollLine = { employee: Employee; gross: number; deductions: number; overtime: number; claims: number; net: number; entry: PayrollEntry; timesheetApproved: boolean; siteHours: boolean };

/** One line per employee for a month: package, GOSI, overtime from approved timesheets, approved expense claims, net pay and status. */
export function payrollLines(employees: Employee[], projects: Project[], crew: CrewAssignment[], claims: ExpenseClaim[], records: PayrollRecords, approvals: Record<string, string>, month: string): PayrollLine[] {
  const { start, end } = monthRange(month);
  const sheet = timesheetRows(employees, projects, crew, start, end);
  return employees.filter((e) => e.status !== "Inactive").map((employee) => {
    const b = breakdown(employee.salary);
    const lines = sheet.filter((r) => r.employee.id === employee.id);
    const timesheetApproved = !!approvals[timesheetKey(month, employee.id)];
    const overtime = timesheetApproved ? Math.round(lines.reduce((sum, r) => sum + r.overtimePay, 0) * 100) / 100 : 0;
    const claimTotal = claims.filter((c) => c.employeeId === employee.id && c.status === "Approved" && c.payMonth === month).reduce((sum, c) => sum + c.amount, 0);
    return { employee, gross: b.gross, deductions: b.totalDeductions, overtime, claims: claimTotal, net: Math.round((b.gross - b.totalDeductions + overtime + claimTotal) * 100) / 100, entry: payrollEntry(records, month, employee.id), timesheetApproved, siteHours: lines.length > 0 };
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

/* ---------- demo data ---------- */

const day = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return localDateKey(d); };
const prevMonth = () => { const d = new Date(); return monthKey(new Date(d.getFullYear(), d.getMonth() - 1, 1)); };

/** A simple picture of a shop bill so the demo claims have something to open. */
function sampleBill(shop: string, item: string, amount: number): StoredFile {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="420" viewBox="0 0 320 420"><rect width="320" height="420" fill="#fffdf6"/><text x="160" y="48" font-family="monospace" font-size="18" text-anchor="middle" font-weight="bold">${shop}</text><text x="160" y="72" font-family="monospace" font-size="12" text-anchor="middle">VAT No. 300 112 554 900003</text><line x1="20" y1="92" x2="300" y2="92" stroke="#999" stroke-dasharray="4 4"/><text x="24" y="124" font-family="monospace" font-size="14">${item}</text><text x="296" y="124" font-family="monospace" font-size="14" text-anchor="end">${amount.toFixed(2)}</text><line x1="20" y1="300" x2="300" y2="300" stroke="#999" stroke-dasharray="4 4"/><text x="24" y="332" font-family="monospace" font-size="16" font-weight="bold">TOTAL SAR</text><text x="296" y="332" font-family="monospace" font-size="16" font-weight="bold" text-anchor="end">${amount.toFixed(2)}</text><text x="160" y="390" font-family="monospace" font-size="12" text-anchor="middle">Thank you</text></svg>`;
  return { name: `${shop.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-bill.svg`, type: "image/svg+xml", dataUrl: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}` };
}

export const expenseCategories = ["Fuel", "Transport", "Parts", "Materials", "Food & water", "Other"];

export function seedClaims(): ExpenseClaim[] {
  const now = new Date().toISOString();
  return [
    { id: 6001, employeeId: "EMP-1061", projectId: "PRJ-201", date: day(-1), category: "Fuel", amount: 150, description: "Fuel for the site pickup", receipt: sampleBill("ALDREES PETROL", "Fuel 91 - 64.4 L", 150), status: "Pending", submittedAt: now },
    { id: 6002, employeeId: "EMP-1060", projectId: "PRJ-202", date: day(-2), category: "Parts", amount: 420, description: "Door roller kit from a local supplier (urgent repair)", receipt: sampleBill("AL MAJED LIFT PARTS", "Door roller kit x2", 420), status: "Pending", submittedAt: now },
    { id: 6003, employeeId: "EMP-1062", projectId: "PRJ-202", date: day(-6), category: "Materials", amount: 85.5, description: "PPR fittings for the pump room", receipt: sampleBill("SACO HARDWARE", "PPR elbow 25mm x15", 85.5), status: "Approved", submittedAt: now, decidedOn: day(-5), payMonth: payMonthFor() },
    { id: 6004, employeeId: "EMP-1065", projectId: "PRJ-203", date: day(-20), category: "Transport", amount: 60, description: "Taxi to Al Hamra Mall (van in service)", receipt: sampleBill("CAREEM", "Trip Al Safa - Al Hamra", 60), status: "Approved", submittedAt: now, decidedOn: day(-19), payMonth: prevMonth() },
    { id: 6005, employeeId: "EMP-1063", projectId: "PRJ-202", date: day(-9), category: "Other", amount: 240, description: "Cable cutter", receipt: sampleBill("SACO HARDWARE", "Cable cutter 24in", 240), status: "Rejected", submittedAt: now, decidedOn: day(-8), note: "Tools are issued from the store. Please ask the office." },
    { id: 6006, employeeId: "EMP-1064", projectId: "PRJ-201", date: day(-25), category: "Food & water", amount: 45, description: "Water and ice for the crew", receipt: sampleBill("PANDA", "Water 330ml x48, ice", 45), status: "Approved", submittedAt: now, decidedOn: day(-24), payMonth: prevMonth() },
  ];
}

let mid = 1;
const mv = (kind: "Received" | "Issued" | "Returned", n: number, qty: number, projectId?: string, note?: string) => ({ id: mid++, kind, date: day(n), qty, projectId, note, by: "Kamar" });
const mat = (id: string, name: string, category: string, unit: string, inStore: number, minLevel: number, unitCost: number, movements: Material["movements"] = []): Material => ({ id, name, category, unit, inStore, minLevel, unitCost, movements });

export function seedMaterials(): Material[] {
  return [
    mat("MT-001", "Landing door roller set", "Lift spare parts", "set", 14, 6, 210, [mv("Received", -40, 20), mv("Issued", -12, 4, "PRJ-202"), mv("Issued", -3, 2, "PRJ-203")]),
    mat("MT-002", "Landing door lock", "Lift spare parts", "pcs", 3, 4, 380, [mv("Issued", -8, 2, "PRJ-201")]),
    mat("MT-003", "Steel wire rope 10 mm", "Lift spare parts", "m", 260, 100, 18, [mv("Received", -50, 400), mv("Issued", -30, 140, "PRJ-201")]),
    mat("MT-004", "Push button (car panel)", "Lift spare parts", "pcs", 22, 10, 45, [mv("Issued", -5, 6, "PRJ-202")]),
    mat("MT-005", "PPR pipe 25 mm (4 m)", "Plumbing", "length", 48, 20, 22, [mv("Received", -25, 60), mv("Issued", -10, 12, "PRJ-202")]),
    mat("MT-006", "PVC pipe 110 mm (6 m)", "Plumbing", "length", 9, 10, 64, [mv("Issued", -14, 6, "PRJ-201")]),
    mat("MT-007", "PPR elbow 25 mm", "Plumbing", "pcs", 140, 50, 2.5, [mv("Issued", -10, 60, "PRJ-202")]),
    mat("MT-008", "Gate valve 1\"", "Plumbing", "pcs", 0, 5, 75, [mv("Issued", -6, 8, "PRJ-202")]),
    mat("MT-009", "Copper cable 2.5 mm² (100 m)", "Electrical", "roll", 11, 5, 260, [mv("Issued", -4, 3, "PRJ-202")]),
    mat("MT-010", "Copper cable 4 mm² (100 m)", "Electrical", "roll", 4, 4, 395, [mv("Issued", -9, 2, "PRJ-201")]),
    mat("MT-011", "MCB 32 A", "Electrical", "pcs", 36, 15, 28),
    mat("MT-012", "R410A refrigerant gas (11.3 kg)", "HVAC", "cylinder", 6, 3, 340, [mv("Issued", -2, 2, "PRJ-203")]),
    mat("MT-013", "Copper pipe 3/8\" (15 m)", "HVAC", "roll", 8, 4, 290, [mv("Issued", -16, 2, "PRJ-203")]),
    mat("MT-014", "Cement 50 kg", "Civil & finishing", "bag", 120, 60, 17, [mv("Received", -7, 200), mv("Issued", -6, 80, "PRJ-201"), mv("Returned", -1, 10, "PRJ-201", "Left over after the pit floor")]),
    mat("MT-015", "Wall paint, white (18 L)", "Civil & finishing", "drum", 2, 5, 185, [mv("Issued", -11, 4, "PRJ-201")]),
    mat("MT-016", "Tile adhesive 20 kg", "Civil & finishing", "bag", 30, 15, 24),
    mat("MT-017", "Cable ties (pack of 100)", "Consumables", "pack", 25, 10, 9, [mv("Issued", -3, 5, "PRJ-201")]),
  ];
}
