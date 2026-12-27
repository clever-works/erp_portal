import { paydayDate, paydayNumber } from "./payday";
import type { PayrollRecords, SalaryPackage } from "./types";
import { localDateKey } from "./utils";

/** Employee share of GOSI for Saudi nationals (annuities + SANED), charged on basic + housing. */
export const GOSI_RATE = 0.0975;

export type PayLine = { label: string; amount: number };
export type SalaryBreakdown = { earnings: PayLine[]; deductions: PayLine[]; gross: number; totalDeductions: number; net: number };

export function formatSAR(amount: number) {
  return `SAR ${amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function grossOf(salary: SalaryPackage) { return salary.basic + salary.housing + salary.transport + salary.other; }

/** Splits a monthly package into earnings, deductions and net pay. `overtime`: approved overtime paid with that month. */
export function breakdown(salary: SalaryPackage, overtime = 0): SalaryBreakdown {
  const earnings: PayLine[] = [
    { label: "Basic salary", amount: salary.basic },
    { label: "Housing allowance", amount: salary.housing },
    { label: "Transport allowance", amount: salary.transport },
    { label: "Other allowances", amount: salary.other },
    ...(overtime > 0 ? [{ label: "Overtime", amount: overtime }] : []),
  ];
  const gosi = Math.round((salary.basic + salary.housing) * GOSI_RATE * 100) / 100;
  const deductions: PayLine[] = [{ label: "GOSI (9.75%)", amount: gosi }];
  const gross = grossOf(salary) + overtime;
  const totalDeductions = deductions.reduce((sum, line) => sum + line.amount, 0);
  return { earnings, deductions, gross, totalDeductions, net: gross - totalDeductions };
}

export type PayslipPeriod = { key: string; label: string; payDate: string; status: "Paid" };

/** The months this person's salary is marked Paid in payroll, newest first (at most `count`). */
export function paidPeriods(records: PayrollRecords, employeeId: string, count = 6): PayslipPeriod[] {
  return Object.keys(records).filter((month) => records[month][employeeId]?.status === "Paid").sort().reverse().slice(0, count).map((month) => {
    const [y, m] = month.split("-").map(Number);
    const paidOn = records[month][employeeId].paidOn;
    return {
      key: month, status: "Paid",
      label: new Date(y, m - 1, 1).toLocaleDateString("en-US", { month: "long", year: "numeric" }),
      payDate: (paidOn ? new Date(`${paidOn.slice(0, 10)}T00:00:00`) : paydayDate(month)).toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" }),
    };
  });
}

/** Next payday from today, and the day of the month Admin set for it. */
export function nextPayday(today = new Date()) {
  const monthOf = (n: number) => localDateKey(new Date(today.getFullYear(), today.getMonth() + n, 1)).slice(0, 7);
  const month = localDateKey(today) < localDateKey(paydayDate(monthOf(0))) ? monthOf(0) : monthOf(1);
  return { day: paydayNumber(month), label: paydayDate(month).toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" }) };
}
