"use client";

import { useState } from "react";
import { Check, FileImage, X } from "lucide-react";
import type { Employee, ExpenseClaim, PayrollRecords, Project } from "@/lib/types";
import { claimStatus } from "@/lib/finance";
import { formatDate } from "@/lib/documents";
import { formatSAR } from "@/lib/payroll";
import { approvalLabel, awaitingManager, reviewNote } from "@/lib/approvals";
import Badge from "@/components/ui/Badge";
import { Card, PanelHeader } from "@/components/ui/Card";
import { MiniAvatar } from "@/components/ui/Avatar";
import AttachmentLink from "@/components/ui/AttachmentLink";
import Modal, { ModalActions } from "@/components/ui/Modal";

type Props = {
  claims: ExpenseClaim[]; employees: Employee[]; projects: Project[]; records: PayrollRecords; managerId: string;
  onDecide: (id: number, status: "Approved" | "Rejected", note?: string) => void;
};

/** Manager portal: the team's expense claims. Approving sends a claim on to Admin for the final approval; rejecting ends it. */
export default function ManagerClaimsPanel({ claims, employees, projects, records, managerId, onDecide }: Props) {
  const [filter, setFilter] = useState("Waiting for you");
  const [rejecting, setRejecting] = useState<ExpenseClaim | null>(null);
  const mine = (c: ExpenseClaim) => awaitingManager(c) && c.managerReview?.managerId === managerId;
  const waiting = claims.filter(mine).length;
  const shown = claims.filter((c) => filter === "All" || (filter === "Waiting for you" ? mine(c) : approvalLabel(c, claimStatus(c, records)) === filter))
    .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
  const person = (id: string) => employees.find((e) => e.id === id);
  const site = (id?: string) => projects.find((p) => p.id === id)?.name;

  return <>
    <Card>
      <PanelHeader title="Expense claims" subtitle={`${waiting} waiting for you`}
        action={<select className="filterselect" aria-label="Filter claims by status" value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option>Waiting for you</option><option>Manager approved</option><option>Approved</option><option>Paid</option><option>Rejected</option><option>All</option>
        </select>} />
      {shown.length === 0 && <div className="emptystate">{filter === "Waiting for you" ? "No claims are waiting for you." : "No claims match this filter."}</div>}
      <div className="list">{shown.map((c) => {
        const who = person(c.employeeId);
        const label = approvalLabel(c, claimStatus(c, records));
        return <div className="leaveitem wfh-item" key={c.id}>
          {who && <MiniAvatar initials={who.initials} color={who.color} />}
          <div className="leave-identity">
            <strong>{who?.name ?? c.employeeId} · {formatSAR(c.amount)}</strong>
            <small>{c.category} · {formatDate(c.date)}{site(c.projectId) ? ` · ${site(c.projectId)}` : ""}</small>
            <p className="wfh-reason">{c.description}</p>
            {c.receipt && <AttachmentLink file={c.receipt}><FileImage size={13} /> View bill</AttachmentLink>}
            {reviewNote(c.managerReview) && <small className="manager-review-note">{reviewNote(c.managerReview)}</small>}
            {c.status === "Rejected" && c.note && c.managerReview?.status !== "Rejected" && <small className="manager-review-note">Admin: {c.note}</small>}
          </div>
          {!mine(c) && <Badge value={label} />}
          {mine(c) && <div className="leave-buttons">
            <button className="outline success" onClick={() => onDecide(c.id, "Approved")}><Check size={14} /> Approve</button>
            <button className="outline danger" onClick={() => setRejecting(c)}><X size={14} /> Reject</button>
          </div>}
        </div>;
      })}</div>
    </Card>
    {rejecting && <RejectClaimModal name={person(rejecting.employeeId)?.name ?? "the employee"} claim={rejecting} onClose={() => setRejecting(null)}
      onReject={(note) => { onDecide(rejecting.id, "Rejected", note); setRejecting(null); }} />}
  </>;
}

function RejectClaimModal({ name, claim, onReject, onClose }: { name: string; claim: ExpenseClaim; onReject: (note: string) => void; onClose: () => void }) {
  const [note, setNote] = useState("");
  return <Modal labelledBy="reject-claim-title" onClose={onClose}>
    <h2 id="reject-claim-title">Reject {name}&apos;s claim?</h2>
    <p>{claim.category} · {formatSAR(claim.amount)}</p>
    <form onSubmit={(e) => { e.preventDefault(); onReject(note.trim()); }} noValidate>
      <div className="formrow"><label htmlFor="reject-claim-note">Reason (shown to {name})</label><input id="reject-claim-note" autoFocus placeholder="e.g. Not a site expense" value={note} onChange={(e) => setNote(e.target.value)} /></div>
      <ModalActions><button type="button" className="outline" onClick={onClose}>Cancel</button><button type="submit" className="primary danger"><X size={15} /> Reject claim</button></ModalActions>
    </form>
  </Modal>;
}
