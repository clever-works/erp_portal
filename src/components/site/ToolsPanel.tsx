"use client";

import { useState, type FormEvent } from "react";
import { AlertTriangle, ArrowDownToLine, ArrowUpFromLine, Download, PackageCheck, Plus, Wrench } from "lucide-react";
import type { Employee, Project, Tool, ToolMovement } from "@/lib/types";
import { toolCategories, toolConditions } from "@/lib/data";
import { daysUntil, formatDate } from "@/lib/documents";
import { downloadCsv, localDateKey } from "@/lib/utils";
import { isManager, managerOf } from "@/lib/approvals";
import Bento from "@/components/ui/Bento";
import { Card, PanelHeader } from "@/components/ui/Card";
import StatCard from "@/components/ui/StatCard";
import SearchBox from "@/components/ui/SearchBox";
import Badge from "@/components/ui/Badge";
import Modal, { ModalActions } from "@/components/ui/Modal";
import TableActionMenu from "@/components/ui/TableActionMenu";
import Paged from "@/components/ui/Paged";

type Props = {
  tools: Tool[]; projects: Project[]; employees: Employee[];
  adding: boolean; onCloseAdd: () => void;
  onChange: (tools: Tool[]) => void; notify: (message: string) => void;
  /** Managers issue and take back tools (R, 2026-12-08). Admin only sees where each tool is. */
  canIssue?: boolean;
};

const overdue = (t: Tool) => t.status === "Issued" && !!t.dueBack && daysUntil(t.dueBack) < 0;

