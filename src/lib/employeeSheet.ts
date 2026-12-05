import type { Dependent, Employee, EmployeeDetails } from "./types";
import { breakdown, grossOf } from "./payroll";
import { formatDate } from "./documents";

/**
 * The client's "Employee Detail" sheet: every column, in the sheet's order and with its headings.
 * The Employees table, the CSV export and the profile all read from this list.
 */
export type DetailKey = keyof EmployeeDetails;
export type SheetColumn = { header: string; value: (e: Employee, index: number) => string; kind?: "date" | "money"; /** Salary or bank detail: hidden from HR. */ pay?: true };

const doc = (e: Employee, type: string) => (e.documents ?? []).find((d) => d.type === type);
const detail = (key: DetailKey) => (e: Employee) => e.details?.[key] ?? "";
const date = (key: DetailKey) => (e: Employee) => e.details?.[key] ?? "";
const money = (n: number) => n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const sheetColumns: SheetColumn[] = [
  { header: "S.No", value: (_, i) => String(i + 1) },
  { header: "Employee ID", value: (e) => e.id },
  { header: "Employee Name", value: (e) => e.name },
  { header: "Position", value: (e) => e.role },
  { header: "Work Mode", value: (e) => e.workMode },
  { header: "Father's Name", value: detail("fatherName") },
  { header: "Nationality", value: detail("nationality") },
  { header: "Iqama No", value: (e) => doc(e, "Iqama")?.number ?? "" },
  { header: "Iqama Expiry Date", value: (e) => doc(e, "Iqama")?.expires ?? "", kind: "date" },
  { header: "Passport No", value: (e) => doc(e, "Passport")?.number ?? "" },
  { header: "Passport Expiry Date", value: (e) => doc(e, "Passport")?.expires ?? "", kind: "date" },
  { header: "Date of Birth", value: date("dob"), kind: "date" },
  { header: "Gender", value: detail("gender") },
  { header: "Marital Status", value: detail("maritalStatus") },
  { header: "Education", value: detail("education") },
  { header: "Mobile no", value: (e) => e.phone },
  { header: "Home address", value: detail("homeAddress") },
  { header: "GOSI Start date", value: date("gosiStart"), kind: "date" },
  { header: "Qiwa Start date", value: date("qiwaStart"), kind: "date" },
  { header: "Qiwa End date", value: date("qiwaEnd"), kind: "date" },
  { header: "Visa Type", value: detail("visaType") },
  { header: "Division", value: (e) => e.department },
  { header: "Manager", value: detail("manager") },
  { header: "Work Location", value: detail("workLocation") },
  { header: "Sponsor", value: detail("sponsor") },
  { header: "Profession", value: detail("profession") },
  { header: "Hire Date", value: date("hireDate"), kind: "date" },
  { header: "Last Working Date", value: date("lastWorkingDate"), kind: "date" },
  { header: "Insurance Company", value: (e) => e.insurance.provider },
  { header: "Insurance No", value: detail("insuranceNo") },
  { header: "Insurance Class", value: detail("insuranceClass") },
  { header: "Insurance Start Date", value: date("insuranceStart"), kind: "date" },
  { header: "Insurance Expiry Date", value: date("insuranceExpiry"), kind: "date" },
  { header: "Gross Salary (SAR)", value: (e) => money(grossOf(e.salary)), kind: "money", pay: true },
  { header: "Basic (SAR)", value: (e) => money(e.salary.basic), kind: "money", pay: true },
  { header: "Housing (SAR)", value: (e) => money(e.salary.housing), kind: "money", pay: true },
  { header: "Transport (SAR)", value: (e) => money(e.salary.transport), kind: "money", pay: true },
  { header: "Deductions (SAR)", value: (e) => money(breakdown(e.salary).totalDeductions), kind: "money", pay: true },
  { header: "End of services Included YES/NO", value: detail("endOfService"), pay: true },
  { header: "Salary account Bank Name", value: detail("bankName"), pay: true },
  { header: "BANK IBAN", value: detail("iban"), pay: true },
  { header: "Cost Center", value: detail("costCenter") },
];

/** The sheet's columns, without salary and bank ones when `showPay` is off (HR portal). */
export const sheetColumnsFor = (showPay = true) => (showPay ? sheetColumns : sheetColumns.filter((c) => !c.pay));

/** A cell as shown on screen: dates as "Jan 5, 2027", empty as a dash. */
export function displayCell(column: SheetColumn, raw: string) {
  if (!raw) return "—";
  return column.kind === "date" ? formatDate(raw) : raw;
}

/** The "Dependents" sheet headings (CSV), one row per dependent. */
export const dependentHeaders = ["S.No", "Employee ID", "Resource name", "Dependents Spouse / Children / Parents", "Name", "Relation", "Gender", "Iqama No", "Iqama Expiry Date", "Date of Birth", "Insurance Company", "Insurance No", "Insurance Class", "Insurance Start Date", "Insurance Expiry Date"];
export const dependentRow = (e: Employee, d: Dependent, i: number) =>
  [String(i + 1), e.id, e.name, d.category, d.name, d.relation, d.gender, d.iqamaNo, d.iqamaExpiry, d.dob, d.insuranceCompany, d.insuranceNo, d.insuranceClass, d.insuranceStart, d.insuranceExpiry];

/** Choices used in the form. */
export const genders = ["Male", "Female"];
export const maritalStatuses = ["Single", "Married", "Divorced", "Widowed"];
export const visaTypes = ["Work visa", "Transfer", "Family visit", "Business visit", "Saudi national"];
export const insuranceClasses = ["VIP", "A", "B", "C"];
export const dependentCategories = ["Spouse", "Children", "Parents"];
export const relationsFor: Record<string, string[]> = { Spouse: ["Wife", "Husband"], Children: ["Son", "Daughter"], Parents: ["Father", "Mother"] };
/** Dependent fields that hold dates (shown as "Jan 5, 2027"). */
export const dependentDateCols = new Set(["Iqama Expiry Date", "Date of Birth", "Insurance Start Date", "Insurance Expiry Date"]);
export const banks = ["Al Rajhi Bank", "Saudi National Bank (SNB)", "Riyad Bank", "SABB", "Alinma Bank", "Bank Albilad", "Arab National Bank", "Banque Saudi Fransi"];
