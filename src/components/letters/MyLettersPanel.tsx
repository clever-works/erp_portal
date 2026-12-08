"use client";

import { useState, type FormEvent } from "react";
import { Download, FileSignature, Send } from "lucide-react";
import type { Employee, LetterRequest } from "@/lib/types";
import { downloadLetter, letterPurposes, letterType, letterTypes } from "@/lib/letters";
import { timeAgo } from "@/lib/audience";
import Badge from "@/components/ui/Badge";
import { approvalLabel } from "@/lib/approvals";
import { Card, PanelHeader } from "@/components/ui/Card";

export type LetterDraft = Pick<LetterRequest, "type" | "addressedTo" | "purpose" | "note">;

/**
 * Office staff view: ask HR for a letter (salary certificate, NOC…), then follow its status.
 * Approved letters download as a PDF on the company letterhead.
 */
export default function MyLettersPanel({ me, requests, onSubmit }: { me: Employee; requests: LetterRequest[]; onSubmit: (draft: LetterDraft) => void }) {
  const [type, setType] = useState(letterTypes[0].name);
  const [addressedTo, setAddressedTo] = useState(letterTypes[0].defaultTo);
  const [purpose, setPurpose] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const kind = letterType(type);
  const needsAddressee = !kind.defaultTo;

  const pickType = (name: string) => {
    const next = letterType(name);
    // Swap the default addressee only if the person hasn't typed their own.
    if (!addressedTo.trim() || letterTypes.some((t) => t.defaultTo === addressedTo)) setAddressedTo(next.defaultTo);
    setType(name); setError("");
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (needsAddressee && !addressedTo.trim()) { setError(type === "Salary transfer letter" ? "Add the bank's name, e.g. Al Rajhi Bank." : "Add who the letter is for, e.g. the embassy or authority."); return; }
    if (purpose.trim().length < 3) { setError("Add the purpose. It is printed on the letter."); return; }
    if (requests.some((r) => r.status === "Pending" && r.type === type)) { setError(`You already have a ${type.toLowerCase()} waiting for HR.`); return; }
    setError("");
    onSubmit({ type, addressedTo: addressedTo.trim() || "To whom it may concern", purpose: purpose.trim(), note: note.trim() || undefined });
    setPurpose(""); setNote(""); setAddressedTo(kind.defaultTo);
  };

  const sorted = [...requests].sort((a, b) => b.requestedAt.localeCompare(a.requestedAt));

  return <>
    <Card>
      <PanelHeader title="Request a letter" subtitle="HR will be notified. Once approved, you can download the letter as a PDF here." />
      <form className="wfh-form letter-form" onSubmit={submit} noValidate>
        <label>Letter type<select value={type} onChange={(e) => pickType(e.target.value)}>{letterTypes.map((t) => <option key={t.name}>{t.name}</option>)}</select></label>
        <label>Addressed to{needsAddressee ? "" : " (optional)"}<input value={addressedTo} maxLength={80} placeholder={type === "Salary transfer letter" ? "e.g. Al Rajhi Bank" : type === "Visa / embassy letter" ? "e.g. Embassy of India, Riyadh" : "To whom it may concern"} onChange={(e) => { setAddressedTo(e.target.value); setError(""); }} /></label>
        <p className="form-hint wide">{kind.hint}</p>
        <label className="wide">Purpose<input value={purpose} maxLength={120} placeholder={`e.g. ${(letterPurposes[type] ?? ["Apartment lease"]).slice(0, 2).join(", ")}`} onChange={(e) => { setPurpose(e.target.value); setError(""); }} /></label>
        <div className="letter-purpose-chips wide" role="group" aria-label="Common purposes">{(letterPurposes[type] ?? []).map((p) => <button type="button" key={p} className={`chip${purpose === p ? " on" : ""}`} onClick={() => { setPurpose(p); setError(""); }}>{p}</button>)}</div>
        <label className="wide">Note for HR (optional)<textarea rows={2} maxLength={300} placeholder="e.g. Please include my IBAN, I need it by Thursday" value={note} onChange={(e) => setNote(e.target.value)} /></label>
        {error && <p className="auth-error wide" role="alert">{error}</p>}
        <div className="wfh-form-foot wide">
          <p className="form-hint">Letters are usually ready within 2 working days.</p>
          <button className="primary" type="submit"><Send size={15} /> Send request</button>
        </div>
      </form>
    </Card>
    <Card className="employee-leave-history">
      <PanelHeader title="My letter requests" subtitle="Newest first. Download approved letters as a PDF." />
      <div className="leave-summary">{(["Pending", "Approved", "Rejected"] as const).map((s) => <span key={s}><b>{requests.filter((r) => r.status === s).length}</b> {s.toLowerCase()}</span>)}</div>
      {sorted.length === 0 && <div className="emptystate">You haven&apos;t requested any letters yet.</div>}
      <div className="list">{sorted.map((r) => <div className="leaveitem wfh-item" key={r.id}>
        <span className="staticon sky small"><FileSignature size={15} /></span>
        <div className="leave-identity">
          <strong>{r.type}</strong>
          <small>{r.addressedTo} · requested {timeAgo(r.requestedAt)}{r.refNo ? ` · Ref ${r.refNo}` : ""}</small>
          <p className="wfh-reason">Purpose: {r.purpose}{r.note ? ` · Note: ${r.note}` : ""}</p>
          {r.status === "Rejected" && r.hrNote && <p className="wfh-reason letter-hr-note">HR: {r.hrNote}</p>}
          {r.managerReview?.status === "Rejected" && <p className="wfh-reason letter-hr-note">Manager: {r.managerReview.note || `rejected by ${r.managerReview.by ?? "your manager"}`}</p>}
        </div>
        <Badge value={approvalLabel(r)} />
        {r.status === "Approved" && <button className="outline" onClick={() => downloadLetter(me, r)}><Download size={14} /> PDF</button>}
      </div>)}</div>
    </Card>
  </>;
}
