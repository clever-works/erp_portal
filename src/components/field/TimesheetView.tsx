"use client";

import { useState } from "react";
import type { CrewAssignment, Employee, OvertimeApproval, TimeFix } from "@/lib/types";
import { approvalLabel, reviewNote } from "@/lib/approvals";
import { formatClock, formatDay } from "@/lib/attendance";
import { monthLabel } from "@/lib/finance";
import { overtimeDays, overtimeIsOpen, overtimeRequest } from "@/lib/overtime";
import { overtimePeriod } from "@/lib/payday";
import { hoursLabel, monthOptions } from "@/lib/site";
import { dayIsOver, fixFor, monthDays, sheetTotals, timesLabel, type TimeFixDraft, type WorkDay } from "@/lib/timesheets";
import { localDateKey } from "@/lib/utils";
import { formatRange } from "@/lib/wfh";
import Badge from "@/components/ui/Badge";
import { FixMyTimeModal } from "@/components/attendance/TimeFixModal";

/** Months a worker can look back at and fix: this one and the two before it. */
const MONTHS = 3;

/** Site worker portal: the month's hours and days from their check-ins, and "Fix my time" on a wrong day. Nothing is sent monthly (R, 2026-12-27): from two days before payday the manager and Admin approve its overtime (later days count in the next month), and the answer shows here. */
export default function TimesheetView({ me, crew, fixes, overtime, onFix }: { me: Employee; crew: CrewAssignment[]; fixes: TimeFix[]; overtime: OvertimeApproval[]; onFix: (draft: TimeFixDraft) => void }) {
  const months = monthOptions().slice(0, MONTHS);
  const [month, setMonth] = useState(months[0].value);
  const [fixing, setFixing] = useState<WorkDay | null>(null);
  const days = monthDays(me, crew, month);
  const totals = sheetTotals(days);
  const extra = overtimeDays(me, crew, month).reduce((sum, d) => sum + d.overtime, 0);
  const approval = overtimeRequest(overtime, [me], me.id, month, extra);
  const period = overtimePeriod(month);
  const showApproval = overtimeIsOpen(month) && (extra > 0 || overtime.includes(approval));
  const rejection = approval.status !== "Rejected" ? "" : approval.managerReview?.status === "Rejected" ? reviewNote(approval.managerReview) : `Rejected by ${approval.decidedBy ?? "Admin"}${approval.note ? `: ${approval.note}` : ""}`;

  return <>
    <div className="fp-card fp-form">
      <label>Month<select value={month} onChange={(e) => setMonth(e.target.value)}>{months.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}</select></label>
      <dl className="sheet-totals">
        <div><dt>Days worked</dt><dd>{totals.days}</dd></div>
        <div><dt>Hours</dt><dd><bdi>{hoursLabel(totals.minutes)}</bdi></dd></div>
        <div><dt>Overtime</dt><dd><bdi>{hoursLabel(totals.overtime)}</bdi></dd></div>
      </dl>
      {showApproval && <div className="sheet-overtime">
        <span><b>Overtime approval</b>
          <small>{`${hoursLabel(extra)} worked ${formatRange(localDateKey(period.start), localDateKey(period.end))}`}</small>
          <small>{approval.status === "Approved" ? <>{approval.minutes !== extra && <><span>{`${hoursLabel(approval.minutes)} approved`}</span> · </>}<span>{`Paid with ${monthLabel(approval.payMonth!)} salary`}</span></> : rejection || <span>Not paid until Admin approves it</span>}</small></span>
        <Badge value={approvalLabel(approval)} />
      </div>}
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
          {waiting ? <Badge value={approvalLabel(fix)} /> : dayIsOver(d) && <button type="button" className="fp-btn ghost" aria-label={`Fix my time on ${formatDay(d.date)}`} onClick={() => setFixing(d)}>Fix my time</button>}
        </li>;
      })}</ul>}
    {fixing && <FixMyTimeModal employeeId={me.id} day={fixing} onClose={() => setFixing(null)} onSave={(draft) => { onFix(draft); setFixing(null); }} />}
  </>;
}
