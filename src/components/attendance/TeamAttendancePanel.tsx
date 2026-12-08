"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Building2, CalendarDays, Clock3, HardHat, MapPinCheck, Timer, Users, UserX } from "lucide-react";
import type { CrewAssignment, Employee, Project } from "@/lib/types";
import type { AttendanceRecord } from "@/lib/attendance";
import { formatHours, holidayName, isWorkday, recordsBetween, summarize, workHours } from "@/lib/attendance";
import { projectOn } from "@/lib/site";
import { shortToday, todayLabel } from "@/lib/utils";
import { Card, PanelHeader } from "@/components/ui/Card";
import StatCard from "@/components/ui/StatCard";
import AttendanceTable from "./AttendanceTable";
import AttendanceHistory from "./AttendanceHistory";
import SiteAttendancePanel from "@/components/site/SiteAttendancePanel";

type Props = { employees: Employee[]; projects: Project[]; crew: CrewAssignment[]; notify: (message: string) => void;
  /** Manager portal: opens on By site and calls the list "My team". */
  team?: boolean };

/**
 * Attendance page with two tabs: everyone (today, then the history) and by site (check-ins per site against the 7:00 shift).
 * Admin and HR see everyone; a manager sees only their team (`employees` is already limited to it) and starts on By site.
 */
export default function TeamAttendancePanel({ employees, projects, crew, notify, team = false }: Props) {
  const [tab, setTab] = useState<"everyone" | "sites">(team ? "sites" : "everyone");
  const tabs = <div className="section-tabs finance-tabs" role="group" aria-label="Attendance views">
    {(team ? [["sites", "By site", MapPinCheck], ["everyone", "My team", Users]] as const : [["everyone", "Everyone", Users], ["sites", "By site", MapPinCheck]] as const).map(([key, label, Icon]) =>
      <button key={key} className={tab === key ? "active" : ""} aria-pressed={tab === key} onClick={() => setTab(key)}><Icon size={15} aria-hidden="true" />{label}</button>)}
  </div>;
  // By site lists only site workers. In Everyone, office staff who are at work show "Office" instead of On site / Off site.
  if (tab === "sites") return <>{tabs}<SiteAttendancePanel employees={employees.filter((e) => e.workMode === "Site")} projects={projects} crew={crew} notify={notify} /></>;
  const office = new Set(employees.filter((e) => e.workMode !== "Site").map((e) => e.id));
  const statusOf = (r: AttendanceRecord) => (office.has(r.employeeId) && (r.status === "On site" || r.status === "Off site") ? "Office" : r.status);
  return <EveryoneView employees={employees} projects={projects} crew={crew} tabs={tabs} statusOf={statusOf} office={office} />;
}

function EveryoneView({ employees, projects, crew, tabs, statusOf, office }: { employees: Employee[]; projects: Project[]; crew: CrewAssignment[]; tabs: ReactNode; statusOf: (record: AttendanceRecord) => string; office: Set<string> }) {
  // Refresh "today" every minute so live hours keep moving.
  const [tick, setTick] = useState(0);
  useEffect(() => { const timer = window.setInterval(() => setTick((t) => t + 1), 60000); return () => window.clearInterval(timer); }, []);
  // Show today once anyone has checked in; before that (early morning or a weekend) show the latest workday.
  const view = useMemo(() => {
    void tick;
    const now = new Date();
    const today = recordsBetween(employees, now, now, undefined, now);
    if (today.some((r) => r.checkIn !== null)) return { records: today, title: "Today's attendance", subtitle: todayLabel(), hint: `Today · ${shortToday()}` };
    let day = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
    while (!isWorkday(day)) day = new Date(day.getFullYear(), day.getMonth(), day.getDate() - 1);
    const label = day.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" });
    return { records: recordsBetween(employees, day, day, undefined, now), title: "Latest workday", subtitle: `${label} · ${isWorkday(now) ? "nobody has checked in yet today" : `today is ${holidayName(now) ?? "Friday, the weekly day off"}, so nobody is marked absent`}`, hint: day.toLocaleDateString("en-US", { weekday: "short", day: "numeric", month: "short" }) };
  }, [employees, tick]);
  const sum = summarize(view.records);
  const site = view.records.filter((r) => !office.has(r.employeeId));
  const onSite = site.filter((r) => r.status === "On site").length;
  const away = site.filter((r) => r.status === "Off site").length;
  const inOffice = view.records.filter((r) => office.has(r.employeeId) && (r.status === "On site" || r.status === "Off site")).length;
  // Site filter for the history: the sites anyone in this list has been assigned to.
  const siteIds = new Set(crew.filter((c) => employees.some((e) => e.id === c.employeeId)).map((c) => c.projectId));
  const sites = projects.filter((p) => siteIds.has(p.id)).map((p) => ({ id: p.id, name: p.name }));
  const siteOn = useMemo(() => (employeeId: string, date: string) => projectOn(crew, employeeId, date), [crew]);

  return <>
    {tabs}
    <section className="stats six">
      <StatCard label="On site" value={String(onSite)} hint={away ? `${away} site worker${away === 1 ? "" : "s"} off site` : view.hint} icon={HardHat} tone="indigo" />
      <StatCard label="Office" value={String(inOffice)} hint="Office staff at work" icon={Building2} tone="violet" />
      <StatCard label="Late" value={String(sum.late)} hint="In after start + 15 min" icon={Clock3} tone="amber" />
      <StatCard label="Absent" value={String(sum.absent)} hint="No approved leave" icon={UserX} tone="coral" />
      <StatCard label="On leave" value={String(sum.leave)} hint={view.hint} icon={CalendarDays} tone="sky" />
      <StatCard label="Overtime" value={formatHours(sum.overtimeMinutes)} hint={`Beyond ${workHours()} h a day`} icon={Timer} tone="violet" />
    </section>
    <Card flush>
      <PanelHeader padded title={view.title} subtitle={view.subtitle} />
      <AttendanceTable records={view.records} showDate={false} statusOf={statusOf} soFar={false} />
    </Card>
    <div className="section-gap" />
    <AttendanceHistory employees={employees} statusOf={statusOf} soFar={false} sites={sites} siteOn={siteOn} />
  </>;
}
