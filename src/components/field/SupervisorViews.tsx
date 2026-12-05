"use client";

import { useState } from "react";
import { CheckCheck, ChevronRight, LogOut, PackageX, UserCheck, UserX } from "lucide-react";
import type { CrewAssignment, Employee, FieldMark, Leave, Project, Tool } from "@/lib/types";
import { isWorkday } from "@/lib/attendance";
import { formatDate } from "@/lib/documents";
import Badge from "@/components/ui/Badge";
import { clock, getLocation, supervisedSites, todayKey, todayStatus } from "./fieldLib";
import { LeaveForm, LeaveList, type LeaveDraft } from "./WorkerViews";

type CrewProps = { me: Employee; employees: Employee[]; projects: Project[]; crew: CrewAssignment[] };

const isIn = (status: string) => status === "On site" || status === "Late";

/** Workers on a site today (the supervisor themself is left out: they check in like everyone else). */
const crewAt = ({ me, employees, crew }: CrewProps, projectId: string) =>
  crew.filter((c) => c.projectId === projectId && c.employeeId !== me.id).map((c) => employees.find((e) => e.id === c.employeeId)).filter((e): e is Employee => !!e && e.status !== "Inactive");

/**
 * A backup supervisor only marks attendance when the main supervisor isn't on site today.
 * Returns why marking is blocked, or null when this person may mark.
 */
function blockedReason(props: CrewProps, site: Project) {
  if (site.supervisorId === props.me.id) return null;
  const main = props.employees.find((e) => e.id === site.supervisorId);
  if (main && isIn(todayStatus(main, props.crew))) return `${main.name} is on site today and marks attendance here.`;
  return null;
}

/** Home card: how many of the crew are in today, per site. */
export function CrewCard(props: CrewProps & { onOpen: () => void }) {
  const sites = supervisedSites(props.projects, props.me.id);
  if (!sites.length) return null;
  return <section className="fp-card">
    <h2><UserCheck size={18} /> Crew today</h2>
    {sites.map((site) => {
      const people = crewAt(props, site.id);
      const inNow = people.filter((e) => isIn(todayStatus(e, props.crew))).length;
      return <button key={site.id} className="fp-siterow" onClick={props.onOpen}>
        <span><b>{site.name}</b><small>{site.supervisorId === props.me.id ? "Your site" : "Backup"} · {inNow} of {people.length} in</small></span><ChevronRight size={20} />
      </button>;
    })}
  </section>;
}

/** Mark each worker present or absent (with time and location), or everyone present at once. */
export function CrewView(props: CrewProps & { marks: FieldMark[]; onSaveMarks: (changes: FieldMark[]) => void; notify: (m: string) => void }) {
  const { me, crew, marks, onSaveMarks, notify } = props;
  const [busy, setBusy] = useState("");
  const sites = supervisedSites(props.projects, me.id);
  const today = todayKey();
  if (!isWorkday(new Date())) return <p className="fp-muted center">Day off today. Attendance opens on the next workday.</p>;
  if (!sites.length) return <p className="fp-muted center">You are not supervising a site right now.</p>;

  const mark = async (site: Project, people: Employee[], status: FieldMark["status"], key: string) => {
    setBusy(key);
    const location = status === "Present" ? await getLocation() : null;
    const now = new Date().toISOString();
    onSaveMarks(people.map((e) => ({ date: today, employeeId: e.id, projectId: site.id, status, checkInAt: status === "Present" ? now : undefined, location, markedBy: me.name, self: false })));
    setBusy("");
    notify(people.length === 1 ? `${people[0].name} marked ${status.toLowerCase()}` : `${people.length} workers marked present`);
  };
  const checkOutAll = (people: Employee[]) => {
    const now = new Date().toISOString();
    const open = marks.filter((m) => m.date === today && m.status === "Present" && !m.checkOutAt && people.some((e) => e.id === m.employeeId));
    onSaveMarks(open.map((m) => ({ ...m, checkOutAt: now })));
    notify(`${open.length} worker${open.length === 1 ? "" : "s"} checked out at ${clock(now)}`);
  };

  return <>{sites.map((site) => {
    const people = crewAt(props, site.id);
    const blocked = blockedReason(props, site);
    const markOf = (e: Employee) => marks.find((m) => m.employeeId === e.id && m.date === today);
    const unmarked = people.filter((e) => !markOf(e) && !["On leave"].includes(todayStatus(e, crew)));
    const stillIn = people.filter((e) => { const m = markOf(e); return m?.status === "Present" && !m.checkOutAt; });
    return <section key={site.id} className="fp-card fp-crew">
      <h2>{site.name}</h2>
      <p className="fp-muted small">{site.supervisorId === me.id ? "You are the supervisor" : "You are the backup supervisor"} · {people.length} worker{people.length === 1 ? "" : "s"}</p>
      {blocked ? <p className="fp-big-note">{blocked}</p> : <>
        {people.length === 0 && <p className="fp-muted">No workers assigned. Ask the office to add your crew.</p>}
        <ul className="fp-list">{people.map((e) => {
          const status = todayStatus(e, crew); const m = markOf(e);
          return <li key={e.id}>
            <span><b>{e.name}</b><small>{e.role}{m?.checkInAt ? ` · in ${clock(m.checkInAt)}` : ""}{m?.checkOutAt ? ` · out ${clock(m.checkOutAt)}` : ""}{m && !m.self ? "" : m?.self ? " · self check-in" : ""}</small></span>
            {status === "On leave" ? <Badge value="On leave" /> : <span className="fp-mark">
              <button className={`fp-markbtn yes${m?.status === "Present" ? " active" : ""}`} aria-pressed={m?.status === "Present"} disabled={!!busy || m?.status === "Present"} onClick={() => mark(site, [e], "Present", e.id)} aria-label={`Mark ${e.name} present`}><UserCheck size={20} /></button>
              <button className={`fp-markbtn no${m?.status === "Absent" ? " active" : ""}`} aria-pressed={m?.status === "Absent"} disabled={!!busy || m?.status === "Absent"} onClick={() => mark(site, [e], "Absent", e.id)} aria-label={`Mark ${e.name} absent`}><UserX size={20} /></button>
            </span>}
          </li>;
        })}</ul>
        {unmarked.length > 0 && <button className="fp-bigbtn small" disabled={!!busy} onClick={() => mark(site, unmarked, "Present", site.id)}><CheckCheck size={22} /> {busy === site.id ? "Getting location…" : `Mark all present (${unmarked.length})`}</button>}
        {stillIn.length > 0 && <button className="fp-btn ghost wide" onClick={() => checkOutAll(stillIn)}><LogOut size={18} /> End of day: check out {stillIn.length}</button>}
      </>}
    </section>;
  })}</>;
}

