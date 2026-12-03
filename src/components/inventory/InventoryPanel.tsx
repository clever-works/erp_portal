"use client";

import { useState, type FormEvent } from "react";
import { AlertTriangle, ArrowDownToLine, ArrowUpFromLine, Boxes, Download, PackageX, Plus, Truck } from "lucide-react";
import type { Material, MaterialMovement, Project } from "@/lib/types";
import { materialCategories, materialStatus, monthKey } from "@/lib/finance";
import { formatDate } from "@/lib/documents";
import { formatSAR } from "@/lib/payroll";
import { downloadCsv, localDateKey } from "@/lib/utils";
import Bento from "@/components/ui/Bento";
import { Card, PanelHeader } from "@/components/ui/Card";
import StatCard from "@/components/ui/StatCard";
import SearchBox from "@/components/ui/SearchBox";
import Badge from "@/components/ui/Badge";
import Modal, { ModalActions } from "@/components/ui/Modal";
import TableActionMenu from "@/components/ui/TableActionMenu";

type Props = { materials: Material[]; projects: Project[]; by: string; adding: boolean; onCloseAdd: () => void; onChange: (materials: Material[]) => void; notify: (message: string) => void };
type Moving = { material: Material; kind: MaterialMovement["kind"] };

const sar = (n: number) => formatSAR(n).replace(/\.00$/, "");
const qty = (n: number, unit: string) => `${n.toLocaleString("en-US")} ${unit}`;

