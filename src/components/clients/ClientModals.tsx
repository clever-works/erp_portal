"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { FilePlus2, HandCoins, Plus, Save } from "lucide-react";
import type { Project } from "@/lib/types";
import { dueOf, invoiceStatus, money, paidOf, paymentMethods, totalsFor, type Client, type Invoice, type InvoicePayment, type PaymentMethod, type PurchaseOrder } from "@/lib/clients";
import { formatDate } from "@/lib/documents";
import { formatSAR } from "@/lib/payroll";
import { localDateKey } from "@/lib/utils";
import Modal, { ModalActions } from "@/components/ui/Modal";
import Badge from "@/components/ui/Badge";
import Paged from "@/components/ui/Paged";

const saudiCities = ["Riyadh", "Jeddah", "Makkah", "Madinah", "Dammam", "Al Khobar", "Dhahran", "Jubail", "Taif", "Tabuk", "Abha", "Khamis Mushait", "Buraidah", "Hail", "Najran", "Jazan", "Yanbu"];
export const sar = (n: number) => formatSAR(money(n)).replace(/\.00$/, "");
/** "45,000" or "45000.50" → number; NaN when it is not a positive amount. */
const parseAmount = (text: string) => { const n = Number(text.replace(/[^\d.]/g, "")); return text.trim() && n > 0 ? money(n) : NaN; };

type Errors = Record<string, string>;
function useForm<T extends Record<string, string>>(initial: T) {
  const [form, setForm] = useState(initial);
  const [errors, setErrors] = useState<Errors>({});
  const set = (key: keyof T) => (value: string) => {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => { if (!current[key as string]) return current; const next = { ...current }; delete next[key as string]; return next; });
  };
  return { form, set, errors, setErrors };
}
const field = (id: string, label: string, input: ReactNode, error?: string, wide = false) =>
  <div className={`formrow${wide ? " wide" : ""}`}><label htmlFor={id}>{label}</label>{input}{error && <p className="field-error" role="alert">{error}</p>}</div>;

/** Add a new client, or edit one (pass `client`). */
export function ClientFormModal({ client, clients, onSave, onClose }: { client?: Client; clients: Client[]; onSave: (client: Omit<Client, "id" | "createdAt">) => void; onClose: () => void }) {
  const { form, set, errors, setErrors } = useForm({
    name: client?.name ?? "", contactPerson: client?.contactPerson ?? "", phone: client?.phone ?? "", email: client?.email ?? "",
    city: client?.city ?? "Riyadh", vatNumber: client?.vatNumber ?? "", address: client?.address ?? "",
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const next: Errors = {};
    if (!form.name.trim()) next.name = "Enter the client's company name.";
    else if (clients.some((c) => c.id !== client?.id && c.name.trim().toLowerCase() === form.name.trim().toLowerCase())) next.name = "A client with this name already exists.";
    if (!form.contactPerson.trim()) next.contactPerson = "Enter the contact person's name.";
    if (!form.phone.trim()) next.phone = "Enter a phone number.";
    if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) next.email = "Enter a valid email address, or leave it empty.";
    if (form.vatNumber.trim() && !/^\d{15}$/.test(form.vatNumber.replace(/\s/g, ""))) next.vatNumber = "A Saudi VAT number has 15 digits.";
    if (!form.city.trim()) next.city = "Enter the city.";
    setErrors(next);
    if (Object.keys(next).length) return;
    onSave({ name: form.name.trim(), contactPerson: form.contactPerson.trim(), phone: form.phone.trim(), email: form.email.trim(), city: form.city.trim(), vatNumber: form.vatNumber.replace(/\s/g, "") || undefined, address: form.address.trim() || undefined });
  };
  return <Modal labelledBy="client-modal-title" onClose={onClose} className="employee-form-modal">
    <h2 id="client-modal-title">{client ? "Edit client" : "Add client"}</h2>
    <p>{client ? `Update the details for ${client.name}.` : "Add a company you work for. You can add their purchase orders once it is saved."}</p>
    <form className="employee-form" onSubmit={submit} noValidate>
      <fieldset><legend>Company</legend>
        {field("client-name", "Company name", <input id="client-name" autoFocus placeholder="e.g. Al Noor Developments" value={form.name} onChange={(e) => set("name")(e.target.value)} />, errors.name, true)}
        {field("client-vat", "VAT number (optional)", <input id="client-vat" inputMode="numeric" placeholder="15 digits" value={form.vatNumber} onChange={(e) => set("vatNumber")(e.target.value)} />, errors.vatNumber)}
        {field("client-city", "City", <><input id="client-city" list="client-cities" value={form.city} onChange={(e) => set("city")(e.target.value)} /><datalist id="client-cities">{saudiCities.map((c) => <option key={c} value={c} />)}</datalist></>, errors.city)}
        {field("client-address", "Address (optional)", <input id="client-address" placeholder="e.g. King Fahd Rd, Al Olaya" value={form.address} onChange={(e) => set("address")(e.target.value)} />, undefined, true)}
      </fieldset>
      <fieldset><legend>Contact</legend>
        {field("client-contact", "Contact person", <input id="client-contact" placeholder="e.g. Faisal Al Harbi" value={form.contactPerson} onChange={(e) => set("contactPerson")(e.target.value)} />, errors.contactPerson)}
        {field("client-phone", "Phone", <input id="client-phone" type="tel" placeholder="+966 5X XXX XXXX" value={form.phone} onChange={(e) => set("phone")(e.target.value)} />, errors.phone)}
        {field("client-email", "Email (optional)", <input id="client-email" type="email" placeholder="accounts@company.sa" value={form.email} onChange={(e) => set("email")(e.target.value)} />, errors.email, true)}
      </fieldset>
      <ModalActions><button type="button" className="outline" onClick={onClose}>Cancel</button><button type="submit" className="primary">{client ? <><Save size={15} /> Save changes</> : <><Plus size={15} /> Add client</>}</button></ModalActions>
    </form>
  </Modal>;
}

