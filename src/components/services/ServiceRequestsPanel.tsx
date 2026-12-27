"use client";

import { useState, type FormEvent } from "react";
import { Check, ClipboardList, Download, Eye, EyeOff, ListChecks, Paperclip, Pencil, Plus, X } from "lucide-react";
import type { Employee, ServiceOption } from "@/lib/types";
import { isLetter, isLetterOption, newestFirst, requestInfo, requestKey, requestText, type AnyRequest } from "@/lib/services";
import { downloadLetter } from "@/lib/letters";
import { approvalLabel, awaitingAdmin, reviewNote } from "@/lib/approvals";
import { timeAgo } from "@/lib/audience";
import AttachmentLink from "@/components/ui/AttachmentLink";
import Badge from "@/components/ui/Badge";
import { Card, PanelHeader } from "@/components/ui/Card";
import { MiniAvatar } from "@/components/ui/Avatar";
import Modal, { ModalActions } from "@/components/ui/Modal";

type ListProps = {
  requests: AnyRequest[]; employees: Employee[]; onDecide: (request: AnyRequest, status: "Approved" | "Rejected", note?: string) => void;
  canDecide?: (request: AnyRequest) => boolean; waitingFor?: string;
};

/** Admin page: the requests, plus a second tab where Admin manages the request options (only when `onOptionsChange` is given). */
export default function ServiceRequestsPanel({ options, onOptionsChange, ...list }: ListProps & { options: ServiceOption[]; onOptionsChange?: (options: ServiceOption[]) => void }) {
  const [tab, setTab] = useState<"requests" | "options">("requests");
  if (!onOptionsChange) return <ServiceRequestList {...list} />;
  return <>
    <div className="section-tabs" role="group" aria-label="Service request sections">
      {([["requests", "Requests", ClipboardList], ["options", "Request options", ListChecks]] as const).map(([key, label, Icon]) =>
        <button key={key} className={tab === key ? "active" : ""} aria-pressed={tab === key} onClick={() => setTab(key)}><Icon size={15} aria-hidden="true" />{label}</button>)}
    </div>
    {tab === "requests" ? <ServiceRequestList {...list} /> : <ServiceOptions options={options} onChange={onOptionsChange} />}
  </>;
}

/**
 * Every service and letter request, filterable, with Approve (issues the PDF for a letter) / Reject (with a reason).
 * The Manager portal uses it with its own `canDecide` (approving there sends the request on to Admin).
 */
export function ServiceRequestList({ requests, employees, onDecide, canDecide = awaitingAdmin, waitingFor = "Admin" }: ListProps) {
  const [filter, setFilter] = useState("Pending");
  const [typeFilter, setTypeFilter] = useState("");
  const [rejecting, setRejecting] = useState<AnyRequest | null>(null);
  // Types that were actually asked for, so renamed or hidden options can still be found.
  const types = [...new Set(requests.map((r) => r.type))].sort((a, b) => a.localeCompare(b));
  const shown = newestFirst(requests.filter((r) => (filter === "All" || r.status === filter) && (!typeFilter || r.type === typeFilter)));

  return <>
    <Card>
      <PanelHeader title="Service requests" subtitle={`${requests.filter(canDecide).length} waiting for ${waitingFor}`}
        action={<div className="panel-tools">
          <select className="filterselect" aria-label="Filter requests by status" value={filter} onChange={(e) => setFilter(e.target.value)}>{["Pending", "Approved", "Rejected", "All"].map((s) => <option key={s} value={s}>{s}</option>)}</select>
          <select className="filterselect" aria-label="Filter requests by service" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}><option value="">All types</option>{types.map((t) => <option key={t} value={t}>{t}</option>)}</select>
        </div>} />
      {shown.length === 0 && <div className="emptystate">No service requests to show.</div>}
      <div className="list">{shown.map((r) => { const person = employees.find((e) => e.id === r.employeeId); return <div className="leaveitem wfh-item" key={requestKey(r)}>
        <MiniAvatar initials={r.initials} color={r.color} />
        <div className="leave-identity">
          <strong><span>{r.name}</span> · <span>{r.type}</span></strong>
          <small>{person?.role ?? r.employeeId}{requestInfo(r) ? ` · ${requestInfo(r)}` : ""} · requested {timeAgo(r.requestedAt)}</small>
          {requestText(r) && <p className="wfh-reason">{requestText(r)}</p>}
          {!isLetter(r) && r.attachment && <AttachmentLink file={r.attachment}><Paperclip size={13} /> {r.attachment.name}</AttachmentLink>}
          {r.status === "Rejected" && r.hrNote && <p className="wfh-reason letter-hr-note">Reason: {r.hrNote}</p>}
          {reviewNote(r.managerReview) && <small className="manager-review-note">{reviewNote(r.managerReview)}</small>}
        </div>
        {!canDecide(r) && <Badge value={approvalLabel(r)} />}
        <div className="leave-buttons">
          {isLetter(r) && person && r.status !== "Rejected" && (r.status === "Pending"
            ? <button className="outline" title="Preview the letter before approving" aria-label={`Preview ${r.name}'s ${r.type}`} onClick={() => downloadLetter(person, r)}><Eye size={14} aria-hidden="true" /></button>
            : <button className="outline" title="Download the issued letter" onClick={() => downloadLetter(person, r)}><Download size={14} /> PDF</button>)}
          {canDecide(r) && <>
            <button className="outline success" onClick={() => onDecide(r, "Approved")}><Check size={14} /> Approve</button>
            <button className="outline danger" onClick={() => setRejecting(r)}><X size={14} /> Reject</button>
          </>}
        </div>
      </div>; })}</div>
    </Card>
    {rejecting && <RejectServiceModal request={rejecting} onClose={() => setRejecting(null)} onReject={(note) => { onDecide(rejecting, "Rejected", note); setRejecting(null); }} />}
  </>;
}

