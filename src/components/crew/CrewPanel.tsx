"use client";

import { useState } from "react";
import { Download, FileWarning, HardHat, UserCheck, UserPlus } from "lucide-react";
import type { CrewAssignment, Employee, Project } from "@/lib/types";
import { documentIssue, formatDate } from "@/lib/documents";
import { downloadCsv, fileSlug } from "@/lib/utils";
import Bento from "@/components/ui/Bento";
import { Card, PanelHeader } from "@/components/ui/Card";
import StatCard from "@/components/ui/StatCard";
import SearchBox from "@/components/ui/SearchBox";
import Badge from "@/components/ui/Badge";
import { MiniAvatar } from "@/components/ui/Avatar";
import Paged from "@/components/ui/Paged";
import DocIssueTag from "@/components/documents/DocIssueTag";

type CrewPanelProps = {
  employees: Employee[];
  projects: Project[];
  crew: CrewAssignment[];
  onAssign: (employeeId: string, projectId: string | null) => void;
  onOpenProject: () => void;
  notify: (message: string) => void;
  /** Off for managers: they can't see workers' documents, so a count or "Valid" would be wrong. */
  showDocuments?: boolean;
};

/**
 * Admin page: one row per site worker (work mode "Site", not Inactive) with the site they are on.
 * Office staff never appear or count here, even if an old assignment points at them. Changing the "Assigned to" dropdown
 * assigns, moves or frees the worker. Above it, a card per active site lists who is there.
 */