/** Record a purchase order a client has placed. */
export function OrderFormModal({ clients, projects, orders, clientId, onSave, onClose }: { clients: Client[]; projects: Project[]; orders: PurchaseOrder[]; clientId?: string; onSave: (order: Omit<PurchaseOrder, "id">) => void; onClose: () => void }) {
  const { form, set, errors, setErrors } = useForm({ clientId: clientId ?? clients[0]?.id ?? "", number: "", date: localDateKey(new Date()), description: "", amount: "", projectId: "" });
  const client = clients.find((c) => c.id === form.clientId);
  // Projects for this client come first in the list.
  const sortedProjects = [...projects].sort((a, b) => Number(b.client === client?.name) - Number(a.client === client?.name) || a.name.localeCompare(b.name));
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const next: Errors = {};
    const amount = parseAmount(form.amount);
    if (!form.clientId) next.clientId = "Choose the client.";
    if (!form.number.trim()) next.number = "Enter the PO number from the client's order.";
    else if (orders.some((o) => o.clientId === form.clientId && o.number.trim().toLowerCase() === form.number.trim().toLowerCase())) next.number = "This client already has a PO with this number.";
    if (!form.date) next.date = "Choose the PO date.";
    if (!form.description.trim()) next.description = "Describe what the PO is for.";
    if (Number.isNaN(amount)) next.amount = "Enter the PO amount in SAR.";
    setErrors(next);
    if (Object.keys(next).length) return;
    onSave({ clientId: form.clientId, number: form.number.trim(), date: form.date, description: form.description.trim(), amount, projectId: form.projectId || undefined });
  };
  return <Modal labelledBy="po-modal-title" onClose={onClose} className="employee-form-modal">
    <h2 id="po-modal-title">New purchase order</h2>
    <p>Record a PO the client has placed. Invoices are raised against it later.</p>
    <form className="employee-form" onSubmit={submit} noValidate>
      <fieldset><legend>Purchase order</legend>
        {field("po-client", "Client", <select id="po-client" value={form.clientId} onChange={(e) => set("clientId")(e.target.value)}>{clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>, errors.clientId, true)}
        {field("po-number", "PO number", <input id="po-number" autoFocus placeholder="e.g. ANDV-PO-2026-014" value={form.number} onChange={(e) => set("number")(e.target.value)} />, errors.number)}
        {field("po-date", "PO date", <input id="po-date" type="date" value={form.date} onChange={(e) => set("date")(e.target.value)} />, errors.date)}
        {field("po-description", "What it is for", <input id="po-description" placeholder="e.g. Supply and install 2 passenger lifts" value={form.description} onChange={(e) => set("description")(e.target.value)} />, errors.description, true)}
        {field("po-amount", "PO amount (SAR)", <input id="po-amount" inputMode="decimal" placeholder="e.g. 85000" value={form.amount} onChange={(e) => set("amount")(e.target.value)} />, errors.amount)}
        {field("po-project", "Project (optional)", <select id="po-project" value={form.projectId} onChange={(e) => set("projectId")(e.target.value)}><option value="">No project</option>{sortedProjects.map((p) => <option key={p.id} value={p.id}>{p.name} · {p.client}</option>)}</select>)}
      </fieldset>
      <ModalActions><button type="button" className="outline" onClick={onClose}>Cancel</button><button type="submit" className="primary"><Plus size={15} /> Add PO</button></ModalActions>
    </form>
  </Modal>;
}

