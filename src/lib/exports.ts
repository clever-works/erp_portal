import type { Employee } from "./types";
import { dependentHeaders, dependentRow, sheetColumnsFor } from "./employeeSheet";
import { downloadCsv } from "./utils";

/** Downloads exactly the employees passed in (e.g. the filtered list) with the Employee Detail sheet headings. */
export function exportEmployeesCsv(employees: Employee[], filename = "employees.csv", showPay = true) {
  const columns = sheetColumnsFor(showPay);
  downloadCsv(filename, columns.map((c) => c.header), employees.map((e, i) => columns.map((c) => c.value(e, i))));
}

/** Downloads the Dependents sheet: one row per dependent of the employees passed in. */
export function exportDependentsCsv(employees: Employee[], filename = "dependents.csv") {
  const rows = employees.flatMap((e) => (e.dependents ?? []).map((d) => ({ e, d })));
  downloadCsv(filename, dependentHeaders, rows.map(({ e, d }, i) => dependentRow(e, d, i)));
}