/** Request leave on behalf of a worker on one of this supervisor's sites. */
export function WorkerLeaveView(props: CrewProps & { leaves: Leave[]; onSubmit: (worker: Employee, draft: LeaveDraft) => void }) {
  const workers = supervisedSites(props.projects, props.me.id).flatMap((s) => crewAt(props, s.id));
  const [workerId, setWorkerId] = useState(workers[0]?.id ?? "");
  const worker = workers.find((w) => w.id === workerId);
  if (!workers.length) return <p className="fp-muted center">No workers on your sites.</p>;
  return <>
    <div className="fp-card fp-form"><label>Worker<select value={workerId} onChange={(e) => setWorkerId(e.target.value)}>{workers.map((w) => <option key={w.id} value={w.id}>{w.name} · {w.role}</option>)}</select></label></div>
    {worker && <LeaveForm key={worker.id} existing={props.leaves.filter((l) => l.name === worker.name)} who={worker.name} submitLabel={`Send for ${worker.name}`} onSubmit={(draft) => props.onSubmit(worker, draft)} />}
    {worker && <><h2 className="fp-subhead">{worker.name}&apos;s requests</h2><LeaveList items={props.leaves.filter((l) => l.name === worker.name)} empty="No leave requests yet." /></>}
  </>;
}

/** Tools out at this supervisor's sites; report one as missing. */
export function SiteToolsView({ me, tools, projects, employees, onReportMissing }: { me: Employee; tools: Tool[]; projects: Project[]; employees: Employee[]; onReportMissing: (tool: Tool) => void }) {
  const sites = supervisedSites(projects, me.id);
  const here = tools.filter((t) => t.status === "Issued" && sites.some((s) => s.id === t.projectId));
  if (!here.length) return <p className="fp-muted center">No tools are out at your sites.</p>;
  const today = todayKey();
  return <ul className="fp-list">{here.map((t) => {
    const late = !!t.dueBack && t.dueBack < today;
    return <li key={t.id} className={late ? "warn" : ""}>
      <span><b>{t.name}</b><small>{t.serial} · {projects.find((p) => p.id === t.projectId)?.name}{t.employeeId ? ` · with ${employees.find((e) => e.id === t.employeeId)?.name}` : ""}</small>
        {t.dueBack && <small className={late ? "fp-strong" : ""}>{late ? "Overdue since" : "Due back"} {formatDate(t.dueBack)}</small>}</span>
      <button className="fp-btn ghost" onClick={() => onReportMissing(t)} aria-label={`Report ${t.name} missing`}><PackageX size={17} /> Missing</button>
    </li>;
  })}</ul>;
}