/** Raise an invoice against a PO. The total invoiced can't go over the PO amount. */
export function InvoiceFormModal({ clients, orders, invoices, poId, invoiceId, onSave, onClose }: { clients: Client[]; orders: PurchaseOrder[]; invoices: Invoice[]; poId?: string; invoiceId: string; onSave: (invoice: Omit<Invoice, "id" | "payments">) => void; onClose: () => void }) {
  const today = localDateKey(new Date());
  const in30 = (() => { const d = new Date(); d.setDate(d.getDate() + 30); return localDateKey(d); })();
  const { form, set, errors, setErrors } = useForm({ poId: poId ?? orders[0]?.id ?? "", date: today, dueDate: in30, amount: "", note: "" });
  const order = orders.find((o) => o.id === form.poId);
  const left = order ? totalsFor([order], invoices).toInvoice : 0;
  const clientName = (id: string) => clients.find((c) => c.id === id)?.name ?? "";
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const next: Errors = {};
    const amount = parseAmount(form.amount);
    if (!order) next.poId = "Choose the purchase order.";
    if (!form.date) next.date = "Choose the invoice date.";
    if (!form.dueDate) next.dueDate = "Choose the due date.";
    else if (form.date && form.dueDate < form.date) next.dueDate = "The due date can't be before the invoice date.";
    if (Number.isNaN(amount)) next.amount = "Enter the invoice amount in SAR.";
    else if (order && amount > left) next.amount = left > 0 ? `Only ${sar(left)} of this PO is left to invoice.` : "This PO is fully invoiced.";
    setErrors(next);
    if (Object.keys(next).length) return;
    onSave({ poId: form.poId, date: form.date, dueDate: form.dueDate, amount, note: form.note.trim() || undefined });
  };
  return <Modal labelledBy="invoice-modal-title" onClose={onClose} className="employee-form-modal">
    <h2 id="invoice-modal-title">New invoice <span className="muted-cell">{invoiceId}</span></h2>
    <p>Bill the client for part or all of a PO.</p>
    <form className="employee-form" onSubmit={submit} noValidate>
      <fieldset><legend>Invoice</legend>
        {field("inv-po", "Purchase order", <select id="inv-po" value={form.poId} onChange={(e) => set("poId")(e.target.value)}>{orders.map((o) => <option key={o.id} value={o.id}>{o.number} · {clientName(o.clientId)}</option>)}</select>, errors.poId, true)}
        {order && <p className="client-hint wide">{`PO amount ${sar(order.amount)} · left to invoice `}<strong>{sar(left)}</strong></p>}
        {field("inv-date", "Invoice date", <input id="inv-date" type="date" value={form.date} onChange={(e) => set("date")(e.target.value)} />, errors.date)}
        {field("inv-due", "Due date", <input id="inv-due" type="date" min={form.date || undefined} value={form.dueDate} onChange={(e) => set("dueDate")(e.target.value)} />, errors.dueDate)}
        {field("inv-amount", "Amount (SAR)", <div className="input-with-btn"><input id="inv-amount" autoFocus inputMode="decimal" placeholder={left ? String(left) : "e.g. 25000"} value={form.amount} onChange={(e) => set("amount")(e.target.value)} />{left > 0 && <button type="button" className="outline small-btn" onClick={() => set("amount")(String(left))}>Full balance</button>}</div>, errors.amount)}
        {field("inv-note", "Note (optional)", <input id="inv-note" placeholder="e.g. 30% on delivery" value={form.note} onChange={(e) => set("note")(e.target.value)} />)}
      </fieldset>
      <ModalActions><button type="button" className="outline" onClick={onClose}>Cancel</button><button type="submit" className="primary"><FilePlus2 size={15} /> Create invoice</button></ModalActions>
    </form>
  </Modal>;
}

