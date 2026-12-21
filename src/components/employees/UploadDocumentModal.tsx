"use client";

import { useState, type FormEvent } from "react";
import { Upload } from "lucide-react";
import type { StoredFile, WorkerDocument } from "@/lib/types";
import { documentTypes } from "@/lib/data";
import { shrinkPhoto } from "@/lib/photo";
import Modal, { ModalActions } from "@/components/ui/Modal";

const MAX_PDF_BYTES = 1024 * 1024;

/** A person adds a copy of their own document (R, 2026-12-17). Phone photos are made smaller automatically. */
export default function UploadDocumentModal({ onSave, onClose }: { onSave: (doc: WorkerDocument) => void; onClose: () => void }) {
  const [type, setType] = useState(documentTypes[0]);
  const [otherType, setOtherType] = useState("");
  const [number, setNumber] = useState("");
  const [expires, setExpires] = useState("");
  const [file, setFile] = useState<StoredFile>();
  const [reading, setReading] = useState(false);
  const [error, setError] = useState("");

  const pick = async (input: HTMLInputElement) => {
    const picked = input.files?.[0];
    if (!picked) return;
    setFile(undefined);
    const image = picked.type.startsWith("image/") && picked.type !== "image/svg+xml";
    if (!image && picked.type !== "application/pdf") { setError("Use a PDF or an image file."); input.value = ""; return; }
    if (picked.size > (image ? 15 * 1024 * 1024 : MAX_PDF_BYTES)) { setError("That file is too big. A PDF can be up to 1 MB."); input.value = ""; return; }
    setReading(true); setError("");
    try { setFile(await shrinkPhoto(picked)); } catch { setError("Could not read the file. Try again."); } finally { setReading(false); }
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const finalType = type === "Other" ? otherType.trim() : type;
    if (!finalType) return setError("Type the name of the document.");
    if (!number.trim()) return setError("Enter the document number.");
    if (!expires) return setError("Choose the expiry date.");
    if (!file) return setError("Choose the file to upload.");
    onSave({ id: Date.now(), type: finalType, number: number.trim(), expires, file });
  };

  return <Modal labelledBy="upload-document-title" onClose={onClose}>
    <h2 id="upload-document-title">Upload a document</h2>
    <p>Admin can see it as soon as you send it.</p>
    <form onSubmit={submit} noValidate>
      <div className="formrow"><label htmlFor="up-type">Document</label>
        <select id="up-type" autoFocus value={type} onChange={(e) => { setType(e.target.value); setError(""); }}>{documentTypes.map((t) => <option key={t}>{t}</option>)}</select></div>
      {type === "Other" && <div className="formrow"><label htmlFor="up-other">Document name</label><input id="up-other" value={otherType} onChange={(e) => { setOtherType(e.target.value); setError(""); }} /></div>}
      <div className="formrow"><label htmlFor="up-number">Document number</label><input id="up-number" value={number} onChange={(e) => { setNumber(e.target.value); setError(""); }} /></div>
      <div className="formrow"><label htmlFor="up-expires">Expiry date</label><input id="up-expires" type="date" value={expires} onChange={(e) => { setExpires(e.target.value); setError(""); }} /></div>
      <div className="formrow"><label htmlFor="up-file">Photo or PDF</label><input id="up-file" type="file" accept="application/pdf,image/*" onChange={(e) => void pick(e.target)} /></div>
      {error && <p className="field-error" role="alert">{error}</p>}
      <ModalActions><button type="button" className="outline" onClick={onClose}>Cancel</button>
        <button type="submit" className="primary" disabled={reading}><Upload size={15} aria-hidden="true" /> <span>Upload</span></button></ModalActions>
    </form>
  </Modal>;
}
