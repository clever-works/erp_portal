"use client";

import { useState } from "react";
import { AlarmClock, Download, UserCheck, UserX, Users } from "lucide-react";
import type { CrewAssignment, Employee, Project } from "@/lib/types";
import { formatClock, formatHours, holidayName, isWorkday, shiftFor } from "@/lib/attendance";
import { hoursLabel, siteDay, type SiteDay } from "@/lib/site";
import { formatDate } from "@/lib/documents";
import { downloadCsv, localDateKey } from "@/lib/utils";
import Bento from "@/components/ui/Bento";
import { Card, PanelHeader } from "@/components/ui/Card";
import StatCard from "@/components/ui/StatCard";
import SearchBox from "@/components/ui/SearchBox";
import Badge from "@/components/ui/Badge";
import { MiniAvatar } from "@/components/ui/Avatar";
import Paged from "@/components/ui/Paged";

type Props = { employees: Employee[]; projects: Project[]; crew: CrewAssignment[]; notify: (message: string) => void };

/** Admin page: site check-ins for a day (today by default), per site and per worker, with absences and late arrivals. */
export default function SiteAttendancePanel({ employees, projects, crew, notify }: Props) {
  const today = localDateKey(new Date());
  const [date, setDate] = useState(today);
  const [site, setSite] = useState("All sites");
  const [status, setStatus] = useState("Everyone");
  const [query, setQuery] = useState("");

  const [y, m, d] = date.split("-").map(Number);
  const day = new Date(y, m - 1, d);
  const dayOff = !isWorkday(day);
  const holiday = holidayName(day);
  // The site shift that day: 7:00 AM normally, the Ramadan start time (6-hour day) during Ramadan.
  const shift = shiftFor({ workMode: "Site" }, day);
  const records = employees.map((e) => siteDay(e, day, crew)).filter((r): r is SiteDay => !!r);
  const person = (id: string) => employees.find((e) => e.id === id)!;
  const projectName = (id: string) => projects.find((p) => p.id === id)?.name ?? id;
  const sites = [...new Set(records.map((r) => r.projectId))];

  const present = records.filter((r) => r.status === "On site" || r.status === "Late");
  const late = records.filter((r) => r.status === "Late");
  const absent = records.filter((r) => r.status === "Absent");

  const rows = records.filter((r) => {
    if (site !== "All sites" && r.projectId !== site) return false;
    if (status === "Checked in" && !(r.status === "On site" || r.status === "Late")) return false;
    if (status !== "Everyone" && status !== "Checked in" && r.status !== status) return false;
    return `${person(r.employeeId).name} ${person(r.employeeId).role} ${projectName(r.projectId)}`.toLowerCase().includes(query.toLowerCase());
  }).sort((a, b) => projectName(a.projectId).localeCompare(projectName(b.projectId)) || (a.checkIn ?? 9999) - (b.checkIn ?? 9999));

  const lateBy = (r: SiteDay) => (r.checkIn ?? 0) - shiftFor(person(r.employeeId), day).start;
  const exportCsv = () => {
    downloadCsv(`site-attendance-${date}.csv`, ["Date", "Employee ID", "Worker", "Trade", "Site", "Status", "Check-in", "Check-out", "Hours", "OT hours", "Late by (min)"],
      rows.map((r) => [r.date, r.employeeId, person(r.employeeId).name, person(r.employeeId).role, projectName(r.projectId), r.status, formatClock(r.checkIn), r.live ? "On site" : formatClock(r.checkOut), r.minutes ? hoursLabel(r.minutes) : "", r.overtime ? formatHours(r.overtime) : "", r.status === "Late" ? String(lateBy(r)) : ""]));
    notify(`${rows.length} record${rows.length === 1 ? "" : "s"} exported`);
  };

  return <>
    <Bento>
      <StatCard className="span-3" label="Expected on site" value={String(records.length)} hint={`${sites.length} site${sites.length === 1 ? "" : "s"}`} icon={Users} tone="indigo" />
      <StatCard className="span-3" label="Checked in" value={String(present.length)} hint={records.length ? `${Math.round((present.length / records.length) * 100)}% of crew` : "no crew expected"} icon={UserCheck} tone="emerald" />
      <StatCard className="span-3" label="Late arrivals" value={String(late.length)} hint={`after ${formatClock(shift.start + shift.graceMinutes)}`} icon={AlarmClock} tone="amber" />
      <StatCard className="span-3" label="Absent" value={String(absent.length)} hint={date === today ? `not checked in by ${formatClock(shift.absentAfter)}` : "no check-in that day"} icon={UserX} tone="coral" />

      {sites.map((id) => {
        const here = records.filter((r) => r.projectId === id);
        const inCount = here.filter((r) => r.status === "On site" || r.status === "Late").length;
        return <Card className="span-4 site-card" key={id}>
          <PanelHeader title={projectName(id)} subtitle={`${projects.find((p) => p.id === id)?.city ?? ""} · ${inCount} of ${here.length} checked in`} />
          <div className="site-crew">{here.map((r) => <span className={`site-chip status-${r.status.toLowerCase().replace(/\s+/g, "-")}`} key={r.employeeId} title={`${person(r.employeeId).name}: ${r.status}${r.checkIn !== null ? ` at ${formatClock(r.checkIn)}` : ""}`}>
            <MiniAvatar initials={person(r.employeeId).initials} color={person(r.employeeId).color} />{person(r.employeeId).name}<small>{r.checkIn !== null ? formatClock(r.checkIn) : r.status}</small>
          </span>)}</div>
        </Card>;
      })}
    </Bento>

    <div className="filters page-filters">
      <SearchBox label="Search site attendance" placeholder="Search worker, trade or site…" value={query} onChange={setQuery} />
      <input className="filterinput date-filter" type="date" aria-label="Day" max={today} value={date} onChange={(e) => setDate(e.target.value || today)} />
      <select className="filterselect" aria-label="Filter by site" value={site} onChange={(e) => setSite(e.target.value)}><option>All sites</option>{sites.map((id) => <option key={id} value={id}>{projectName(id)}</option>)}</select>
      <select className="filterselect" aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value)}>{["Everyone", "Checked in", "Late", "Absent", "On leave", "Not in yet"].map((s) => <option key={s}>{s}</option>)}</select>
      <span className="filters-count">{rows.length} worker{rows.length === 1 ? "" : "s"}</span>
      <button className="outline" disabled={rows.length === 0} onClick={exportCsv}><Download size={15} aria-hidden="true" /> Export CSV</button>
    </div>

    <Card flush>
      <PanelHeader padded title={date === today ? "Today on site" : `On site · ${formatDate(date)}`} subtitle={`${shift.ramadan ? "Ramadan hours (6-hour day for Muslim workers). " : ""}Shift starts ${formatClock(shift.start)}. Arriving after ${formatClock(shift.start + shift.graceMinutes)} counts as late. Time beyond ${shift.regularMinutes / 60} hours is OT.`} />
      <Paged rows={rows} resetKey={`${date}|${site}|${status}|${query}`}>{(visible) => <div className="tablewrap" role="region" aria-label="Site attendance" tabIndex={0}>
        <table className="table" aria-label="Site attendance">
          <thead><tr><th scope="col">Worker</th><th scope="col">Site</th><th scope="col">Status</th><th scope="col">Check-in</th><th scope="col">Check-out</th><th scope="col">Hours</th><th scope="col" title="Overtime: hours worked beyond the standard working hours">OT</th><th scope="col">Late by</th></tr></thead>
          <tbody>{visible.map((r) => {
            const e = person(r.employeeId);
            return <tr key={r.employeeId}>
              <td><div className="person"><MiniAvatar initials={e.initials} color={e.color} /><div><strong className="strong-cell">{e.name}</strong><span className="person-sub">{e.role}</span></div></div></td>
              <td>{projectName(r.projectId)}</td>
              <td><Badge value={r.status} /></td>
              <td className="nowrap">{formatClock(r.checkIn)}</td>
              <td className="nowrap">{r.live ? <span className="live-tag">On site now</span> : r.checkIn !== null && r.checkOut === null ? <Badge value="No check-out" /> : formatClock(r.checkOut)}</td>
              <td className="nowrap">{r.live || r.minutes ? hoursLabel(r.minutes) : "—"}</td>
              <td className={r.overtime ? "nowrap ot-cell" : "muted-cell"}>{r.overtime ? formatHours(r.overtime) : "—"}</td>
              <td className={r.status === "Late" ? "warning-cell" : "muted-cell"}>{r.status === "Late" ? `${lateBy(r)} min` : "—"}</td>
            </tr>;
          })}</tbody>
        </table>
      </div>}</Paged>
      {rows.length === 0 && <div className="emptystate" role="status">{dayOff ? (holiday ? `${holiday} is a public holiday. Nobody is marked absent.` : "Friday is the weekly day off.") : records.length === 0 ? "No crew was assigned to a site that day." : "No workers match these filters."}</div>}
    </Card>
  </>;
}
