"use client";

import { useState } from "react";
import { AlertTriangle, BellRing, CalendarClock, Download, Paperclip, Users } from "lucide-react";
import type { Employee, WorkerDocument } from "@/lib/types";
import { EXPIRY_NOTICE_DAYS, EXPIRY_WARNING_DAYS, documentTypes } from "@/lib/data";
import { daysLeftLabel, documentRows, formatDate, linkedDocumentTypes, type DocumentRow } from "@/lib/documents";
import { downloadCsv, fileSlug } from "@/lib/utils";
import Bento from "@/components/ui/Bento";
import { Card, PanelHeader } from "@/components/ui/Card";
import StatCard from "@/components/ui/StatCard";
import SearchBox from "@/components/ui/SearchBox";
import Badge from "@/components/ui/Badge";
import { MiniAvatar } from "@/components/ui/Avatar";
import AttachmentLink from "@/components/ui/AttachmentLink";
import TableActionMenu from "@/components/ui/TableActionMenu";
import Paged from "@/components/ui/Paged";

type WorkerDocumentsPanelProps = {
  employees: Employee[];
  onRenew: (employeeId: string, doc: WorkerDocument) => void;
  onRemove: (employeeId: string, docId: number) => void;
  /** Qiwa contract and medical insurance dates live in the employee details: open the edit form. */
  onEditEmployee: (employee: Employee) => void;
  /** Dependents' Iqama and insurance live on Employees → Dependents. */
  onOpenDependents: () => void;
  notify: (message: string) => void;
};

/**
 * Admin page: every employee's Iqama, passport, visa, licences, plus Qiwa contract end, medical insurance and dependents'
 * Iqama / insurance, sorted by expiry. Expired = red, within 30 days = amber, within 60 days = yellow early reminder.
 */