/** The tool store. Managers issue tools to a site or worker and take them back with their condition; Admin sees status and history only. */
export default function ToolsPanel({ tools, projects, employees, adding, onCloseAdd, onChange, notify, canIssue = false }: Props) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("All tools");
  const [site, setSite] = useState("All sites");
  const [issuing, setIssuing] = useState<Tool | null>(null);
  const [returning, setReturning] = useState<Tool | null>(null);
  const [history, setHistory] = useState<Tool | null>(null);

  const projectName = (id?: string) => projects.find((p) => p.id === id)?.name;
  const personName = (id?: string) => employees.find((e) => e.id === id)?.name;
  /** The manager responsible for a tool: the holder's approving manager, or the holder if they are a manager (R, 2026-12-08). */
  const managerName = (t: Tool) => {
    const person = employees.find((e) => e.id === t.employeeId);
    if (!person) return undefined;
    return isManager(person) ? person.name : managerOf(employees, person.id)?.name;
  };
  const holder = (t: Tool) => [projectName(t.projectId), personName(t.employeeId)].filter(Boolean).join(" · ") || "—";

  const rows = tools.filter((t) => {
    if (status === "Overdue" ? !overdue(t) : status !== "All tools" && t.status !== status) return false;
    if (site !== "All sites" && t.projectId !== site) return false;
    return `${t.id} ${t.name} ${t.category} ${t.serial} ${holder(t)} ${managerName(t) ?? ""}`.toLowerCase().includes(query.toLowerCase());
  });
  const save = (tool: Tool) => onChange(tools.map((t) => (t.id === tool.id ? tool : t)));

  const exportCsv = () => {
    downloadCsv("tools-and-equipment.csv", ["Tool ID", "Tool", "Category", "Serial no.", "Status", "Site", "Worker", "Issued on", "Due back"],
      rows.map((t) => [t.id, t.name, t.category, t.serial, overdue(t) ? "Overdue" : t.status, projectName(t.projectId) ?? "", personName(t.employeeId) ?? "", t.issuedOn ?? "", t.dueBack ?? ""]));
    notify(`${rows.length} tool${rows.length === 1 ? "" : "s"} exported`);
  };
  const count = (s: Tool["status"]) => tools.filter((t) => t.status === s).length;

  return <>
    <Bento>
      <StatCard className="span-3" label="In store" value={String(count("In store"))} hint={`of ${tools.length} tools`} icon={PackageCheck} tone="emerald" />
      <StatCard className="span-3" label="Out on site" value={String(count("Issued"))} hint={`at ${new Set(tools.filter((t) => t.status === "Issued").map((t) => t.projectId)).size} sites`} icon={ArrowUpFromLine} tone="indigo" />
      <StatCard className="span-3" label="Overdue" value={String(tools.filter(overdue).length)} hint="past their return date" icon={AlertTriangle} tone="coral" />
      <StatCard className="span-3" label="Repair or lost" value={String(count("Under repair") + count("Lost"))} hint={`${count("Under repair")} in repair · ${count("Lost")} lost`} icon={Wrench} tone="amber" />
    </Bento>

    <div className="filters page-filters">
      <SearchBox label="Search tools" placeholder="Search tool, serial, site or worker…" value={query} onChange={setQuery} />
      <select className="filterselect" aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value)}>{["All tools", "In store", "Issued", "Overdue", "Under repair", "Lost"].map((s) => <option key={s}>{s}</option>)}</select>
      <select className="filterselect" aria-label="Filter by site" value={site} onChange={(e) => setSite(e.target.value)}><option>All sites</option>{projects.filter((p) => p.status !== "Completed").map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
      <span className="filters-count">{rows.length} tool{rows.length === 1 ? "" : "s"}</span>
      <button className="outline" disabled={rows.length === 0} onClick={exportCsv}><Download size={15} aria-hidden="true" /> Export CSV</button>
    </div>

    <Card flush>
      <PanelHeader padded title="Tools and equipment" subtitle={canIssue ? "Issue a tool from the store, take it back with its condition, and open History to see every movement." : "Where every tool is right now. Managers issue and take back tools; open History to see every movement."} />
      <Paged rows={rows} resetKey={`${status}|${site}|${query}`}>{(visible) => <div className="tablewrap" role="region" aria-label="Tools" tabIndex={0}>
        <table className="table" aria-label="Tools and equipment">
          <thead><tr><th scope="col">Tool</th><th scope="col">Category</th><th scope="col">Serial no.</th>{canIssue && <th scope="col">Status</th>}<th scope="col">Project</th><th scope="col">Worker</th><th scope="col">Manager</th><th scope="col">Issued</th><th scope="col">Due back</th><th scope="col" className="actions-col"><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>{visible.map((t) => <tr key={t.id} className={t.status === "Lost" ? "row-inactive" : undefined}>
            <td><strong className="strong-cell">{t.name}</strong><span className="person-sub">{t.id}</span></td>
            <td className="muted-cell">{t.category}</td>
            <td className="nowrap">{t.serial}</td>
            {canIssue && <td><Badge value={overdue(t) ? "Overdue" : t.status} /></td>}
            <td>{t.status === "Issued" ? projectName(t.projectId) ?? "—" : "—"}</td>
            <td>{t.status === "Issued" ? personName(t.employeeId) ?? "—" : "—"}</td>
            <td>{t.status === "Issued" ? managerName(t) ?? "—" : "—"}</td>
            <td className="nowrap muted-cell">{t.status === "Issued" ? formatDate(t.issuedOn ?? "") : "—"}</td>
            <td className={`nowrap ${overdue(t) ? "danger-cell" : "muted-cell"}`}>{t.status === "Issued" && t.dueBack ? formatDate(t.dueBack) : "—"}</td>
            <td className="actions-col">{!canIssue ? <div className="row-actions"><button className="outline small-btn" onClick={() => setHistory(t)}>History</button></div> : <div className="row-actions">
              {t.status === "In store" && <button className="outline small-btn" onClick={() => setIssuing(t)}><ArrowUpFromLine size={14} aria-hidden="true" /> Issue</button>}
              {t.status === "Issued" && <button className="outline small-btn" onClick={() => setReturning(t)}><ArrowDownToLine size={14} aria-hidden="true" /> Return</button>}
              <TableActionMenu label={`${t.name} ${t.serial}`}>
                <button onClick={() => setHistory(t)}>History</button>
                {t.status === "Under repair" && <button onClick={() => { save({ ...t, status: "In store" }); notify(`${t.name} is back in store`); }}>Mark repaired</button>}
                {t.status === "Lost" && <button onClick={() => { save({ ...t, status: "In store" }); notify(`${t.name} found and back in store`); }}>Mark found</button>}
                {t.status === "In store" && <button onClick={() => { save({ ...t, status: "Under repair" }); notify(`${t.name} sent for repair`); }}>Send for repair</button>}
              </TableActionMenu>
            </div>}</td>
          </tr>)}</tbody>
        </table>
      </div>}</Paged>
      {rows.length === 0 && <div className="emptystate" role="status">No tools match these filters.</div>}
    </Card>

    {adding && <AddToolModal tools={tools} onClose={onCloseAdd} onCreate={(tool) => { onChange([tool, ...tools]); onCloseAdd(); notify(`${tool.name} added to the store`); }} />}
    {issuing && <IssueModal tool={issuing} projects={projects} employees={employees} onClose={() => setIssuing(null)} onIssue={(projectId, employeeId, dueBack) => {
      const date = localDateKey(new Date());
      const movement: ToolMovement = { id: Date.now(), kind: "Issued", date, projectId, employeeId };
      save({ ...issuing, status: "Issued", projectId, employeeId, issuedOn: date, dueBack, history: [...issuing.history, movement] });
      notify(`${issuing.name} issued to ${[projectName(projectId), personName(employeeId)].filter(Boolean).join(" · ")}`); setIssuing(null);
    }} />}
    {returning && <ReturnModal tool={returning} holder={holder(returning)} onClose={() => setReturning(null)} onReturn={(condition, note) => {
      const movement: ToolMovement = { id: Date.now(), kind: "Returned", date: localDateKey(new Date()), projectId: returning.projectId, employeeId: returning.employeeId, condition, note: note || undefined };
      const next: Tool["status"] = condition === "Good" ? "In store" : condition === "Lost" ? "Lost" : "Under repair";
      save({ ...returning, status: next, projectId: undefined, employeeId: undefined, issuedOn: undefined, dueBack: undefined, history: [...returning.history, movement] });
      notify(condition === "Good" ? `${returning.name} returned to store` : `${returning.name} returned: ${condition.toLowerCase()}`); setReturning(null);
    }} />}
    {history && <ToolHistoryModal tool={history} late={overdue(history)} projectName={projectName} personName={personName} onClose={() => setHistory(null)} />}
  </>;
}

