"use client";

import { useState } from "react";
import { Check, Download, Eye, X } from "lucide-react";
import type { Employee, LetterRequest } from "@/lib/types";
import { downloadLetter, letterTypes } from "@/lib/letters";
import { timeAgo } from "@/lib/audience";
import Badge from "@/components/ui/Badge";
import { Card, PanelHeader } from "@/components/ui/Card";
import { MiniAvatar } from "@/components/ui/Avatar";
import Modal, { ModalActions } from "@/components/ui/Modal";
import { approvalLabel, awaitingAdmin, reviewNote } from "@/lib/approvals";

/**
 * Admin / HR view: every letter request, filterable, with Approve (issues the PDF) / Reject (with a reason).
 * The Manager portal uses it too, with its own `canDecide` (approving there sends the request on to HR).
 */
export default function LetterRequestsPanel({ requests, employees, onDecide, canDecide = awaitingAdmin, waitingFor = "HR" }: { requests: LetterRequest[]; employees: Employee[]; onDecide: (id: number, status: "Approved" | "Rejected", note?: string) => void; canDecide?: (request: LetterRequest) => boolean; waitingFor?: string }) {
  const [filter, setFilter] = useState("Pending");
  const [typeFilter, setTypeFilter] = useState("All types");
  const [rejecting, setRejecting] = useState<LetterRequest | null>(null);
  const shown = requests.filter((r) => (filter === "All" || r.status === filter) && (typeFilter === "All types" || r.type === typeFilter))
    .sort((a, b) => b.requestedAt.localeCompare(a.requestedAt));
  const pending = requests.filter(canDecide).length;
  const person = (id: string) => employees.find((e) => e.id === id);

  return <>
    <Card>
      <PanelHeader title="Letter requests" subtitle={`${pending} waiting for ${waitingFor}`}
        action={<div className="panel-tools">
          <select className="filterselect" aria-label="Filter requests by status" value={filter} onChange={(e) => setFilter(e.target.value)}><option>Pending</option><option>Approved</option><option>Rejected</option><option>All</option></select>
          <select className="filterselect" aria-label="Filter requests by letter type" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}><option>All types</option>{letterTypes.map((t) => <option key={t.name}>{t.name}</option>)}</select>
        </div>} />
      {shown.length === 0 && <div className="emptystate">No {filter === "All" ? "" : filter.toLowerCase() + " "}letter requests.</div>}
      <div className="list">{shown.map((r) => {
        const employee = person(r.employeeId);
        return <div className="leaveitem wfh-item" key={r.id}>
          <MiniAvatar initials={r.initials} color={r.color} />
          <div className="leave-identity">
            <strong>{r.name} · {r.type}</strong>
            <small>{employee ? `${employee.role} · ` : ""}{r.addressedTo} · requested {timeAgo(r.requestedAt)}{r.refNo ? ` · Ref ${r.refNo}` : ""}</small>
            <p className="wfh-reason">Purpose: {r.purpose}{r.note ? ` · Note: ${r.note}` : ""}</p>
            {r.status === "Rejected" && r.hrNote && <p className="wfh-reason letter-hr-note">Reason: {r.hrNote}</p>}
            {reviewNote(r.managerReview) && <small className="manager-review-note">{reviewNote(r.managerReview)}</small>}
          </div>
          <Badge value={approvalLabel(r)} />
          <div className="leave-buttons">
            {employee && r.status !== "Rejected" && <button className="outline" title={r.status === "Pending" ? "Preview the letter before approving" : "Download the issued letter"} onClick={() => downloadLetter(employee, r)}>
              {r.status === "Pending" ? <><Eye size={14} /> Preview</> : <><Download size={14} /> PDF</>}</button>}
            {canDecide(r) && <>
              <button className="outline success" onClick={() => onDecide(r.id, "Approved")}><Check size={14} /> Approve</button>
              <button className="outline danger" onClick={() => setRejecting(r)}><X size={14} /> Reject</button>
            </>}
          </div>
        </div>;
      })}</div>
    </Card>
    {rejecting && <RejectLetterModal request={rejecting} onClose={() => setRejecting(null)} onReject={(note) => { onDecide(rejecting.id, "Rejected", note); setRejecting(null); }} />}
  </>;
}

function RejectLetterModal({ request, onReject, onClose }: { request: LetterRequest; onReject: (note: string) => void; onClose: () => void }) {
  const [note, setNote] = useState("");
  return <Modal labelledBy="reject-letter-title" onClose={onClose}>
    <h2 id="reject-letter-title">Reject {request.name}&apos;s request?</h2>
    <p>{request.type} · {request.purpose}</p>
    <form onSubmit={(e) => { e.preventDefault(); onReject(note.trim()); }} noValidate>
      <div className="formrow"><label htmlFor="reject-letter-note">Reason (shown to {request.name})</label><input id="reject-letter-note" autoFocus placeholder="e.g. Please collect the stamped copy from HR" value={note} onChange={(e) => setNote(e.target.value)} /></div>
      <ModalActions><button type="button" className="outline" onClick={onClose}>Cancel</button><button type="submit" className="primary danger"><X size={15} /> Reject request</button></ModalActions>
    </form>
  </Modal>;
}