/** Admin page: site materials in the store. Receive stock, issue it to a site, take back what was left over. */
export default function InventoryPanel({ materials, projects, by, adding, onCloseAdd, onChange, notify }: Props) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All categories");
  const [status, setStatus] = useState("Any stock level");
  const [moving, setMoving] = useState<Moving | null>(null);
  const [history, setHistory] = useState<Material | null>(null);
  const projectName = (id?: string) => projects.find((p) => p.id === id)?.name ?? "—";

  const rows = materials.filter((m) => (category === "All categories" || m.category === category) && (status === "Any stock level" || materialStatus(m) === status)
    && `${m.id} ${m.name} ${m.category}`.toLowerCase().includes(query.toLowerCase()));
  const thisMonth = monthKey(new Date());
  const issuedLog = materials.flatMap((m) => m.movements.filter((mv) => mv.kind !== "Received").map((mv) => ({ m, mv }))).sort((a, b) => b.mv.date.localeCompare(a.mv.date));
  const issuedValue = issuedLog.filter(({ mv }) => mv.date.startsWith(thisMonth)).reduce((sum, { m, mv }) => sum + (mv.kind === "Issued" ? 1 : -1) * mv.qty * m.unitCost, 0);
  const low = materials.filter((m) => materialStatus(m) === "Low stock").length;
  const out = materials.filter((m) => materialStatus(m) === "Out of stock").length;

  const record = (material: Material, kind: MaterialMovement["kind"], amount: number, projectId?: string, note?: string) => {
    const movement: MaterialMovement = { id: Date.now(), kind, date: localDateKey(new Date()), qty: amount, projectId, note: note || undefined, by };
    const inStore = material.inStore + (kind === "Issued" ? -amount : amount);
    onChange(materials.map((m) => (m.id === material.id ? { ...m, inStore, movements: [...m.movements, movement] } : m)));
    notify(kind === "Issued" ? `${qty(amount, material.unit)} of ${material.name} sent to ${projectName(projectId)}` : kind === "Returned" ? `${qty(amount, material.unit)} of ${material.name} back in store` : `${qty(amount, material.unit)} of ${material.name} received`);
    setMoving(null);
  };

  const exportCsv = () => {
    downloadCsv("inventory.csv", ["Item ID", "Item", "Category", "Unit", "In store", "Minimum level", "Unit cost (SAR)", "Stock value (SAR)", "Status"],
      rows.map((m) => [m.id, m.name, m.category, m.unit, String(m.inStore), String(m.minLevel), m.unitCost.toFixed(2), (m.inStore * m.unitCost).toFixed(2), materialStatus(m)]));
    notify(`${rows.length} item${rows.length === 1 ? "" : "s"} exported`);
  };

  return <>
    <Bento>
      <StatCard className="span-3" label="Items in store" value={String(materials.length)} hint={`worth ${sar(materials.reduce((s, m) => s + m.inStore * m.unitCost, 0))}`} icon={Boxes} tone="indigo" />
      <StatCard className="span-3" label="Low stock" value={String(low)} hint="at or under minimum level" icon={AlertTriangle} tone="amber" />
      <StatCard className="span-3" label="Out of stock" value={String(out)} hint="order before the next job" icon={PackageX} tone="coral" />
      <StatCard className="span-3" label="Sent to sites" value={sar(issuedValue)} hint="this month, less returns" icon={Truck} tone="emerald" />
    </Bento>

    <div className="filters page-filters">
      <SearchBox label="Search materials" placeholder="Search item or category…" value={query} onChange={setQuery} />
      <select className="filterselect" aria-label="Filter by category" value={category} onChange={(e) => setCategory(e.target.value)}><option>All categories</option>{materialCategories.map((c) => <option key={c}>{c}</option>)}</select>
      <select className="filterselect" aria-label="Filter by stock level" value={status} onChange={(e) => setStatus(e.target.value)}>{["Any stock level", "In stock", "Low stock", "Out of stock"].map((s) => <option key={s}>{s}</option>)}</select>
      <span className="filters-count">{rows.length} item{rows.length === 1 ? "" : "s"}</span>
      <button className="outline" disabled={rows.length === 0} onClick={exportCsv}><Download size={15} aria-hidden="true" /> Export CSV</button>
    </div>

    <div className="report-stack">
      <Card flush>
        <PanelHeader padded title="Materials in store" subtitle="Receive new stock, send it to a site, and take back what was left over." />
        <div className="tablewrap" role="region" aria-label="Materials" tabIndex={0}>
          <table className="table" aria-label="Materials in store">
            <thead><tr><th scope="col">Item</th><th scope="col">Category</th><th scope="col" className="num-col">In store</th><th scope="col" className="num-col">Minimum</th><th scope="col" className="num-col">Unit cost</th><th scope="col">Status</th><th scope="col" className="actions-col"><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>{rows.map((m) => <tr key={m.id}>
              <td><strong className="strong-cell">{m.name}</strong><span className="person-sub">{m.id}</span></td>
              <td className="muted-cell">{m.category}</td>
              <td className="num-col nowrap"><span className="num-cell">{qty(m.inStore, m.unit)}</span></td>
              <td className="num-col nowrap muted-cell">{qty(m.minLevel, m.unit)}</td>
              <td className="num-col nowrap">{sar(m.unitCost)}</td>
              <td><Badge value={materialStatus(m)} /></td>
              <td className="actions-col"><div className="row-actions">
                <button className="outline small-btn" disabled={m.inStore <= 0} onClick={() => setMoving({ material: m, kind: "Issued" })}><ArrowUpFromLine size={14} aria-hidden="true" /> Issue</button>
                <TableActionMenu label={m.name}>
                  <button onClick={() => setMoving({ material: m, kind: "Received" })}>Receive stock</button>
                  <button onClick={() => setMoving({ material: m, kind: "Returned" })}>Return from site</button>
                  <button onClick={() => setHistory(m)}>History</button>
                </TableActionMenu>
              </div></td>
            </tr>)}</tbody>
          </table>
        </div>
        {rows.length === 0 && <div className="emptystate" role="status">No materials match these filters.</div>}
      </Card>

      <Card flush>
        <PanelHeader padded title="Issued to sites" subtitle="Every delivery to a site and every return, newest first." />
        <div className="tablewrap" role="region" aria-label="Issued to sites" tabIndex={0}>
          <table className="table" aria-label="Materials issued to sites">
            <thead><tr><th scope="col">Date</th><th scope="col">Item</th><th scope="col">Site</th><th scope="col" className="num-col">Quantity</th><th scope="col" className="num-col">Value</th><th scope="col">Type</th></tr></thead>
            <tbody>{issuedLog.slice(0, 15).map(({ m, mv }) => <tr key={`${m.id}-${mv.id}`}>
              <td className="nowrap muted-cell">{formatDate(mv.date)}</td>
              <td><strong className="strong-cell">{m.name}</strong>{mv.note && <span className="person-sub">{mv.note}</span>}</td>
              <td>{projectName(mv.projectId)}</td>
              <td className="num-col nowrap">{qty(mv.qty, m.unit)}</td>
              <td className="num-col nowrap">{sar(mv.qty * m.unitCost)}</td>
              <td><Badge value={mv.kind} /></td>
            </tr>)}</tbody>
          </table>
        </div>
        {issuedLog.length === 0 && <div className="emptystate">Nothing sent to a site yet.</div>}
      </Card>
    </div>

    {adding && <AddMaterialModal materials={materials} onClose={onCloseAdd} onCreate={(m) => { onChange([m, ...materials]); onCloseAdd(); notify(`${m.name} added`); }} />}
    {moving && <MoveModal moving={moving} projects={projects} onClose={() => setMoving(null)} onSave={(amount, projectId, note) => record(moving.material, moving.kind, amount, projectId, note)} />}
    {history && <Modal labelledBy="mat-history-title" onClose={() => setHistory(null)} focusClose>
      <h2 id="mat-history-title">{history.name}</h2>
      <p>{history.id} · {qty(history.inStore, history.unit)} in store</p>
      {history.movements.length === 0 ? <p className="form-hint">No movements yet.</p>
        : <ol className="tool-history">{[...history.movements].reverse().map((mv) => <li key={mv.id}>
          <Badge value={mv.kind} />
          <div><strong>{mv.kind === "Received" ? `${qty(mv.qty, history.unit)} received` : mv.kind === "Issued" ? `${qty(mv.qty, history.unit)} to ${projectName(mv.projectId)}` : `${qty(mv.qty, history.unit)} back from ${projectName(mv.projectId)}`}</strong>
            <small>{formatDate(mv.date)}{mv.by ? ` · ${mv.by}` : ""}{mv.note ? ` · ${mv.note}` : ""}</small></div>
        </li>)}</ol>}
      <ModalActions><button className="primary" onClick={() => setHistory(null)}>Done</button></ModalActions>
    </Modal>}
  </>;
}

