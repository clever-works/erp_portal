"use client";

import { useMemo, useState } from "react";
import { Download } from "lucide-react";
import type { Employee } from "@/lib/types";
import { formatClock, formatHours, holidaysBetween, periodOptions, recordsBetween, summarize, type AttendanceRecord, type LiveAttendance, type PeriodKind } from "@/lib/attendance";
import { downloadCsv } from "@/lib/utils";
import { Card, PanelHeader } from "@/components/ui/Card";
import AttendanceTable from "./AttendanceTable";

/** "Eid al-Fitr (Mar 22 – Mar 23)": consecutive days of the same holiday shown as one range. */
function holidayGroups(days: { date: string; name: string }[]) {
  const short = (key: string) => new Date(`${key}T00:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" });
  const groups: { name: string; first: string; last: string }[] = [];
  for (const day of days) {
    const prev = groups[groups.length - 1];
    if (prev && prev.name === day.name && (new Date(`${day.date}T00:00:00`).getTime() - new Date(`${prev.last}T00:00:00`).getTime()) <= 86400000) prev.last = day.date;
    else groups.push({ name: day.name, first: day.date, last: day.date });
  }
  return groups.map((g) => `${g.name} (${g.first === g.last ? short(g.first) : `${short(g.first)} – ${short(g.last)}`})`);
}

/**
 * Attendance history with filters: employee (admins only), period type (week / month / year)
 * and which week, month or year. Shows a summary and the matching records.
 */
export default function AttendanceHistory({ employees, showEmployeeFilter = true, live, title = "Attendance history", statusOf, soFar = true }: { employees: Employee[]; showEmployeeFilter?: boolean; live?: LiveAttendance; title?: string; statusOf?: (record: AttendanceRecord) => string; soFar?: boolean }) {
  const [person, setPerson] = useState("all");
  const [kind, setKind] = useState<PeriodKind>("month");
  const options = useMemo(() => periodOptions(kind), [kind]);
  const [periodValue, setPeriodValue] = useState(options[0].value);
  const period = options.find((option) => option.value === periodValue) ?? options[0];

  const people = useMemo(() => (person === "all" ? employees : employees.filter((e) => e.id === person)), [employees, person]);
  const records = useMemo(() => recordsBetween(people, period.start, period.end, live), [people, period, live]);
  const sum = summarize(records);
  // With statusOf (admin Attendance), office staff count as "Office" rather than On site / Off site.
  const label = (r: AttendanceRecord) => (statusOf ? statusOf(r) : r.status);
  const officeCount = statusOf ? records.filter((r) => label(r) === "Office").length : 0;
  const onSite = statusOf ? records.filter((r) => label(r) === "On site").length : sum.onSite;
  const offSite = statusOf ? records.filter((r) => label(r) === "Off site").length : sum.offSite;
  const holidays = useMemo(() => holidaysBetween(period.start, period.end > new Date() ? new Date() : period.end), [period]);

  const changeKind = (next: PeriodKind) => { setKind(next); setPeriodValue(periodOptions(next)[0].value); };
  const exportCsv = () => downloadCsv(`attendance-${period.value}${person === "all" ? "" : `-${people[0]?.name.toLowerCase()}`}.csv`,
    ["Date", "Employee", "Status", "Check in", "Check out", "Hours"],
    records.map((r) => [r.date, r.name, r.status, formatClock(r.checkIn), r.live ? "Working" : formatClock(r.checkOut), formatHours(r.minutes)]));

  return <Card flush>
    <PanelHeader padded title={title} subtitle={`${period.label}${person === "all" || !showEmployeeFilter ? "" : ` · ${people[0]?.name}`}`}
      action={<button className="outline" onClick={exportCsv}><Download size={15} /> Export</button>} />
    <div className="history-filters">
      {showEmployeeFilter && <label className="filter-field"><span>Employee</span>
        <select className="filterselect" value={person} onChange={(event) => setPerson(event.target.value)}><option value="all">All employees</option>{employees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</select>
      </label>}
      <div className="filter-field"><span>View by</span>
        <div className="role-switch period-switch" role="group" aria-label="Period type">{(["week", "month", "year"] as PeriodKind[]).map((value) => <button key={value} type="button" className={kind === value ? "active" : ""} aria-pressed={kind === value} onClick={() => changeKind(value)}>{value[0].toUpperCase() + value.slice(1)}</button>)}</div>
      </div>
      <label className="filter-field"><span>{kind === "week" ? "Week" : kind === "month" ? "Month" : "Year"}</span>
        <select className="filterselect" value={period.value} onChange={(event) => setPeriodValue(event.target.value)}>{options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select>
      </label>
    </div>
    <div className="history-summary">
      <div><span>On site</span><strong>{onSite}</strong></div>
      {statusOf ? <div><span>Office</span><strong>{officeCount}</strong></div> : <div><span>Off site</span><strong>{offSite}</strong></div>}
      <div><span>Late</span><strong>{sum.late}</strong></div>
      <div><span>Absent</span><strong>{sum.absent}</strong></div>
      <div><span>On leave</span><strong>{sum.leave}</strong></div>
      <div><span>Total hours</span><strong>{formatHours(sum.totalMinutes)}</strong></div>
      <div><span>Average per day</span><strong>{formatHours(sum.averageMinutes)}</strong></div>
    </div>
    {holidays.length > 0 && <p className="holiday-note">Public holidays in this period (nobody is marked absent): {holidayGroups(holidays).join(" · ")}</p>}
    <AttendanceTable key={`${person}-${period.value}`} records={records} showEmployee={showEmployeeFilter && person === "all"} statusOf={statusOf} soFar={soFar} />
  </Card>;
}
