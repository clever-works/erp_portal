"use client";

import { useState, type ReactNode } from "react";
import { Download } from "lucide-react";
import type { CrewAssignment, Employee, OvertimeApproval, Project } from "@/lib/types";
import { monthOptions, timesheetRows } from "@/lib/site";
import { formatSAR } from "@/lib/payroll";
import { downloadCsv } from "@/lib/utils";
import { Card, PanelHeader } from "@/components/ui/Card";
import Badge from "@/components/ui/Badge";
import Paged from "@/components/ui/Paged";

type Props = { employees: Employee[]; projects: Project[]; crew: CrewAssignment[]; activeCrew: CrewAssignment[]; overtime: OvertimeApproval[]; notify: (message: string) => void };

const sar = (n: number) => formatSAR(Math.round(n)).replace(/\.00$/, "");

/** Admin Reports: manpower per site and labour cost per project for a month. Every table exports to CSV. */
export default function SiteReportsPanel({ employees, projects, crew, activeCrew, overtime, notify }: Props) {
  const months = monthOptions();
  const [month, setMonth] = useState(months[0].value);
  const period = months.find((m) => m.value === month)!;
  const monthName = period.label.replace(" (so far)", "");
  const sheet = timesheetRows(employees, projects, crew, period.start, period.end, overtime);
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

  const exportTable = (name: string, columns: string[], rows: string[][]) => { downloadCsv(`${name}-${month}.csv`, columns, rows); notify(`${name.replace(/-/g, " ")} report exported`); };

  const exportManpower = () => exportTable("manpower-per-site", ["Project", "City", "Status", "Crew today", ...titles, `Worker-days (${monthName})`], manpower.map((m) => [m.project.name, m.project.city, m.project.status, String(m.total), ...m.byTitle.map(String), String(m.workerDays)]));
  const exportCost = () => exportTable("cost-per-project", ["Project", "Client", "Workers", "Worker-days", "Regular hours", "Overtime hours", "Wages (SAR)", "Overtime pay (SAR)", "Total labour cost (SAR)"], cost.map((c) => [c.project.name, c.project.client, String(c.workers), String(c.days), c.regular.toFixed(1), c.overtime.toFixed(1), c.wages.toFixed(2), c.overtimePay.toFixed(2), c.total.toFixed(2)]));


  // The trade, crew and worker-days columns share 70% of the table equally.
  const countWidth = { width: `${70 / (titles.length + 2)}%` };
  const exportButton = (onClick: () => void, disabled: boolean) => <button className="outline small-btn" disabled={disabled} onClick={onClick}><Download size={14} aria-hidden="true" /> CSV</button>;
  const table = (label: string, head: ReactNode, body: ReactNode[], foot?: ReactNode) => <Paged rows={body} resetKey={month}>{(visible) => <div className="tablewrap" role="region" aria-label={label} tabIndex={0}><table className="table" aria-label={label}><thead>{head}</thead><tbody>{visible}</tbody>{foot && <tfoot>{foot}</tfoot>}</table></div>}</Paged>;

  return <>
    <div className="filters">
      <select className="filterselect wide-select" aria-label="Report month" value={month} onChange={(e) => setMonth(e.target.value)}>{months.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}</select>
      <span className="filters-count wide-note">Costs use each worker&apos;s monthly package ÷ 30 per day worked, plus approved overtime.</span>
      <button className="outline" onClick={() => { exportManpower(); exportCost(); notify("Both reports exported"); }}><Download size={15} aria-hidden="true" /> Export all</button>
    </div>

    <div className="report-stack">
      <Card flush>
        <PanelHeader padded title="Manpower per site" subtitle={`Crew on each site today, by job title, and worker-days in ${monthName}.`} action={exportButton(exportManpower, manpower.length === 0)} />
        {table("Manpower per site",
          <tr><th scope="col">Project</th><th scope="col">Status</th>{titles.map((t) => <th scope="col" className="num-col count-col" style={countWidth} key={t}><span>{t}</span></th>)}<th scope="col" className="num-col count-col" style={countWidth}><span>Crew today</span></th><th scope="col" className="num-col count-col" style={countWidth}><span className="nowrap">Worker-days</span></th></tr>,
          manpower.map((m) => <tr key={m.project.id}><td><strong className="strong-cell">{m.project.name}</strong><span className="person-sub">{m.project.city}</span></td><td><Badge value={m.project.status} /></td>{m.byTitle.map((n, i) => <td className={`num-col count-col${n ? "" : " muted-cell"}`} key={titles[i]}>{n || "—"}</td>)}<td className="num-col count-col"><span className="num-cell">{m.total}</span></td><td className="num-col count-col">{m.workerDays}</td></tr>),
          <tr><td colSpan={2}><strong>Total</strong></td>{titles.map((t, i) => <td className="num-col count-col" key={t}><strong>{sum(manpower, (m) => m.byTitle[i])}</strong></td>)}<td className="num-col count-col"><strong>{sum(manpower, (m) => m.total)}</strong></td><td className="num-col count-col"><strong>{sum(manpower, (m) => m.workerDays)}</strong></td></tr>)}
      </Card>

      <Card flush>
        <PanelHeader padded title="Labour cost per project" subtitle={`Wages for days worked on each site plus overtime pay, ${monthName}.`} action={exportButton(exportCost, cost.length === 0)} />
        {table("Labour cost per project",
          <tr><th scope="col">Project</th><th scope="col" className="num-col">Workers</th><th scope="col" className="num-col"><span className="nowrap">Worker-days</span></th><th scope="col" className="num-col">Regular hrs</th><th scope="col" className="num-col">Overtime hrs</th><th scope="col" className="num-col">Wages</th><th scope="col" className="num-col">Overtime pay</th><th scope="col" className="num-col">Total</th></tr>,
          cost.map((c) => <tr key={c.project.id}><td><strong className="strong-cell">{c.project.name}</strong><span className="person-sub">{c.project.client}</span></td><td className="num-col">{c.workers}</td><td className="num-col">{c.days}</td><td className="num-col">{c.regular.toFixed(1)}</td><td className="num-col">{c.overtime.toFixed(1)}</td><td className="num-col nowrap">{sar(c.wages)}</td><td className="num-col nowrap">{sar(c.overtimePay)}</td><td className="num-col nowrap"><span className="num-cell">{sar(c.total)}</span></td></tr>),
          cost.length > 0 && <tr><td><strong>Total</strong></td><td className="num-col"><strong>{new Set(sheet.map((r) => r.employee.id)).size}</strong></td><td className="num-col"><strong>{sum(cost, (c) => c.days)}</strong></td><td className="num-col"><strong>{sum(cost, (c) => c.regular).toFixed(1)}</strong></td><td className="num-col"><strong>{sum(cost, (c) => c.overtime).toFixed(1)}</strong></td><td className="num-col nowrap"><strong>{sar(sum(cost, (c) => c.wages))}</strong></td><td className="num-col nowrap"><strong>{sar(sum(cost, (c) => c.overtimePay))}</strong></td><td className="num-col nowrap"><strong>{sar(sum(cost, (c) => c.total))}</strong></td></tr>)}
        {cost.length === 0 && <div className="emptystate">No site work recorded in {monthName}.</div>}
      </Card>

    </div>
  </>;
}
