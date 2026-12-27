"use client";

import { useState, type FormEvent } from "react";
import { ClipboardList, Download, FileSignature, Paperclip, Send, X } from "lucide-react";
import type { Employee, ServiceOption, StoredFile } from "@/lib/types";
import { isLetter, isLetterOption, newestFirst, requestInfo, requestKey, requestText, serviceRequestError, type AnyRequest, type ServiceDraft } from "@/lib/services";
import { downloadLetter, letterPurposes, letterType, type LetterDraft } from "@/lib/letters";
import { readLeaveAttachment } from "@/lib/leaveRules";
import { approvalLabel } from "@/lib/approvals";
import { timeAgo } from "@/lib/audience";
import { localDateKey } from "@/lib/utils";
import AttachmentLink from "@/components/ui/AttachmentLink";
import Badge from "@/components/ui/Badge";
import { Card, PanelHeader } from "@/components/ui/Card";

type Props = { me: Employee; options: ServiceOption[]; requests: AnyRequest[]; onSubmit: (draft: ServiceDraft) => void; onSubmitLetter: (draft: LetterDraft) => void };

/** Form state shared by the page (office staff, managers) and the site worker phone view. */
function useServiceForm({ options, requests, onSubmit, onSubmitLetter }: Props) {
  const [type, setType] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [details, setDetails] = useState("");
  const [addressedTo, setAddressedTo] = useState("");
  const [purpose, setPurpose] = useState("");
  const [attachment, setAttachment] = useState<StoredFile>();
  const [fileKey, setFileKey] = useState(0); // bump to clear the file input
  const [error, setError] = useState("");
  const today = localDateKey(new Date());
  const offered = options.filter((o) => !o.hidden);
  const option = offered.find((o) => o.name === type);
  // A letter asks who it is for and its purpose (both are printed on the PDF) instead of dates and a file.
  const letter = option && isLetterOption(option.name) ? letterType(option.name) : undefined;

  const clearFile = () => { setAttachment(undefined); setFileKey((k) => k + 1); };
  const pickType = (name: string) => { setType(name); setAddressedTo(isLetterOption(name) ? letterType(name).defaultTo : ""); setPurpose(""); clearFile(); setError(""); };
  const pickFile = (file?: File) => {
    if (!file) { setAttachment(undefined); return; }
    void readLeaveAttachment(file).then((r) => { if (r.error) { setError(r.error); clearFile(); } else { setAttachment(r.file); setError(""); } });
  };
  const letterError = () => {
    if (!letter) return "";
    if (!letter.defaultTo && !addressedTo.trim()) return "Add who the letter is for, e.g. the bank or embassy.";
    if (purpose.trim().length < 3) return "Add the purpose. It is printed on the letter.";
    return requests.some((r) => r.status === "Pending" && r.type === type) ? "You already have this request waiting for an answer." : "";
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const draft: ServiceDraft = { type, ...(option?.dates ? { start, end } : {}), details: details.trim(), attachment };
    const problem = letter ? letterError() : serviceRequestError(option, draft, today, requests);
    setError(problem);
    if (problem) return;
    if (letter) onSubmitLetter({ type, addressedTo: addressedTo.trim() || letter.defaultTo, purpose: purpose.trim(), note: details.trim() || undefined });
    else onSubmit(draft);
    pickType(""); setStart(""); setEnd(""); setDetails("");
  };

  const fields = <>
    <label className="wide">Service request type<select value={type} onChange={(e) => pickType(e.target.value)}>
      <option value="">Select one</option>{offered.map((o) => <option key={o.id} value={o.name}>{o.name}</option>)}</select></label>
    {option?.hint && <p className="form-hint wide">{option.hint}</p>}
    {letter ? <>
      <label className="wide">Addressed to<input value={addressedTo} maxLength={80} placeholder="e.g. Al Rajhi Bank" onChange={(e) => { setAddressedTo(e.target.value); setError(""); }} /></label>
      <label className="wide">Purpose<input value={purpose} maxLength={120} onChange={(e) => { setPurpose(e.target.value); setError(""); }} /></label>
      <div className="letter-purpose-chips wide" role="group" aria-label="Common purposes">{(letterPurposes[type] ?? []).map((p) => <button type="button" key={p} className={`chip${purpose === p ? " on" : ""}`} onClick={() => { setPurpose(p); setError(""); }}>{p}</button>)}</div>
    </> : option?.dates && <>
      <label>First day<input type="date" min={today} value={start} onChange={(e) => { setStart(e.target.value); setError(""); }} /></label>
      <label>Last day<input type="date" min={start || today} value={end} onChange={(e) => { setEnd(e.target.value); setError(""); }} /></label>
    </>}
    {option && <label className="wide"><span>{letter ? "Note (optional)" : option.details ? "Details" : "Details (optional)"}</span>
      <textarea rows={letter ? 2 : 3} maxLength={400} value={details} onChange={(e) => { setDetails(e.target.value); setError(""); }} /></label>}
  </>;
  const picker = <input key={fileKey} type="file" accept="application/pdf,image/*" onChange={(e) => pickFile(e.target.files?.[0])} />;
  return { askFile: !!option && !letter, fields, picker, attachment, clearFile, error, submit };
}

