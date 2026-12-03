"use client";

import { useState, type FormEvent } from "react";
import { AlertOctagon, CheckCircle2, Download, Plus, ShieldCheck, TriangleAlert } from "lucide-react";
import type { Employee, Incident, Project } from "@/lib/types";
import { fieldDepartments, incidentTypes } from "@/lib/data";
import { daysUntil, formatDate } from "@/lib/documents";
import { downloadCsv, localDateKey } from "@/lib/utils";
import Bento from "@/components/ui/Bento";
import { Card, PanelHeader } from "@/components/ui/Card";
import StatCard from "@/components/ui/StatCard";
import SearchBox from "@/components/ui/SearchBox";
import Badge from "@/components/ui/Badge";
import Modal, { ModalActions } from "@/components/ui/Modal";

type Props = {
  incidents: Incident[]; projects: Project[]; employees: Employee[]; reporter: string;
  adding: boolean; onCloseAdd: () => void; onChange: (incidents: Incident[]) => void; notify: (message: string) => void;
};

/** Admin page: log of accidents, near misses, first aid and unsafe conditions per site, with the action taken and open / closed status. */
export default function SafetyPanel({ incidents, projects, employees, reporter, adding, onCloseAdd, onChange, notify }: Props) {
  const [query, setQuery] = useState("");
  const [site, setSite] = useState("All sites");
  const [type, setType] = useState("All types");
  const [status, setStatus] = useState("All");
  const [closing, setClosing] = useState<Incident | null>(null);

  const projectName = (id: string) => projects.find((p) => p.id === id)?.name ?? id;
  const names = (ids: string[]) => ids.map((id) => employees.find((e) => e.id === id)?.name ?? id).join(", ");
  const sorted = [...incidents].sort((a, b) => `${b.date}${b.time}`.localeCompare(`${a.date}${a.time}`));
  const rows = sorted.filter((i) => (site === "All sites" || i.projectId === site) && (type === "All types" || i.type === type) && (status === "All" || i.status === status)
    && `${i.description} ${i.action} ${projectName(i.projectId)} ${names(i.employeeIds)} ${i.reportedBy}`.toLowerCase().includes(query.toLowerCase()));

  const lastAccident = sorted.find((i) => i.type === "Accident");
  const daysSafe = lastAccident ? -daysUntil(lastAccident.date) : null;
  const thisMonth = localDateKey(new Date()).slice(0, 7);
  const monthCount = incidents.filter((i) => i.date.startsWith(thisMonth)).length;
  const open = incidents.filter((i) => i.status === "Open");

  const exportCsv = () => {
    downloadCsv("safety-incidents.csv", ["ID", "Date", "Time", "Site", "Type", "Severity", "People involved", "What happened", "Action taken", "Reported by", "Status", "Closed on"],
      rows.map((i) => [String(i.id), i.date, i.time, projectName(i.projectId), i.type, i.severity, names(i.employeeIds), i.description, i.action, i.reportedBy, i.status, i.closedOn ?? ""]));
    notify(`${rows.length} incident${rows.length === 1 ? "" : "s"} exported`);
  };

  return <>
    <Bento>
      <StatCard className="span-3" label="Days without an accident" value={daysSafe === null ? "—" : String(daysSafe)} hint={lastAccident ? `last one ${formatDate(lastAccident.date)}` : "no accidents logged"} icon={ShieldCheck} tone="emerald" />
      <StatCard className="span-3" label="Open incidents" value={String(open.length)} hint={`${open.filter((i) => i.severity === "High").length} high severity`} icon={AlertOctagon} tone="coral" />
      <StatCard className="span-3" label="Near misses" value={String(incidents.filter((i) => i.type === "Near miss").length)} hint="logged in total" icon={TriangleAlert} tone="amber" />
      <StatCard className="span-3" label="This month" value={String(monthCount)} hint="incidents of any type" icon={CheckCircle2} tone="indigo" />
    </Bento>

    <div className="filters page-filters">
      <SearchBox label="Search incidents" placeholder="Search what happened, site or person…" value={query} onChange={setQuery} />
      <select className="filterselect" aria-label="Filter by site" value={site} onChange={(e) => setSite(e.target.value)}><option>All sites</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
      <select className="filterselect" aria-label="Filter by type" value={type} onChange={(e) => setType(e.target.value)}><option>All types</option>{incidentTypes.map((t) => <option key={t}>{t}</option>)}</select>
      <select className="filterselect" aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value)}><option>All</option><option>Open</option><option>Closed</option></select>
      <span className="filters-count">{rows.length} incident{rows.length === 1 ? "" : "s"}</span>
      <button className="outline" disabled={rows.length === 0} onClick={exportCsv}><Download size={15} aria-hidden="true" /> Export CSV</button>
    </div>

    <Card>
      <PanelHeader title="Incident log" subtitle="Newest first. Close an incident once the corrective action is done." />
      {rows.length === 0 && <div className="emptystate" role="status">No incidents match these filters.</div>}
      <div className="list">{rows.map((i) => <article className="incident" key={i.id}>
        <div className="incident-head">
          <Badge value={i.type} /><Badge value={i.severity} />
          <strong>{projectName(i.projectId)}</strong>
          <small>{formatDate(i.date)} at {i.time} · reported by {i.reportedBy}</small>
          <span className="incident-status"><Badge value={i.status} /></span>
        </div>
        <p>{i.description}</p>
        {i.employeeIds.length > 0 && <p className="incident-meta"><b>People involved:</b> {names(i.employeeIds)}</p>}
        <p className="incident-meta"><b>Action taken:</b> {i.action || "Not recorded yet."}</p>
        {i.status === "Open"
          ? <div className="leave-buttons"><button className="outline success small-btn" onClick={() => setClosing(i)}><CheckCircle2 size={14} /> Close incident</button></div>
          : <p className="incident-meta muted">Closed {i.closedOn ? formatDate(i.closedOn) : ""}</p>}
      </article>)}</div>
    </Card>

    {adding && <IncidentModal projects={projects} employees={employees} onClose={onCloseAdd} onCreate={(draft) => {
      onChange([{ ...draft, id: Date.now(), status: "Open", reportedBy: reporter }, ...incidents]); onCloseAdd();
      notify(`${draft.type} logged for ${projectName(draft.projectId)}`);
    }} />}
    {closing && <CloseModal incident={closing} onClose={() => setClosing(null)} onConfirm={(action) => {
      onChange(incidents.map((i) => (i.id === closing.id ? { ...i, action, status: "Closed", closedOn: localDateKey(new Date()) } : i)));
      setClosing(null); notify("Incident closed");
    }} />}
  </>;
}

