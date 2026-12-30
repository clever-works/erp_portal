"use client";

import { useState } from "react";
import { FolderKanban, Plus, X } from "lucide-react";
import type { CrewAssignment, Employee, Project } from "@/lib/types";
import { fieldDepartments, projectStatuses } from "@/lib/data";
import { formatDate } from "@/lib/documents";
import Badge from "@/components/ui/Badge";
import Modal, { ModalActions } from "@/components/ui/Modal";
import { MiniAvatar } from "@/components/ui/Avatar";
import DocIssueTag from "@/components/documents/DocIssueTag";

type ProjectModalProps = {
  project: Project;
  projects: Project[];
  crew: CrewAssignment[];
  employees: Employee[];
  onUpdate: (id: string, patch: Partial<Project>) => void;
  onAssign: (employeeId: string, projectId: string | null) => void;
  onClose: () => void;
  /** Who can be added to the crew (the Manager portal: only the manager's team). Defaults to everyone. */
  crewPool?: Employee[];
};

/** Project details: status, quote and supervisors (saved as you change them), plus the crew on this site. */
export default function ProjectModal({ project, projects, crew, employees, onUpdate, onAssign, onClose, crewPool = employees }: ProjectModalProps) {
  const [pick, setPick] = useState("");
  // The box keeps what was typed (so "1500." can become "1500.50"); the project gets the number.
  const [quoteText, setQuoteText] = useState(project.quote === undefined ? "" : String(project.quote));
  const changeQuote = (typed: string) => {
    const text = typed.replace(/[^\d.]/g, "");
    if (text === "." || (text.match(/\./g) ?? []).length > 1) return;
    setQuoteText(text);
    onUpdate(project.id, { quote: Number(text) > 0 ? Number(text) : undefined });
  };
  const members = crew.filter((c) => c.projectId === project.id)
    .map((c) => ({ ...c, employee: employees.find((e) => e.id === c.employeeId) }))
    .filter((c): c is CrewAssignment & { employee: Employee } => !!c.employee);

  // Workers that can be added: active people not already on this project, field teams first.
  const candidates = crewPool.filter((e) => e.workMode === "Site" && e.status !== "Inactive" && !members.some((m) => m.employeeId === e.id));
  const projectOf = (employeeId: string) => projects.find((p) => p.id === crew.find((c) => c.employeeId === employeeId)?.projectId);
  const available = candidates.filter((e) => fieldDepartments.includes(e.department) && !projectOf(e.id));
  const elsewhere = candidates.filter((e) => fieldDepartments.includes(e.department) && projectOf(e.id));
  const office = candidates.filter((e) => !fieldDepartments.includes(e.department));
  const closed = project.status === "Completed";

  const add = () => { if (pick) { onAssign(pick, project.id); setPick(""); } };

  return <Modal labelledBy="project-title" onClose={onClose} className="user-profile-modal wide" closeLabel="Close project" focusClose>
    <div className="profile-hero">
      <span className="project-icon" aria-hidden="true"><FolderKanban size={22} /></span>
      <div><h2 id="project-title">{project.name}</h2><p>{project.id} · {project.type} · {project.city}</p></div>
      <Badge value={project.status} />
    </div>
    <div className="profile-scroll">
      <section className="profile-group">
        <h3>Site</h3>
        <div className="profile-details">
          <div><small>Client</small><strong>{project.client}</strong></div>
          <div><small>Site address</small><strong>{project.site}, {project.city}</strong></div>
          <div><small>Type of work</small><strong>{project.type}</strong></div>
          <div><small>Timeline</small><strong>{formatDate(project.start)} – {formatDate(project.end)}</strong></div>
        </div>
        {project.notes && <p className="form-hint project-notes">{project.notes}</p>}
      </section>

      <section className="profile-group">
        <h3>Progress</h3>
        <div className="project-controls">
          <div className="formrow"><label htmlFor="project-status">Status</label>
            <select id="project-status" value={project.status} onChange={(e) => onUpdate(project.id, { status: e.target.value as Project["status"] })}>{projectStatuses.map((s) => <option key={s}>{s}</option>)}</select></div>
          <div className="formrow"><label htmlFor="project-supervisor">Supervisor</label>
            <select id="project-supervisor" value={project.supervisorId ?? ""} onChange={(e) => onUpdate(project.id, { supervisorId: e.target.value || undefined })}><option value="">Not assigned</option>{employees.filter((e) => e.status !== "Inactive").map((e) => <option key={e.id} value={e.id}>{e.name} · {e.role}</option>)}</select></div>
          <div className="formrow"><label htmlFor="project-backup">Backup supervisor</label>
            <select id="project-backup" value={project.backupSupervisorId ?? ""} onChange={(e) => onUpdate(project.id, { backupSupervisorId: e.target.value || undefined })}><option value="">None</option>{employees.filter((e) => e.status !== "Inactive" && e.id !== project.supervisorId).map((e) => <option key={e.id} value={e.id}>{e.name} · {e.role}</option>)}</select></div>
          <div className="formrow"><label htmlFor="project-quote">Quoted amount (SAR)</label>
            <input id="project-quote" inputMode="decimal" placeholder="e.g. 450000" value={quoteText} onChange={(e) => changeQuote(e.target.value)} /></div>
        </div>
      </section>

      <section className="profile-group">
        <h3>Crew on this site ({members.length})</h3>
        {members.length === 0 && <p className="form-hint">No one is assigned yet.</p>}
        <div className="list">{members.map((m) => <div className="leaveitem" key={m.employeeId}>
          <MiniAvatar initials={m.employee.initials} color={m.employee.color} />
          <div className="leave-identity"><strong>{m.employee.name}</strong><small>{m.employee.role} · on site since {formatDate(m.since)}</small></div>
          <DocIssueTag employee={m.employee} />
          {m.employee.status === "On leave" && <Badge value="On leave" />}
          <button className="iconbtn reject" aria-label={`Remove ${m.employee.name} from ${project.name}`} title="Remove from this project" onClick={() => onAssign(m.employeeId, null)}><X size={15} /></button>
        </div>)}</div>
        {!closed && <div className="crew-add">
          <select className="filterselect" aria-label="Choose a worker to add" value={pick} onChange={(e) => setPick(e.target.value)}>
            <option value="">Choose a worker…</option>
            {available.length > 0 && <optgroup label="Available">{available.map((e) => <option key={e.id} value={e.id}>{e.name} · {e.role}</option>)}</optgroup>}
            {elsewhere.length > 0 && <optgroup label="On another site (will be moved)">{elsewhere.map((e) => <option key={e.id} value={e.id}>{e.name} · {e.role} · now at {projectOf(e.id)?.name}</option>)}</optgroup>}
            {office.length > 0 && <optgroup label="Office staff">{office.map((e) => <option key={e.id} value={e.id}>{e.name} · {e.role}{projectOf(e.id) ? ` · now at ${projectOf(e.id)?.name}` : ""}</option>)}</optgroup>}
          </select>
          <button className="primary" disabled={!pick} onClick={add}><Plus size={15} /> Add to crew</button>
        </div>}
        {closed && <p className="form-hint">This project is completed, so its crew has been freed up for other sites.</p>}
      </section>
    </div>
    <ModalActions><button className="primary" onClick={onClose}>Done</button></ModalActions>
  </Modal>;
}
