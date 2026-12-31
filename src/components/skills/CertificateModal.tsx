"use client";

import { useState, type FormEvent } from "react";
import { Award } from "lucide-react";
import type { Certificate } from "@/lib/types";
import { shrinkPhoto } from "@/lib/photo";
import { localDateKey } from "@/lib/utils";
import Modal, { ModalActions } from "@/components/ui/Modal";

const MAX_PDF_BYTES = 1024 * 1024;

/** Admin adds one of their own certificates, or changes it (R, 2026-12-31). Phone photos are made smaller automatically. */
export default function CertificateModal({ existing, onSave, onClose }: { existing?: Certificate; onSave: (certificate: Certificate) => void; onClose: () => void }) {
  const [name, setName] = useState(existing?.name ?? "");
  const [issuer, setIssuer] = useState(existing?.issuer ?? "");
  const [issued, setIssued] = useState(existing?.issued ?? "");
  const [link, setLink] = useState(existing?.link ?? "");
  const [file, setFile] = useState(existing?.file);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState("");

  const pick = async (input: HTMLInputElement) => {
    const picked = input.files?.[0];
    setFile(existing?.file); setError("");
    if (!picked) return;
    const image = picked.type.startsWith("image/") && picked.type !== "image/svg+xml";
    if (!image && picked.type !== "application/pdf") { setError("Use a PDF or an image file."); input.value = ""; return; }
    if (picked.size > (image ? 15 * 1024 * 1024 : MAX_PDF_BYTES)) { setError("That file is too big. A PDF can be up to 1 MB."); input.value = ""; return; }
    setReading(true);
    try { setFile(await shrinkPhoto(picked)); } catch { setError("Could not read the file. Try again."); input.value = ""; } finally { setReading(false); }
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (reading) return;
    if (!name.trim() || !issuer.trim()) return setError("Add the certificate name and who issued it.");
    if (issued && issued > localDateKey(new Date())) return setError("The issue date can't be in the future.");
    if (link.trim() && !/^https?:\/\//i.test(link.trim())) return setError("The link should start with https://");
    onSave({ id: existing?.id ?? Date.now(), name: name.trim(), issuer: issuer.trim(), issued, link: link.trim() || undefined, file });
  };

  return <Modal labelledBy="certificate-title" onClose={onClose}>
    <h2 id="certificate-title">{existing ? "Edit certificate" : "Add certificate"}</h2>
    <p>Add a link, upload the file, or both.</p>
    <form onSubmit={submit} noValidate>
      <div className="formrow"><label htmlFor="cert-name">Certificate name</label><input id="cert-name" autoFocus value={name} onChange={(e) => { setName(e.target.value); setError(""); }} /></div>
      <div className="formrow"><label htmlFor="cert-issuer">Issued by</label><input id="cert-issuer" value={issuer} onChange={(e) => { setIssuer(e.target.value); setError(""); }} /></div>
      <div className="formrow"><label htmlFor="cert-issued">Issue date</label><input id="cert-issued" type="date" max={localDateKey(new Date())} value={issued} onChange={(e) => { setIssued(e.target.value); setError(""); }} /></div>
      <div className="formrow"><label htmlFor="cert-link">Link (optional)</label><input id="cert-link" type="url" dir="ltr" placeholder="https://" value={link} onChange={(e) => { setLink(e.target.value); setError(""); }} /></div>
      <div className="formrow"><label htmlFor="cert-file">{existing?.file ? "New file (optional)" : "Photo or PDF (optional)"}</label><input id="cert-file" type="file" accept="application/pdf,image/*" onChange={(e) => void pick(e.target)} />
        {existing?.file && file === existing.file && <p className="form-hint"><span>Current file:</span> <b data-no-translate dir="auto">{existing.file.name}</b></p>}</div>
      {error && <p className="field-error" role="alert">{error}</p>}
      <ModalActions><button type="button" className="outline" onClick={onClose}>Cancel</button>
        <button type="submit" className="primary" disabled={reading}><Award size={15} aria-hidden="true" /> <span>{existing ? "Save changes" : "Add certificate"}</span></button></ModalActions>
    </form>
  </Modal>;
}
