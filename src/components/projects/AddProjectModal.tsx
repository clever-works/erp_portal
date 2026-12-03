"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { Plus } from "lucide-react";
import type { Employee, Project } from "@/lib/types";
import { projectTypes } from "@/lib/data";
import { localDateKey } from "@/lib/utils";
import Modal, { ModalActions } from "@/components/ui/Modal";

const saudiCities = ["Riyadh", "Jeddah", "Makkah", "Madinah", "Dammam", "Al Khobar", "Dhahran", "Jubail", "Taif", "Tabuk", "Abha", "Khamis Mushait", "Buraidah", "Hail", "Najran", "Jazan", "Yanbu"];

export type NewProject = Omit<Project, "id">;

/** Dialog to open a new project at a site: client, address, type of work, quote, dates and supervisor. */
export default function AddProjectModal({ employees, onCreate, onClose }: { employees: Employee[]; onCreate: (project: NewProject) => void; onClose: () => void }) {
  const today = localDateKey(new Date());
  const [form, setForm] = useState({ name: "", client: "", site: "", city: "Riyadh", type: projectTypes[0], start: today, end: "", status: "Planned" as Project["status"], supervisorId: "", quote: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = (key: keyof typeof form) => (value: string) => {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => { if (!current[key]) return current; const next = { ...current }; delete next[key]; return next; });
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const next: Record<string, string> = {};
    if (!form.name.trim()) next.name = "Enter the project or building name.";
    if (!form.client.trim()) next.client = "Enter the client's name.";
    if (!form.city.trim()) next.city = "Enter the city.";
    if (!form.start) next.start = "Choose a start date.";
    if (!form.end) next.end = "Choose a finish date.";
    else if (form.start && form.end < form.start) next.end = "The finish date must be after the start date.";
    const quote = form.quote.trim() ? Number(form.quote.replace(/[^d.]/g, "")) : undefined;
    if (quote !== undefined && !(quote > 0)) next.quote = "Enter the quoted amount in SAR, or leave it empty.";
    setErrors(next);
    if (Object.keys(next).length) return;
    onCreate({ name: form.name.trim(), client: form.client.trim(), site: form.site.trim() || form.city.trim(), city: form.city.trim(), type: form.type, start: form.start, end: form.end, status: form.status, supervisorId: form.supervisorId || undefined, quote });
  };

  const field = (id: string, label: string, input: ReactNode, error?: string, wide = false) => <div className={`formrow${wide ? " wide" : ""}`}><label htmlFor={id}>{label}</label>{input}{error && <p className="field-error" role="alert">{error}</p>}</div>;

  return <Modal labelledBy="project-modal-title" onClose={onClose} className="employee-form-modal">
    <h2 id="project-modal-title">New project</h2>
    <p>Add a site you are working on. You can assign the crew once it is created.</p>
    <form className="employee-form" onSubmit={submit} noValidate>
      <fieldset><legend>Project</legend>
        {field("project-name", "Project / building name", <input id="project-name" autoFocus placeholder="e.g. Al Yasmin Residential Tower" value={form.name} onChange={(e) => set("name")(e.target.value)} />, errors.name, true)}
        {field("project-client", "Client", <input id="project-client" placeholder="e.g. Al Noor Developments" value={form.client} onChange={(e) => set("client")(e.target.value)} />, errors.client)}
        {field("project-type", "Type of work", <select id="project-type" value={form.type} onChange={(e) => set("type")(e.target.value)}>{projectTypes.map((t) => <option key={t}>{t}</option>)}</select>)}
        {field("project-quote", "Quoted amount (SAR)", <input id="project-quote" inputMode="decimal" placeholder="e.g. 450000" value={form.quote} onChange={(e) => set("quote")(e.target.value)} />, errors.quote)}
        {field("project-supervisor", "Site supervisor", <select id="project-supervisor" value={form.supervisorId} onChange={(e) => set("supervisorId")(e.target.value)}><option value="">Not assigned yet</option>{employees.filter((e) => e.status !== "Inactive").map((e) => <option key={e.id} value={e.id}>{e.name} · {e.role}</option>)}</select>)}
      </fieldset>
      <fieldset><legend>Site</legend>
        {field("project-site", "Site address / district", <input id="project-site" placeholder="e.g. Al Yasmin, King Salman Rd" value={form.site} onChange={(e) => set("site")(e.target.value)} />)}
        {field("project-city", "City", <><input id="project-city" list="project-cities" value={form.city} onChange={(e) => set("city")(e.target.value)} /><datalist id="project-cities">{saudiCities.map((c) => <option key={c} value={c} />)}</datalist></>, errors.city)}
      </fieldset>
      <fieldset><legend>Schedule</legend>
        {field("project-start", "Start date", <input id="project-start" type="date" value={form.start} onChange={(e) => set("start")(e.target.value)} />, errors.start)}
        {field("project-end", "Planned finish", <input id="project-end" type="date" min={form.start || undefined} value={form.end} onChange={(e) => set("end")(e.target.value)} />, errors.end)}
        {field("project-status-new", "Status", <select id="project-status-new" value={form.status} onChange={(e) => set("status")(e.target.value)}><option>Planned</option><option>Active</option></select>)}
      </fieldset>
      <ModalActions><button type="button" className="outline" onClick={onClose}>Cancel</button><button type="submit" className="primary"><Plus size={15} /> Create project</button></ModalActions>
    </form>
  </Modal>;
}
