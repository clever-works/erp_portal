"use client";

import { useState, type FormEvent } from "react";
import { Download, Plus } from "lucide-react";
import type { CrewAssignment, Employee, Project, Skill, SkillCategory } from "@/lib/types";
import { fieldDepartments } from "@/lib/data";
import { downloadCsv } from "@/lib/utils";
import { Card } from "@/components/ui/Card";
import SearchBox from "@/components/ui/SearchBox";
import Modal, { ModalActions } from "@/components/ui/Modal";
import { MiniAvatar } from "@/components/ui/Avatar";
import Paged from "@/components/ui/Paged";
import { SkillChips } from "@/components/skills/SkillsView";
import SkillPicker from "@/components/skills/SkillPicker";

type Props = {
  employees: Employee[]; projects: Project[]; crew: CrewAssignment[]; catalog: SkillCategory[];
  onChangeSkills: (employeeId: string, skills: Skill[]) => void; onAddSkill: (category: string, name: string) => void; notify: (message: string) => void;
};

/** Admin page: each field worker's trades and whether they are free; filter, export, edit a worker's trades. */
export default function SkillsTradesPanel({ employees, projects, crew, catalog, onChangeSkills, onAddSkill, notify }: Props) {
  const trades = catalog.flatMap((c) => c.skills);
  const [addingSkill, setAddingSkill] = useState(false);
  const [trade, setTrade] = useState("Any trade");
  const [availability, setAvailability] = useState("Everyone");
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<string | null>(null);

  // Field crews, plus anyone else who has a skill from the list (e.g. IT & Networking staff).
  const workers = employees.filter((e) => e.status !== "Inactive" && (fieldDepartments.includes(e.department) || e.skills.some((s) => trades.includes(s.name))));
  const siteOf = (id: string) => projects.find((p) => p.id === crew.find((c) => c.employeeId === id)?.projectId);

  const rows = workers.filter((e) => {
    if (trade !== "Any trade" && !e.skills.some((s) => s.name === trade)) return false;
    if (availability === "Available" && siteOf(e.id)) return false;
    if (availability === "On a site" && !siteOf(e.id)) return false;
    return `${e.name} ${e.role} ${e.skills.map((s) => s.name).join(" ")}`.toLowerCase().includes(query.toLowerCase());
  });
  const editingWorker = employees.find((e) => e.id === editing);

  const exportCsv = () => {
    downloadCsv("skills.csv", ["Employee ID", "Worker", "Job type", "Current site", ...trades],
      rows.map((e) => [e.id, e.name, e.role, siteOf(e.id)?.name ?? "Available", ...trades.map((t) => (e.skills.some((s) => s.name === t) ? "Yes" : ""))]));
    notify(`${rows.length} worker${rows.length === 1 ? "" : "s"} exported`);
  };

  return <>
    <div className="filters page-filters">
      <SearchBox label="Search workers" placeholder="Search…" value={query} onChange={setQuery} />
      <select className="filterselect" aria-label="Filter by trade" value={trade} onChange={(e) => setTrade(e.target.value)}><option value="Any trade">All skills</option>{catalog.map((c) => <optgroup key={c.name} label={c.name}>{c.skills.map((t) => <option key={t}>{t}</option>)}</optgroup>)}</select>
      <select className="filterselect" aria-label="Filter by availability" value={availability} onChange={(e) => setAvailability(e.target.value)}><option value="Everyone">All</option><option>Available</option><option>On a site</option></select>
      <span className="filters-count">{rows.length} worker{rows.length === 1 ? "" : "s"}</span>
      <button className="outline" disabled={rows.length === 0} onClick={exportCsv}><Download size={15} aria-hidden="true" /> Export</button>
      <button className="outline" onClick={() => setAddingSkill(true)}><Plus size={15} aria-hidden="true" /> Add skill</button>
    </div>

    <Card flush>
      <Paged rows={rows} resetKey={`${trade}|${availability}|${query}`}>{(visible) => <div className="tablewrap" role="region" aria-label="Skills" tabIndex={0}>
        <table className="table" aria-label="Workers, job types and skills">
          <thead><tr><th scope="col">Worker</th><th scope="col">Job type</th><th scope="col">Skills</th><th scope="col">Current site</th><th scope="col" className="actions-col"><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>{visible.map((e) => <tr key={e.id}>
            <td><div className="person"><MiniAvatar initials={e.initials} color={e.color} /><strong className="strong-cell">{e.name}</strong></div></td>
            <td>{e.role}</td>
            <td className="wrap-cell"><SkillChips skills={e.skills} empty="—" hideLevel /></td>
            <td>{siteOf(e.id)?.name ?? <span className="badge success">Available</span>}</td>
            <td className="actions-col"><button className="outline small-btn" onClick={() => setEditing(e.id)}>Edit</button></td>
          </tr>)}</tbody>
        </table>
      </div>}</Paged>
      {rows.length === 0 && <div className="emptystate" role="status">No workers match these filters.</div>}
    </Card>

    {editingWorker && <TradesModal employee={editingWorker} catalog={catalog} onClose={() => setEditing(null)} onChange={(skills) => onChangeSkills(editingWorker.id, skills)} />}
    {addingSkill && <AddSkillModal catalog={catalog} onClose={() => setAddingSkill(false)} onAdd={(category, name) => { onAddSkill(category, name); setAddingSkill(false); }} />}
  </>;
}

