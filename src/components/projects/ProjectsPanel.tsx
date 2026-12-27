"use client";

import { useMemo, useState } from "react";
import { Building2, Download, FolderKanban, HardHat, MapPin } from "lucide-react";
import type { CrewAssignment, Employee, Project } from "@/lib/types";
import { projectStatuses } from "@/lib/data";
import { formatDate } from "@/lib/documents";
import { downloadCsv, fileSlug } from "@/lib/utils";
import Bento from "@/components/ui/Bento";
import { Card, PanelHeader } from "@/components/ui/Card";
import StatCard from "@/components/ui/StatCard";
import SearchBox from "@/components/ui/SearchBox";
import Badge from "@/components/ui/Badge";
import TableActionMenu from "@/components/ui/TableActionMenu";
import Paged from "@/components/ui/Paged";
import ProjectModal from "./ProjectModal";
import { formatSAR } from "@/lib/payroll";

type ProjectsPanelProps = {
  projects: Project[];
  crew: CrewAssignment[];
  employees: Employee[];
  onUpdate: (id: string, patch: Partial<Project>) => void;
  onAssign: (employeeId: string, projectId: string | null) => void;
  notify: (message: string) => void;
};

/** Admin page: every project / site with client, type of work, supervisor and crew size. Click a project to manage it. */
export default function ProjectsPanel({ projects, crew, employees, onUpdate, onAssign, notify, crewPool }: ProjectsPanelProps & { crewPool?: Employee[] }) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("All statuses");
  const [openId, setOpenId] = useState<string | null>(null);

  const nameOf = (id?: string) => employees.find((e) => e.id === id)?.name ?? "Not assigned";
  const crewCount = (projectId: string) => crew.filter((c) => c.projectId === projectId).length;

  const filtered = useMemo(() => projects.filter((p) => {
    const text = `${p.id} ${p.name} ${p.client} ${p.site} ${p.city} ${p.type} ${employees.find((e) => e.id === p.supervisorId)?.name ?? ""}`.toLowerCase();
    return text.includes(query.toLowerCase()) && (status === "All statuses" || p.status === status);
  }), [projects, employees, query, status]);

  const active = projects.filter((p) => p.status === "Active");
  const count = (s: Project["status"]) => projects.filter((p) => p.status === s).length;
  const onSite = crew.filter((c) => active.some((p) => p.id === c.projectId)).length;
  const cities = new Set(active.map((p) => p.city));
  const opened = projects.find((p) => p.id === openId);

  const exportCsv = () => {
    downloadCsv(`${["projects", status !== "All statuses" && fileSlug(status), query.trim() && `search-${fileSlug(query)}`].filter(Boolean).join("-")}.csv`,
      ["Project ID", "Project", "Client", "Site", "City", "Type", "Supervisor", "Crew", "Quoted (SAR)", "Start", "Finish", "Status"],
      filtered.map((p) => [p.id, p.name, p.client, p.site, p.city, p.type, nameOf(p.supervisorId), String(crewCount(p.id)), p.quote ? p.quote.toFixed(2) : "", p.start, p.end, p.status]));
    notify(`${filtered.length} project${filtered.length === 1 ? "" : "s"} exported`);
  };

  return <>
    <Bento>
      <StatCard className="span-3" label="Active projects" value={String(active.length)} hint={`${count("Planned")} planned · ${count("On hold")} on hold`} icon={FolderKanban} tone="indigo" />
      <StatCard className="span-3" label="Quoted value" value={formatSAR(active.reduce((sum, p) => sum + (p.quote ?? 0), 0)).replace(/.00$/, "")} hint="of active projects" icon={Building2} tone="sky" />
      <StatCard className="span-3" label="Workers on site" value={String(onSite)} hint="assigned to active projects" icon={HardHat} tone="emerald" />
      <StatCard className="span-3" label="Cities" value={String(cities.size)} hint={[...cities].join(", ") || "No active sites"} icon={MapPin} tone="amber" />
    </Bento>

    <div className="filters page-filters">
      <SearchBox label="Search projects" placeholder="Search project, client, site or supervisor…" value={query} onChange={setQuery} />
      <select className="filterselect" aria-label="Filter by project status" value={status} onChange={(e) => setStatus(e.target.value)}><option>All statuses</option>{projectStatuses.map((s) => <option key={s}>{s}</option>)}</select>
      <span className="filters-count">{filtered.length} project{filtered.length === 1 ? "" : "s"}</span>
      <button className="outline" disabled={filtered.length === 0} onClick={exportCsv}><Download size={15} aria-hidden="true" /> Export CSV</button>
    </div>

    <Card flush>
      <PanelHeader padded title="Projects and sites" subtitle="Click a project to edit it or manage its crew." />
      <Paged rows={filtered} resetKey={`${query}|${status}`}>{(visible) => <div className="tablewrap" role="region" aria-label="Projects" tabIndex={0}>
        <table className="table" aria-label="Projects and sites">
          <thead><tr>
            <th scope="col">Project</th><th scope="col">Client</th><th scope="col">City</th><th scope="col">Type</th><th scope="col">Supervisor</th>
            <th scope="col" className="num-col">Crew</th><th scope="col">Timeline</th><th scope="col">Status</th>
            <th scope="col" className="actions-col"><span className="sr-only">Actions</span></th>
          </tr></thead>
          <tbody>{visible.map((p) => <tr key={p.id} className={p.status === "Completed" ? "row-inactive" : undefined}>
            <td><button className="person-link" onClick={() => setOpenId(p.id)}>{p.name}</button><span className="person-sub">{p.id} · {p.site}</span></td>
            <td>{p.client}</td>
            <td>{p.city}</td>
            <td className="muted-cell">{p.type}</td>
            <td>{nameOf(p.supervisorId)}</td>
            <td className="num-col"><span className="num-cell">{crewCount(p.id)}</span></td>
            <td className="muted-cell"><span className="nowrap">{formatDate(p.start)} –</span> <span className="nowrap">{formatDate(p.end)}</span></td>
            <td><Badge value={p.status} /></td>
            <td className="actions-col"><TableActionMenu label={p.name}>
              <button onClick={() => setOpenId(p.id)}>Edit</button>
              {projectStatuses.filter((s) => s !== p.status).map((s) => <button key={s} onClick={() => { onUpdate(p.id, { status: s }); notify(`${p.name} marked as ${s.toLowerCase()}`); }}>Mark as {s.toLowerCase()}</button>)}
            </TableActionMenu></td>
          </tr>)}</tbody>
        </table>
      </div>}</Paged>
      {filtered.length === 0 && <div className="emptystate" role="status">No projects match these filters.</div>}
    </Card>

    {opened && <ProjectModal project={opened} crewPool={crewPool} crew={crew} employees={employees} projects={projects} onUpdate={onUpdate} onAssign={onAssign} onClose={() => setOpenId(null)} />}
  </>;
}
