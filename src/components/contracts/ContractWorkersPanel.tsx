"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { Banknote, CalendarCheck, Check, Download, IdCard, Plus, Wallet, X } from "lucide-react";
import type { ContractAttendance, ContractAttendanceStatus, ContractPayment, ContractWorker, Employee, Project, WageBasis } from "@/lib/types";
import { approvalLabel, awaitingAdmin, awaitingManager } from "@/lib/approvals";
import { attendanceStatuses, contractNationalities, daysLabel, daysWorked, defaultPeriod, wageBases } from "@/lib/contracts";
import { formatDate } from "@/lib/documents";
import { formatSAR } from "@/lib/payroll";
import { downloadCsv, localDateKey } from "@/lib/utils";
import Bento from "@/components/ui/Bento";
import Badge from "@/components/ui/Badge";
import StatCard from "@/components/ui/StatCard";
import SearchBox from "@/components/ui/SearchBox";
import { Card, PanelHeader } from "@/components/ui/Card";
import Modal, { ModalActions } from "@/components/ui/Modal";
import Paged from "@/components/ui/Paged";

export type ContractWorkerDraft = Omit<ContractWorker, "id" | "addedBy" | "addedOn" | "status">;
export type PaymentDraft = Pick<ContractPayment, "workerId" | "from" | "to" | "days" | "note">;
export type AttendanceMark = { date: string; workerId: string; status: ContractAttendanceStatus };

type Props = {
  /** Managers add workers and approve payments first; Admin sees everyone and gives the final approval. */
  role: "manager" | "admin";
  workers: ContractWorker[]; payments: ContractPayment[]; attendance: ContractAttendance[]; employees: Employee[]; projects: Project[];
  /** The signed-in manager's employee ID (manager role). */
  meId?: string;
  adding: boolean; onCloseAdd: () => void;
  onAdd: (draft: ContractWorkerDraft) => void;
  onEnd: (id: string) => void;
  onRequestPayment: (draft: PaymentDraft) => void;
  onDecide: (id: number, status: "Approved" | "Rejected", note?: string) => void;
  /** Manager marks the day sheet (R, 2026-12-08). */
  onMark: (marks: AttendanceMark[]) => void;
};

/**
 * Contract workers (R, 2026-12-08). Every manager sees all contract workers and can add one; Admin sees who was added,
 * on which project and under which manager. A payment is days worked × day rate (no overtime) and needs two approvals:
 * the worker's manager first, then Admin.
 */
