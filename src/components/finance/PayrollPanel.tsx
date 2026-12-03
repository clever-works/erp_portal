"use client";

import { useState } from "react";
import { BadgeCheck, CircleDollarSign, Clock3, Download, HandCoins, Users } from "lucide-react";
import type { CrewAssignment, Employee, ExpenseClaim, PayrollEntry, PayrollRecords, Project } from "@/lib/types";
import { monthLabel, paydayOf, payrollLines, payrollMonths } from "@/lib/finance";
import { formatDate } from "@/lib/documents";
import { formatSAR } from "@/lib/payroll";
import { downloadCsv, localDateKey } from "@/lib/utils";
import Bento from "@/components/ui/Bento";
import { Card, PanelHeader } from "@/components/ui/Card";
import StatCard from "@/components/ui/StatCard";
import SearchBox from "@/components/ui/SearchBox";
import Badge from "@/components/ui/Badge";
import { MiniAvatar } from "@/components/ui/Avatar";
import TableActionMenu from "@/components/ui/TableActionMenu";

type Props = {
  employees: Employee[]; projects: Project[]; crew: CrewAssignment[]; claims: ExpenseClaim[]; records: PayrollRecords; approvals: Record<string, string>;
  onSet: (month: string, employeeIds: string[], entry: PayrollEntry) => void; notify: (message: string) => void;
};

