"use client";

import { useMemo, useState, type FormEvent, type ReactNode } from "react";
import { ArrowLeft, Download, Plus } from "lucide-react";
import type { Dependent, Employee } from "@/lib/types";
import { insurers } from "@/lib/data";
import { formatDate } from "@/lib/documents";
import { dependentCategories, dependentDateCols, dependentHeaders, dependentRow, genders, insuranceClasses, relationsFor } from "@/lib/employeeSheet";
import { exportDependentsCsv } from "@/lib/exports";
import { confirmAction } from "@/lib/i18n/lang";
import { Card } from "@/components/ui/Card";
import SearchBox from "@/components/ui/SearchBox";
import Modal, { ModalActions } from "@/components/ui/Modal";
import TableActionMenu from "@/components/ui/TableActionMenu";
import Paged from "@/components/ui/Paged";

type Props = { employees: Employee[]; onBack: () => void; onChange: (employeeId: string, dependents: Dependent[]) => void; notify: (message: string) => void };

/** The client's "Dependents" sheet: spouses, children and parents of employees, with Iqama and insurance. */
export default function DependentsPanel({ employees, onBack, onChange, notify }: Props) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [editing, setEditing] = useState<{ employeeId: string; dependent?: Dependent } | null>(null);

  const rows = useMemo(() => employees.flatMap((e) => (e.dependents ?? []).map((d) => ({ e, d })))
    .filter(({ e, d }) => (category === "All" || d.category === category) && `${e.id} ${e.name} ${d.name} ${d.category} ${d.relation} ${d.gender} ${d.iqamaNo} ${d.insuranceCompany} ${d.insuranceNo}`.toLowerCase().includes(query.toLowerCase())), [employees, query, category]);

  const save = (employeeId: string, dep: Dependent, previousOwner?: string) => {
    if (previousOwner && previousOwner !== employeeId) {
      const old = employees.find((e) => e.id === previousOwner);
      if (old) onChange(old.id, (old.dependents ?? []).filter((d) => d.id !== dep.id));
    }
    const owner = employees.find((e) => e.id === employeeId);
    if (!owner) return;
    const list = owner.dependents ?? [];
    onChange(employeeId, list.some((d) => d.id === dep.id) ? list.map((d) => (d.id === dep.id ? dep : d)) : [...list, dep]);
    notify(`${dep.name} saved`);
    setEditing(null);
  };

  return <>
    <div className="filters page-filters">
      <button className="outline" onClick={onBack}><ArrowLeft size={15} aria-hidden="true" /> Employees</button>
      <SearchBox label="Search dependents" placeholder="Search employee, dependent or Iqama…" value={query} onChange={setQuery} />
      <select className="filterselect" aria-label="Filter by dependent type" value={category} onChange={(e) => setCategory(e.target.value)}><option value="All">All</option>{dependentCategories.map((c) => <option key={c}>{c}</option>)}</select>
      <span className="filters-count">{rows.length} dependent{rows.length === 1 ? "" : "s"}</span>
      <button className="outline" disabled={!rows.length} onClick={() => { exportDependentsCsv(employees.map((e) => ({ ...e, dependents: (e.dependents ?? []).filter((d) => rows.some((r) => r.d === d)) }))); notify(`${rows.length} dependents exported`); }}><Download size={15} aria-hidden="true" /> Export CSV</button>
      <button className="primary" onClick={() => setEditing({ employeeId: employees[0]?.id ?? "" })}><Plus size={15} aria-hidden="true" /> Add dependent</button>
    </div>
    <Card flush>
      <Paged rows={rows} resetKey={`${category}|${query}`}>{(visible, offset) => <div className="tablewrap sheet-wrap" role="region" aria-label="Dependents" tabIndex={0}>
        <table className="table sheet-table" aria-label="Dependents">
          <thead><tr>{dependentHeaders.map((h) => <th key={h} scope="col">{h}</th>)}<th scope="col" className="actions-col"><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>{visible.map(({ e, d }, i) => <tr key={`${e.id}-${d.id}`}>
            {dependentRow(e, d, offset + i).map((cell, c) => <td key={dependentHeaders[c]} className="nowrap">{!cell ? "—" : dependentDateCols.has(dependentHeaders[c]) ? formatDate(cell) : cell}</td>)}
            <td className="actions-col"><TableActionMenu label={d.name}>
              <button onClick={() => setEditing({ employeeId: e.id, dependent: d })}>Edit</button>
              <button onClick={() => { if (!confirmAction(`Remove ${d.name} from ${e.name}'s dependents?`)) return; onChange(e.id, (e.dependents ?? []).filter((x) => x.id !== d.id)); notify(`${d.name} removed`); }}>Remove</button>
            </TableActionMenu></td>
          </tr>)}</tbody>
        </table>
      </div>}</Paged>
      {rows.length === 0 && <div className="emptystate" role="status">No dependents match.</div>}
    </Card>
    {editing && <DependentModal employees={employees} start={editing} onClose={() => setEditing(null)} onSave={save} />}
  </>;
}

