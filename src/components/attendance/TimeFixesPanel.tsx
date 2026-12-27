"use client";

import { useState } from "react";
import { Check, MapPin, Pencil, X } from "lucide-react";
import type { CrewAssignment, Employee, TimeFix } from "@/lib/types";
import { approvalLabel, reviewNote } from "@/lib/approvals";
import { formatDay } from "@/lib/attendance";
import { timeAgo } from "@/lib/audience";
import { timesLabel, type TimeFixDraft } from "@/lib/timesheets";
import Badge from "@/components/ui/Badge";
import { Card, PanelHeader } from "@/components/ui/Card";
import { MiniAvatar } from "@/components/ui/Avatar";
import { CorrectTimeModal, RejectNoteModal } from "./TimeFixModal";

type Props = {
  fixes: TimeFix[]; employees: Employee[]; crew: CrewAssignment[]; waitingFor: string;
  canDecide: (fix: TimeFix) => boolean; onDecide: (id: number, status: "Approved" | "Rejected", note?: string) => void;
  /** Admin only: correct a time without a request. */
  onCorrect?: (draft: TimeFixDraft) => void;
};

/** Attendance → Time corrections: recorded time, requested time and saved location side by side, with Approve / Reject. */
export default function TimeFixesPanel({ fixes, employees, crew, waitingFor, canDecide, onDecide, onCorrect }: Props) {
  const [filter, setFilter] = useState("Pending");
  const [rejecting, setRejecting] = useState<TimeFix | null>(null);
  const [correcting, setCorrecting] = useState(false);
  const person = (id: string) => employees.find((e) => e.id === id);
  const nameOf = (id: string) => person(id)?.name ?? id;
  const shown = fixes.filter((f) => filter === "All" || f.status === filter).sort((a, b) => b.id - a.id);

  return <>
    <Card>
      <PanelHeader title="Time corrections" subtitle={`${fixes.filter(canDecide).length} waiting for ${waitingFor}`}
        action={<div className="panel-tools">
          <select className="filterselect" aria-label="Filter requests by status" value={filter} onChange={(e) => setFilter(e.target.value)}>{["Pending", "Approved", "Rejected", "All"].map((s) => <option key={s} value={s}>{s}</option>)}</select>
          {onCorrect && <button className="primary" onClick={() => setCorrecting(true)}><Pencil size={14} aria-hidden="true" /> Correct a time</button>}
        </div>} />
      {shown.length === 0 && <div className="emptystate">No time corrections to show.</div>}
      <div className="list">{shown.map((f) => { const e = person(f.employeeId); return <div className="leaveitem wfh-item" key={f.id}>
        <MiniAvatar initials={e?.initials ?? ""} color={e?.color ?? ""} />
        <div className="leave-identity">
          <strong><span>{nameOf(f.employeeId)}</span> · <span>{formatDay(f.date)}</span></strong>
          <small>{f.byAdmin ? `corrected by ${f.decidedBy ?? "Admin"}` : `requested ${timeAgo(f.requestedAt)}`}</small>
          <dl className="time-compare">
            <div><dt>Recorded</dt><dd><bdi>{timesLabel(f.recordedIn, f.recordedOut)}</bdi></dd></div>
            <div><dt>{f.byAdmin ? "Corrected to" : "Requested"}</dt><dd><bdi>{timesLabel(f.newIn, f.newOut)}</bdi></dd></div>
            <div><dt>Check-in location</dt><dd>{f.location ? <a className="attachment-link" href={`https://www.google.com/maps/search/?api=1&query=${f.location.lat},${f.location.lng}`} target="_blank" rel="noreferrer"><MapPin size={13} aria-hidden="true" /> Open map</a> : <span>Not shared</span>}</dd></div>
          </dl>
          <p className="wfh-reason">{f.reason}</p>
          {reviewNote(f.managerReview) && <small className="manager-review-note">{reviewNote(f.managerReview)}</small>}
          {!f.byAdmin && f.decidedBy && f.managerReview?.status !== "Rejected" && <small className="manager-review-note">{`${f.status} by ${f.decidedBy}${f.note ? `: ${f.note}` : ""}`}</small>}
        </div>
        {canDecide(f) ? <div className="leave-buttons">
          <button className="outline success" onClick={() => onDecide(f.id, "Approved")}><Check size={14} /> Approve</button>
          <button className="outline danger" onClick={() => setRejecting(f)}><X size={14} /> Reject</button>
        </div> : <Badge value={approvalLabel(f)} />}
      </div>; })}</div>
    </Card>
    {rejecting && <RejectNoteModal title="Reject this time correction?" detail={`${nameOf(rejecting.employeeId)} · ${formatDay(rejecting.date)}`} name={nameOf(rejecting.employeeId)} onClose={() => setRejecting(null)} onReject={(note) => { onDecide(rejecting.id, "Rejected", note); setRejecting(null); }} />}
    {correcting && onCorrect && <CorrectTimeModal workers={employees.filter((e) => e.workMode === "Site" && e.status !== "Inactive")} crew={crew} fixes={fixes} onClose={() => setCorrecting(false)} onSave={(draft) => { onCorrect(draft); setCorrecting(false); setFilter("Approved"); }} />}
  </>;
}
