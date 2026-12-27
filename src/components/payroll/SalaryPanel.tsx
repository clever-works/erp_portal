import { Banknote, CalendarClock, Download, HeartPulse, Landmark } from "lucide-react";
import type { Employee, Leave, OvertimeApproval, PayrollRecords } from "@/lib/types";
import { overtimePaidIn } from "@/lib/finance";
import { breakdown, formatSAR, nextPayday, paidPeriods } from "@/lib/payroll";
import { downloadPayslip } from "@/lib/payslip";
import { leaveBalance } from "@/components/field/fieldLib";
import Bento from "@/components/ui/Bento";
import { Card, PanelHeader } from "@/components/ui/Card";
import StatCard from "@/components/ui/StatCard";
import SalaryBreakdown from "./SalaryBreakdown";
import PayslipHistory from "./PayslipHistory";

/** Employee self-service salary page: summary tiles, split-up and payslip downloads. */
export default function SalaryPanel({ employee, records, overtime, leaves, notify }: { employee: Employee; records: PayrollRecords; overtime: OvertimeApproval[]; leaves: Leave[]; notify: (message: string) => void }) {
  const pay = breakdown(employee.salary);
  const payday = nextPayday();
  const latest = paidPeriods(records, employee.id, 1)[0];
  const downloaded = (label: string) => notify(`${label} payslip downloaded`);

  return <Bento>
    <StatCard className="span-4" label="Net monthly pay" value={formatSAR(pay.net)} hint={latest ? `Last paid ${latest.payDate}` : "No payslip yet"} icon={Banknote} tone="indigo" />
    <StatCard className="span-4" label="Gross monthly salary" value={formatSAR(pay.gross)} hint={`Annual ${formatSAR(pay.gross * 12)}`} icon={Landmark} tone="sky" />
    <StatCard className="span-4" label="Next payday" value={payday.label} hint={`Salary is paid on day ${payday.day} of the month`} icon={CalendarClock} tone="emerald" />

    <Card className="span-7">
      <PanelHeader title="Salary split-up" subtitle="How your monthly pay is made up"
        action={latest && <button className="primary" onClick={() => { downloadPayslip(employee, latest, overtimePaidIn(overtime, latest.key, employee.id)); downloaded(latest.label); }}><Download size={15} /> Latest payslip</button>} />
      <SalaryBreakdown salary={employee.salary} />
    </Card>
    <Card className="span-5">
      <PanelHeader title="Benefits" subtitle="Your cover and work details" />
      <dl className="detail-list">
        <div><dt><HeartPulse size={15} aria-hidden="true" /> Health insurance</dt><dd>{employee.insurance.provider}</dd></div>
        <div><dt>Insured company</dt><dd>{employee.insurance.insuredCompany}</dd></div>
        <div><dt>Work mode</dt><dd>{employee.workMode}</dd></div>
        <div><dt>Employee ID</dt><dd>{employee.id}</dd></div>
        <div><dt>Annual leave balance</dt><dd>{leaveBalance(leaves, employee.name)} days</dd></div>
      </dl>
    </Card>

    <Card flush className="span-12">
      <PanelHeader padded title="Payslips" subtitle="Download any of your last six payslips as a PDF" />
      <PayslipHistory employee={employee} records={records} overtime={overtime} onDownloaded={downloaded} />
    </Card>
  </Bento>;
}
