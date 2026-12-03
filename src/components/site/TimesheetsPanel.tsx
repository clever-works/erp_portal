"use client";

import { useState } from "react";
import { BadgeCheck, CalendarDays, Clock3, Download, Wallet } from "lucide-react";
import type { CrewAssignment, Employee, Project } from "@/lib/types";
import { OVERTIME_MULTIPLIER, hourlyBasic, hoursDecimal, hoursLabel, monthOptions, timesheetRows } from "@/lib/site";
import { formatSAR } from "@/lib/payroll";
import { downloadCsv } from "@/lib/utils";
import { timesheetKey } from "@/lib/finance";
import Bento from "@/components/ui/Bento";
import { Card, PanelHeader } from "@/components/ui/Card";
import StatCard from "@/components/ui/StatCard";
import SearchBox from "@/components/ui/SearchBox";
import Badge from "@/components/ui/Badge";
import { MiniAvatar } from "@/components/ui/Avatar";

type Props = {
  employees: Employee[]; projects: Project[]; crew: CrewAssignment[];
  approvals: Record<string, string>; onApprove: (month: string, employeeId: string, approved: boolean) => void; notify: (message: string) => void;
};

/** Admin page: monthly hours per worker per site, overtime and overtime pay; approve each worker for payroll and export. */
export default function TimesheetsPanel({ employees, projects, crew, approvals, onApprove, notify }: Props) {
  const months = monthOptions();
  const [month, setMonth] = useState(months[0].value);
  const [site, setSite] = useState("All sites");
  const [query, setQuery] = useState("");
  const period = months.find((m) => m.value === month)!;

  const all = timesheetRows(employees, projects, crew, period.start, period.end);
  const sites = [...new Map(all.map((r) => [r.projectId, r.project?.name ?? r.projectId])).entries()];
  const rows = all.filter((r) => (site === "All sites" || r.projectId === site) && `${r.employee.name} ${r.employee.role} ${r.project?.name ?? ""}`.toLowerCase().includes(query.toLowerCase()));
  const sum = (pick: (r: typeof all[number]) => number) => rows.reduce((total, r) => total + pick(r), 0);
  const approvedAt = (employeeId: string) => approvals[timesheetKey(month, employeeId)];
  const people = [...new Set(all.map((r) => r.employee.id))];
  const approvedCount = people.filter((id) => approvedAt(id)).length;

  const exportCsv = () => {
    downloadCsv(`timesheet-${month}${site !== "All sites" ? `-${site.toLowerCase()}` : ""}.csv`,
      ["Month", "Employee ID", "Worker", "Trade", "Site", "Days worked", "Late days", "Absent days", "Leave days", "Regular hours", "Overtime hours", "Basic hourly rate (SAR)", "Overtime pay (SAR)", "Approved"],
      rows.map((r) => [month, r.employee.id, r.employee.name, r.employee.role, r.project?.name ?? r.projectId, String(r.daysWorked), String(r.late), String(r.absent), String(r.leave), hoursDecimal(r.regularMinutes), hoursDecimal(r.overtimeMinutes), hourlyBasic(r.employee).toFixed(2), r.overtimePay.toFixed(2), approvedAt(r.employee.id) ? "Yes" : "No"]));
    notify(`Timesheet for ${period.label.replace(" (so far)", "")} exported`);
  };

  return <>
    <Bento>
      <StatCard className="span-3" label="Regular hours" value={hoursLabel(sum((r) => r.regularMinutes))} hint={`${sum((r) => r.daysWorked)} worker-days`} icon={Clock3} tone="indigo" />
      <StatCard className="span-3" label="Overtime hours" value={hoursLabel(sum((r) => r.overtimeMinutes))} hint={`paid at ${OVERTIME_MULTIPLIER}× basic hourly`} icon={CalendarDays} tone="amber" />
      <StatCard className="span-3" label="Overtime pay" value={formatSAR(sum((r) => r.overtimePay)).replace(".00", "")} hint="to add to this month's payroll" icon={Wallet} tone="emerald" />
      <StatCard className="span-3" label="Approved for payroll" value={`${approvedCount} of ${people.length}`} hint={approvedCount === people.length && people.length ? "all workers approved" : "approve each worker below"} icon={BadgeCheck} tone={approvedCount === people.length && people.length ? "emerald" : "violet"} />
    </Bento>

    <div className="filters page-filters">
      <SearchBox label="Search timesheets" placeholder="Search worker, trade or site…" value={query} onChange={setQuery} />
      <select className="filterselect" aria-label="Month" value={month} onChange={(e) => setMonth(e.target.value)}>{months.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}</select>
      <select className="filterselect" aria-label="Filter by site" value={site} onChange={(e) => setSite(e.target.value)}><option>All sites</option>{sites.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select>
      <span className="filters-count">{rows.length} line{rows.length === 1 ? "" : "s"}</span>
      <button className="outline" disabled={rows.length === 0} onClick={exportCsv}><Download size={15} aria-hidden="true" /> Export for payroll</button>
    </div>

    <Card flush>
      <PanelHeader padded title={`Timesheet · ${period.label}`} subtitle="One line per worker per site. Regular hours are capped at 8 a day; the rest is overtime. Approve each worker once their hours are right." />
      <div className="tablewrap" role="region" aria-label="Timesheet" tabIndex={0}>
        <table className="table" aria-label="Monthly timesheet">
          <thead><tr><th scope="col">Worker</th><th scope="col">Site</th><th scope="col" className="num-col">Days</th><th scope="col" className="num-col">Late</th><th scope="col" className="num-col">Absent</th><th scope="col" className="num-col">Leave</th><th scope="col" className="num-col">Regular</th><th scope="col" className="num-col">Overtime</th><th scope="col" className="num-col">Overtime pay</th><th scope="col">Status</th><th scope="col" className="actions-col"><span className="sr-only">Approve</span></th></tr></thead>
          <tbody>{rows.map((r) => <tr key={`${r.employee.id}-${r.projectId}`}>
            <td><div className="person"><MiniAvatar initials={r.employee.initials} color={r.employee.color} /><div><strong className="strong-cell">{r.employee.name}</strong><span className="person-sub">{r.employee.role}</span></div></div></td>
            <td>{r.project?.name ?? r.projectId}</td>
            <td className="num-col">{r.daysWorked}</td>
            <td className={`num-col${r.late ? " warning-cell" : " muted-cell"}`}>{r.late}</td>
            <td className={`num-col${r.absent ? " danger-cell" : " muted-cell"}`}>{r.absent}</td>
            <td className="num-col muted-cell">{r.leave}</td>
            <td className="num-col nowrap">{hoursLabel(r.regularMinutes)}</td>
            <td className="num-col nowrap"><span className="num-cell">{hoursLabel(r.overtimeMinutes)}</span></td>
            <td className="num-col nowrap"><span className="num-cell">{formatSAR(r.overtimePay)}</span></td>
            <td><Badge value={approvedAt(r.employee.id) ? "Approved" : "Not approved"} /></td>
            <td className="actions-col nowrap">{approvedAt(r.employee.id)
              ? <button className="outline small-btn" onClick={() => onApprove(month, r.employee.id, false)} aria-label={`Reopen ${r.employee.name}'s timesheet`}>Reopen</button>
              : <button className="primary small-btn" onClick={() => onApprove(month, r.employee.id, true)} aria-label={`Approve ${r.employee.name}'s timesheet for payroll`}><BadgeCheck size={14} aria-hidden="true" /> Approve</button>}</td>
          </tr>)}</tbody>
          {rows.length > 0 && <tfoot><tr>
            <td colSpan={2}><strong>Total</strong></td>
            <td className="num-col"><strong>{sum((r) => r.daysWorked)}</strong></td><td className="num-col">{sum((r) => r.late)}</td><td className="num-col">{sum((r) => r.absent)}</td><td className="num-col">{sum((r) => r.leave)}</td>
            <td className="num-col nowrap"><strong>{hoursLabel(sum((r) => r.regularMinutes))}</strong></td><td className="num-col nowrap"><strong>{hoursLabel(sum((r) => r.overtimeMinutes))}</strong></td>
            <td className="num-col nowrap"><strong>{formatSAR(sum((r) => r.overtimePay))}</strong></td><td /><td />
          </tr></tfoot>}
        </table>
      </div>
      {rows.length === 0 && <div className="emptystate" role="status">No site hours for this month.</div>}
    </Card>
  </>;
}
