"use client";

import { useState, type FormEvent } from "react";
import { Plus, RefreshCw, Upload } from "lucide-react";
import type { Employee, StoredFile, WorkerDocument } from "@/lib/types";
import { documentTypes, fieldDepartments } from "@/lib/data";
import Modal, { ModalActions } from "@/components/ui/Modal";

const MAX_FILE_BYTES = 1024 * 1024; // files are kept in this browser, so keep them small

export type DocumentTarget = { employeeId?: string; doc?: WorkerDocument };

/** Add an employee document, or renew one (new number, expiry date and optional scan). */
export default function DocumentModal({ target, employees, onSave, onClose }: { target: DocumentTarget; employees: Employee[]; onSave: (employeeId: string, doc: WorkerDocument) => void; onClose: () => void }) {
  const renewing = !!target.doc;
  const standard = !target.doc || documentTypes.includes(target.doc.type);
  const [employeeId, setEmployeeId] = useState(target.employeeId ?? "");
  const [type, setType] = useState(target.doc ? (standard ? target.doc.type : "Other") : documentTypes[0]);
  const [otherType, setOtherType] = useState(standard ? "" : target.doc?.type ?? "");
  const [number, setNumber] = useState(target.doc?.number ?? "");
  const [expires, setExpires] = useState(target.doc?.expires ?? "");
  const [file, setFile] = useState<StoredFile | undefined>(target.doc?.file);
  const [error, setError] = useState("");

  const people = employees.filter((e) => e.status !== "Inactive");
  const field = people.filter((e) => fieldDepartments.includes(e.department));
  const office = people.filter((e) => !fieldDepartments.includes(e.department));
  const worker = employees.find((e) => e.id === employeeId);

  const pickFile = (input: HTMLInputElement) => {
    const picked = input.files?.[0];
    if (!picked) return;
    if (picked.size > MAX_FILE_BYTES) { setError("Please choose a file under 1 MB (PDF or image)."); input.value = ""; return; }
    if (!/^(application\/pdf|image\/)/.test(picked.type)) { setError("Use a PDF or an image file."); input.value = ""; return; }
    const reader = new FileReader();
    reader.onload = () => { setFile({ name: picked.name, type: picked.type, dataUrl: String(reader.result) }); setError(""); };
    reader.readAsDataURL(picked);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const finalType = type === "Other" ? otherType.trim() : type;
    if (!employeeId) { setError("Choose the employee."); return; }
    if (!finalType) { setError("Type the name of the document."); return; }
    if (!number.trim()) { setError("Enter the document number."); return; }
    if (!expires) { setError("Choose the expiry date."); return; }
    if (!renewing && finalType !== "Other" && worker?.documents?.some((d) => d.type.toLowerCase() === finalType.toLowerCase())) {
      setError(`${worker.name} already has a ${finalType} on file. Use Renew on that row instead.`); return;
    }
    onSave(employeeId, { id: target.doc?.id ?? Date.now(), type: finalType, number: number.trim(), expires, file });
  };

  return <Modal labelledBy="document-modal-title" onClose={onClose}>
    <h2 id="document-modal-title">{renewing ? `Renew ${target.doc!.type}` : "Add an employee document"}</h2>
    <p>{renewing ? `Enter the details from ${worker?.name ?? "the employee"}'s new document.` : "We'll flag it automatically before it expires."}</p>
    <form onSubmit={submit} noValidate>
      <div className="formrow"><label htmlFor="doc-worker">Employee</label>
        <select id="doc-worker" autoFocus={!renewing} disabled={renewing} value={employeeId} onChange={(e) => { setEmployeeId(e.target.value); setError(""); }}>
          <option value="">Choose an employee…</option>
          <optgroup label="Field teams">{field.map((e) => <option key={e.id} value={e.id}>{e.name} · {e.role}</option>)}</optgroup>
          <optgroup label="Office staff">{office.map((e) => <option key={e.id} value={e.id}>{e.name} · {e.role}</option>)}</optgroup>
        </select></div>
      <div className="formrow"><label htmlFor="doc-type">Document</label>
        <select id="doc-type" disabled={renewing} value={type} onChange={(e) => { setType(e.target.value); setError(""); }}>{documentTypes.map((t) => <option key={t}>{t}</option>)}</select></div>
      {type === "Other" && !renewing && <div className="formrow"><label htmlFor="doc-other">Document name</label><input id="doc-other" placeholder="e.g. Crane operator card" value={otherType} onChange={(e) => { setOtherType(e.target.value); setError(""); }} /></div>}
      <div className="formrow"><label htmlFor="doc-number">Document number</label><input id="doc-number" autoFocus={renewing} placeholder={type === "Iqama" ? "e.g. 2391 405 118" : "e.g. P4418207"} value={number} onChange={(e) => { setNumber(e.target.value); setError(""); }} /></div>
      <div className="formrow"><label htmlFor="doc-expires">Expiry date</label><input id="doc-expires" type="date" value={expires} onChange={(e) => { setExpires(e.target.value); setError(""); }} /></div>
      <div className="formrow"><label htmlFor="doc-file" className="file-label"><Upload size={14} aria-hidden="true" /> Scan (optional, PDF or image, under 1 MB)</label>
        <input id="doc-file" type="file" accept="application/pdf,image/*" onChange={(e) => pickFile(e.target)} />
        {file && <p className="form-hint">Attached: <b>{file.name}</b></p>}</div>
      {error && <p className="field-error" role="alert">{error}</p>}
      <ModalActions><button type="button" className="outline" onClick={onClose}>Cancel</button>
        <button type="submit" className="primary">{renewing ? <><RefreshCw size={15} /> Save renewal</> : <><Plus size={15} /> Add document</>}</button></ModalActions>
    </form>
  </Modal>;
}
