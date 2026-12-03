"use client";

import { useState, type ReactNode } from "react";
import { Download } from "lucide-react";
import type { CrewAssignment, Employee, Project } from "@/lib/types";
import { monthOptions, timesheetRows } from "@/lib/site";
import { formatSAR } from "@/lib/payroll";
import { downloadCsv } from "@/lib/utils";
import { Card, PanelHeader } from "@/components/ui/Card";
import Badge from "@/components/ui/Badge";

type Props = { employees: Employee[]; projects: Project[]; crew: CrewAssignment[]; activeCrew: CrewAssignment[]; notify: (message: string) => void };

const sar = (n: number) => formatSAR(Math.round(n)).replace(/\.00$/, "");
const pct = (part: number, whole: number) => (whole ? `${Math.round((part / whole) * 100)}%` : "—");

/** Admin Reports: manpower per site, labour cost per project and attendance per site for a month. Every table exports to CSV. */
export default function SiteReportsPanel({ employees, projects, crew, activeCrew, notify }: Props) {
  const months = monthOptions();
  const [month, setMonth] = useState(months[0].value);
  const period = months.find((m) => m.value === month)!;
  const monthName = period.label.replace(" (so far)", "");
  const sheet = timesheetRows(employees, projects, crew, period.start, period.end);
  const sum = <T,>(list: T[], pick: (item: T) => number) => list.reduce((total, item) => total + pick(item), 0);

  // 1. Manpower per site (today's crew, grouped by job title) plus worker-days in the month.
  const titles = [...new Set(employees.filter((e) => activeCrew.some((c) => c.employeeId === e.id)).map((e) => e.role))].sort();
  const openProjects = projects.filter((p) => p.status !== "Completed" || sheet.some((r) => r.projectId === p.id));
  const manpower = openProjects.map((p) => {
    const people = activeCrew.filter((c) => c.projectId === p.id).map((c) => employees.find((e) => e.id === c.employeeId)).filter((e): e is Employee => !!e);
    return { project: p, total: people.length, byTitle: titles.map((t) => people.filter((e) => e.role === t).length), workerDays: sum(sheet.filter((r) => r.projectId === p.id), (r) => r.daysWorked) };
  });

  // 2. Labour cost per project for the month.
  const cost = openProjects.map((p) => {
    const lines = sheet.filter((r) => r.projectId === p.id);
    const overtimePay = sum(lines, (r) => r.overtimePay);
    const labour = sum(lines, (r) => r.labourCost);
    return { project: p, workers: new Set(lines.map((r) => r.employee.id)).size, days: sum(lines, (r) => r.daysWorked), regular: sum(lines, (r) => r.regularMinutes) / 60, overtime: sum(lines, (r) => r.overtimeMinutes) / 60, wages: labour - overtimePay, overtimePay, total: labour };
  }).filter((c) => c.days > 0 || c.project.status === "Active");

  // 3. Attendance per site for the month.
  const attendance = openProjects.map((p) => {
    const lines = sheet.filter((r) => r.projectId === p.id);
    const present = sum(lines, (r) => r.daysWorked); const late = sum(lines, (r) => r.late); const absent = sum(lines, (r) => r.absent); const leave = sum(lines, (r) => r.leave);
    return { project: p, expected: present + absent, present, late, absent, leave };
  }).filter((a) => a.expected + a.leave > 0);

  const exportTable = (name: string, columns: string[], rows: string[][]) => { downloadCsv(`${name}-${month}.csv`, columns, rows); notify(`${name.replace(/-/g, " ")} report exported`); };

  const exportManpower = () => exportTable("manpower-per-site", ["Project", "City", "Status", "Crew today", ...titles, `Worker-days (${monthName})`], manpower.map((m) => [m.project.name, m.project.city, m.project.status, String(m.total), ...m.byTitle.map(String), String(m.workerDays)]));
  const exportCost = () => exportTable("cost-per-project", ["Project", "Client", "Workers", "Worker-days", "Regular hours", "Overtime hours", "Wages (SAR)", "Overtime pay (SAR)", "Total labour cost (SAR)"], cost.map((c) => [c.project.name, c.project.client, String(c.workers), String(c.days), c.regular.toFixed(1), c.overtime.toFixed(1), c.wages.toFixed(2), c.overtimePay.toFixed(2), c.total.toFixed(2)]));
  const exportAttendance = () => exportTable("site-attendance-summary", ["Project", "City", "Expected worker-days", "Worked", "Late", "Absent", "Leave", "Attendance %"], attendance.map((a) => [a.project.name, a.project.city, String(a.expected), String(a.present), String(a.late), String(a.absent), String(a.leave), pct(a.present, a.expected)]));

  const exportButton = (onClick: () => void, disabled: boolean) => <button className="outline small-btn" disabled={disabled} onClick={onClick}><Download size={14} aria-hidden="true" /> CSV</button>;
  const table = (label: string, head: ReactNode, body: ReactNode, foot?: ReactNode) => <div className="tablewrap" role="region" aria-label={label} tabIndex={0}><table className="table" aria-label={label}><thead>{head}</thead><tbody>{body}</tbody>{foot && <tfoot>{foot}</tfoot>}</table></div>;

  return <>
    <div className="filters">
      <select className="filterselect wide-select" aria-label="Report month" value={month} onChange={(e) => setMonth(e.target.value)}>{months.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}</select>
      <span className="filters-count wide-note">Costs use each worker&apos;s monthly package ÷ 30 per day worked, plus overtime pay.</span>
      <button className="outline" onClick={() => { exportManpower(); exportCost(); exportAttendance(); notify("All three reports exported"); }}><Download size={15} aria-hidden="true" /> Export all</button>
    </div>

    <div className="report-stack">
      <Card flush>
        <PanelHeader padded title="Manpower per site" subtitle={`Crew on each site today, by job title, and worker-days in ${monthName}.`} action={exportButton(exportManpower, manpower.length === 0)} />
        {table("Manpower per site",
          <tr><th scope="col">Project</th><th scope="col">Status</th>{titles.map((t) => <th scope="col" className="num-col" key={t}>{t}</th>)}<th scope="col" className="num-col">Crew today</th><th scope="col" className="num-col">Worker-days</th></tr>,
          manpower.map((m) => <tr key={m.project.id}><td><strong className="strong-cell">{m.project.name}</strong><span className="person-sub">{m.project.city}</span></td><td><Badge value={m.project.status} /></td>{m.byTitle.map((n, i) => <td className={`num-col${n ? "" : " muted-cell"}`} key={titles[i]}>{n || "—"}</td>)}<td className="num-col"><span className="num-cell">{m.total}</span></td><td className="num-col">{m.workerDays}</td></tr>),
          <tr><td colSpan={2}><strong>Total</strong></td>{titles.map((t, i) => <td className="num-col" key={t}><strong>{sum(manpower, (m) => m.byTitle[i])}</strong></td>)}<td className="num-col"><strong>{sum(manpower, (m) => m.total)}</strong></td><td className="num-col"><strong>{sum(manpower, (m) => m.workerDays)}</strong></td></tr>)}
      </Card>

      <Card flush>
        <PanelHeader padded title="Labour cost per project" subtitle={`Wages for days worked on each site plus overtime pay, ${monthName}.`} action={exportButton(exportCost, cost.length === 0)} />
        {table("Labour cost per project",
          <tr><th scope="col">Project</th><th scope="col" className="num-col">Workers</th><th scope="col" className="num-col">Worker-days</th><th scope="col" className="num-col">Regular hrs</th><th scope="col" className="num-col">Overtime hrs</th><th scope="col" className="num-col">Wages</th><th scope="col" className="num-col">Overtime pay</th><th scope="col" className="num-col">Total</th></tr>,
          cost.map((c) => <tr key={c.project.id}><td><strong className="strong-cell">{c.project.name}</strong><span className="person-sub">{c.project.client}</span></td><td className="num-col">{c.workers}</td><td className="num-col">{c.days}</td><td className="num-col">{c.regular.toFixed(1)}</td><td className="num-col">{c.overtime.toFixed(1)}</td><td className="num-col nowrap">{sar(c.wages)}</td><td className="num-col nowrap">{sar(c.overtimePay)}</td><td className="num-col nowrap"><span className="num-cell">{sar(c.total)}</span></td></tr>),
          cost.length > 0 && <tr><td><strong>Total</strong></td><td className="num-col"><strong>{new Set(sheet.map((r) => r.employee.id)).size}</strong></td><td className="num-col"><strong>{sum(cost, (c) => c.days)}</strong></td><td className="num-col"><strong>{sum(cost, (c) => c.regular).toFixed(1)}</strong></td><td className="num-col"><strong>{sum(cost, (c) => c.overtime).toFixed(1)}</strong></td><td className="num-col nowrap"><strong>{sar(sum(cost, (c) => c.wages))}</strong></td><td className="num-col nowrap"><strong>{sar(sum(cost, (c) => c.overtimePay))}</strong></td><td className="num-col nowrap"><strong>{sar(sum(cost, (c) => c.total))}</strong></td></tr>)}
        {cost.length === 0 && <div className="emptystate">No site work recorded in {monthName}.</div>}
      </Card>

      <Card flush>
        <PanelHeader padded title="Attendance summary by site" subtitle={`Worker-days present, late, absent and on leave, ${monthName}.`} action={exportButton(exportAttendance, attendance.length === 0)} />
        {table("Attendance summary by site",
          <tr><th scope="col">Project</th><th scope="col" className="num-col">Expected</th><th scope="col" className="num-col">Worked</th><th scope="col" className="num-col">Late</th><th scope="col" className="num-col">Absent</th><th scope="col" className="num-col">Leave</th><th scope="col" className="num-col">Attendance</th></tr>,
          attendance.map((a) => <tr key={a.project.id}><td><strong className="strong-cell">{a.project.name}</strong><span className="person-sub">{a.project.city}</span></td><td className="num-col">{a.expected}</td><td className="num-col">{a.present}</td><td className={`num-col${a.late ? " warning-cell" : " muted-cell"}`}>{a.late}</td><td className={`num-col${a.absent ? " danger-cell" : " muted-cell"}`}>{a.absent}</td><td className="num-col muted-cell">{a.leave}</td><td className="num-col"><span className="num-cell">{pct(a.present, a.expected)}</span></td></tr>))}
        {attendance.length === 0 && <div className="emptystate">No site attendance in {monthName}.</div>}
      </Card>
    </div>
  </>;
}
