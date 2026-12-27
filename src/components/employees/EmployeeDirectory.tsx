"use client";

import { useMemo, useState } from "react";
import { Download, Users } from "lucide-react";
import type { Dependent, Employee, SkillLevel } from "@/lib/types";
import { skillLevels } from "@/lib/data";
import { exportEmployeesCsv } from "@/lib/exports";
import { fileSlug } from "@/lib/utils";
import { Card } from "@/components/ui/Card";
import SearchBox from "@/components/ui/SearchBox";
import { levelRank } from "@/components/skills/SkillsView";
import EmployeeTable from "./EmployeeTable";
import DependentsPanel from "./DependentsPanel";
import { useBackLayer } from "@/lib/backStack";

/**
 * Employees page body: search (also matches skills), employment status (Active / On leave / Inactive),
 * work mode (Site / Office), skill + minimum level, and the table. Inactive people show greyed out.
 * Export CSV downloads only the rows currently shown, named after the active filters.
 */
export default function EmployeeDirectory({ employees, onSelect, onExported, onDependentsChange, notify, showPay = true, editDependents = true }: { /** Off in the Manager portal: team details are view-only. */ editDependents?: boolean; employees: Employee[]; onSelect: (employee: Employee) => void; onExported?: (count: number) => void; onDependentsChange: (employeeId: string, dependents: Dependent[]) => void; notify: (message: string) => void; /** Off for HR: no salary or bank columns, in the table or the CSV. */ showPay?: boolean }) {
  const [showDependents, setShowDependents] = useState(false);
  useBackLayer(showDependents, () => setShowDependents(false));
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("All statuses");
  const [mode, setMode] = useState("All work modes");
  const [skill, setSkill] = useState("Any skill");
  const [minLevel, setMinLevel] = useState<"Any level" | SkillLevel>("Any level");

  const allSkills = useMemo(() => [...new Set(employees.flatMap((e) => (e.skills ?? []).map((s) => s.name)))].sort((a, b) => a.localeCompare(b)), [employees]);

  const filtered = useMemo(() => employees.filter((person) => {
    const skills = person.skills ?? [];
    // The person's own fields only (not e.g. the Manager column), so searching "Faisal" finds Faisal, not everyone he manages.
    const d = person.details ?? {};
    const text = `${person.id} ${person.name} ${person.email} ${person.department} ${person.role} ${person.workMode} ${person.phone} ${person.extension} ${skills.map((s) => s.name).join(" ")} ${d.nationality ?? ""} ${d.profession ?? ""} ${d.workLocation ?? ""} ${showPay ? d.iban ?? "" : ""} ${(person.documents ?? []).map((doc) => doc.number).join(" ")}`.toLowerCase();
    if (!text.includes(query.toLowerCase())) return false;
    if (status !== "All statuses" && person.status !== status) return false;
    if (mode !== "All work modes" && person.workMode !== mode) return false;
    if (skill !== "Any skill" || minLevel !== "Any level") {
      const need = minLevel === "Any level" ? 1 : levelRank[minLevel];
      return skills.some((s) => (skill === "Any skill" || s.name === skill) && levelRank[s.level] >= need);
    }
    return true;
  }), [employees, query, status, mode, skill, minLevel, showPay]);

  if (showDependents) return <DependentsPanel employees={employees} onBack={() => setShowDependents(false)} onChange={onDependentsChange} notify={notify} />;

  return <>
    <div className="filters">
      <SearchBox label="Search employees" placeholder="Search name, ID, job, phone or skill…" value={query} onChange={setQuery} />
      <select className="filterselect" aria-label="Filter by employment status" value={status} onChange={(event) => setStatus(event.target.value)}><option>All statuses</option><option>Active</option><option>On leave</option><option>Inactive</option></select>
      <select className="filterselect" aria-label="Filter by work mode" value={mode} onChange={(event) => setMode(event.target.value)}><option>All work modes</option><option>Site</option><option>Office</option></select>
      <select className="filterselect" aria-label="Filter by skill" value={skill} onChange={(event) => setSkill(event.target.value)}><option>Any skill</option>{allSkills.map((s) => <option key={s}>{s}</option>)}</select>
      <select className="filterselect" aria-label="Minimum skill level" value={minLevel} onChange={(event) => setMinLevel(event.target.value as "Any level" | SkillLevel)}><option>Any level</option>{skillLevels.map((l) => <option key={l} value={l}>{l === "Advanced" ? "Advanced" : `${l} or above`}</option>)}</select>
      <span className="filters-count">{filtered.length} team members</span>
      <button className="outline" disabled={filtered.length === 0} onClick={() => {
        const parts = [status !== "All statuses" && status, mode !== "All work modes" && mode, skill !== "Any skill" && skill, minLevel !== "Any level" && `${minLevel}-plus`, query.trim() && `search-${query.trim()}`].filter(Boolean) as string[];
        exportEmployeesCsv(filtered, `${["employees", ...parts.map(fileSlug)].join("-")}.csv`, showPay);
        onExported?.(filtered.length);
      }}><Download size={15} aria-hidden="true" /> Export CSV</button>
      {editDependents && <button className="outline" onClick={() => setShowDependents(true)}><Users size={15} aria-hidden="true" /> Dependents</button>}
    </div>
    <Card flush>
      <EmployeeTable employees={filtered} onSelect={onSelect} showPay={showPay} resetKey={[query, status, mode, skill, minLevel].join("|")} />
      {filtered.length === 0 && <div className="emptystate">No employees match these filters.</div>}
    </Card>
  </>;
}