/** Record money received against an invoice, and see what has been paid so far. */
export function PaymentModal({ invoice, order, client, onSave, onClose }: { invoice: Invoice; order?: PurchaseOrder; client?: Client; onSave: (payment: InvoicePayment) => void; onClose: () => void }) {
  const due = dueOf(invoice);
  const { form, set, errors, setErrors } = useForm({ date: localDateKey(new Date()), amount: due ? String(due) : "", method: "Bank transfer", reference: "" });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const next: Errors = {};
    const amount = parseAmount(form.amount);
    if (!form.date) next.date = "Choose the date the money was received.";
    if (Number.isNaN(amount)) next.amount = "Enter the amount received in SAR.";
    else if (amount > due) next.amount = `Only ${sar(due)} is still due on this invoice.`;
    setErrors(next);
    if (Object.keys(next).length) return;
    onSave({ date: form.date, amount, method: form.method as PaymentMethod, reference: form.reference.trim() || undefined });
  };
  return <Modal labelledBy="payment-modal-title" onClose={onClose} className="employee-form-modal">
    <h2 id="payment-modal-title">{`Payments · ${invoice.id}`}</h2>
    <p>{client?.name}{order ? ` · PO ${order.number}` : ""}</p>
    <div className="client-facts">
      <div><small>Invoice amount</small><b>{sar(invoice.amount)}</b></div>
      <div><small>Paid</small><b className="pl-cell profit">{sar(paidOf(invoice))}</b></div>
      <div><small>Balance due</small><b className={due ? "pl-cell loss" : ""}>{sar(due)}</b></div>
      <div><small>Status</small><b><Badge value={invoiceStatus(invoice)} /></b></div>
    </div>
    {invoice.payments.length > 0 && <Paged rows={invoice.payments} quiet>{(visible) => <div className="tablewrap client-subtable">
      <table className="table" aria-label="Payments received">
        <thead><tr><th scope="col">Date</th><th scope="col">Method</th><th scope="col">Reference</th><th scope="col">Amount (SAR)</th></tr></thead>
        <tbody>{visible.map((p, i) => <tr key={i}><td className="nowrap">{formatDate(p.date)}</td><td>{p.method}</td><td className="muted-cell">{p.reference ?? "—"}</td><td className="nowrap"><span className="num-cell">{sar(p.amount)}</span></td></tr>)}</tbody>
      </table>
    </div>}</Paged>}
    {due > 0 ? <form className="employee-form" onSubmit={submit} noValidate>
      <fieldset><legend>Record a payment</legend>
        {field("pay-amount", "Amount received (SAR)", <input id="pay-amount" autoFocus inputMode="decimal" value={form.amount} onChange={(e) => set("amount")(e.target.value)} />, errors.amount)}
        {field("pay-date", "Date received", <input id="pay-date" type="date" value={form.date} onChange={(e) => set("date")(e.target.value)} />, errors.date)}
        {field("pay-method", "Method", <select id="pay-method" value={form.method} onChange={(e) => set("method")(e.target.value)}>{paymentMethods.map((m) => <option key={m}>{m}</option>)}</select>)}
        {field("pay-ref", "Reference (optional)", <input id="pay-ref" placeholder="e.g. transfer or cheque no." value={form.reference} onChange={(e) => set("reference")(e.target.value)} />)}
      </fieldset>
      <ModalActions><button type="button" className="outline" onClick={onClose}>Close</button><button type="submit" className="primary"><HandCoins size={15} /> Record payment</button></ModalActions>
    </form> : <ModalActions><button type="button" className="primary" onClick={onClose}>Close</button></ModalActions>}
  </Modal>;
}
