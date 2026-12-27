"use client";

import { useState, type FormEvent } from "react";
import { Upload } from "lucide-react";
import type { CompanyDocument } from "@/lib/types";
import { companyDocumentCategories } from "@/lib/data";
import { companyFileAccept, companyFileProblem, saveCompanyDocument } from "@/lib/supabase/companyDocuments";
import Modal, { ModalActions } from "@/components/ui/Modal";

/** Admin adds a company document, or changes one: its details, who can see it, or the file itself. */
export default function CompanyDocumentModal({ existing, departments, addedBy, onSaved, onClose }: { existing?: CompanyDocument; departments: string[]; addedBy: string; onSaved: () => void; onClose: () => void }) {
  const [title, setTitle] = useState(existing?.title ?? "");
  const [category, setCategory] = useState(existing?.category ?? companyDocumentCategories[0]);
  const [scope, setScope] = useState<"everyone" | "departments">(existing && existing.audience !== "everyone" ? "departments" : "everyone");
  const [picked, setPicked] = useState<string[]>(existing && existing.audience !== "everyone" ? existing.audience : []);
  const [file, setFile] = useState<File | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const clear = (name: string) => setErrors((e) => ({ ...e, [name]: "", save: "" }));
  const toggle = (dept: string) => { setPicked((current) => current.includes(dept) ? current.filter((d) => d !== dept) : [...current, dept]); clear("audience"); };
  // A department that was since removed stays listed, so Admin can untick it.
  const choices = [...departments, ...picked.filter((d) => !departments.includes(d))];

  const pickFile = (input: HTMLInputElement) => {
    const chosen = input.files?.[0] ?? null;
    const problem = chosen && companyFileProblem(chosen);
    if (problem) input.value = "";
    setFile(problem ? null : chosen);
    setErrors((e) => ({ ...e, file: problem || "", save: "" }));
  };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    const next: Record<string, string> = {};
    if (!title.trim()) next.title = "Add a title.";
    if (scope === "departments" && !picked.length) next.audience = "Pick at least one department.";
    if (!file && !existing) next.file = "Choose the file to upload.";
    setErrors(next);
    if (Object.keys(next).length) return;
    setBusy(true);
    const problem = await saveCompanyDocument({ title: title.trim(), category, audience: scope === "everyone" ? "everyone" : picked }, file, addedBy, existing)
      .catch(() => "The document could not be saved. Try again later.");
    setBusy(false);
    if (problem) setErrors({ save: problem }); else onSaved();
  };
  const close = () => { if (!busy) onClose(); };

  return <Modal labelledBy="company-document-title" onClose={close} className="composer-modal">
    <h2 id="company-document-title">{existing ? "Edit or replace document" : "Add a company document"}</h2>
    <p>{existing ? "Choose a new file only if you want to replace the current one." : "For files the company shares, such as policies and forms."}</p>
    <form onSubmit={(event) => void submit(event)} noValidate>
      <div className="formrow"><label htmlFor="company-doc-title">Title</label><input id="company-doc-title" autoFocus maxLength={150} placeholder="e.g. Leave policy 2027" value={title} onChange={(e) => { setTitle(e.target.value); clear("title"); }} />{errors.title && <p className="field-error" role="alert">{errors.title}</p>}</div>
      <div className="formrow"><label htmlFor="company-doc-category">Category</label><select id="company-doc-category" value={category} onChange={(e) => setCategory(e.target.value)}>{companyDocumentCategories.map((c) => <option key={c}>{c}</option>)}</select></div>
      <div className="formrow"><label htmlFor="company-doc-file" className="file-label"><Upload size={14} aria-hidden="true" /> <span>{existing ? "New file (optional)" : "File"}</span></label>
        <input id="company-doc-file" type="file" accept={companyFileAccept} aria-describedby="company-doc-file-hint" onChange={(e) => pickFile(e.target)} />
        <p className="form-hint" id="company-doc-file-hint">PDF, Word, Excel, PowerPoint, JPG or PNG, up to 20 MB</p>
        {existing && !file && <p className="form-hint"><span>Current file:</span> <b data-no-translate dir="auto">{existing.fileName}</b></p>}
        {errors.file && <p className="field-error" role="alert">{errors.file}</p>}</div>
      <fieldset className="audience-picker">
        <legend>Who can see it</legend>
        <div className="role-switch">
          <button type="button" className={scope === "everyone" ? "active" : ""} aria-pressed={scope === "everyone"} onClick={() => { setScope("everyone"); clear("audience"); }}>Everyone</button>
          <button type="button" className={scope === "departments" ? "active" : ""} aria-pressed={scope === "departments"} onClick={() => setScope("departments")}>Specific departments</button>
        </div>
        {scope === "departments" && <div className="chip-list" role="group" aria-label="Departments">
          {choices.map((dept) => <label key={dept} className={`chip${picked.includes(dept) ? " on" : ""}`}><input type="checkbox" checked={picked.includes(dept)} onChange={() => toggle(dept)} />{dept}</label>)}
        </div>}
        {errors.audience && <p className="field-error" role="alert">{errors.audience}</p>}
      </fieldset>
      {errors.save && <p className="field-error" role="alert">{errors.save}</p>}
      <ModalActions><button type="button" className="outline" disabled={busy} onClick={close}>Cancel</button>
        <button type="submit" className="primary" disabled={busy}><Upload size={15} aria-hidden="true" /> <span>{busy ? "Saving…" : existing ? "Save changes" : "Add document"}</span></button></ModalActions>
    </form>
  </Modal>;
}
