"use client";

import { useState } from "react";
import { Check, X } from "lucide-react";
import type { CrewAssignment, Employee, TimeFix, Timesheet } from "@/lib/types";
import { approvalLabel, reviewNote } from "@/lib/approvals";
import { formatDay } from "@/lib/attendance";
import { monthLabel } from "@/lib/finance";
import { hoursLabel, monthOptions } from "@/lib/site";
import { monthDays, sheetFor, timesLabel, type WorkDay } from "@/lib/timesheets";
import Badge from "@/components/ui/Badge";
import { Card, PanelHeader } from "@/components/ui/Card";
import { MiniAvatar } from "@/components/ui/Avatar";
import Modal, { ModalActions } from "@/components/ui/Modal";
import Paged from "@/components/ui/Paged";
import { RejectNoteModal } from "./TimeFixModal";

type Props = {
  sheets: Timesheet[]; fixes: TimeFix[]; workers: Employee[]; crew: CrewAssignment[]; waitingFor: string;
  canDecide: (sheet: Timesheet) => boolean; onDecide: (id: number, status: "Approved" | "Rejected", note?: string) => void;
};

/** What is special about one day: no check-out, corrected, absent, on leave or late. */
export const dayNote = (day: WorkDay, fix?: TimeFix) => (day.noCheckOut ? "No check-out" : fix?.status === "Approved" ? "Corrected" : day.status === "On site" ? "" : day.status);

/** Attendance → Timesheets: one row per site worker for the month, including who has not sent theirs. */
export default function TimesheetsPanel({ sheets, fixes, workers, crew, waitingFor, canDecide, onDecide }: Props) {
  const months = monthOptions();
  const waiting = sheets.filter(canDecide);
  // Open on the oldest month with something to approve, otherwise last month (this month can't be sent yet).
  const [month, setMonth] = useState(() => { const first = waiting.map((s) => s.month).sort()[0]; return months.some((m) => m.value === first) ? first : months[1].value; });
  const [status, setStatus] = useState("Everyone");
  const [openId, setOpenId] = useState<number | null>(null);
  const [rejecting, setRejecting] = useState<Timesheet | null>(null);
  const rows = workers.map((worker) => { const sheet = sheetFor(sheets, worker.id, month); return { worker, sheet, label: sheet ? approvalLabel(sheet) : "Not sent" }; })
    .filter((r) => status === "Everyone" || (status === "Not sent" ? !r.sheet : r.sheet?.status === status))
    .sort((a, b) => Number(!!b.sheet && canDecide(b.sheet)) - Number(!!a.sheet && canDecide(a.sheet)) || a.worker.name.localeCompare(b.worker.name));
  const open = sheets.find((s) => s.id === openId);
  const openWorker = workers.find((w) => w.id === open?.employeeId);
  const nameOf = (id: string) => workers.find((w) => w.id === id)?.name ?? id;

  return <>
    <Card flush>
      <PanelHeader padded title="Timesheets" subtitle={`${waiting.length} waiting for ${waitingFor}`}
        action={<div className="panel-tools">
          <select className="filterselect" aria-label="Month" value={month} onChange={(e) => setMonth(e.target.value)}>{months.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}</select>
          <select className="filterselect" aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value)}>{["Everyone", "Pending", "Approved", "Rejected", "Not sent"].map((s) => <option key={s} value={s}>{s}</option>)}</select>
        </div>} />
      {rows.length === 0 ? <div className="emptystate">No timesheets to show.</div>
        : <Paged rows={rows} resetKey={`${month}|${status}`}>{(visible) => <div className="tablewrap" role="region" aria-label="Timesheets" tabIndex={0}><table className="table" aria-label="Timesheets">
          <thead><tr><th scope="col">Worker</th><th scope="col">Days</th><th scope="col">Hours</th><th scope="col" title="Overtime: hours worked beyond the standard working hours">OT</th><th scope="col">Absent</th><th scope="col">Status</th><th scope="col"><span className="sr-only">Open</span></th></tr></thead>
          <tbody>{visible.map(({ worker, sheet, label }) => <tr key={worker.id}>
            <td><div className="person"><MiniAvatar initials={worker.initials} color={worker.color} /><div><strong className="strong-cell">{worker.name}</strong><span className="person-sub">{worker.role}</span></div></div></td>
            <td>{sheet ? sheet.days : "—"}</td>
            <td className="nowrap">{sheet ? hoursLabel(sheet.minutes) : "—"}</td>
            <td className={sheet?.overtime ? "nowrap ot-cell" : "muted-cell"}>{sheet?.overtime ? hoursLabel(sheet.overtime) : "—"}</td>
            <td>{sheet ? sheet.absent : "—"}</td>
            <td><Badge value={label} /></td>
            <td>{sheet && <button className="outline" aria-label={`${canDecide(sheet) ? "Review" : "View"} ${worker.name}'s timesheet`} onClick={() => setOpenId(sheet.id)}>{canDecide(sheet) ? "Review" : "View"}</button>}</td>
          </tr>)}</tbody>
        </table></div>}</Paged>}
    </Card>
    {open && openWorker && <Modal className="wide" labelledBy="timesheet-title" onClose={() => setOpenId(null)} focusClose>
      <h2 id="timesheet-title">{openWorker.name} · {monthLabel(open.month)}</h2>
      <p>{open.days} days · {hoursLabel(open.minutes)} · OT {hoursLabel(open.overtime)}</p>
      <div className="sheet-days">{monthDays(openWorker, crew, open.month).map((d) => {
        const fix = fixes.filter((f) => f.employeeId === openWorker.id && f.date === d.date && f.status === "Approved").sort((a, b) => b.id - a.id)[0];
        const note = dayNote(d, fix);
        return <div className="sheet-day" key={d.date}>
          <span><b>{formatDay(d.date)}</b>{fix && <small>{`Was ${timesLabel(fix.recordedIn, fix.recordedOut)}. Approved by ${fix.decidedBy ?? "Admin"}.`}</small>}</span>
          <span className="sheet-day-time">{d.checkIn !== null && <bdi>{timesLabel(d.checkIn, d.checkOut)}</bdi>}{note && <small>{note}</small>}</span>
          <span className="sheet-day-hours">{d.minutes ? hoursLabel(d.minutes) : "—"}</span>
        </div>;
      })}</div>
      {reviewNote(open.managerReview) && <small className="manager-review-note">{reviewNote(open.managerReview)}</small>}
      {open.decidedBy && open.managerReview?.status !== "Rejected" && <small className="manager-review-note">{`${open.status} by ${open.decidedBy}${open.note ? `: ${open.note}` : ""}`}</small>}
      {canDecide(open) && <ModalActions>
        <button className="outline danger" onClick={() => { setRejecting(open); setOpenId(null); }}><X size={14} /> Reject</button>
        <button className="primary" onClick={() => { onDecide(open.id, "Approved"); setOpenId(null); }}><Check size={14} /> Approve</button>
      </ModalActions>}
    </Modal>}
    {rejecting && <RejectNoteModal title="Reject this timesheet?" detail={`${nameOf(rejecting.employeeId)} · ${monthLabel(rejecting.month)}`} name={nameOf(rejecting.employeeId)} onClose={() => setRejecting(null)} onReject={(note) => { onDecide(rejecting.id, "Rejected", note); setRejecting(null); }} />}
  </>;
}
