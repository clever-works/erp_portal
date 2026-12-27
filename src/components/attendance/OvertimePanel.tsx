"use client";

import { useState } from "react";
import { BadgeCheck, CalendarDays, Check, Clock3, Hourglass, RotateCcw, Timer, X } from "lucide-react";
import type { TimeFix } from "@/lib/types";
import { approvalLabel, awaitingAdmin, awaitingManager, reviewNote } from "@/lib/approvals";
import { formatDay } from "@/lib/attendance";
import { monthLabel } from "@/lib/finance";
import { lastOpenMonth, overtimeAmount, overtimeIsOpen, type OvertimeLine } from "@/lib/overtime";
import { overtimeMonthOf, overtimePeriod } from "@/lib/payday";
import { formatSAR } from "@/lib/payroll";
import { hoursLabel } from "@/lib/site";
import { timesLabel } from "@/lib/timesheets";
import { localDateKey } from "@/lib/utils";
import { formatRange } from "@/lib/wfh";
import Badge from "@/components/ui/Badge";
import Bento from "@/components/ui/Bento";
import { Card, PanelHeader } from "@/components/ui/Card";
import { MiniAvatar } from "@/components/ui/Avatar";
import Modal, { ModalActions } from "@/components/ui/Modal";
import Paged from "@/components/ui/Paged";
import StatCard from "@/components/ui/StatCard";
import { RejectNoteModal } from "./TimeFixModal";

type Props = {
  /** The month to open on, e.g. from a reminder. */
  startMonth?: string;
  /** Everyone this person may see, all months. */
  lines: OvertimeLine[]; fixes: TimeFix[]; manager: boolean;
  /** Waiting for the signed-in person. */
  canDecide: (line: OvertimeLine) => boolean;
  onDecide: (lines: OvertimeLine[], status: "Approved" | "Rejected", note?: string) => void;
  /** Admin only: send a decided month back to the first step. */
  canReopen: (line: OvertimeLine) => boolean; onReopen: (line: OvertimeLine) => void;
};

const sum = (lines: OvertimeLine[]) => lines.reduce((total, l) => total + l.request.minutes, 0);