export default function ContractWorkersPanel({ role, workers, payments, attendance, employees, projects, meId, adding, onCloseAdd, onAdd, onEnd, onRequestPayment, onDecide, onMark }: Props) {
  const manager = role === "manager";
  const [query, setQuery] = useState("");
  const [site, setSite] = useState("All projects");
  const [paying, setPaying] = useState<ContractWorker | null>(null);
  const [rejecting, setRejecting] = useState<ContractPayment | null>(null);
  const [payFilter, setPayFilter] = useState("Waiting for you");
  const today = localDateKey(new Date());
  const [sheetDate, setSheetDate] = useState(today);
  const monthStart = `${today.slice(0, 7)}-01`;

  const projectName = (id?: string) => projects.find((p) => p.id === id)?.name ?? "—";
  const managerName = (id: string) => employees.find((e) => e.id === id)?.name ?? "—";
  const workerOf = (id: string) => workers.find((w) => w.id === id);
  // The manager step belongs to the worker's manager; the final step to Admin.
  const canDecide = (p: ContractPayment) => manager ? awaitingManager(p) && p.managerReview?.managerId === meId : awaitingAdmin(p);

  const rows = workers.filter((w) => (site === "All projects" || w.projectId === site)
    && `${w.id} ${w.name} ${w.mobile} ${w.iqamaId} ${w.nationality} ${projectName(w.projectId)} ${managerName(w.managerId)}`.toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) => (a.status === b.status ? a.name.localeCompare(b.name) : a.status === "Active" ? -1 : 1));
  const active = workers.filter((w) => w.status === "Active");
  const sheetRows = active.filter((w) => site === "All projects" || w.projectId === site).sort((a, b) => a.name.localeCompare(b.name));
  const markOf = (workerId: string) => attendance.find((a) => a.workerId === workerId && a.date === sheetDate);
  const waiting = payments.filter(canDecide);
  const month = new Date().toISOString().slice(0, 7);
  const paidThisMonth = payments.filter((p) => p.status === "Approved" && (p.decidedOn ?? "").startsWith(month)).reduce((sum, p) => sum + p.amount, 0);
  const shownPayments = payments.filter((p) => payFilter === "All" || (payFilter === "Waiting for you" ? canDecide(p) : approvalLabel(p) === payFilter))
    .sort((a, b) => b.requestedOn.localeCompare(a.requestedOn) || b.id - a.id);

  const exportCsv = () => downloadCsv("contract-workers.csv", ["ID", "Name", "Mobile", "Iqama ID", "Nationality", "Project", "Manager", "Wage basis", "Day rate (SAR)", "Added on", "Status"],
    rows.map((w) => [w.id, w.name, w.mobile, w.iqamaId, w.nationality, projectName(w.projectId), managerName(w.managerId), w.wageBasis, String(w.dayRate), w.addedOn, w.status]));

  return <>
    {/* R, 2026-12-27: no number cards for Admin; managers keep theirs. */}
    {manager && <Bento>
      <StatCard className="span-3" label="Active contract workers" value={String(active.length)} hint={`on ${new Set(active.map((w) => w.projectId).filter(Boolean)).size} projects`} icon={IdCard} tone="indigo" />
      <StatCard className="span-3" label="Daily cost" value={formatSAR(active.reduce((sum, w) => sum + w.dayRate, 0))} hint="all active workers, one day" icon={Banknote} tone="sky" />
      <StatCard className="span-3" label="Payments waiting for you" value={String(waiting.length)} hint="your approval comes first" icon={Wallet} tone="amber" />
      <StatCard className="span-3" label="Approved this month" value={formatSAR(paidThisMonth)} hint="after both approvals" icon={Check} tone="emerald" />
    </Bento>}

    <div className="filters page-filters">
      <SearchBox label="Search contract workers" placeholder="Search name, Iqama, project or manager…" value={query} onChange={setQuery} />
      <select className="filterselect" aria-label="Filter by project" value={site} onChange={(e) => setSite(e.target.value)}>
        <option>All projects</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
      </select>
      <span className="filters-count">{rows.length} worker{rows.length === 1 ? "" : "s"}</span>
      <button className="outline" onClick={exportCsv}><Download size={15} /> Export CSV</button>
    </div>

    <Card flush>
      <PanelHeader padded title="Contract workers" subtitle={manager ? "Temporary workers on site. Add one with Add contract worker; pay them with Request payment." : "Who each manager has added, and the project they work on. Managers add and pay them; you give the final payment approval."} />
      <Paged rows={rows} resetKey={`${site}|${query}`}>{(visible) => <div className="tablewrap" role="region" aria-label="Contract workers" tabIndex={0}>
        <table className="table" aria-label="Contract workers">
          <thead><tr><th scope="col">Name</th><th scope="col">Iqama ID</th><th scope="col">Nationality</th><th scope="col">Project</th><th scope="col">Manager</th><th scope="col">Pay basis</th><th scope="col">Day rate</th><th scope="col">This month</th><th scope="col">Status</th>{manager && <th scope="col" className="actions-col"><span className="sr-only">Actions</span></th>}</tr></thead>
          <tbody>{visible.map((w) => <tr key={w.id} className={w.status === "Ended" ? "row-inactive" : undefined}>
            <td><strong className="strong-cell">{w.name}</strong><span className="person-sub">{w.id} · <bdi>{w.mobile}</bdi></span></td>
            <td className="nowrap"><bdi>{w.iqamaId}</bdi></td>
            <td>{w.nationality}</td>
            <td>{projectName(w.projectId)}</td>
            <td>{managerName(w.managerId)}</td>
            <td><Badge value={w.wageBasis} /></td>
            <td className="nowrap">{formatSAR(w.dayRate)}</td>
            <td className="nowrap">{daysLabel(daysWorked(attendance, w.id, monthStart, today))}</td>
            <td><Badge value={w.status} /></td>
            {manager && <td className="actions-col"><div className="row-actions">
              {w.status === "Active" && <button className="outline small-btn" onClick={() => setPaying(w)}><Wallet size={14} aria-hidden="true" /> Request payment</button>}
              {w.status === "Active" && <button className="linkbtn" onClick={() => onEnd(w.id)}>End contract</button>}
            </div></td>}
          </tr>)}</tbody>
        </table>
      </div>}</Paged>
      {rows.length === 0 && <div className="emptystate" role="status">{workers.length ? "No contract workers match these filters." : "No contract workers yet."}</div>}
    </Card>

    {/* Daily attendance (R, 2026-12-27: a table, with the status highlighted). The manager marks it; Admin sees it read-only. Pick any date to see the history. */}
    <Card flush className="cw-payments">
      <PanelHeader padded title="Daily attendance" subtitle={manager ? "Payments use these days: Present 1, Half day ½, Absent 0." : "Pick a date to see any day."}
        action={<div className="row-actions">
          <input type="date" className="filterselect" aria-label="Attendance date" max={today} value={sheetDate} onChange={(e) => setSheetDate(e.target.value || today)} />
          {manager && sheetRows.some((w) => !markOf(w.id)) && <button className="outline small-btn" onClick={() => onMark(sheetRows.filter((w) => !markOf(w.id)).map((w) => ({ date: sheetDate, workerId: w.id, status: "Present" })))}><CalendarCheck size={14} aria-hidden="true" /> Mark the rest present</button>}
        </div>} />
      {sheetRows.length === 0 ? <div className="emptystate">No active contract workers{site !== "All projects" ? " on this project" : ""}.</div>
        : <Paged rows={sheetRows} resetKey={`${site}|${sheetDate}`}>{(visible) => <div className="tablewrap" role="region" aria-label="Daily attendance" tabIndex={0}>
          <table className="table cw-table cw-day" aria-label="Daily attendance">
            <thead><tr><th scope="col">Name</th><th scope="col">Site name</th><th scope="col">Payment mode</th><th scope="col">Payment rate</th><th scope="col">Marked by</th><th scope="col">Status</th></tr></thead>
            <tbody>{visible.map((w) => {
              const mark = markOf(w.id);
              return <tr key={w.id}>
                <td><strong className="strong-cell">{w.name}</strong></td>
                <td><CellLabel text="Site name" />{projectName(w.projectId)}</td>
                <td><CellLabel text="Payment mode" />{w.wageBasis}</td>
                <td className="nowrap"><CellLabel text="Payment rate" />{formatSAR(w.dayRate)}</td>
                <td><CellLabel text="Marked by" />{mark?.markedBy ?? "—"}</td>
                <td className="nowrap">{manager ? <div className="cw-mark" role="group" aria-label={`${w.name} on ${formatDate(sheetDate)}`}>
                  {attendanceStatuses.map((st) => <button key={st} type="button" className={`cw-mark-btn ${statusClass(st)}${mark?.status === st ? " on" : ""}`} aria-pressed={mark?.status === st} onClick={() => onMark([{ date: sheetDate, workerId: w.id, status: st }])}>{st}</button>)}
                </div> : <span className={`cw-status ${statusClass(mark?.status ?? "Not marked")}`}>{mark?.status ?? "Not marked"}</span>}</td>
              </tr>;
            })}</tbody>
          </table>
        </div>}</Paged>}
    </Card>

    {/* Payments (R, 2026-12-27: a table like Daily attendance). Days worked × day rate; the worker's manager approves first, then Admin. */}
    <Card flush className="cw-payments">
      <PanelHeader padded title="Payments" subtitle={`${waiting.length} waiting for you`}
        action={<select className="filterselect" aria-label="Filter payments" value={payFilter} onChange={(e) => setPayFilter(e.target.value)}>
          <option>Waiting for you</option><option value="With manager">Manager</option><option>Manager approved</option><option>Approved</option><option>Rejected</option><option>All</option>
        </select>} />
      {shownPayments.length === 0 ? <div className="emptystate">{payFilter === "Waiting for you" ? "No payments are waiting for you." : "No payments match this filter."}</div>
        : <Paged rows={shownPayments} resetKey={payFilter}>{(visible) => <div className="tablewrap" role="region" aria-label="Payments" tabIndex={0}>
          <table className="table cw-table cw-pay" aria-label="Payments">
            <thead><tr><th scope="col">Name</th><th scope="col">Site name</th><th scope="col">Period</th><th scope="col">Days</th><th scope="col">Rate</th><th scope="col">Total</th><th scope="col">Manager</th><th scope="col">Manager approval</th><th scope="col">Status</th></tr></thead>
            <tbody>{visible.map((p) => {
              const w = workerOf(p.workerId);
              const review = p.managerReview;
              const adminNote = p.note && p.note !== review?.note ? p.note : "";
              return <tr key={p.id}>
                <td><strong className="strong-cell">{w?.name ?? p.workerId}</strong></td>
                <td><CellLabel text="Site name" />{projectName(w?.projectId)}</td>
                <td><CellLabel text="Period" />{p.to === p.from ? formatDate(p.from) : <><span className="nowrap">{p.from.slice(0, 4) === p.to.slice(0, 4) ? formatDate(p.from).replace(/, \d{4}$/, "") : formatDate(p.from)} –</span> <span className="nowrap">{formatDate(p.to)}</span></>}</td>
                <td className="nowrap"><CellLabel text="Days" />{Number.isInteger(p.days) ? p.days : p.days.toFixed(1)}</td>
                <td className="nowrap"><CellLabel text="Rate" />{formatSAR(w?.dayRate ?? 0)}</td>
                <td className="nowrap"><CellLabel text="Total" /><strong className="cw-total">{formatSAR(p.amount)}</strong></td>
                <td><CellLabel text="Manager" />{review?.by ?? managerName(w?.managerId ?? "")}</td>
                <td><CellLabel text="Manager approval" />{review ? <Badge value={review.status} /> : "—"}{review?.note && <span className="person-sub">{review.note}</span>}</td>
                <td>{canDecide(p) ? <div className="row-actions">
                  <button className="outline small-btn success" title="Approve" onClick={() => onDecide(p.id, "Approved")}><Check size={14} aria-hidden="true" /> Approve</button>
                  <button className="outline small-btn danger" title="Reject" onClick={() => setRejecting(p)}><X size={14} aria-hidden="true" /> Reject</button>
                </div> : <><Badge value={approvalLabel(p)} />{adminNote && <span className="person-sub">{adminNote}</span>}</>}</td>
              </tr>;
            })}</tbody>
          </table>
        </div>}</Paged>}
    </Card>

    {adding && <AddContractWorkerModal projects={projects} managerId={meId ?? ""} onClose={onCloseAdd} onAdd={(draft) => { onAdd(draft); onCloseAdd(); }} />}
    {paying && <PaymentModal worker={paying} attendance={attendance} payments={payments} onClose={() => setPaying(null)} onSubmit={(draft) => { onRequestPayment(draft); setPaying(null); }} />}
    {rejecting && <RejectModal payment={rejecting} name={workerOf(rejecting.workerId)?.name ?? ""} onClose={() => setRejecting(null)} onReject={(note) => { onDecide(rejecting.id, "Rejected", note); setRejecting(null); }} />}
  </>;
}