const whereNow: Record<Tool["status"], string> = {
  Issued: "", "In store": "It is in the store, ready to issue.", "Under repair": "It is being repaired.", Lost: "It is marked as lost.",
};

/** One tool: who has it now, where and since when, then every time it was issued or returned (R, 2026-12-27). */
function ToolHistoryModal({ tool, late, projectName, personName, onClose }: { tool: Tool; late: boolean; projectName: (id?: string) => string | undefined; personName: (id?: string) => string | undefined; onClose: () => void }) {
  const moves = [...tool.history].reverse();
  const since = tool.issuedOn ?? moves.find((m) => m.kind === "Issued")?.date;
  const checked = moves.some((m) => m.condition || m.note);
  return <Modal className="wide tool-card" labelledBy="tool-history-title" onClose={onClose} focusClose>
    <h2 id="tool-history-title">{tool.name}</h2>
    <dl className="tool-facts">
      <div><dt>Tool ID</dt><dd>{tool.id}</dd></div>
      <div><dt>Serial no.</dt><dd><bdi>{tool.serial}</bdi></dd></div>
      <div><dt>Category</dt><dd>{tool.category}</dd></div>
    </dl>

    <h3>Where it is now <Badge value={late ? "Overdue" : tool.status} /></h3>
    {tool.status === "Issued" ? <dl className="tool-facts now">
      <div><dt>Worker</dt><dd>{personName(tool.employeeId) ?? "—"}</dd></div>
      <div><dt>Site</dt><dd>{projectName(tool.projectId) ?? "—"}</dd></div>
      <div><dt>Since</dt><dd>{since ? formatDate(since) : "—"}</dd></div>
      <div><dt>Due back</dt><dd className={late ? "danger-cell" : undefined}>{tool.dueBack ? formatDate(tool.dueBack) : "No date set"}</dd></div>
    </dl> : <p className="tool-now-line">{whereNow[tool.status]}</p>}

    <h3>History</h3>
    {moves.length === 0 ? <p className="tool-now-line">Never issued yet.</p>
      : <table className="tool-moves" aria-label="History">
        <thead><tr><th scope="col">Status</th><th scope="col">Site</th><th scope="col">Worker</th><th scope="col">Date</th>{checked && <th scope="col">Condition</th>}</tr></thead>
        <tbody>{moves.map((m) => <tr key={m.id}>
          <td><Badge value={m.kind} /></td>
          <td><CellLabel text="Site" />{projectName(m.projectId) ?? "—"}</td>
          <td><CellLabel text="Worker" />{personName(m.employeeId) ?? "—"}</td>
          <td className="nowrap"><CellLabel text="Date" />{formatDate(m.date)}</td>
          {checked && <td className={m.condition || m.note ? undefined : "no-check"}><CellLabel text="Condition" />{m.condition ? <span className={m.condition === "Good" ? undefined : "danger-cell"}>{m.condition}</span> : !m.note && "—"}{m.note && <span className="person-sub" dir="auto">{m.note}</span>}</td>}
        </tr>)}</tbody>
      </table>}
    <ModalActions><button className="primary" onClick={onClose}>Done</button></ModalActions>
  </Modal>;
}