/** Why a request was turned down, by the office or at the manager step. */
const rejectedBecause = (r: AnyRequest) => (r.status !== "Rejected" ? "" : r.hrNote ? `Office: ${r.hrNote}` : r.managerReview?.status === "Rejected" ? `Manager: ${r.managerReview.note || `rejected by ${r.managerReview.by ?? "your manager"}`}` : "");

/** Office staff and managers: pick a service or letter, send it, then follow its status. */
export default function MyServicesPanel(props: Props) {
  const form = useServiceForm(props);
  return <>
    <Card>
      <PanelHeader title="Request a service" subtitle="Choose what you need. You can follow the answer below." />
      <form className="wfh-form letter-form" onSubmit={form.submit} noValidate>
        {form.fields}
        {form.askFile && <div className="leave-attachment wide">
          <label className="file-field"><span><Paperclip size={14} /> <span>Attachment (optional, PDF or image, under 1 MB)</span></span>{form.picker}</label>
          {form.attachment && <button type="button" className="linkbtn" onClick={form.clearFile} aria-label={`Remove ${form.attachment.name}`}><X size={13} /> Remove</button>}
        </div>}
        {form.error && <p className="auth-error wide" role="alert">{form.error}</p>}
        <div className="wfh-form-foot wide"><button className="primary" type="submit"><Send size={15} /> Send request</button></div>
      </form>
    </Card>
    <Card className="employee-leave-history">
      <PanelHeader title="My service requests" subtitle="Newest first. Approved letters download as a PDF." />
      {props.requests.length === 0 && <div className="emptystate">No service requests yet.</div>}
      <div className="list">{newestFirst(props.requests).map((r) => <div className="leaveitem wfh-item" key={requestKey(r)}>
        <span className="staticon sky small">{isLetter(r) ? <FileSignature size={15} /> : <ClipboardList size={15} />}</span>
        <div className="leave-identity">
          <strong>{r.type}</strong>
          <small>{requestInfo(r) ? `${requestInfo(r)} · ` : ""}requested {timeAgo(r.requestedAt)}</small>
          {requestText(r) && <p className="wfh-reason">{requestText(r)}</p>}
          {!isLetter(r) && r.attachment && <AttachmentLink file={r.attachment}><Paperclip size={13} /> {r.attachment.name}</AttachmentLink>}
          {rejectedBecause(r) && <p className="wfh-reason letter-hr-note">{rejectedBecause(r)}</p>}
        </div>
        <Badge value={approvalLabel(r)} />
        {isLetter(r) && r.status === "Approved" && <button className="outline" onClick={() => downloadLetter(props.me, r)}><Download size={14} /> PDF</button>}
      </div>)}</div>
    </Card>
  </>;
}

/** Site worker and supervisor phone view: the same form with big controls. */
export function FieldServicesView(props: Props) {
  const form = useServiceForm(props);
  return <>
    <form className="fp-card fp-form" onSubmit={form.submit} noValidate>
      {form.fields}
      {form.askFile && <label className="fp-file"><span><Paperclip size={16} aria-hidden="true" /> Attachment (optional)</span>{form.picker}<small>PDF or photo, under 1 MB</small></label>}
      {form.attachment && <button type="button" className="fp-btn ghost" onClick={form.clearFile}><X size={17} /> Remove {form.attachment.name}</button>}
      {form.error && <p className="fp-error" role="alert">{form.error}</p>}
      <button className="fp-bigbtn small" type="submit"><Send size={20} /> Send request</button>
    </form>
    <h2 className="fp-subhead">My service requests</h2>
    {props.requests.length === 0 ? <p className="fp-muted center">No service requests yet.</p>
      : <ul className="fp-list">{newestFirst(props.requests).map((r) => <li key={requestKey(r)}>
        <span><b>{r.type}</b><small>{requestInfo(r) || timeAgo(r.requestedAt)}</small>
          {requestText(r) && <small>{requestText(r)}</small>}
          {rejectedBecause(r) && <small className="fp-strong">{rejectedBecause(r)}</small>}</span>
        {isLetter(r) && r.status === "Approved" ? <button className="fp-btn ghost" onClick={() => downloadLetter(props.me, r)} aria-label={`Download ${r.type}`}><Download size={17} /> PDF</button> : <Badge value={approvalLabel(r)} />}
      </li>)}</ul>}
  </>;
}