type Draft = Omit<Incident, "id" | "status" | "reportedBy" | "closedOn">;

function IncidentModal({ projects, employees, onCreate, onClose }: { projects: Project[]; employees: Employee[]; onCreate: (draft: Draft) => void; onClose: () => void }) {
  const now = new Date();
  const [form, setForm] = useState<Draft>({ date: localDateKey(now), time: `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`, projectId: projects.find((p) => p.status === "Active")?.id ?? projects[0]?.id ?? "", type: "Near miss", severity: "Medium", employeeIds: [], description: "", action: "" });
  const [error, setError] = useState("");
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!form.projectId) { setError("Choose the site."); return; }
    if (form.date > localDateKey(new Date())) { setError("The date can't be in the future."); return; }
    if (!form.description.trim()) { setError("Describe what happened."); return; }
    onCreate({ ...form, description: form.description.trim(), action: form.action.trim() });
  };
  const toggle = (id: string) => setForm({ ...form, employeeIds: form.employeeIds.includes(id) ? form.employeeIds.filter((x) => x !== id) : [...form.employeeIds, id] });
  return <Modal labelledBy="incident-title" onClose={onClose} className="employee-form-modal">
    <h2 id="incident-title">Log an incident</h2>
    <p>Record it the same day, even if no one was hurt. Near misses help prevent accidents.</p>
    <form className="employee-form" onSubmit={submit} noValidate>
      <fieldset><legend>What and where</legend>
        <div className="formrow"><label htmlFor="inc-type">Type</label><select id="inc-type" autoFocus value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as Incident["type"] })}>{incidentTypes.map((t) => <option key={t}>{t}</option>)}</select></div>
        <div className="formrow"><label htmlFor="inc-severity">Severity</label><select id="inc-severity" value={form.severity} onChange={(e) => setForm({ ...form, severity: e.target.value as Incident["severity"] })}><option>Low</option><option>Medium</option><option>High</option></select></div>
        <div className="formrow wide"><label htmlFor="inc-site">Site</label><select id="inc-site" value={form.projectId} onChange={(e) => setForm({ ...form, projectId: e.target.value })}>{projects.map((p) => <option key={p.id} value={p.id}>{p.name} · {p.city}</option>)}</select></div>
        <div className="formrow"><label htmlFor="inc-date">Date</label><input id="inc-date" type="date" max={localDateKey(new Date())} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></div>
        <div className="formrow"><label htmlFor="inc-time">Time</label><input id="inc-time" type="time" value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} /></div>
      </fieldset>
      <fieldset><legend>Details</legend>
        <div className="formrow wide"><label htmlFor="inc-desc">What happened</label><textarea id="inc-desc" placeholder="e.g. A bracket fell from the 5th floor landing into the shaft." value={form.description} onChange={(e) => { setForm({ ...form, description: e.target.value }); setError(""); }} /></div>
        <div className="formrow wide"><label htmlFor="inc-action">Action taken (optional)</label><textarea id="inc-action" placeholder="e.g. Stopped work, toolbox talk, added toe boards." value={form.action} onChange={(e) => setForm({ ...form, action: e.target.value })} /></div>
        <div className="formrow wide"><span className="formrow-label">People involved (optional)</span>
          <div className="chip-list">{employees.filter((e) => e.status !== "Inactive" && fieldDepartments.includes(e.department)).map((e) => <label key={e.id} className={`chip${form.employeeIds.includes(e.id) ? " on" : ""}`}><input type="checkbox" checked={form.employeeIds.includes(e.id)} onChange={() => toggle(e.id)} />{e.name}</label>)}</div></div>
      </fieldset>
      {error && <p className="field-error" role="alert">{error}</p>}
      <ModalActions><button type="button" className="outline" onClick={onClose}>Cancel</button><button type="submit" className="primary"><Plus size={15} /> Log incident</button></ModalActions>
    </form>
  </Modal>;
}

function CloseModal({ incident, onConfirm, onClose }: { incident: Incident; onConfirm: (action: string) => void; onClose: () => void }) {
  const [action, setAction] = useState(incident.action);
  return <Modal labelledBy="close-incident-title" onClose={onClose}>
    <h2 id="close-incident-title">Close incident</h2>
    <p>Confirm what was done so it doesn&apos;t happen again.</p>
    <form onSubmit={(e) => { e.preventDefault(); if (action.trim()) onConfirm(action.trim()); }} noValidate>
      <div className="formrow"><label htmlFor="close-action">Corrective action</label><textarea id="close-action" autoFocus value={action} onChange={(e) => setAction(e.target.value)} /></div>
      <ModalActions><button type="button" className="outline" onClick={onClose}>Cancel</button><button type="submit" className="primary" disabled={!action.trim()}><CheckCircle2 size={15} /> Close incident</button></ModalActions>
    </form>
  </Modal>;
}