/** The column's name inside the cell, shown only on phones, where each row becomes a short list. */
const CellLabel = ({ text }: { text: string }) => <small className="cell-label" aria-hidden="true">{text}</small>;

function AddToolModal({ tools, onCreate, onClose }: { tools: Tool[]; onCreate: (tool: Tool) => void; onClose: () => void }) {
  const [form, setForm] = useState({ name: "", category: toolCategories[0], serial: "" });
  const [error, setError] = useState("");
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!form.name.trim()) { setError("Enter the tool name."); return; }
    if (form.serial.trim() && tools.some((t) => t.serial.toLowerCase() === form.serial.trim().toLowerCase())) { setError("A tool with this serial number is already in the list."); return; }
    const next = Math.max(0, ...tools.map((t) => Number(t.id.replace(/\D/g, "")) || 0)) + 1;
    onCreate({ id: `TL-${String(next).padStart(3, "0")}`, name: form.name.trim(), category: form.category, serial: form.serial.trim() || "—", status: "In store", history: [] });
  };
  return <Modal labelledBy="tool-modal-title" onClose={onClose}>
    <h2 id="tool-modal-title">Add a tool</h2>
    <p>It goes into the store, ready to issue.</p>
    <form onSubmit={submit} noValidate>
      <div className="formrow"><label htmlFor="tool-name">Tool name</label><input id="tool-name" autoFocus placeholder="e.g. Chain hoist 1 t" value={form.name} onChange={(e) => { setForm({ ...form, name: e.target.value }); setError(""); }} /></div>
      <div className="formrow"><label htmlFor="tool-category">Category</label><select id="tool-category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>{toolCategories.map((c) => <option key={c}>{c}</option>)}</select></div>
      <div className="formrow"><label htmlFor="tool-serial">Serial number</label><input id="tool-serial" placeholder="e.g. CH-1T-0233" value={form.serial} onChange={(e) => { setForm({ ...form, serial: e.target.value }); setError(""); }} /></div>
      {error && <p className="field-error" role="alert">{error}</p>}
      <ModalActions><button type="button" className="outline" onClick={onClose}>Cancel</button><button type="submit" className="primary"><Plus size={15} /> Add tool</button></ModalActions>
    </form>
  </Modal>;
}