const blank = (): Dependent => ({ id: Date.now(), category: "Spouse", name: "", relation: "Wife", gender: "Female", iqamaNo: "", iqamaExpiry: "", dob: "", insuranceCompany: insurers[0], insuranceNo: "", insuranceClass: "C", insuranceStart: "", insuranceExpiry: "" });

function DependentModal({ employees, start, onSave, onClose }: { employees: Employee[]; start: { employeeId: string; dependent?: Dependent }; onSave: (employeeId: string, dep: Dependent, previousOwner?: string) => void; onClose: () => void }) {
  const [owner, setOwner] = useState(start.employeeId);
  const [dep, setDep] = useState<Dependent>(start.dependent ?? { ...blank(), insuranceCompany: employees.find((e) => e.id === start.employeeId)?.insurance.provider ?? insurers[0] });
  const [error, setError] = useState("");
  const set = (key: keyof Dependent) => (value: string) => setDep((d) => ({ ...d, [key]: value }));
  const field = (id: string, label: string, input: ReactNode, wide = false) => <div className={`formrow${wide ? " wide" : ""}`}><label htmlFor={id}>{label}</label>{input}</div>;
  const text = (key: keyof Dependent, label: string, placeholder = "") => field(`dep-${key}`, label, <input id={`dep-${key}`} placeholder={placeholder} value={String(dep[key])} onChange={(e) => set(key)(e.target.value)} />);
  const date = (key: keyof Dependent, label: string) => field(`dep-${key}`, label, <input id={`dep-${key}`} type="date" value={String(dep[key])} onChange={(e) => set(key)(e.target.value)} />);
  const pick = (key: keyof Dependent, label: string, options: string[]) => field(`dep-${key}`, label, <select id={`dep-${key}`} value={String(dep[key])} onChange={(e) => set(key)(e.target.value)}>{options.map((o) => <option key={o}>{o}</option>)}</select>);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!dep.name.trim()) return setError("Enter the dependent's name.");
    onSave(owner, { ...dep, name: dep.name.trim() }, start.dependent ? start.employeeId : undefined);
  };

  return <Modal labelledBy="dep-title" onClose={onClose} className="employee-form-modal">
    <h2 id="dep-title">{start.dependent ? "Edit dependent" : "Add dependent"}</h2>
    <form className="employee-form" onSubmit={submit} noValidate>
      <fieldset><legend>Dependent</legend>
        {field("dep-owner", "Employee", <select id="dep-owner" value={owner} onChange={(e) => setOwner(e.target.value)}>{employees.map((e) => <option key={e.id} value={e.id}>{e.id} · {e.name}</option>)}</select>, true)}
        {field("dep-category", "Spouse / Children / Parents", <select id="dep-category" value={dep.category} onChange={(e) => { const c = e.target.value; const relation = relationsFor[c][0]; setDep((d) => ({ ...d, category: c, relation, gender: relation === "Wife" || relation === "Daughter" || relation === "Mother" ? "Female" : "Male" })); }}>{dependentCategories.map((c) => <option key={c}>{c}</option>)}</select>)}
        {pick("relation", "Relation", relationsFor[dep.category] ?? [])}
        <div className="formrow"><label htmlFor="dep-name">Name</label><input id="dep-name" autoFocus value={dep.name} onChange={(e) => { set("name")(e.target.value); setError(""); }} />{error && <p className="field-error" role="alert">{error}</p>}</div>
        {pick("gender", "Gender", genders)}
        {text("iqamaNo", "Iqama No", "2XXX XXX XXX")}
        {date("iqamaExpiry", "Iqama Expiry Date")}
        {date("dob", "Date of Birth")}
      </fieldset>
      <fieldset><legend>Insurance</legend>
        {pick("insuranceCompany", "Insurance Company", insurers)}
        {text("insuranceNo", "Insurance No")}
        {pick("insuranceClass", "Insurance Class", insuranceClasses)}
        {date("insuranceStart", "Insurance Start Date")}
        {date("insuranceExpiry", "Insurance Expiry Date")}
      </fieldset>
      <ModalActions><button type="button" className="outline" onClick={onClose}>Cancel</button><button type="submit" className="primary">Save</button></ModalActions>
    </form>
  </Modal>;
}