function MoveModal({ moving, projects, onSave, onClose }: { moving: Moving; projects: Project[]; onSave: (amount: number, projectId?: string, note?: string) => void; onClose: () => void }) {
  const { material, kind } = moving;
  const sites = projects.filter((p) => p.status !== "Completed");
  const [amount, setAmount] = useState("");
  const [projectId, setProjectId] = useState(kind === "Received" ? "" : sites[0]?.id ?? "");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const title = kind === "Issued" ? `Issue ${material.name}` : kind === "Returned" ? `Return ${material.name}` : `Receive ${material.name}`;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const n = Number(amount);
    if (!Number.isFinite(n) || n <= 0) return setError(`Enter how many ${material.unit}.`);
    if (kind === "Issued" && n > material.inStore) return setError(`Only ${material.inStore} ${material.unit} in store.`);
    if (kind !== "Received" && !projectId) return setError("Choose the site.");
    onSave(n, kind === "Received" ? undefined : projectId, note.trim());
  };
  return <Modal labelledBy="mat-move-title" onClose={onClose}>
    <h2 id="mat-move-title">{title}</h2>
    <p>{material.inStore} {material.unit} in store now.</p>
    <form onSubmit={submit} noValidate>
      {kind !== "Received" && <div className="formrow"><label htmlFor="mat-site">{kind === "Issued" ? "Send to site" : "Coming back from"}</label><select id="mat-site" value={projectId} onChange={(e) => { setProjectId(e.target.value); setError(""); }}>{sites.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>}
      <div className="formrow"><label htmlFor="mat-qty">Quantity ({material.unit})</label><input id="mat-qty" type="number" min="0" step="any" inputMode="decimal" autoFocus value={amount} onChange={(e) => { setAmount(e.target.value); setError(""); }} /></div>
      <div className="formrow"><label htmlFor="mat-note">Note (optional)</label><input id="mat-note" placeholder={kind === "Received" ? "e.g. Supplier invoice no." : "e.g. For level 3 landings"} value={note} onChange={(e) => setNote(e.target.value)} /></div>
      {error && <p className="field-error" role="alert">{error}</p>}
      <ModalActions><button type="button" className="outline" onClick={onClose}>Cancel</button><button type="submit" className="primary">{kind === "Issued" ? <ArrowUpFromLine size={15} /> : <ArrowDownToLine size={15} />} {kind === "Issued" ? "Issue" : kind === "Returned" ? "Record return" : "Receive"}</button></ModalActions>
    </form>
  </Modal>;
}