function IssueModal({ tool, projects, employees, onIssue, onClose }: { tool: Tool; projects: Project[]; employees: Employee[]; onIssue: (projectId?: string, employeeId?: string, dueBack?: string) => void; onClose: () => void }) {
  const [projectId, setProjectId] = useState("");
  const [employeeId, setEmployeeId] = useState("");
  const [dueBack, setDueBack] = useState("");
  const [error, setError] = useState("");
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!projectId && !employeeId) { setError("Choose a site, a worker, or both."); return; }
    if (dueBack && dueBack < localDateKey(new Date())) { setError("The return date can't be in the past."); return; }
    onIssue(projectId || undefined, employeeId || undefined, dueBack || undefined);
  };
  return <Modal labelledBy="issue-title" onClose={onClose}>
    <h2 id="issue-title">Issue {tool.name}</h2>
    <p>{tool.id} · {tool.serial}</p>
    <form onSubmit={submit} noValidate>
      <div className="formrow"><label htmlFor="issue-site">Site</label><select id="issue-site" autoFocus value={projectId} onChange={(e) => { setProjectId(e.target.value); setError(""); }}><option value="">No site</option>{projects.filter((p) => p.status !== "Completed").map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
      <div className="formrow"><label htmlFor="issue-worker">Worker responsible</label><select id="issue-worker" value={employeeId} onChange={(e) => { setEmployeeId(e.target.value); setError(""); }}><option value="">No one in particular</option>{employees.filter((e) => e.status !== "Inactive").map((e) => <option key={e.id} value={e.id}>{e.name} · {e.role}</option>)}</select></div>
      <div className="formrow"><label htmlFor="issue-due">Return by (optional)</label><input id="issue-due" type="date" min={localDateKey(new Date())} value={dueBack} onChange={(e) => { setDueBack(e.target.value); setError(""); }} /></div>
      {error && <p className="field-error" role="alert">{error}</p>}
      <ModalActions><button type="button" className="outline" onClick={onClose}>Cancel</button><button type="submit" className="primary"><ArrowUpFromLine size={15} /> Issue tool</button></ModalActions>
    </form>
  </Modal>;
}

function ReturnModal({ tool, holder, onReturn, onClose }: { tool: Tool; holder: string; onReturn: (condition: string, note: string) => void; onClose: () => void }) {
  const [condition, setCondition] = useState("Good");
  const [note, setNote] = useState("");
  return <Modal labelledBy="return-title" onClose={onClose}>
    <h2 id="return-title">Return {tool.name}</h2>
    <p>Coming back from {holder}.</p>
    <form onSubmit={(e) => { e.preventDefault(); onReturn(condition, note.trim()); }} noValidate>
      <div className="formrow"><label htmlFor="return-condition">Condition</label><select id="return-condition" autoFocus value={condition} onChange={(e) => setCondition(e.target.value)}>{toolConditions.map((c) => <option key={c}>{c}</option>)}</select></div>
      <p className="form-hint">{condition === "Good" ? "It goes back into the store." : condition === "Lost" ? "It is marked as lost." : "It is marked as under repair until you mark it repaired."}</p>
      <div className="formrow"><label htmlFor="return-note">Note (optional)</label><input id="return-note" placeholder="e.g. Hook latch is worn" value={note} onChange={(e) => setNote(e.target.value)} /></div>
      <ModalActions><button type="button" className="outline" onClick={onClose}>Cancel</button><button type="submit" className="primary"><ArrowDownToLine size={15} /> Record return</button></ModalActions>
    </form>
  </Modal>;
}
