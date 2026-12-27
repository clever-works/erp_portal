import { Download } from "lucide-react";
import type { Employee, OvertimeApproval, PayrollRecords } from "@/lib/types";
import { overtimePaidIn } from "@/lib/finance";
import { breakdown, formatSAR, paidPeriods } from "@/lib/payroll";
import { downloadPayslip } from "@/lib/payslip";
import Badge from "@/components/ui/Badge";
import Paged from "@/components/ui/Paged";

/** The last six paid months in payroll, with a PDF download button on each row. */
export default function PayslipHistory({ employee, records, overtime, onDownloaded }: { employee: Employee; records: PayrollRecords; overtime: OvertimeApproval[]; onDownloaded?: (label: string) => void }) {
  const periods = paidPeriods(records, employee.id);
  if (!periods.length) return <div className="emptystate" role="status">No payslips yet. They appear here once your salary is marked paid.</div>;
  return <Paged rows={periods} quiet>{(visible) => <div className="tablewrap" role="region" aria-label="Payslip history" tabIndex={0}>
    <table className="table" aria-label="Payslips">
      <thead><tr><th scope="col">Month</th><th scope="col">Pay date</th><th scope="col" className="num-col">Gross</th><th scope="col" className="num-col">Deductions</th><th scope="col" className="num-col">Net pay</th><th scope="col">Status</th><th scope="col" className="actions-col"><span className="sr-only">Download</span></th></tr></thead>
      <tbody>{visible.map((period) => { const extra = overtimePaidIn(overtime, period.key, employee.id); const pay = breakdown(employee.salary, extra); return <tr key={period.key}>
        <td className="strong-cell">{period.label}</td>
        <td className="muted-cell">{period.payDate}</td>
        <td className="num-col">{formatSAR(pay.gross)}</td>
        <td className="num-col muted-cell">− {formatSAR(pay.totalDeductions)}</td>
        <td className="num-col"><span className="num-cell">{formatSAR(pay.net)}</span></td>
        <td><Badge value={period.status} /></td>
        <td className="actions-col"><button className="outline small-btn" aria-label={`Download ${period.label} payslip`} onClick={() => { downloadPayslip(employee, period, extra); onDownloaded?.(period.label); }}><Download size={14} /> PDF</button></td>
      </tr>; })}</tbody>
    </table>
  </div>}</Paged>;
}
