"use client";

import { useState, type FormEvent } from "react";
import { AlertTriangle, ArrowDownToLine, ArrowUpFromLine, Boxes, Car, Download, FileWarning, Plus } from "lucide-react";
import type { Employee, Material, MaterialMovement, Project, Vehicle, VehicleStatus } from "@/lib/types";
import { materialCategories, materialStatus } from "@/lib/finance";
import { formatDate } from "@/lib/documents";
import { formatSAR } from "@/lib/payroll";
import { downloadCsv, localDateKey } from "@/lib/utils";
import { daysUntilDate, expiryStatus, nextVehicleId, vehicleStatuses, vehicleTypes } from "@/lib/vehicles";
import Bento from "@/components/ui/Bento";
import { Card, PanelHeader } from "@/components/ui/Card";
import StatCard from "@/components/ui/StatCard";
import SearchBox from "@/components/ui/SearchBox";
import Badge from "@/components/ui/Badge";
import Modal, { ModalActions } from "@/components/ui/Modal";
import TableActionMenu from "@/components/ui/TableActionMenu";
import Paged from "@/components/ui/Paged";

type Props = {
  materials: Material[]; vehicles: Vehicle[]; employees: Employee[]; projects: Project[]; by: string; adding: boolean; onCloseAdd: () => void;
  onChange: (materials: Material[]) => void; onVehiclesChange: (vehicles: Vehicle[]) => void; notify: (message: string) => void;
};
type Moving = { material: Material; kind: MaterialMovement["kind"] };

const sar = (n: number) => formatSAR(n).replace(/\.00$/, "");
const qty = (n: number, unit: string) => `${n.toLocaleString("en-US")} ${unit}`;
const ALL = "All categories";
const VEHICLES = "Vehicles";

/** Expiry date with a badge when it has passed or is due within 30 days. */
function ExpiryCell({ date }: { date: string }) {
  const status = expiryStatus(date);
  const d = daysUntilDate(date);
  return <div className="expiry-cell"><span className="nowrap">{formatDate(date)}</span>
    {status !== "Valid" && <span className="expiry-note"><Badge value={status} /><small>{d < 0 ? `${-d} day${d === -1 ? "" : "s"} ago` : d === 0 ? "today" : `in ${d} day${d === 1 ? "" : "s"}`}</small></span>}
  </div>;
}

