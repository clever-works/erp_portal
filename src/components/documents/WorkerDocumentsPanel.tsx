"use client";

import { useState } from "react";
import { AlertTriangle, CalendarClock, Download, FileCheck2, Paperclip, Users } from "lucide-react";
import type { Employee, WorkerDocument } from "@/lib/types";
import { EXPIRY_WARNING_DAYS, documentTypes } from "@/lib/data";
import { daysLeftLabel, documentRows, formatDate } from "@/lib/documents";
import { downloadCsv, fileSlug } from "@/lib/utils";
import Bento from "@/components/ui/Bento";
import { Card, PanelHeader } from "@/components/ui/Card";
import StatCard from "@/components/ui/StatCard";
import SearchBox from "@/components/ui/SearchBox";
import Badge from "@/components/ui/Badge";
import { MiniAvatar } from "@/components/ui/Avatar";
import AttachmentLink from "@/components/ui/AttachmentLink";
import TableActionMenu from "@/components/ui/TableActionMenu";

type WorkerDocumentsPanelProps = {
  employees: Employee[];
  onRenew: (employeeId: string, doc: WorkerDocument) => void;
  onRemove: (employeeId: string, docId: number) => void;
  notify: (message: string) => void;
};

/** Admin page: every worker's Iqama, passport, visa, licences… sorted by expiry, with expired and expiring ones flagged. */
export default function WorkerDocumentsPanel({ employees, onRenew, onRemove, notify }: WorkerDocumentsPanelProps) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("Needs attention");
  const [type, setType] = useState("All documents");

  const all = documentRows(employees);
  const expired = all.filter((r) => r.status === "Expired");
  const soon = all.filter((r) => r.status === "Expiring soon");
  const people = new Set([...expired, ...soon].map((r) => r.employee.id));

  const rows = all.filter((r) => {
    const text = `${r.employee.name} ${r.employee.id} ${r.employee.role} ${r.employee.department} ${r.doc.type} ${r.doc.number}`.toLowerCase();
    if (!text.includes(query.toLowerCase())) return false;
    if (type !== "All documents" && (type === "Other" ? documentTypes.includes(r.doc.type) && r.doc.type !== "Other" : r.doc.type !== type)) return false;
    if (status === "Needs attention") return r.status !== "Valid";
    return status === "All statuses" || r.status === status;
  });

  const exportCsv = () => {
    downloadCsv(`${["worker-documents", fileSlug(status), type !== "All documents" && fileSlug(type), query.trim() && `search-${fileSlug(query)}`].filter(Boolean).join("-")}.csv`,
      ["Employee ID", "Worker", "Department", "Document", "Number", "Expiry date", "Days left", "Status"],
      rows.map((r) => [r.employee.id, r.employee.name, r.employee.department, r.doc.type, r.doc.number, r.doc.expires, String(r.daysLeft), r.status]));
    notify(`${rows.length} document${rows.length === 1 ? "" : "s"} exported`);
  };

  return <>
    <Bento>
      <StatCard className="span-3" label="Expired" value={String(expired.length)} hint="renew these now" icon={AlertTriangle} tone="coral" />
      <StatCard className="span-3" label={`Expiring in ${EXPIRY_WARNING_DAYS} days`} value={String(soon.length)} hint="start the renewal" icon={CalendarClock} tone="violet" />
      <StatCard className="span-3" label="Valid" value={String(all.length - expired.length - soon.length)} hint={`of ${all.length} documents on file`} icon={FileCheck2} tone="emerald" />
      <StatCard className="span-3" label="Workers affected" value={String(people.size)} hint="with at least one issue" icon={Users} tone="indigo" />
    </Bento>

    {(expired.length > 0 || soon.length > 0) && <div className="doc-alert" role="status">
      <AlertTriangle size={18} aria-hidden="true" />
      <p>{expired.length > 0 && <><b>{expired.length} expired</b>{soon.length > 0 ? " and " : ""}</>}{soon.length > 0 && <b>{soon.length} expiring within {EXPIRY_WARNING_DAYS} days</b>}. Workers with expired papers should not be sent to site until they are renewed.</p>
    </div>}

    <div className="filters page-filters">
      <SearchBox label="Search documents" placeholder="Search worker, document or number…" value={query} onChange={setQuery} />
      <select className="filterselect" aria-label="Filter by expiry status" value={status} onChange={(e) => setStatus(e.target.value)}><option>Needs attention</option><option>Expired</option><option>Expiring soon</option><option>Valid</option><option>All statuses</option></select>
      <select className="filterselect" aria-label="Filter by document type" value={type} onChange={(e) => setType(e.target.value)}><option>All documents</option>{documentTypes.map((t) => <option key={t}>{t}</option>)}</select>
      <span className="filters-count">{rows.length} document{rows.length === 1 ? "" : "s"}</span>
      <button className="outline" disabled={rows.length === 0} onClick={exportCsv}><Download size={15} aria-hidden="true" /> Export CSV</button>
    </div>

    <Card flush>
      <PanelHeader padded title="Worker documents" subtitle="Most urgent first. Use Renew to enter the new number and expiry date." />
      <div className="tablewrap" role="region" aria-label="Worker documents" tabIndex={0}>
        <table className="table" aria-label="Worker documents and expiry dates">
          <thead><tr><th scope="col">Worker</th><th scope="col">Document</th><th scope="col">Number</th><th scope="col">Expiry date</th><th scope="col">Time left</th><th scope="col">Status</th><th scope="col">File</th><th scope="col" className="actions-col"><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>{rows.map(({ employee: e, doc, daysLeft, status: s }) => <tr key={`${e.id}-${doc.id}`}>
            <td><div className="person"><MiniAvatar initials={e.initials} color={e.color} /><div><strong className="strong-cell">{e.name}</strong><span className="person-sub">{e.role} · {e.department}</span></div></div></td>
            <td>{doc.type}</td>
            <td className="nowrap">{doc.number}</td>
            <td>{formatDate(doc.expires)}</td>
            <td className={s === "Expired" ? "danger-cell" : s === "Expiring soon" ? "warning-cell" : "muted-cell"}>{daysLeftLabel(daysLeft)}</td>
            <td><Badge value={s} /></td>
            <td>{doc.file ? <AttachmentLink file={doc.file}><Paperclip size={13} aria-hidden="true" /> View</AttachmentLink> : <span className="muted-cell">—</span>}</td>
            <td className="actions-col"><TableActionMenu label={`${e.name} ${doc.type}`}>
              <button onClick={() => onRenew(e.id, doc)}>Renew / edit</button>
              <button onClick={() => onRemove(e.id, doc.id)}>Remove document</button>
            </TableActionMenu></td>
          </tr>)}</tbody>
        </table>
      </div>
      {rows.length === 0 && <div className="emptystate" role="status">{status === "Needs attention" && !query && type === "All documents" ? `All documents are valid. Nothing expires in the next ${EXPIRY_WARNING_DAYS} days.` : "No documents match these filters."}</div>}
    </Card>
  </>;
}