const statusClass = (status: string) => status.replace(" ", "-").toLowerCase();
/** The column's name inside the cell, shown only on phones, where each row becomes a short list. */
const CellLabel = ({ text }: { text: string }) => <small className="cell-label" aria-hidden="true">{text}</small>;

const field = (id: string, label: string, input: ReactNode, error?: string, wide = false) => <div className={`formrow${wide ? " wide" : ""}`}><label htmlFor={id}>{label}</label>{input}{error && <p className="field-error" role="alert">{error}</p>}</div>;

function AddContractWorkerModal({ projects, managerId, onAdd, onClose }: { projects: Project[]; managerId: string; onAdd: (draft: ContractWorkerDraft) => void; onClose: () => void }) {
  const open = projects.filter((p) => p.status !== "Completed");
  const [form, setForm] = useState({ name: "", mobile: "", iqamaId: "", nationality: contractNationalities[0], wageBasis: "Daily" as WageBasis, dayRate: "", projectId: open[0]?.id ?? "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = (key: keyof typeof form) => (value: string) => { setForm((f) => ({ ...f, [key]: value })); setErrors((e) => ({ ...e, [key]: "" })); };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const rate = Number(form.dayRate);
    const next: Record<string, string> = {};
    if (!form.name.trim()) next.name = "Enter the worker's name.";
    if (form.mobile.replace(/\D/g, "").length < 9) next.mobile = "Enter a mobile number.";
    if (form.iqamaId.replace(/\D/g, "").length !== 10) next.iqamaId = "An Iqama ID has 10 digits.";
    if (!(rate > 0)) next.dayRate = "Enter the per-day salary.";
    setErrors(next);
    if (Object.keys(next).length) return;
    onAdd({ name: form.name.trim(), mobile: form.mobile.trim(), iqamaId: form.iqamaId.trim(), nationality: form.nationality, wageBasis: form.wageBasis, dayRate: rate, projectId: form.projectId || undefined, managerId });
  };
  return <Modal labelledBy="contract-modal-title" onClose={onClose} className="employee-form-modal">
    <h2 id="contract-modal-title">Add contract worker</h2>
    <p>A temporary worker on site. They are paid a per-day rate, with no overtime, and have no portal sign-in.</p>
    <form className="employee-form" onSubmit={submit} noValidate>
      <fieldset><legend>Worker</legend>
        {field("cw-name", "Full name", <input id="cw-name" autoFocus placeholder="e.g. Ramesh Kumar" value={form.name} onChange={(e) => set("name")(e.target.value)} />, errors.name, true)}
        {field("cw-mobile", "Mobile no", <input id="cw-mobile" inputMode="tel" placeholder="+966 5X XXX XXXX" value={form.mobile} onChange={(e) => set("mobile")(e.target.value)} />, errors.mobile)}
        {field("cw-iqama", "Iqama ID", <input id="cw-iqama" inputMode="numeric" placeholder="10 digits" value={form.iqamaId} onChange={(e) => set("iqamaId")(e.target.value)} />, errors.iqamaId)}
        {field("cw-nationality", "Nationality", <select id="cw-nationality" value={form.nationality} onChange={(e) => set("nationality")(e.target.value)}>{contractNationalities.map((n) => <option key={n}>{n}</option>)}</select>)}
        {field("cw-project", "Project", <select id="cw-project" value={form.projectId} onChange={(e) => set("projectId")(e.target.value)}><option value="">Not on a project yet</option>{open.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>)}
      </fieldset>
      <fieldset><legend>Wages</legend>
        {field("cw-basis", "Paid", <select id="cw-basis" value={form.wageBasis} onChange={(e) => set("wageBasis")(e.target.value)}>{wageBases.map((b) => <option key={b}>{b}</option>)}</select>)}
        {field("cw-rate", "Per-day salary (SAR)", <input id="cw-rate" inputMode="decimal" placeholder="e.g. 150" value={form.dayRate} onChange={(e) => set("dayRate")(e.target.value)} />, errors.dayRate)}
        <p className="form-hint wide">No overtime for contract workers. Each payment is the days worked × the per-day salary, and needs your approval and then Admin&apos;s.</p>
      </fieldset>
      <ModalActions><button type="button" className="outline" onClick={onClose}>Cancel</button><button type="submit" className="primary"><Plus size={15} /> Add contract worker</button></ModalActions>
    </form>
  </Modal>;
}

function PaymentModal({ worker, attendance, payments, onSubmit, onClose }: { worker: ContractWorker; attendance: ContractAttendance[]; payments: ContractPayment[]; onSubmit: (draft: PaymentDraft) => void; onClose: () => void }) {
  const start = defaultPeriod(worker.wageBasis);
  const [from, setFrom] = useState(start.from);
  const [to, setTo] = useState(start.to);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  // Days come from the attendance sheet (R, 2026-12-08), so the amount always matches what was marked.
  const marked = attendance.filter((a) => a.workerId === worker.id && a.date >= from && a.date <= to);
  const days = daysWorked(attendance, worker.id, from, to);
  const count = (st: ContractAttendanceStatus) => marked.filter((a) => a.status === st).length;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!from || !to || to < from) { setError("Pick a period: the end date can't be before the start date."); return; }
    // The same days are never paid twice; a rejected request can be sent again.
    const same = payments.find((p) => p.workerId === worker.id && p.status !== "Rejected" && p.from <= to && p.to >= from);
    if (same) { setError(`${formatDate(same.from)} to ${formatDate(same.to)} already has a payment request. Pick other dates.`); return; }
    if (days === 0) { setError("No days marked present for these dates. Mark attendance first."); return; }
    onSubmit({ workerId: worker.id, from, to, days, note: note.trim() || undefined });
  };
  return <Modal labelledBy="pay-title" onClose={onClose}>
    <h2 id="pay-title">Pay {worker.name}</h2>
    <p>{worker.wageBasis} pay at {formatSAR(worker.dayRate)} a day, with no overtime. Days worked come from the attendance sheet. You approve it first, then Admin gives the final approval.</p>
    <form onSubmit={submit} noValidate>
      <div className="formrow"><label htmlFor="pay-from">From</label><input id="pay-from" type="date" value={from} onChange={(e) => { setFrom(e.target.value); setError(""); }} /></div>
      <div className="formrow"><label htmlFor="pay-to">To</label><input id="pay-to" type="date" min={from} value={to} onChange={(e) => { setTo(e.target.value); setError(""); }} /></div>
      <p className="form-hint">From attendance: {count("Present")} present, {count("Half day")} half {count("Half day") === 1 ? "day" : "days"}, {count("Absent")} absent. Days to pay: <b>{daysLabel(days)}</b>.</p>
      <div className="formrow"><label htmlFor="pay-note">Note (optional)</label><input id="pay-note" placeholder="e.g. Week 2 at Al Narjis" value={note} onChange={(e) => setNote(e.target.value)} /></div>
      <div className="net-pay"><span>Amount to pay</span><strong>{formatSAR(days * worker.dayRate)}</strong></div>
      {error && <p className="field-error" role="alert">{error}</p>}
      <ModalActions><button type="button" className="outline" onClick={onClose}>Cancel</button><button type="submit" className="primary"><Wallet size={15} /> Request payment</button></ModalActions>
    </form>
  </Modal>;
}

function RejectModal({ payment, name, onReject, onClose }: { payment: ContractPayment; name: string; onReject: (note: string) => void; onClose: () => void }) {
  const [note, setNote] = useState("");
  return <Modal labelledBy="reject-pay-title" onClose={onClose}>
    <h2 id="reject-pay-title">Reject payment</h2>
    <p>{name}: {formatSAR(payment.amount)} for {daysLabel(payment.days)}. The reason is shown to the manager.</p>
    <form onSubmit={(e) => { e.preventDefault(); onReject(note.trim()); }}>
      <div className="formrow"><label htmlFor="reject-pay-note">Reason</label><input id="reject-pay-note" autoFocus placeholder="e.g. Only 5 days on site that week" value={note} onChange={(e) => setNote(e.target.value)} /></div>
      <ModalActions><button type="button" className="outline" onClick={onClose}>Cancel</button><button type="submit" className="primary danger">Reject payment</button></ModalActions>
    </form>
  </Modal>;
}