/** Admin page "Assets": company vehicles and site materials in the store. The category filter switches between them. */
export default function InventoryPanel({ materials, vehicles, employees, projects, by, adding, onCloseAdd, onChange, onVehiclesChange, notify }: Props) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState(ALL);
  const [status, setStatus] = useState("Any stock level");
  const [vehicleStatus, setVehicleStatus] = useState("Any status");
  const [moving, setMoving] = useState<Moving | null>(null);
  const [history, setHistory] = useState<Material | null>(null);
  const [editingVehicle, setEditingVehicle] = useState<Vehicle | "new" | null>(null);
  const projectName = (id?: string) => projects.find((p) => p.id === id)?.name ?? "—";
  const personName = (id?: string) => employees.find((e) => e.id === id)?.name;
  const q = query.toLowerCase();

  const showVehicles = category === ALL || category === VEHICLES;
  const showMaterials = category !== VEHICLES;
  const rows = !showMaterials ? [] : materials.filter((m) => (category === ALL || m.category === category) && (status === "Any stock level" || materialStatus(m) === status)
    && `${m.id} ${m.name} ${m.category}`.toLowerCase().includes(q));
  const vehicleRows = !showVehicles ? [] : vehicles.filter((v) => (vehicleStatus === "Any status" || v.status === vehicleStatus)
    && `${v.id} ${v.plate} ${v.make} ${v.model} ${v.type} ${personName(v.driverId) ?? ""} ${projectName(v.projectId)}`.toLowerCase().includes(q));
  const issuedLog = materials.flatMap((m) => m.movements.filter((mv) => mv.kind !== "Received").map((mv) => ({ m, mv }))).sort((a, b) => b.mv.date.localeCompare(a.mv.date));
  const low = materials.filter((m) => materialStatus(m) !== "In stock").length;
  const papersDue = vehicles.filter((v) => expiryStatus(v.registrationExpiry) !== "Valid" || expiryStatus(v.insuranceExpiry) !== "Valid");
  const expiredCount = vehicles.filter((v) => expiryStatus(v.registrationExpiry) === "Expired" || expiryStatus(v.insuranceExpiry) === "Expired").length;
  const shown = rows.length + vehicleRows.length;

  const record = (material: Material, kind: MaterialMovement["kind"], amount: number, projectId?: string, note?: string) => {
    const movement: MaterialMovement = { id: Date.now(), kind, date: localDateKey(new Date()), qty: amount, projectId, note: note || undefined, by };
    const inStore = material.inStore + (kind === "Issued" ? -amount : amount);
    onChange(materials.map((m) => (m.id === material.id ? { ...m, inStore, movements: [...m.movements, movement] } : m)));
    notify(kind === "Issued" ? `${qty(amount, material.unit)} of ${material.name} sent to ${projectName(projectId)}` : kind === "Returned" ? `${qty(amount, material.unit)} of ${material.name} back in store` : `${qty(amount, material.unit)} of ${material.name} received`);
    setMoving(null);
  };

  const saveVehicle = (v: Vehicle) => {
    const exists = vehicles.some((x) => x.id === v.id);
    onVehiclesChange(exists ? vehicles.map((x) => (x.id === v.id ? v : x)) : [v, ...vehicles]);
    notify(exists ? `${v.plate} updated` : `${v.make} ${v.model} (${v.plate}) added`);
    setEditingVehicle(null);
  };

  const exportCsv = () => {
    const vehicleCols = ["Asset ID", "Plate", "Vehicle", "Year", "Type", "Driver", "Project", "Registration expiry", "Insurance expiry", "Odometer (km)", "Status"];
    const vehicleLine = (v: Vehicle) => [v.id, v.plate, `${v.make} ${v.model}`, String(v.year), v.type, personName(v.driverId) ?? "", projectName(v.projectId), v.registrationExpiry, v.insuranceExpiry, v.odometerKm ? String(v.odometerKm) : "", v.status];
    if (category === VEHICLES) downloadCsv("vehicles.csv", vehicleCols, vehicleRows.map(vehicleLine));
    else if (category !== ALL) downloadCsv("materials.csv", ["Asset ID", "Item", "Category", "Unit", "In store", "Minimum level", "Unit cost (SAR)", "Stock value (SAR)", "Status"],
      rows.map((m) => [m.id, m.name, m.category, m.unit, String(m.inStore), String(m.minLevel), m.unitCost.toFixed(2), (m.inStore * m.unitCost).toFixed(2), materialStatus(m)]));
    else downloadCsv("assets.csv", ["Asset ID", "Asset", "Category", "Details", "Status"], [
      ...vehicleRows.map((v) => [v.id, `${v.make} ${v.model} (${v.plate})`, VEHICLES, [v.type, personName(v.driverId), v.projectId && projectName(v.projectId)].filter(Boolean).join(" · "), v.status]),
      ...rows.map((m) => [m.id, m.name, m.category, `${qty(m.inStore, m.unit)} in store`, materialStatus(m)]),
    ]);
    notify(`${shown} asset${shown === 1 ? "" : "s"} exported`);
  };

  return <>
    <Bento>
      <StatCard className="span-3" label="Vehicles" value={String(vehicles.length)} hint={`${vehicles.filter((v) => v.status === "In use").length} in use · ${vehicles.filter((v) => v.status === "Under maintenance").length} in the workshop`} icon={Car} tone="indigo" />
      <StatCard className="span-3" label="Vehicle papers due" value={String(papersDue.length)} hint={expiredCount ? `${expiredCount} already expired` : "registration or insurance, next 30 days"} icon={FileWarning} tone="coral" />
      <StatCard className="span-3" label="Materials in store" value={String(materials.length)} hint={`worth ${sar(materials.reduce((s, m) => s + m.inStore * m.unitCost, 0))}`} icon={Boxes} tone="emerald" />
      <StatCard className="span-3" label="Low or out of stock" value={String(low)} hint="at or under minimum level" icon={AlertTriangle} tone="amber" />
    </Bento>

    <div className="filters page-filters">
      <SearchBox label="Search assets" placeholder={category === VEHICLES ? "Search plate, model or driver…" : "Search asset, plate or category…"} value={query} onChange={setQuery} />
      <select className="filterselect" aria-label="Filter by category" value={category} onChange={(e) => setCategory(e.target.value)}>
        <option>{ALL}</option><option>{VEHICLES}</option>
        <optgroup label="Materials">{materialCategories.map((c) => <option key={c}>{c}</option>)}</optgroup>
      </select>
      {category === VEHICLES
        ? <select className="filterselect" aria-label="Filter by vehicle status" value={vehicleStatus} onChange={(e) => setVehicleStatus(e.target.value)}>{["Any status", ...vehicleStatuses].map((s) => <option key={s}>{s}</option>)}</select>
        : category !== ALL && <select className="filterselect" aria-label="Filter by stock level" value={status} onChange={(e) => setStatus(e.target.value)}>{["Any stock level", "In stock", "Low stock", "Out of stock"].map((s) => <option key={s}>{s}</option>)}</select>}
      <span className="filters-count">{`${shown} asset${shown === 1 ? "" : "s"}`}</span>
      <button className="outline" disabled={shown === 0} onClick={exportCsv}><Download size={15} aria-hidden="true" /> Export CSV</button>
    </div>

    <div className="report-stack">
      {showVehicles && <Card flush>
        <PanelHeader padded title="Vehicles" subtitle="Plate, driver, project, and when the registration (Istimara) and insurance run out."
          action={<button className="outline small-btn" onClick={() => setEditingVehicle("new")}><Plus size={14} aria-hidden="true" /> Add vehicle</button>} />
        <Paged rows={vehicleRows} resetKey={`${category}|${vehicleStatus}|${q}`}>{(visible) => <div className="tablewrap" role="region" aria-label="Vehicles" tabIndex={0}>
          <table className="table" aria-label="Vehicles">
            <thead><tr><th scope="col">Vehicle</th><th scope="col">Type</th><th scope="col">Driver</th><th scope="col">Project</th><th scope="col">Registration</th><th scope="col">Insurance</th><th scope="col">Status</th><th scope="col" className="actions-col"><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>{visible.map((v) => <tr key={v.id}>
              <td><strong className="strong-cell">{v.make} {v.model} <span className="muted-cell">{v.year}</span></strong><span className="person-sub"><span className="plate" data-no-translate>{v.plate}</span> · {v.id}</span></td>
              <td className="muted-cell">{v.type}</td>
              <td>{personName(v.driverId) ?? <span className="muted-cell">No driver</span>}</td>
              <td>{v.projectId ? projectName(v.projectId) : <span className="muted-cell">Yard</span>}</td>
              <td><ExpiryCell date={v.registrationExpiry} /></td>
              <td><ExpiryCell date={v.insuranceExpiry} /></td>
              <td><Badge value={v.status} /></td>
              <td className="actions-col"><div className="row-actions"><button className="outline small-btn" onClick={() => setEditingVehicle(v)}>Edit</button></div></td>
            </tr>)}</tbody>
          </table>
        </div>}</Paged>
        {vehicleRows.length === 0 && <div className="emptystate" role="status">No vehicles match these filters.</div>}
      </Card>}

      {showMaterials && <Card flush>
        <PanelHeader padded title="Materials in store" subtitle="Receive new stock, send it to a site, and take back what was left over." />
        <Paged rows={rows} resetKey={`${category}|${status}|${q}`}>{(visible) => <div className="tablewrap" role="region" aria-label="Materials" tabIndex={0}>
          <table className="table" aria-label="Materials in store">
            <thead><tr><th scope="col">Item</th><th scope="col">Category</th><th scope="col" className="num-col">In store</th><th scope="col" className="num-col">Minimum</th><th scope="col" className="num-col">Unit cost</th><th scope="col">Status</th><th scope="col" className="actions-col"><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>{visible.map((m) => <tr key={m.id}>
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
        </div>}</Paged>
        {rows.length === 0 && <div className="emptystate" role="status">No materials match these filters.</div>}
      </Card>}

      {showMaterials && <Card flush>
        <PanelHeader padded title="Issued to sites" subtitle="Every delivery to a site and every return, newest first." />
        <Paged rows={issuedLog}>{(visible) => <div className="tablewrap" role="region" aria-label="Issued to sites" tabIndex={0}>
          <table className="table" aria-label="Materials issued to sites">
            <thead><tr><th scope="col">Date</th><th scope="col">Item</th><th scope="col">Site</th><th scope="col" className="num-col">Quantity</th><th scope="col" className="num-col">Value</th><th scope="col">Type</th></tr></thead>
            <tbody>{visible.map(({ m, mv }) => <tr key={`${m.id}-${mv.id}`}>
              <td className="nowrap muted-cell">{formatDate(mv.date)}</td>
              <td><strong className="strong-cell">{m.name}</strong>{mv.note && <span className="person-sub">{mv.note}</span>}</td>
              <td>{projectName(mv.projectId)}</td>
              <td className="num-col nowrap">{qty(mv.qty, m.unit)}</td>
              <td className="num-col nowrap">{sar(mv.qty * m.unitCost)}</td>
              <td><Badge value={mv.kind} /></td>
            </tr>)}</tbody>
          </table>
        </div>}</Paged>
        {issuedLog.length === 0 && <div className="emptystate">Nothing sent to a site yet.</div>}
      </Card>}
    </div>

    {adding && <AddMaterialModal materials={materials} onClose={onCloseAdd} onCreate={(m) => { onChange([m, ...materials]); onCloseAdd(); notify(`${m.name} added`); }} />}
    {editingVehicle && <VehicleModal vehicle={editingVehicle === "new" ? null : editingVehicle} vehicles={vehicles} employees={employees} projects={projects} onClose={() => setEditingVehicle(null)} onSave={saveVehicle} />}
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

/** Add or edit a company vehicle. */
function VehicleModal({ vehicle, vehicles, employees, projects, onSave, onClose }: { vehicle: Vehicle | null; vehicles: Vehicle[]; employees: Employee[]; projects: Project[]; onSave: (v: Vehicle) => void; onClose: () => void }) {
  const [form, setForm] = useState({
    plate: vehicle?.plate ?? "", make: vehicle?.make ?? "", model: vehicle?.model ?? "", year: String(vehicle?.year ?? new Date().getFullYear()), type: vehicle?.type ?? vehicleTypes[0],
    status: vehicle?.status ?? ("Available" as VehicleStatus), driverId: vehicle?.driverId ?? "", projectId: vehicle?.projectId ?? "",
    registrationExpiry: vehicle?.registrationExpiry ?? "", insuranceExpiry: vehicle?.insuranceExpiry ?? "", odometerKm: vehicle?.odometerKm ? String(vehicle.odometerKm) : "", notes: vehicle?.notes ?? "",
  });
  const [error, setError] = useState("");
  const set = (key: keyof typeof form) => (value: string) => { setForm({ ...form, [key]: value }); setError(""); };
  const drivers = employees.filter((e) => e.status !== "Inactive").sort((a, b) => a.name.localeCompare(b.name));
  const sites = projects.filter((p) => p.status !== "Completed" || p.id === vehicle?.projectId);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const plate = form.plate.trim().toUpperCase();
    if (!plate) return setError("Enter the plate number.");
    if (vehicles.some((v) => v.plate.toUpperCase() === plate && v.id !== vehicle?.id)) return setError(`${plate} is already on the list.`);
    if (!form.make.trim() || !form.model.trim()) return setError("Enter the make and model, e.g. Toyota Hilux.");
    const year = Number(form.year);
    if (!Number.isInteger(year) || year < 1980 || year > new Date().getFullYear() + 1) return setError("Enter a valid model year.");
    if (!form.registrationExpiry) return setError("Enter the registration (Istimara) expiry date.");
    if (!form.insuranceExpiry) return setError("Enter the insurance expiry date.");
    onSave({ id: vehicle?.id ?? nextVehicleId(vehicles), plate, make: form.make.trim(), model: form.model.trim(), year, type: form.type, status: form.status,
      driverId: form.driverId || undefined, projectId: form.projectId || undefined, registrationExpiry: form.registrationExpiry, insuranceExpiry: form.insuranceExpiry,
      odometerKm: Number(form.odometerKm) > 0 ? Math.round(Number(form.odometerKm)) : undefined, notes: form.notes.trim() || undefined });
  };
  const input = (key: keyof typeof form, label: string, extra: { type?: string; placeholder?: string } = {}) => <div className="formrow"><label htmlFor={`veh-${key}`}>{label}</label><input id={`veh-${key}`} type={extra.type ?? "text"} min={extra.type === "number" ? "0" : undefined} placeholder={extra.placeholder} value={form[key]} onChange={(e) => set(key)(e.target.value)} /></div>;
  const select = (key: keyof typeof form, label: string, options: { value: string; label: string }[]) => <div className="formrow"><label htmlFor={`veh-${key}`}>{label}</label><select id={`veh-${key}`} value={form[key]} onChange={(e) => set(key)(e.target.value)}>{options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></div>;
  return <Modal labelledBy="veh-title" onClose={onClose} className="vehicle-modal">
    <h2 id="veh-title">{vehicle ? `Edit ${vehicle.plate}` : "Add a vehicle"}</h2>
    <p>{vehicle ? `${vehicle.make} ${vehicle.model} · ${vehicle.id}` : "A company vehicle. You will see a warning 30 days before its papers run out."}</p>
    <form onSubmit={submit} noValidate className="vehicle-form">
      {input("plate", "Plate number", { placeholder: "e.g. RUA 4821" })}
      {select("type", "Type", vehicleTypes.map((t) => ({ value: t, label: t })))}
      {input("make", "Make", { placeholder: "e.g. Toyota" })}
      {input("model", "Model", { placeholder: "e.g. Hilux" })}
      {input("year", "Model year", { type: "number" })}
      {select("status", "Status", vehicleStatuses.map((t) => ({ value: t, label: t })))}
      {select("driverId", "Driver", [{ value: "", label: "No driver" }, ...drivers.map((e) => ({ value: e.id, label: `${e.name} · ${e.role}` }))])}
      {select("projectId", "Project", [{ value: "", label: "Not on a project (yard)" }, ...sites.map((p) => ({ value: p.id, label: p.name }))])}
      {input("registrationExpiry", "Registration (Istimara) expiry", { type: "date" })}
      {input("insuranceExpiry", "Insurance expiry", { type: "date" })}
      {input("odometerKm", "Odometer (km, optional)", { type: "number" })}
      {input("notes", "Notes (optional)", { placeholder: "e.g. Due for service at 70,000 km" })}
      {error && <p className="field-error" role="alert">{error}</p>}
      <ModalActions><button type="button" className="outline" onClick={onClose}>Cancel</button><button type="submit" className="primary">{vehicle ? "Save changes" : <><Plus size={15} /> Add vehicle</>}</button></ModalActions>
    </form>
  </Modal>;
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