/** Attendance → Overtime: each person's overtime for a whole month, approved once by the manager and then by Admin. */
export default function OvertimePanel({ startMonth, lines, fixes, manager, canDecide, onDecide, canReopen, onReopen }: Props) {
  const now = new Date();
  const thisMonth = overtimeMonthOf(now);
  const lastMonth = lastOpenMonth(now);
  const waitingIn = (month: string) => lines.filter((l) => l.month === month && canDecide(l)).length;
  const months = [...new Set([...(startMonth ? [startMonth] : []), thisMonth, lastMonth, ...lines.map((l) => l.month)])].sort().reverse();
  // Opens on the month asked for, or the newest month waiting for this person, or the last one that opened.
  const [month, setMonth] = useState(() => startMonth ?? months.find(waitingIn) ?? lastMonth);
  const [viewing, setViewing] = useState<OvertimeLine | null>(null);
  const [rejecting, setRejecting] = useState<OvertimeLine | null>(null);

  const rows = lines.filter((l) => l.month === month);
  const over = overtimeIsOpen(month);
  const period = overtimePeriod(month);
  const dates = formatRange(localDateKey(period.start), localDateKey(period.end));
  const waiting = rows.filter(canDecide);
  const elsewhere = over ? rows.filter((l) => (manager ? awaitingAdmin(l.request) : awaitingManager(l.request))) : [];
  const approved = rows.filter((l) => l.request.status === "Approved");
  const name = monthLabel(month);
  const pendingFixes = (l: OvertimeLine) => fixes.filter((f) => f.status === "Pending" && f.employeeId === l.employee.id && overtimeMonthOf(new Date(`${f.date}T00:00:00`)) === l.month).length;
  const people = (n: number) => `${n} ${n === 1 ? "person" : "people"}`;

  return <>
    <Bento>
      <StatCard className="span-3" label={manager ? "Team overtime" : "Total overtime"} value={hoursLabel(sum(rows))} hint={people(rows.length)} icon={Timer} tone="indigo" />
      <StatCard className="span-3" label="Waiting for you" value={String(waiting.length)} hint={waiting.length ? hoursLabel(sum(waiting)) : over ? "Nothing waiting" : "Not open yet"} icon={Clock3} tone="amber" />
      <StatCard className="span-3" label={manager ? "With Admin" : "With manager"} value={String(elsewhere.length)} hint={hoursLabel(sum(elsewhere))} icon={Hourglass} tone="violet" />
      <StatCard className="span-3" label="Approved" value={String(approved.length)} hint={hoursLabel(sum(approved))} icon={BadgeCheck} tone="emerald" />
    </Bento>
    <div className="section-gap" />

    <Card flush>
      <PanelHeader padded title={`Overtime · ${name}`}
        subtitle={<><span>{`Overtime worked ${dates}.`}</span> <span>{!over ? `You can approve it from ${formatDay(localDateKey(period.opens))}.` : manager ? "Approve once for the whole month. It then goes to Admin for the final approval." : "Managers approve first. What you approve is added to the salary."}</span></>}
        action={<div className="panel-tools">
          <select className="filterselect" aria-label="Overtime month" value={month} onChange={(e) => setMonth(e.target.value)}>{months.map((m) => { const n = waitingIn(m); return <option key={m} value={m}>{`${monthLabel(m)}${n ? ` · ${n} waiting` : ""}`}</option>; })}</select>
          {waiting.length > 0 && <button className="primary" onClick={() => onDecide(waiting, "Approved")}><Check size={15} aria-hidden="true" /> {`Approve all (${waiting.length})`}</button>}
        </div>} />
      <Paged rows={rows} resetKey={month} quiet>{(visible) => <div className="tablewrap" role="region" aria-label="Overtime" tabIndex={0}>
        <table className="table" aria-label={`Overtime for ${name}`}>
          <thead><tr><th scope="col">Employee</th><th scope="col">Days with overtime</th><th scope="col" className="num-col">Overtime</th>{!manager && <th scope="col" className="num-col">Amount</th>}<th scope="col">Status</th><th scope="col" className="actions-col"><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>{visible.map((l) => {
            const r = l.request; const e = l.employee; const fixCount = pendingFixes(l);
            const mine = canDecide(l);
            return <tr key={e.id}>
              <td><div className="person"><MiniAvatar initials={e.initials} color={e.color} /><div><strong className="strong-cell">{e.name}</strong><span className="person-sub">{e.role}</span></div></div></td>
              <td>{l.days.length > 0 ? <button className="outline small-btn" aria-label={`View ${e.name}'s overtime days`} onClick={() => setViewing(l)}><CalendarDays size={14} aria-hidden="true" /> {`${l.days.length} ${l.days.length === 1 ? "day" : "days"}`}</button> : "—"}</td>
              <td className="num-col"><span className="num-cell"><bdi>{hoursLabel(r.minutes)}</bdi></span>
                {l.saved && l.worked !== r.minutes && <span className="person-sub warning-cell">{`Attendance now shows ${hoursLabel(l.worked)}`}</span>}
                {fixCount > 0 && <span className="person-sub warning-cell">{`${fixCount} time correction${fixCount === 1 ? "" : "s"} still open`}</span>}</td>
              {!manager && <td className="num-col nowrap">{r.status === "Rejected" ? "—" : formatSAR(r.amount ?? overtimeAmount(e, r.minutes))}</td>}
              <td className="overtime-status">{!over ? <span className="muted-cell">Not open yet</span> : !mine && <Badge value={approvalLabel(r)} />}
                {reviewNote(r.managerReview) && <span className="person-sub">{reviewNote(r.managerReview)}</span>}
                {r.decidedBy && <span className="person-sub">{`${r.status} by ${r.decidedBy}${r.note ? `: ${r.note}` : ""}`}</span>}
                {r.payMonth && <span className="person-sub">{`Paid with ${monthLabel(r.payMonth)} salary`}</span>}</td>
              <td className="actions-col"><div className="row-actions">
                {mine && <><button className="outline small-btn success" aria-label={`Approve ${e.name}'s overtime`} onClick={() => onDecide([l], "Approved")}><Check size={14} aria-hidden="true" /> Approve</button>
                  <button className="outline small-btn danger" aria-label={`Reject ${e.name}'s overtime`} onClick={() => setRejecting(l)}><X size={14} aria-hidden="true" /> Reject</button></>}
                {canReopen(l) && <button className="outline small-btn" aria-label={`Send back ${e.name}'s overtime`} title="Clears the decision so this month is approved again from the first step" onClick={() => onReopen(l)}><RotateCcw size={14} aria-hidden="true" /> Send back</button>}
              </div></td>
            </tr>;
          })}</tbody>
        </table>
      </div>}</Paged>
      {rows.length === 0 && <div className="emptystate" role="status">No overtime recorded for this month.</div>}
    </Card>

    {viewing && <Modal className="overtime-modal" labelledBy="overtime-days-title" onClose={() => setViewing(null)} focusClose>
      <h2 id="overtime-days-title">{viewing.employee.name}</h2>
      <p>{`Overtime · ${monthLabel(viewing.month)}`}</p>
      <div className="tablewrap overtime-days" role="region" aria-label="Overtime days" tabIndex={0}>
        <table className="table" aria-label="Overtime days">
          <thead><tr><th scope="col">Day</th><th scope="col">Time</th><th scope="col" className="num-col">Hours</th><th scope="col" className="num-col">Overtime</th></tr></thead>
          <tbody>{viewing.days.map((d) => <tr key={d.date}><td className="nowrap">{formatDay(d.date)}</td><td className="nowrap"><bdi>{timesLabel(d.checkIn, d.checkOut)}</bdi></td><td className="num-col nowrap"><bdi>{hoursLabel(d.minutes)}</bdi></td><td className="num-col nowrap ot-cell"><bdi>{hoursLabel(d.overtime)}</bdi></td></tr>)}</tbody>
          <tfoot><tr><td colSpan={3}><strong>Total</strong></td><td className="num-col nowrap"><strong><bdi>{hoursLabel(viewing.worked)}</bdi></strong></td></tr></tfoot>
        </table>
      </div>
      <ModalActions><button className="primary" onClick={() => setViewing(null)}>Done</button></ModalActions>
    </Modal>}
    {rejecting && <RejectNoteModal title="Reject this overtime?" detail={`${rejecting.employee.name} · ${monthLabel(rejecting.month)} · ${hoursLabel(rejecting.request.minutes)}`} name={rejecting.employee.name} onClose={() => setRejecting(null)} onReject={(note) => { onDecide([rejecting], "Rejected", note); setRejecting(null); }} />}
  </>;
}