/** Edit one worker's skills: tick them by category; ticked skills show as chips. */
function TradesModal({ employee, catalog, onChange, onClose }: { employee: Employee; catalog: SkillCategory[]; onChange: (skills: Skill[]) => void; onClose: () => void }) {
  const toggle = (name: string) => {
    const existing = employee.skills.find((s) => s.name === name);
    onChange(existing ? employee.skills.filter((s) => s.id !== existing.id) : [...employee.skills, { id: Date.now(), name, level: "Intermediate" }]);
  };
  return <Modal labelledBy="trades-title" onClose={onClose} className="wide">
    <h2 id="trades-title">{employee.name}&apos;s skills</h2>
    <p>{employee.role}</p>
    <SkillPicker catalog={catalog} selected={employee.skills.map((s) => s.name)} onToggle={toggle} idPrefix="trades" summary={false} />
    {employee.skills.length > 0 && <SkillChips skills={employee.skills} hideLevel
      onRemove={(id) => onChange(employee.skills.filter((s) => s.id !== id))} />}
    <ModalActions><button className="primary" onClick={onClose}>Done</button></ModalActions>
  </Modal>;
}

/** Add a new skill to a category so it can be picked for workers. */
function AddSkillModal({ catalog, onAdd, onClose }: { catalog: SkillCategory[]; onAdd: (category: string, name: string) => void; onClose: () => void }) {
  const [category, setCategory] = useState(catalog[0]?.name ?? "General");
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const clean = name.trim().replace(/\s+/g, " ");
    if (!clean) return setError("Enter the skill name.");
    if (catalog.some((c) => c.skills.some((s) => s.toLowerCase() === clean.toLowerCase()))) return setError("That skill is already on the list.");
    onAdd(category, clean);
  };
  return <Modal labelledBy="add-skill-title" onClose={onClose}>
    <h2 id="add-skill-title">Add skill</h2>
    <form className="employee-form" onSubmit={submit} noValidate>
      <div className="formrow wide"><label htmlFor="new-skill-category">Category</label>
        <select id="new-skill-category" value={category} onChange={(e) => setCategory(e.target.value)}>{catalog.map((c) => <option key={c.name}>{c.name}</option>)}</select></div>
      <div className="formrow wide"><label htmlFor="new-skill-name">Skill</label>
        <input id="new-skill-name" autoFocus placeholder="e.g. Fire alarm systems" value={name} onChange={(e) => { setName(e.target.value); setError(""); }} />
        {error && <p className="field-error" role="alert">{error}</p>}</div>
      <ModalActions><button type="button" className="outline" onClick={onClose}>Cancel</button><button type="submit" className="primary"><Plus size={15} /> Add skill</button></ModalActions>
    </form>
  </Modal>;
}