export default function CrewPanel({ employees, projects, crew, onAssign, onOpenProject, notify, showDocuments = true }: CrewPanelProps) {
  const tile = showDocuments ? "span-3" : "span-4";
  const [query, setQuery] = useState("");
  const [show, setShow] = useState("Everyone");

  // Same rule as the Attendance "By site" tab: only work mode "Site".
  const field = employees.filter((e) => e.workMode === "Site" && e.status !== "Inactive");
  const assignmentOf = (id: string) => crew.find((c) => c.employeeId === id);
  const projectOf = (id: string) => projects.find((p) => p.id === assignmentOf(id)?.projectId);
  const openProjects = projects.filter((p) => p.status !== "Completed");
  const activeSites = projects.filter((p) => p.status === "Active");

  const rows = field.filter((e) => {
    const project = projectOf(e.id);
    const text = `${e.name} ${e.id} ${e.role} ${e.department} ${project?.name ?? ""} ${project?.city ?? ""}`.toLowerCase();
    if (!text.includes(query.toLowerCase())) return false;
    if (show === "On a site") return !!project;
    if (show === "Available") return !project;
    if (show === "Document issues") return !!documentIssue(e);
    return true;
  });

  const assignedField = field.filter((e) => projectOf(e.id));
  const crewWithIssues = field.filter((e) => projectOf(e.id) && documentIssue(e));

  const exportCsv = () => {
    downloadCsv(`${["crew", show !== "Everyone" && fileSlug(show), query.trim() && `search-${fileSlug(query)}`].filter(Boolean).join("-")}.csv`,
      ["Employee ID", "Worker", "Trade", "Department", "Project", "City", "On site since", "Status"],
      rows.map((e) => { const p = projectOf(e.id); return [e.id, e.name, e.role, e.department, p?.name ?? "Available", p?.city ?? "", assignmentOf(e.id)?.since ?? "", e.status]; }));
    notify(`${rows.length} worker${rows.length === 1 ? "" : "s"} exported`);
  };

  return <>
    <Bento>
      <StatCard className={tile} label="Site workers" value={String(field.length)} hint="work mode Site" icon={HardHat} tone="indigo" />
      <StatCard className={tile} label="On a site" value={String(assignedField.length)} hint={`across ${new Set(assignedField.map((e) => projectOf(e.id)?.id)).size} projects`} icon={UserCheck} tone="emerald" />
      <StatCard className={tile} label="Available" value={String(field.length - assignedField.length)} hint="not assigned to any project" icon={UserPlus} tone="sky" />
      {showDocuments && <StatCard className="span-3" label="Crew with document issues" value={String(crewWithIssues.length)} hint="expired or expiring papers" icon={FileWarning} tone="amber" />}

      {activeSites.map((p) => {
        const members = crew.filter((c) => c.projectId === p.id).map((c) => field.find((e) => e.id === c.employeeId)).filter((e): e is Employee => !!e);
        return <Card className="span-4 site-card" key={p.id}>
          <PanelHeader title={p.name} subtitle={`${p.city} · ${p.type} · supervisor ${employees.find((e) => e.id === p.supervisorId)?.name ?? "not set"}`} />
          {members.length === 0 ? <p className="form-hint">No crew yet. Assign workers in the table below.</p>
            : <div className="site-crew">{members.map((m) => <span className="site-chip" key={m.id} title={`${m.name} · ${m.role}`}><MiniAvatar initials={m.initials} color={m.color} />{m.name}<small>{m.role}</small></span>)}</div>}
        </Card>;
      })}
      {activeSites.length === 0 && <Card className="span-12"><p className="form-hint">No active projects. <button className="linkbtn" onClick={onOpenProject}>Go to Projects</button> to start one.</p></Card>}
    </Bento>

    <div className="filters page-filters">
      <SearchBox label="Search workers" placeholder="Search name, trade or project…" value={query} onChange={setQuery} />
      <select className="filterselect" aria-label="Filter by assignment" value={show} onChange={(e) => setShow(e.target.value)}><option>Everyone</option><option>On a site</option><option>Available</option>{showDocuments && <option>Document issues</option>}</select>
      <span className="filters-count">{rows.length} worker{rows.length === 1 ? "" : "s"}</span>
      <button className="outline" disabled={rows.length === 0} onClick={exportCsv}><Download size={15} aria-hidden="true" /> Export CSV</button>
    </div>

    <Card flush>
      <PanelHeader padded title="Crew assignment" subtitle="Pick a project to assign or move a worker. Choose Available to free them up." />
      <Paged rows={rows} resetKey={`${show}|${query}`}>{(visible) => <div className="tablewrap" role="region" aria-label="Crew assignment" tabIndex={0}>
        <table className="table" aria-label="Workers and their sites">
          <thead><tr><th scope="col">Worker</th><th scope="col">Trade</th><th scope="col">Department</th><th scope="col">Assigned to</th><th scope="col">City</th><th scope="col">On site since</th>{showDocuments && <th scope="col">Documents</th>}<th scope="col">Status</th></tr></thead>
          <tbody>{visible.map((e) => {
            const project = projectOf(e.id);
            return <tr key={e.id}>
              <td><div className="person"><MiniAvatar initials={e.initials} color={e.color} /><div><strong className="strong-cell">{e.name}</strong><span className="person-sub">{e.id}</span></div></div></td>
              <td>{e.role}</td>
              <td className="muted-cell">{e.department}</td>
              <td><select className="filterselect crew-select" aria-label={`Project for ${e.name}`} value={project?.id ?? ""}
                onChange={(event) => onAssign(e.id, event.target.value || null)}>
                <option value="">Available</option>
                {openProjects.map((p) => <option key={p.id} value={p.id}>{p.name}{p.status !== "Active" ? ` (${p.status.toLowerCase()})` : ""}</option>)}
              </select></td>
              <td>{project?.city ?? "—"}</td>
              <td className="nowrap muted-cell">{project ? formatDate(assignmentOf(e.id)?.since ?? "") : "—"}</td>
              {showDocuments && <td>{documentIssue(e) ? <DocIssueTag employee={e} /> : <Badge value="Valid" />}</td>}
              <td><Badge value={e.status} /></td>
            </tr>;
          })}</tbody>
        </table>
      </div>}</Paged>
      {rows.length === 0 && <div className="emptystate" role="status">No workers match these filters.</div>}
    </Card>
  </>;
}
