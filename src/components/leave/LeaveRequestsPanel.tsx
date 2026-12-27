"use client";

import { useState } from "react";
import { Check, Paperclip, X } from "lucide-react";
import type { Leave } from "@/lib/types";
import { parseRange, workdaysIn } from "@/lib/wfh";
import Badge from "@/components/ui/Badge";
import { Card, PanelHeader } from "@/components/ui/Card";
import { MiniAvatar } from "@/components/ui/Avatar";
import AttachmentLink from "@/components/ui/AttachmentLink";
import { approvalLabel, awaitingAdmin, reviewNote } from "@/lib/approvals";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** Business days of a request; older saves only have the "dates" text, so read the range from that. */
const leaveDays = (leave: Leave) => {
  const range = leave.start && leave.end ? [leave.start, leave.end] : parseRange(leave.dates);
  return range ? workdaysIn(range[0], range[1]) : [];
};

/**
 * Admin view of every leave request, with the employee's reason and attachment, filters by employee,
 * status, year and month, and Approve / Reject. For the chosen period it also totals approved days per leave type.
 */
/** Admin / HR decide requests with no manager step left; the Manager portal passes its own `canDecide` (its team's requests waiting for it). */
export default function LeaveRequestsPanel({ leaves, onUpdate, canDecide = awaitingAdmin, subtitle = "Every leave request across the organization" }: { leaves: Leave[]; onUpdate: (index: number, status: string) => void; canDecide?: (leave: Leave) => boolean; subtitle?: string }) {
  const [filter, setFilter] = useState("All statuses");
  const [person, setPerson] = useState("All employees");
  const [year, setYear] = useState("All years");
  const [month, setMonth] = useState("All months");
  const people = [...new Set(leaves.map((l) => l.name))].sort((a, b) => a.localeCompare(b));

  const withDays = leaves.map((leave, index) => ({ leave, index, days: leaveDays(leave) }));
  const years = [...new Set(withDays.flatMap(({ days }) => days.map((d) => d.slice(0, 4))))].sort().reverse();
  const monthNo = month === "All months" ? "" : String(MONTHS.indexOf(month) + 1).padStart(2, "0");
  // Days of a request that fall in the chosen year/month.
  const inPeriod = (days: string[]) => days.filter((d) => (year === "All years" || d.startsWith(year)) && (!monthNo || d.slice(5, 7) === monthNo));
  const periodSet = year !== "All years" || !!monthNo;

  // Keep each request's position in the full list: approve/reject works by that index.
  const shown = withDays
    .map((row) => ({ ...row, periodDays: inPeriod(row.days) }))
    .filter(({ leave, periodDays }) => (filter === "All statuses" || leave.status === filter)
      && (person === "All employees" || leave.name === person)
      && (!periodSet || periodDays.length > 0));
  const count = (s: string) => shown.filter(({ leave }) => leave.status === s).length;

  // Approved business days per leave type within the period.
  const taken = new Map<string, number>();
  for (const { leave, periodDays } of shown) if (leave.status === "Approved") taken.set(leave.kind, (taken.get(leave.kind) ?? 0) + periodDays.length);
  const period = [monthNo ? month : "", year !== "All years" ? year : ""].filter(Boolean).join(" ") || "all time";

  return <Card>
    <PanelHeader title="Leave history" subtitle={person === "All employees" ? subtitle : `${person}'s leave requests`}
      action={<div className="panel-tools">
        <select className="filterselect" aria-label="Filter by employee" value={person} onChange={(e) => setPerson(e.target.value)}><option>All employees</option>{people.map((p) => <option key={p}>{p}</option>)}</select>
        <select className="filterselect" aria-label="Filter by year" value={year} onChange={(e) => setYear(e.target.value)}><option>All years</option>{years.map((y) => <option key={y}>{y}</option>)}</select>
        <select className="filterselect" aria-label="Filter by month" value={month} onChange={(e) => setMonth(e.target.value)}><option>All months</option>{MONTHS.map((m) => <option key={m}>{m}</option>)}</select>
        <select className="filterselect" aria-label="Filter leave requests by status" value={filter} onChange={(e) => setFilter(e.target.value)}><option>All statuses</option><option>Pending</option><option>Approved</option><option>Rejected</option></select>
      </div>} />
    <div className="leave-summary"><span><b>{count("Pending")}</b> pending</span><span><b>{count("Approved")}</b> approved</span><span><b>{count("Rejected")}</b> rejected</span></div>
    {taken.size > 0 && <div className="leave-taken" aria-label={`Approved leave days, ${period}`}>
      <small>Approved days taken · {period}</small>
      <div className="leave-summary">{[...taken].map(([kind, n]) => <span key={kind}>{kind}: <b>{n}</b> day{n === 1 ? "" : "s"}</span>)}</div>
    </div>}
    {shown.length === 0 && <div className="emptystate">No {filter === "All statuses" ? "" : `${filter.toLowerCase()} `}leave requests{periodSet ? ` in ${period}` : ""}.</div>}
    <div className="list">{shown.map(({ leave, index }) => <div className="leave-row" key={leave.id ?? `${leave.name}-${index}`}>
      <MiniAvatar initials={leave.initials} color={leave.color} />
      <div className="leave-identity">
        <strong>{leave.name}</strong>
        <small><span className="nowrap">{leave.kind}</span> · <span className="nowrap">{leave.dates}</span></small>
        {leave.reason && <p className="wfh-reason">{leave.reason}</p>}
        {leave.attachment && <AttachmentLink file={leave.attachment}><Paperclip size={13} /> {leave.attachment.name}</AttachmentLink>}
        {leave.late && <span className="late-tag" title="Sick leave filed after the dates had passed">Late submission</span>}
        {reviewNote(leave.managerReview) && <small className="manager-review-note">{reviewNote(leave.managerReview)}</small>}
      </div>
      <div className="leave-side">
        {!canDecide(leave) && <Badge value={approvalLabel(leave)} />}
        {canDecide(leave) && <div className="leave-buttons">
          <button className="outline success" aria-label={`Approve ${leave.name}'s leave`} title="Approve" onClick={() => onUpdate(index, "Approved")}><Check size={15} /><span className="btn-text">Approve</span></button>
          <button className="outline danger" aria-label={`Reject ${leave.name}'s leave`} title="Reject" onClick={() => onUpdate(index, "Rejected")}><X size={15} /><span className="btn-text">Reject</span></button>
        </div>}
      </div>
    </div>)}</div>
  </Card>;
}
