import type { Incident, Project } from "@/lib/types";
import { formatDate } from "@/lib/documents";
import Badge from "@/components/ui/Badge";
import { Card, PanelHeader } from "@/components/ui/Card";

const rank = { High: 0, Medium: 1, Low: 2 };

/** Admin dashboard: safety incidents still open, the most serious first, then the newest (R, 2026-12-31). */
export default function OpenIncidentsCard({ open, projects, onOpen, limit = 3, className = "" }: { open: Incident[]; projects: Project[]; onOpen: () => void; limit?: number; className?: string }) {
  const sorted = [...open].sort((a, b) => rank[a.severity] - rank[b.severity] || `${b.date}${b.time}`.localeCompare(`${a.date}${a.time}`));
  const high = open.filter((i) => i.severity === "High").length;
  return <Card className={`${open.length ? "incidents-open " : ""}${className}`}>
    <PanelHeader title="Open safety incidents" subtitle={open.length ? `${open.length} open · ${high} high severity` : "Nothing is open right now"} action={<button className="linkbtn" onClick={onOpen}>View all</button>} />
    {open.length === 0 && <p className="form-hint">Every incident logged so far has been closed.</p>}
    <div className="todo-list">{sorted.slice(0, limit).map((i) => <button type="button" key={i.id} onClick={onOpen}>
      <span className="todo-list-top"><strong>{i.type}</strong><Badge value={i.severity} /></span>
      <small><bdi>{projects.find((p) => p.id === i.projectId)?.name ?? i.projectId}</bdi> · <bdi>{formatDate(i.date)}</bdi></small>
      <small className="todo-list-note" dir="auto" title={i.description}>{i.description}</small>
    </button>)}</div>
  </Card>;
}