function AddMaterialModal({ materials, onCreate, onClose }: { materials: Material[]; onCreate: (m: Material) => void; onClose: () => void }) {
  const [form, setForm] = useState({ name: "", category: materialCategories[0], unit: "pcs", inStore: "", minLevel: "", unitCost: "" });
  const [error, setError] = useState("");
  const set = (key: keyof typeof form) => (value: string) => { setForm({ ...form, [key]: value }); setError(""); };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!form.name.trim()) return setError("Enter the item name.");
    if (!form.unit.trim()) return setError("Enter the unit, e.g. pcs, m, bag.");
    const next = Math.max(0, ...materials.map((m) => Number(m.id.replace(/\D/g, "")) || 0)) + 1;
    const inStore = Math.max(0, Number(form.inStore) || 0);
    onCreate({ id: `MT-${String(next).padStart(3, "0")}`, name: form.name.trim(), category: form.category, unit: form.unit.trim(), inStore, minLevel: Math.max(0, Number(form.minLevel) || 0), unitCost: Math.max(0, Number(form.unitCost) || 0),
      movements: inStore ? [{ id: Date.now(), kind: "Received", date: localDateKey(new Date()), qty: inStore, note: "Opening stock" }] : [] });
  };
  const input = (key: keyof typeof form, label: string, extra: { type?: string; placeholder?: string } = {}) => <div className="formrow"><label htmlFor={`mat-${key}`}>{label}</label><input id={`mat-${key}`} type={extra.type ?? "text"} min={extra.type === "number" ? "0" : undefined} step={extra.type === "number" ? "any" : undefined} placeholder={extra.placeholder} value={form[key]} onChange={(e) => set(key)(e.target.value)} /></div>;
  return <Modal labelledBy="mat-add-title" onClose={onClose}>
    <h2 id="mat-add-title">Add an item</h2>
    <p>A material you keep in the store and send to sites.</p>
    <form onSubmit={submit} noValidate>
      {input("name", "Item name", { placeholder: "e.g. Landing door lock" })}
      <div className="formrow"><label htmlFor="mat-category">Category</label><select id="mat-category" value={form.category} onChange={(e) => set("category")(e.target.value)}>{materialCategories.map((c) => <option key={c}>{c}</option>)}</select></div>
      {input("unit", "Unit", { placeholder: "pcs, m, bag, roll, cylinder…" })}
      {input("inStore", "Quantity in store now", { type: "number" })}
      {input("minLevel", "Minimum level (warn below this)", { type: "number" })}
      {input("unitCost", "Unit cost (SAR)", { type: "number" })}
      {error && <p className="field-error" role="alert">{error}</p>}
      <ModalActions><button type="button" className="outline" onClick={onClose}>Cancel</button><button type="submit" className="primary"><Plus size={15} /> Add item</button></ModalActions>
    </form>
  </Modal>;
}