export default function WorkerDocumentsPanel({ employees, onRenew, onRemove, onEditEmployee, onOpenDependents, notify }: WorkerDocumentsPanelProps) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("Needs attention");
  const [type, setType] = useState("All documents");

  const all = documentRows(employees);
  const expired = all.filter((r) => r.status === "Expired");
  const soon = all.filter((r) => r.status === "Expiring soon");
  const later = all.filter((r) => r.status === "Renew soon");
  const people = new Set([...expired, ...soon, ...later].map((r) => r.employee.id));
  const typeOptions = [...documentTypes.filter((t) => t !== "Other"), ...linkedDocumentTypes, "Other"];
  const label = (r: DocumentRow) => (r.holder ? `${r.doc.type} (${r.holder})` : r.doc.type);

  const rows = all.filter((r) => {
    const text = `${r.employee.name} ${r.employee.id} ${r.employee.role} ${r.employee.department} ${label(r)} ${r.doc.number}`.toLowerCase();
    if (!text.includes(query.toLowerCase())) return false;
    if (type !== "All documents" && (type === "Other" ? r.source !== "document" || (documentTypes.includes(r.doc.type) && r.doc.type !== "Other") : r.doc.type !== type)) return false;
    if (status === "Needs attention") return r.status !== "Valid";
    return status === "All statuses" || r.status === status;
  });

  const exportCsv = () => {
    downloadCsv(`${["employee-documents", fileSlug(status), type !== "All documents" && fileSlug(type), query.trim() && `search-${fileSlug(query)}`].filter(Boolean).join("-")}.csv`,
      ["Employee ID", "Employee", "Department", "Document", "Number", "Expiry date", "Days left", "Status"],
      rows.map((r) => [r.employee.id, r.employee.name, r.employee.department, label(r), r.doc.number, r.doc.expires, String(r.daysLeft), r.status]));
    notify(`${rows.length} document${rows.length === 1 ? "" : "s"} exported`);
  };

  return <>
    <Bento>
      <StatCard className="span-3" label="Expired" value={String(expired.length)} hint="renew these now" icon={AlertTriangle} tone="coral" />
      <StatCard className="span-3" label={`Expiring in ${EXPIRY_WARNING_DAYS} days`} value={String(soon.length)} hint="renew now" icon={CalendarClock} tone="amber" />
      <StatCard className="span-3" label={`Due in ${EXPIRY_WARNING_DAYS + 1}–${EXPIRY_NOTICE_DAYS} days`} value={String(later.length)} hint="early reminder: start the renewal" icon={BellRing} tone="violet" />
      <StatCard className="span-3" label="Employees affected" value={String(people.size)} hint={`${all.length - expired.length - soon.length - later.length} of ${all.length} documents valid`} icon={Users} tone="indigo" />
    </Bento>

    {(expired.length > 0 || soon.length > 0) && <div className="doc-alert" role="status">
      <AlertTriangle size={18} aria-hidden="true" />
      <p>{expired.length > 0 && <><b>{expired.length} expired</b>{soon.length > 0 ? " and " : ""}</>}{soon.length > 0 && <b>{soon.length} expiring within {EXPIRY_WARNING_DAYS} days</b>}. Workers with expired papers should not be sent to site until they are renewed, and a late Iqama renewal brings government fines.</p>
    </div>}
    {expired.length === 0 && soon.length === 0 && later.length > 0 && <div className="doc-alert caution" role="status">
      <BellRing size={18} aria-hidden="true" />
      <p><b>{later.length} due within {EXPIRY_NOTICE_DAYS} days.</b> Start these renewals now to avoid late-renewal fines.</p>
    </div>}

    <div className="filters page-filters">
      <SearchBox label="Search documents" placeholder="Search employee, document or number…" value={query} onChange={setQuery} />
      <select className="filterselect" aria-label="Filter by expiry status" value={status} onChange={(e) => setStatus(e.target.value)}><option>Needs attention</option><option>Expired</option><option>Expiring soon</option><option>Renew soon</option><option>Valid</option><option>All statuses</option></select>
      <select className="filterselect" aria-label="Filter by document type" value={type} onChange={(e) => setType(e.target.value)}><option>All documents</option>{typeOptions.map((t) => <option key={t}>{t}</option>)}</select>
      <span className="filters-count">{rows.length} document{rows.length === 1 ? "" : "s"}</span>
      <button className="outline" disabled={rows.length === 0} onClick={exportCsv}><Download size={15} aria-hidden="true" /> Export CSV</button>
    </div>

    <Card flush>
      <PanelHeader padded title="Employee documents" subtitle={`Most urgent first. Red: expired · amber: within ${EXPIRY_WARNING_DAYS} days · yellow: within ${EXPIRY_NOTICE_DAYS} days. Use Renew to enter the new number and expiry date.`} />
      <Paged rows={rows} resetKey={`${status}|${type}|${query}`}>{(visible) => <div className="tablewrap" role="region" aria-label="Employee documents" tabIndex={0}>
        <table className="table" aria-label="Employee documents and expiry dates">
          <thead><tr><th scope="col">Employee</th><th scope="col">Document</th><th scope="col">Number</th><th scope="col">Expiry date</th><th scope="col">Time left</th><th scope="col">Status</th><th scope="col">File</th><th scope="col" className="actions-col"><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>{visible.map((r) => { const { employee: e, doc, daysLeft, status: s } = r; return <tr key={`${e.id}-${doc.id}`}>
            <td><div className="person"><MiniAvatar initials={e.initials} color={e.color} /><div><strong className="strong-cell">{e.name}</strong><span className="person-sub">{e.role} · {e.department}</span></div></div></td>
            <td>{doc.type}{r.holder && <span className="person-sub">{r.holder}</span>}</td>
            <td className="nowrap">{doc.number}</td>
            <td>{formatDate(doc.expires)}</td>
            <td className={s === "Expired" ? "danger-cell" : s === "Expiring soon" ? "warning-cell" : s === "Renew soon" ? "caution-cell" : "muted-cell"}>{daysLeftLabel(daysLeft)}</td>
            <td><Badge value={s} /></td>
            <td>{doc.file ? <AttachmentLink file={doc.file}><Paperclip size={13} aria-hidden="true" /> View</AttachmentLink> : <span className="muted-cell">—</span>}</td>
            <td className="actions-col"><TableActionMenu label={`${e.name} ${label(r)}`}>
              {r.source === "document" && <><button onClick={() => onRenew(e.id, doc)}>Renew / edit</button>
                <button onClick={() => onRemove(e.id, doc.id)}>Remove document</button></>}
              {r.source === "employee" && <button onClick={() => onEditEmployee(e)}>Update in employee details</button>}
              {r.source === "dependent" && <button onClick={onOpenDependents}>Update in Dependents</button>}
            </TableActionMenu></td>
          </tr>; })}</tbody>
        </table>
      </div>}</Paged>
      {rows.length === 0 && <div className="emptystate" role="status">{status === "Needs attention" && !query && type === "All documents" ? `All documents are valid. Nothing expires in the next ${EXPIRY_NOTICE_DAYS} days.` : "No documents match these filters."}</div>}
    </Card>
  </>;
}
