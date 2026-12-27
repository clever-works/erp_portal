"use client";

import { useState } from "react";
import { Download, Eye, Trash2 } from "lucide-react";
import type { CompanyDocument } from "@/lib/types";
import { companyDocumentCategories } from "@/lib/data";
import { formatDate } from "@/lib/documents";
import { localDateKey } from "@/lib/utils";
import { canPreview, downloadCompanyDocument, fileSizeLabel, removeCompanyDocument, useCompanyDocuments, viewCompanyDocument } from "@/lib/supabase/companyDocuments";
import { Card, PanelHeader } from "@/components/ui/Card";
import Modal, { ModalActions } from "@/components/ui/Modal";
import Paged from "@/components/ui/Paged";
import SearchBox from "@/components/ui/SearchBox";
import TableActionMenu from "@/components/ui/TableActionMenu";
import CompanyDocumentModal from "./CompanyDocumentModal";

const updatedOn = (doc: CompanyDocument) => formatDate(localDateKey(new Date(doc.updatedAt)));

function LoadProblem({ onRetry }: { onRetry: () => void }) {
  return <div className="emptystate" role="alert"><p>The documents could not be loaded.</p><button type="button" className="outline" onClick={onRetry}>Try again</button></div>;
}

function RemoveModal({ doc, onRemoved, onClose }: { doc: CompanyDocument; onRemoved: () => void; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const close = () => { if (!busy) onClose(); };
  const remove = async () => {
    setBusy(true); setError("");
    const problem = await removeCompanyDocument(doc).catch(() => "The document could not be removed. Try again later.");
    setBusy(false);
    if (problem) setError(problem); else onRemoved();
  };
  return <Modal labelledBy="remove-company-doc" onClose={close} focusClose>
    <h2 id="remove-company-doc">Remove this document?</h2>
    <p><b data-no-translate dir="auto">{doc.title}</b></p>
    <p>The file is deleted and nobody can open it any more. This cannot be undone.</p>
    {error && <p className="field-error" role="alert">{error}</p>}
    <ModalActions><button type="button" className="outline" disabled={busy} onClick={close}>Cancel</button>
      <button type="button" className="primary" disabled={busy} onClick={() => void remove()}><Trash2 size={15} aria-hidden="true" /> <span>{busy ? "Removing…" : "Remove document"}</span></button></ModalActions>
  </Modal>;
}

type CompanyDocumentsPanelProps = {
  /** Set for Admin, who adds, replaces and removes documents. Everyone else only views and downloads. */
  admin?: { departments: string[]; name: string; adding: boolean; onCloseAdd: () => void };
  notify: (message: string) => void;
};

/** Work → Documents: the company files shared with the signed-in person. */
export default function CompanyDocumentsPanel({ admin, notify }: CompanyDocumentsPanelProps) {
  const { documents, failed, reload } = useCompanyDocuments();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All categories");
  const [editing, setEditing] = useState<CompanyDocument | null>(null);
  const [removing, setRemoving] = useState<CompanyDocument | null>(null);

  const rows = (documents ?? []).filter((d) => (category === "All categories" || d.category === category)
    && `${d.title} ${d.fileName}`.toLowerCase().includes(query.trim().toLowerCase()));
  const run = async (action: Promise<string | null>) => { const problem = await action.catch(() => "The file could not be opened. Try again later."); if (problem) notify(problem); };
  const done = (message: string) => { admin?.onCloseAdd(); setEditing(null); setRemoving(null); notify(message); void reload(); };

  return <>
    <div className="filters">
      <SearchBox label="Search documents" placeholder="Search by title or file name…" value={query} onChange={setQuery} />
      <select className="filterselect" aria-label="Filter by category" value={category} onChange={(e) => setCategory(e.target.value)}><option>All categories</option>{companyDocumentCategories.map((c) => <option key={c}>{c}</option>)}</select>
      {documents && <span className="filters-count">{`${rows.length} document${rows.length === 1 ? "" : "s"}`}</span>}
    </div>
    <Card flush>
      <PanelHeader padded title="Company documents" subtitle={admin ? "Policies, forms and other files. Each person sees only what is shared with them." : "Policies, forms and other files shared with you."} />
      {failed ? <LoadProblem onRetry={() => void reload()} />
        : !documents ? <div className="emptystate" role="status">Loading documents…</div>
        : rows.length === 0 ? <div className="emptystate" role="status">{documents.length ? "No documents match these filters." : "No shared documents yet."}</div>
        : <Paged rows={rows} resetKey={`${category}|${query}`} quiet>{(visible) => <div className="tablewrap" role="region" aria-label="Company documents" tabIndex={0}>
          <table className="table" aria-label="Company documents">
            <thead><tr><th scope="col">Title</th><th scope="col">Category</th>{admin && <th scope="col">Who can see it</th>}<th scope="col">Updated</th><th scope="col">File</th>{admin && <th scope="col" className="actions-col"><span className="sr-only">Actions</span></th>}</tr></thead>
            <tbody>{visible.map((d) => <tr key={d.id}>
              <td><strong className="strong-cell" data-no-translate><bdi>{d.title}</bdi></strong><span className="person-sub company-doc-file" data-no-translate><bdi>{d.fileName}</bdi> · <bdi>{fileSizeLabel(d.fileSize)}</bdi></span></td>
              <td>{d.category}</td>
              {admin && <td className="company-doc-audience">{d.audience === "everyone" ? "Everyone" : d.audience.join(", ")}</td>}
              <td className="nowrap">{updatedOn(d)}</td>
              <td className="nowrap">
                {canPreview(d) && <button type="button" className="linkbtn company-doc-link" title={`View ${d.title}`} onClick={() => void run(viewCompanyDocument(d))}><Eye size={14} aria-hidden="true" /> <span>View</span></button>}
                <button type="button" className="linkbtn company-doc-link" title={`Download ${d.title}`} onClick={() => void run(downloadCompanyDocument(d))}><Download size={14} aria-hidden="true" /> <span>Download</span></button>
              </td>
              {admin && <td className="actions-col"><TableActionMenu label={d.title}>
                <button onClick={() => setEditing(d)}>Edit or replace</button>
                <button onClick={() => setRemoving(d)}>Remove document</button>
              </TableActionMenu></td>}
            </tr>)}</tbody>
          </table>
        </div>}</Paged>}
    </Card>
    {admin && (admin.adding || editing) && <CompanyDocumentModal key={editing?.id ?? "new"} existing={editing ?? undefined} departments={admin.departments} addedBy={admin.name}
      onSaved={() => done(editing ? "Document updated" : "Document added")} onClose={() => { admin.onCloseAdd(); setEditing(null); }} />}
    {removing && <RemoveModal doc={removing} onRemoved={() => done("Document removed")} onClose={() => setRemoving(null)} />}
  </>;
}

/** The same documents in the phone portal of site workers and supervisors, with big buttons. */
export function FieldCompanyDocuments({ notify }: { notify: (message: string) => void }) {
  const { documents, failed, reload } = useCompanyDocuments();
  if (failed) return <LoadProblem onRetry={() => void reload()} />;
  if (!documents) return <p className="fp-muted center" role="status">Loading documents…</p>;
  if (!documents.length) return <p className="fp-muted center">No shared documents yet.</p>;
  const open = async (doc: CompanyDocument) => {
    const problem = await (canPreview(doc) ? viewCompanyDocument(doc) : downloadCompanyDocument(doc)).catch(() => "The file could not be opened. Try again later.");
    if (problem) notify(problem);
  };
  return <ul className="fp-list">{documents.map((d) => <li key={d.id}>
    <span><b data-no-translate><bdi>{d.title}</bdi></b><small>{d.category} · {updatedOn(d)}</small></span>
    <button type="button" className="fp-btn ghost" title={d.title} onClick={() => void open(d)}>{canPreview(d) ? <Eye size={17} aria-hidden="true" /> : <Download size={17} aria-hidden="true" />} <span>{canPreview(d) ? "View" : "Download"}</span></button>
  </li>)}</ul>;
}
