"use client";

import { useState } from "react";
import { Send } from "lucide-react";
import type { CrewAssignment, Employee, TimeFix, Timesheet } from "@/lib/types";
import { approvalLabel, reviewNote } from "@/lib/approvals";
import { formatClock, formatDay } from "@/lib/attendance";
import { hoursLabel, monthOptions } from "@/lib/site";
import { dayIsOver, fixFor, isLocked, monthDays, sheetFor, sheetProblem, sheetTotals, timesLabel, type TimeFixDraft, type WorkDay } from "@/lib/timesheets";
import Badge from "@/components/ui/Badge";
import { FixMyTimeModal } from "@/components/attendance/TimeFixModal";

/** Months a worker can look back at, send and fix: this one and the two before it. */
const MONTHS = 3;

/** Site worker portal: the month's days from their check-ins, "Fix my time" on a wrong day, and sending the month for approval. */
export default function TimesheetView({ me, crew, fixes, sheets, onFix, onSend }: {
  me: Employee; crew: CrewAssignment[]; fixes: TimeFix[]; sheets: Timesheet[]; onFix: (draft: TimeFixDraft) => void; onSend: (month: string) => void;
}) {
  const months = monthOptions().slice(0, MONTHS);
  const [month, setMonth] = useState(months[0].value);
  const [fixing, setFixing] = useState<WorkDay | null>(null);
  const days = monthDays(me, crew, month);
  const totals = sheetTotals(days);
  const sheet = sheetFor(sheets, me.id, month);
  const locked = isLocked(sheet);
  const pending = fixes.filter((f) => f.employeeId === me.id && f.date.startsWith(month) && f.status === "Pending").length;
  const problem = locked ? "" : sheetProblem(month, days, pending);
  const rejection = sheet?.status === "Rejected" ? sheet.note || sheet.managerReview?.note : "";

  return <>
    <div className="fp-card fp-form">
      <label>Month<select value={month} onChange={(e) => setMonth(e.target.value)}>{months.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}</select></label>
      <dl className="sheet-totals">
        <div><dt>Days worked</dt><dd>{totals.days}</dd></div>
        <div><dt>Hours</dt><dd><bdi>{hoursLabel(totals.minutes)}</bdi></dd></div>
        <div><dt>Overtime</dt><dd><bdi>{hoursLabel(totals.overtime)}</bdi></dd></div>
      </dl>
      {sheet && <div className="sheet-state"><span>Timesheet</span><Badge value={approvalLabel(sheet)} /></div>}
      {rejection && <p className="fp-error">{rejection}</p>}
      {!locked && <>
        <button type="button" className="fp-bigbtn small" disabled={!!problem} onClick={() => onSend(month)}><Send size={20} /> {sheet ? "Send again" : "Send timesheet"}</button>
        <p className="fp-muted small center">{problem || "Check each day first. After you send it, the days can't be changed."}</p>
      </>}
    </div>
    <h2 className="fp-subhead">Days</h2>
    {days.length === 0 ? <p className="fp-muted center">No days recorded for this month.</p>
      : <ul className="fp-list">{days.map((d) => {
        const fix = fixFor(fixes, me.id, d.date);
        const waiting = fix?.status === "Pending";
        return <li key={d.date} className={d.noCheckOut && !waiting ? "warn" : ""}>
          <span><b>{formatDay(d.date)}</b>
            <small>{d.checkIn === null ? d.status : <bdi>{d.live ? `${formatClock(d.checkIn)} – now` : timesLabel(d.checkIn, d.checkOut)}</bdi>}</small>
            {d.minutes > 0 && <small>{hoursLabel(d.minutes)}{d.overtime ? ` · OT ${hoursLabel(d.overtime)}` : ""}</small>}
            {waiting && <small>{`Asked for ${timesLabel(fix.newIn, fix.newOut)}`}</small>}
            {fix?.status === "Approved" && <small>{`Corrected. It was ${timesLabel(fix.recordedIn, fix.recordedOut)}`}</small>}
            {fix?.status === "Rejected" && <small className="fp-strong">{fix.managerReview?.status === "Rejected" ? reviewNote(fix.managerReview) : `Rejected by ${fix.decidedBy ?? "Admin"}${fix.note ? `: ${fix.note}` : ""}`}</small>}
          </span>
          {waiting ? <Badge value={approvalLabel(fix)} /> : !locked && dayIsOver(d) && <button type="button" className="fp-btn ghost" aria-label={`Fix my time on ${formatDay(d.date)}`} onClick={() => setFixing(d)}>Fix my time</button>}
        </li>;
      })}</ul>}
    {fixing && <FixMyTimeModal employeeId={me.id} day={fixing} onClose={() => setFixing(null)} onSave={(draft) => { onFix(draft); setFixing(null); }} />}
  </>;
}