function RejectServiceModal({ request, onReject, onClose }: { request: AnyRequest; onReject: (note: string) => void; onClose: () => void }) {
  const [note, setNote] = useState("");
  return <Modal labelledBy="reject-service-title" onClose={onClose}>
    <h2 id="reject-service-title">Reject {request.name}&apos;s request?</h2>
    <p>{request.type}</p>
    <form onSubmit={(e) => { e.preventDefault(); onReject(note.trim()); }} noValidate>
      <div className="formrow"><label htmlFor="reject-service-note">Reason (shown to {request.name})</label><input id="reject-service-note" autoFocus maxLength={200} placeholder="e.g. Please attach your new passport" value={note} onChange={(e) => setNote(e.target.value)} /></div>
      <ModalActions><button type="button" className="outline" onClick={onClose}>Cancel</button><button type="submit" className="primary danger"><X size={15} /> Reject request</button></ModalActions>
    </form>
  </Modal>;
}

/** Admin's list of what employees can ask for: add, edit, hide or show again (letters: hide only). Hiding keeps the requests already sent. */
function ServiceOptions({ options, onChange }: { options: ServiceOption[]; onChange: (options: ServiceOption[]) => void }) {
  const [editing, setEditing] = useState<ServiceOption | null>(null);
  const save = (option: ServiceOption) => {
    onChange(options.some((o) => o.id === option.id) ? options.map((o) => (o.id === option.id ? option : o)) : [...options, option]);
    setEditing(null);
  };
  return <>
    <Card>
      <PanelHeader title="Request options" subtitle="What employees can choose from. Hidden options keep their old requests. Letters can only be hidden."
        action={<button className="primary" onClick={() => setEditing({ id: Date.now(), name: "", hint: "", dates: false, details: true, hidden: false })}><Plus size={15} /> Add option</button>} />
      <div className="list">{options.map((o) => <div className="leaveitem" key={o.id}>
        <div className="leave-identity"><strong>{o.name}</strong>{o.hint && <small>{o.hint}</small>}</div>
        {o.hidden && <Badge value="Hidden" />}
        <div className="leave-buttons">
          {!isLetterOption(o.name) && <button className="outline" aria-label={`Edit ${o.name}`} onClick={() => setEditing(o)}><Pencil size={14} /> Edit</button>}
          <button className="outline" onClick={() => onChange(options.map((x) => (x.id === o.id ? { ...x, hidden: !x.hidden } : x)))}>{o.hidden ? <><Eye size={14} /> Show</> : <><EyeOff size={14} /> Hide</>}</button>
        </div>
      </div>)}</div>
    </Card>
    {editing && <OptionModal option={editing} others={options.filter((o) => o.id !== editing.id)} isNew={!options.some((o) => o.id === editing.id)} onSave={save} onClose={() => setEditing(null)} />}
  </>;
}

function OptionModal({ option, others, isNew, onSave, onClose }: { option: ServiceOption; others: ServiceOption[]; isNew: boolean; onSave: (option: ServiceOption) => void; onClose: () => void }) {
  const [draft, setDraft] = useState(option);
  const [error, setError] = useState("");
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const name = draft.name.trim();
    if (name.length < 3) { setError("Enter a name for this option."); return; }
    if (others.some((o) => o.name.toLowerCase() === name.toLowerCase())) { setError("There is already an option with this name."); return; }
    onSave({ ...draft, name, hint: draft.hint.trim() });
  };
  return <Modal labelledBy="service-option-title" onClose={onClose}>
    <h2 id="service-option-title">{isNew ? "Add a request option" : "Edit request option"}</h2>
    <p>{isNew ? "Employees can choose it as soon as you save." : "Requests already sent keep the old name."}</p>
    <form onSubmit={submit} noValidate>
      <div className="formrow"><label htmlFor="service-option-name">Name</label><input id="service-option-name" autoFocus maxLength={80} value={draft.name} onChange={(e) => { setDraft({ ...draft, name: e.target.value }); setError(""); }} /></div>
      <div className="formrow"><label htmlFor="service-option-hint">Help text (optional)</label><input id="service-option-hint" maxLength={160} placeholder="e.g. Say who the letter is for" value={draft.hint} onChange={(e) => setDraft({ ...draft, hint: e.target.value })} /></div>
      <div className="formrow"><span className="formrow-label">Employees must fill in</span><div className="chip-list">
        <label className={`chip${draft.dates ? " on" : ""}`}><input type="checkbox" checked={draft.dates} onChange={(e) => setDraft({ ...draft, dates: e.target.checked })} />First and last day</label>
        <label className={`chip${draft.details ? " on" : ""}`}><input type="checkbox" checked={draft.details} onChange={(e) => setDraft({ ...draft, details: e.target.checked })} />Details</label>
      </div></div>
      {error && <p className="auth-error" role="alert">{error}</p>}
      <ModalActions><button type="button" className="outline" onClick={onClose}>Cancel</button><button type="submit" className="primary">Save</button></ModalActions>
    </form>
  </Modal>;
}