const money = (n: number) => n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Admin page: every person's salary for a month, approved one by one and then marked paid. */
export default function PayrollPanel({ employees, projects, crew, claims, records, approvals, onSet, notify }: Props) {
  const months = payrollMonths();
  const [month, setMonth] = useState(months[0]);
  const [status, setStatus] = useState("All");
  const [query, setQuery] = useState("");
  const all = payrollLines(employees, projects, crew, claims, records, approvals, month);
  const rows = all.filter((l) => (status === "All" || l.entry.status === status) && `${l.employee.id} ${l.employee.name} ${l.employee.role} ${l.employee.department}`.toLowerCase().includes(query.toLowerCase()));
  const count = (s: PayrollEntry["status"]) => all.filter((l) => l.entry.status === s).length;
  const total = all.reduce((sum, l) => sum + l.net, 0);
  const today = localDateKey(new Date());
  const name = monthLabel(month);

  const approve = (ids: string[]) => onSet(month, ids, { status: "Approved", approvedOn: today });
  const pay = (ids: string[]) => onSet(month, ids, { status: "Paid", approvedOn: today, paidOn: today });
  const reset = (ids: string[]) => onSet(month, ids, { status: "Pending" });
  const approvedIds = all.filter((l) => l.entry.status === "Approved").map((l) => l.employee.id);

  const exportCsv = () => {
    downloadCsv(`payroll-${month}.csv`, ["Month", "Employee ID", "Employee Name", "Position", "Division", "Gross Salary (SAR)", "GOSI (SAR)", "Overtime (SAR)", "Expense claims (SAR)", "Net pay (SAR)", "Status", "Approved on", "Paid on", "Bank", "IBAN"],
      rows.map((l) => [month, l.employee.id, l.employee.name, l.employee.role, l.employee.department, money(l.gross), money(l.deductions), money(l.overtime), money(l.claims), money(l.net), l.entry.status, l.entry.approvedOn ?? "", l.entry.paidOn ?? "", l.employee.details?.bankName ?? "", l.employee.details?.iban ?? ""]));
    notify(`Payroll for ${name} exported`);
  };

  return <>
    <Bento>
      <StatCard className="span-3" label="Net pay" value={formatSAR(Math.round(total)).replace(/\.00$/, "")} hint={`${all.length} people · payday ${formatDate(paydayOf(month))}`} icon={CircleDollarSign} tone="indigo" />
      <StatCard className="span-3" label="Pending" value={String(count("Pending"))} hint="still to check and approve" icon={Clock3} tone="amber" />
      <StatCard className="span-3" label="Approved" value={String(count("Approved"))} hint="ready to pay" icon={BadgeCheck} tone="violet" />
      <StatCard className="span-3" label="Paid" value={`${count("Paid")} of ${all.length}`} hint={count("Paid") === all.length ? "everyone has been paid" : "salary sent to the bank"} icon={HandCoins} tone="emerald" />
    </Bento>

    <div className="filters page-filters">
      <SearchBox label="Search payroll" placeholder="Search name, ID or job…" value={query} onChange={setQuery} />
      <select className="filterselect" aria-label="Payroll month" value={month} onChange={(e) => setMonth(e.target.value)}>{months.map((m) => <option key={m} value={m}>{monthLabel(m)}</option>)}</select>
      <select className="filterselect" aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value)}><option value="All">All statuses</option><option>Pending</option><option>Approved</option><option>Paid</option></select>
      <span className="filters-count">{rows.length} {rows.length === 1 ? "person" : "people"}</span>
      <button className="outline" disabled={rows.length === 0} onClick={exportCsv}><Download size={15} aria-hidden="true" /> Export CSV</button>
      <button className="primary" disabled={approvedIds.length === 0} onClick={() => { pay(approvedIds); notify(`${approvedIds.length} salar${approvedIds.length === 1 ? "y" : "ies"} marked paid`); }}><HandCoins size={15} aria-hidden="true" /> Mark <span className="hide-phone">approved as </span>paid{approvedIds.length ? ` (${approvedIds.length})` : ""}</button>
    </div>

    <Card flush>
      <PanelHeader padded title={`Payroll · ${name}`} subtitle="Approve each person once their pay is right, then mark it paid when the bank transfer goes out. Overtime counts once the timesheet is approved." />
      <div className="tablewrap" role="region" aria-label="Payroll" tabIndex={0}>
        <table className="table" aria-label={`Payroll for ${name}`}>
          <thead><tr><th scope="col">Employee</th><th scope="col">Work mode</th><th scope="col" className="num-col">Gross</th><th scope="col" className="num-col">GOSI</th><th scope="col" className="num-col">Overtime</th><th scope="col" className="num-col">Claims</th><th scope="col" className="num-col">Net pay</th><th scope="col">Status</th><th scope="col">Paid on</th><th scope="col" className="actions-col"><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>{rows.map((l) => <tr key={l.employee.id}>
            <td><div className="person"><MiniAvatar initials={l.employee.initials} color={l.employee.color} /><div><strong className="strong-cell">{l.employee.name}</strong><span className="person-sub">{l.employee.id} · {l.employee.role}</span></div></div></td>
            <td><Badge value={l.employee.workMode} /></td>
            <td className="num-col nowrap">{money(l.gross)}</td>
            <td className="num-col nowrap muted-cell">−{money(l.deductions)}</td>
            <td className="num-col nowrap">{l.siteHours && !l.timesheetApproved ? <span className="muted-cell" title="Approve this person's timesheet to add overtime">Timesheet not approved</span> : l.overtime ? money(l.overtime) : <span className="muted-cell">—</span>}</td>
            <td className="num-col nowrap">{l.claims ? money(l.claims) : <span className="muted-cell">—</span>}</td>
            <td className="num-col nowrap"><span className="num-cell">{money(l.net)}</span></td>
            <td><Badge value={l.entry.status} /></td>
            <td className="nowrap muted-cell">{l.entry.paidOn ? formatDate(l.entry.paidOn) : "—"}</td>
            <td className="actions-col"><div className="row-actions">
              {l.entry.status === "Pending" && <button className="outline small-btn" onClick={() => { approve([l.employee.id]); notify(`${l.employee.name}'s salary approved`); }}><BadgeCheck size={14} aria-hidden="true" /> Approve</button>}
              {l.entry.status === "Approved" && <button className="primary small-btn" onClick={() => { pay([l.employee.id]); notify(`${l.employee.name} marked paid`); }}><HandCoins size={14} aria-hidden="true" /> Mark paid</button>}
              {l.entry.status !== "Pending" && <TableActionMenu label={l.employee.name}>
                {l.entry.status === "Paid" && <button onClick={() => { approve([l.employee.id]); notify(`${l.employee.name} set back to approved`); }}>Undo paid</button>}
                <button onClick={() => { reset([l.employee.id]); notify(`${l.employee.name} set back to pending`); }}>Back to pending</button>
              </TableActionMenu>}
            </div></td>
          </tr>)}</tbody>
          {rows.length > 0 && <tfoot><tr>
            <td colSpan={2}><strong>Total</strong></td>
            <td className="num-col nowrap"><strong>{money(rows.reduce((s, l) => s + l.gross, 0))}</strong></td>
            <td className="num-col nowrap">−{money(rows.reduce((s, l) => s + l.deductions, 0))}</td>
            <td className="num-col nowrap">{money(rows.reduce((s, l) => s + l.overtime, 0))}</td>
            <td className="num-col nowrap">{money(rows.reduce((s, l) => s + l.claims, 0))}</td>
            <td className="num-col nowrap"><strong>{money(rows.reduce((s, l) => s + l.net, 0))}</strong></td>
            <td colSpan={3} />
          </tr></tfoot>}
        </table>
      </div>
      {rows.length === 0 && <div className="emptystate" role="status"><Users size={16} aria-hidden="true" /> No one matches these filters.</div>}
    </Card>
  </>;
}
