"use client";

import { Fragment, useMemo, useState } from "react";
import { AlertTriangle, Building2, ChevronDown, ChevronRight, Download, FilePlus2, FileText, HandCoins, Mail, MapPin, Pencil, Phone, Plus, ReceiptText, Users, Wallet } from "lucide-react";
import type { Project } from "@/lib/types";
import { dueOf, invoiceStatus, nextId, nextInvoiceId, paidOf, totalsFor, type Client, type ClientBook, type Invoice, type PurchaseOrder } from "@/lib/clients";
import { formatDate } from "@/lib/documents";
import { downloadCsv, fileSlug, localDateKey } from "@/lib/utils";
import Bento from "@/components/ui/Bento";
import { Card, PanelHeader } from "@/components/ui/Card";
import StatCard from "@/components/ui/StatCard";
import SearchBox from "@/components/ui/SearchBox";
import Badge from "@/components/ui/Badge";
import ProgressBar from "@/components/ui/ProgressBar";
import TableActionMenu from "@/components/ui/TableActionMenu";
import Paged from "@/components/ui/Paged";
import { ClientFormModal, InvoiceFormModal, OrderFormModal, PaymentModal, sar } from "./ClientModals";

type Props = {
  book: ClientBook; projects: Project[];
  /** The header's "Add client" button opens the form here. */
  adding: boolean; onCloseAdd: () => void;
  onChange: (book: ClientBook) => void; notify: (message: string) => void;
};
type Tab = "clients" | "orders" | "invoices";
const ALL = "all";
const invoiceStatuses = ["Paid", "Partly paid", "Unpaid", "Overdue"];
const pct = (part: number, whole: number) => (whole ? Math.round((part / whole) * 100) : 0);

/** Admin → Clients: add clients, record their purchase orders, invoice each PO and track what is paid and still due. */
export default function ClientsPanel({ book, projects, adding, onCloseAdd, onChange, notify }: Props) {
  const { clients, orders, invoices } = book;
  const [clientId, setClientId] = useState(ALL);
  const [tab, setTab] = useState<Tab>("clients");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("All statuses");
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [editing, setEditing] = useState<Client | null>(null);
  const [newOrderFor, setNewOrderFor] = useState<string | null>(null);
  const [newInvoiceFor, setNewInvoiceFor] = useState<string | null>(null);
  const [paying, setPaying] = useState<string | null>(null);

  const one = clients.find((c) => c.id === clientId);
  const today = localDateKey(new Date());
  const clientOf = (id: string) => clients.find((c) => c.id === id);
  const orderOf = (id: string) => orders.find((o) => o.id === id);
  const projectName = (id?: string) => projects.find((p) => p.id === id)?.name;
  const ordersOf = (id: string) => orders.filter((o) => o.clientId === id);
  const invoicesOf = (poId: string) => invoices.filter((i) => i.poId === poId).sort((a, b) => a.date.localeCompare(b.date));

  // Everything on the page follows the client filter.
  const scopeOrders = one ? ordersOf(one.id) : orders;
  const scopeIds = new Set(scopeOrders.map((o) => o.id));
  const scopeInvoices = invoices.filter((i) => scopeIds.has(i.poId));
  const totals = totalsFor(scopeOrders, invoices);
  const overdueCount = scopeInvoices.filter((i) => invoiceStatus(i, today) === "Overdue").length;
  const activeTab: Tab = one && tab === "clients" ? "orders" : tab;
  const q = query.trim().toLowerCase();

  const clientRows = useMemo(() => clients.filter((c) => `${c.id} ${c.name} ${c.contactPerson} ${c.city} ${c.phone} ${c.email}`.toLowerCase().includes(q))
    .map((c) => ({ client: c, orders: orders.filter((o) => o.clientId === c.id), totals: totalsFor(orders.filter((o) => o.clientId === c.id), invoices) }))
    .sort((a, b) => b.totals.due - a.totals.due || a.client.name.localeCompare(b.client.name)), [clients, orders, invoices, q]);
  const orderRows = scopeOrders.filter((o) => `${o.number} ${o.description} ${clientOf(o.clientId)?.name ?? ""} ${projectName(o.projectId) ?? ""} ${invoicesOf(o.id).map((i) => i.id).join(" ")}`.toLowerCase().includes(q))
    .sort((a, b) => b.date.localeCompare(a.date));
  const invoiceRows = scopeInvoices.filter((i) => {
    const o = orderOf(i.poId);
    return (status === "All statuses" || invoiceStatus(i, today) === status)
      && `${i.id} ${o?.number ?? ""} ${clientOf(o?.clientId ?? "")?.name ?? ""}`.toLowerCase().includes(q);
  }).sort((a, b) => b.date.localeCompare(a.date));

  /* ---------- changes ---------- */
  const addClient = (draft: Omit<Client, "id" | "createdAt">) => {
    const id = nextId(clients.map((c) => c.id), "CL-", 100);
    onChange({ ...book, clients: [...clients, { ...draft, id, createdAt: today }] });
    onCloseAdd(); notify(`${draft.name} added`);
    setClientId(id); setTab("orders");
  };
  const saveClient = (draft: Omit<Client, "id" | "createdAt">) => {
    if (!editing) return;
    onChange({ ...book, clients: clients.map((c) => (c.id === editing.id ? { ...c, ...draft } : c)) });
    setEditing(null); notify(`${draft.name} updated`);
  };
  const addOrder = (draft: Omit<PurchaseOrder, "id">) => {
    const id = nextId(orders.map((o) => o.id), "PO-", 500);
    onChange({ ...book, orders: [...orders, { ...draft, id }] });
    setNewOrderFor(null); setOpen((s) => new Set(s).add(id));
    notify(`PO ${draft.number} added for ${clientOf(draft.clientId)?.name ?? "the client"}`);
  };
  const invoiceId = nextInvoiceId(invoices);
  const addInvoice = (draft: Omit<Invoice, "id" | "payments">) => {
    onChange({ ...book, invoices: [...invoices, { ...draft, id: invoiceId, payments: [] }] });
    setNewInvoiceFor(null); setOpen((s) => new Set(s).add(draft.poId));
    notify(`Invoice ${invoiceId} created for ${sar(draft.amount)}`);
  };
  const payingInvoice = invoices.find((i) => i.id === paying);
  const addPayment = (payment: Invoice["payments"][number]) => {
    if (!payingInvoice) return;
    onChange({ ...book, invoices: invoices.map((i) => (i.id === payingInvoice.id ? { ...i, payments: [...i.payments, payment] } : i)) });
    setPaying(null); notify(`${sar(payment.amount)} received on ${payingInvoice.id}`);
  };
  const toggle = (id: string) => setOpen((s) => { const next = new Set(s); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  const showClient = (id: string) => { setClientId(id); setTab("orders"); setQuery(""); };

  /* ---------- export ---------- */
  const scopeSlug = one ? fileSlug(one.name) : "all-clients";
  const exportCsv = () => {
    if (activeTab === "clients") {
      downloadCsv("clients.csv", ["Client ID", "Client", "Contact person", "Phone", "Email", "City", "VAT number", "POs", "PO value (SAR)", "Invoiced (SAR)", "Paid (SAR)", "Balance due (SAR)", "Left to invoice (SAR)"],
        clientRows.map(({ client: c, orders: os, totals: t }) => [c.id, c.name, c.contactPerson, c.phone, c.email, c.city, c.vatNumber ?? "", String(os.length), t.ordered.toFixed(2), t.invoiced.toFixed(2), t.paid.toFixed(2), t.due.toFixed(2), t.toInvoice.toFixed(2)]));
      notify(`${clientRows.length} client${clientRows.length === 1 ? "" : "s"} exported`);
    } else if (activeTab === "orders") {
      const rows: string[][] = [];
      orderRows.forEach((o) => {
        const t = totalsFor([o], invoices);
        rows.push([clientOf(o.clientId)?.name ?? "", o.number, o.date, o.description, projectName(o.projectId) ?? "", o.amount.toFixed(2), "", "", "", t.invoiced.toFixed(2), t.paid.toFixed(2), t.due.toFixed(2), t.toInvoice.toFixed(2), ""]);
        invoicesOf(o.id).forEach((i) => rows.push([clientOf(o.clientId)?.name ?? "", o.number, "", "", "", "", i.id, i.date, i.dueDate, i.amount.toFixed(2), paidOf(i).toFixed(2), dueOf(i).toFixed(2), "", invoiceStatus(i, today)]));
      });
      downloadCsv(`purchase-orders-${scopeSlug}.csv`, ["Client", "PO number", "PO date", "Description", "Project", "PO amount (SAR)", "Invoice", "Invoice date", "Due date", "Invoiced (SAR)", "Paid (SAR)", "Balance due (SAR)", "Left to invoice (SAR)", "Status"], rows);
      notify(`${orderRows.length} PO${orderRows.length === 1 ? "" : "s"} exported`);
    } else {
      downloadCsv(`invoices-${scopeSlug}.csv`, ["Invoice", "Client", "PO number", "Invoice date", "Due date", "Amount (SAR)", "Paid (SAR)", "Balance due (SAR)", "Status"],
        invoiceRows.map((i) => { const o = orderOf(i.poId); return [i.id, clientOf(o?.clientId ?? "")?.name ?? "", o?.number ?? "", i.date, i.dueDate, i.amount.toFixed(2), paidOf(i).toFixed(2), dueOf(i).toFixed(2), invoiceStatus(i, today)]; }));
      notify(`${invoiceRows.length} invoice${invoiceRows.length === 1 ? "" : "s"} exported`);
    }
  };

  const rowCount = activeTab === "clients" ? clientRows.length : activeTab === "orders" ? orderRows.length : invoiceRows.length;
  const rowNoun = activeTab === "clients" ? "client" : activeTab === "orders" ? "PO" : "invoice";
  const money0 = (n: number) => <span className="muted-cell">{sar(n)}</span>;
  /** One invoice as a row: one value per column. `withPo` adds the client and PO number columns (Invoices tab). */
  const invoiceCells = (i: Invoice, withPo: boolean) => {
    const o = orderOf(i.poId);
    const due = dueOf(i);
    return <tr key={i.id}>
      <td className="nowrap"><strong className="strong-cell">{i.id}</strong></td>
      {withPo && !one && <td className="nowrap"><button className="linkbtn" onClick={() => o && showClient(o.clientId)}>{clientOf(o?.clientId ?? "")?.name ?? "—"}</button></td>}
      {withPo && <td className="nowrap">{o?.number ?? "—"}</td>}
      <td className="nowrap muted-cell">{formatDate(i.date)}</td>
      <td className="nowrap muted-cell">{formatDate(i.dueDate)}</td>
      <td className="nowrap">{sar(i.amount)}</td>
      <td className="nowrap"><span className="pl-cell profit">{sar(paidOf(i))}</span></td>
      <td className="nowrap">{due ? <span className="pl-cell loss">{sar(due)}</span> : money0(0)}</td>
      <td><Badge value={invoiceStatus(i, today)} /></td>
      <td className="muted-cell">{i.note ?? "—"}</td>
      <td className="actions-col nowrap"><button className={`${due ? "primary" : "outline"} small-btn`} onClick={() => setPaying(i.id)}><HandCoins size={14} aria-hidden="true" /> {due ? "Record payment" : "Payments"}</button></td>
    </tr>;
  };

  return <>
    <Bento>
      {one
        ? <StatCard className="span-3" label="Purchase orders" value={String(scopeOrders.length)} hint={`${scopeInvoices.length} invoice${scopeInvoices.length === 1 ? "" : "s"}`} icon={FileText} tone="indigo" />
        : <StatCard className="span-3" label="Clients" value={String(clients.length)} hint={`${orders.length} POs · ${invoices.length} invoices`} icon={Users} tone="indigo" />}
      <StatCard className="span-3" label="PO value" value={sar(totals.ordered)} hint={`${sar(totals.invoiced)} invoiced`} icon={Building2} tone="sky" />
      <StatCard className="span-3" label="Received" value={sar(totals.paid)} hint={`${pct(totals.paid, totals.invoiced)}% of invoiced`} icon={Wallet} tone="emerald" />
      <StatCard className="span-3" label="Balance due" value={sar(totals.due)} hint={overdueCount ? `${sar(totals.overdue)} overdue` : "nothing overdue"} icon={overdueCount ? AlertTriangle : HandCoins} tone={overdueCount ? "coral" : "amber"} />
    </Bento>

    <div className="filters page-filters">
      <select className="filterselect client-filter" aria-label="Filter by client" value={clientId} onChange={(e) => { setClientId(e.target.value); setQuery(""); }}>
        <option value={ALL}>All clients</option>{[...clients].sort((a, b) => a.name.localeCompare(b.name)).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
      <SearchBox label="Search" placeholder={activeTab === "clients" ? "Search client, contact or city…" : activeTab === "orders" ? "Search PO, invoice or project…" : "Search invoice, PO or client…"} value={query} onChange={setQuery} />
      {activeTab === "invoices" && <select className="filterselect" aria-label="Filter by invoice status" value={status} onChange={(e) => setStatus(e.target.value)}><option>All statuses</option>{invoiceStatuses.map((s) => <option key={s}>{s}</option>)}</select>}
      <span className="filters-count">{`${rowCount} ${rowNoun}${rowCount === 1 ? "" : "s"}`}</span>
      <button className="outline" disabled={rowCount === 0} onClick={exportCsv}><Download size={15} aria-hidden="true" /> Export CSV</button>
      <button className="outline" disabled={clients.length === 0} onClick={() => setNewOrderFor(one?.id ?? "")}><Plus size={15} aria-hidden="true" /> New PO</button>
      <button className="outline" disabled={scopeOrders.length === 0} onClick={() => setNewInvoiceFor("")}><FilePlus2 size={15} aria-hidden="true" /> New invoice</button>
    </div>

    {one && <Card className="client-summary">
      <div className="client-summary-head">
        <div>
          <h2>{one.name}</h2>
          <p className="client-contact">
            <span><Users size={14} aria-hidden="true" /> {one.contactPerson}</span>
            <span><Phone size={14} aria-hidden="true" /> <a href={`tel:${one.phone.replace(/\s/g, "")}`}>{one.phone}</a></span>
            {one.email && <span><Mail size={14} aria-hidden="true" /> <a href={`mailto:${one.email}`}>{one.email}</a></span>}
            <span><MapPin size={14} aria-hidden="true" /> {[one.address, one.city].filter(Boolean).join(", ")}</span>
            {one.vatNumber && <span className="muted-cell">{`VAT ${one.vatNumber}`}</span>}
          </p>
        </div>
        <div className="row-actions">
          <button className="outline small-btn" onClick={() => setEditing(one)}><Pencil size={14} aria-hidden="true" /> Edit client</button>
          <button className="outline small-btn" onClick={() => setClientId(ALL)}>Show all clients</button>
        </div>
      </div>
      <div className="client-facts">
        <div><small>Total PO value</small><b>{sar(totals.ordered)}</b></div>
        <div><small>Invoiced</small><b>{sar(totals.invoiced)}</b></div>
        <div><small>Paid</small><b className="pl-cell profit">{sar(totals.paid)}</b></div>
        <div><small>Balance due</small><b className={totals.due ? "pl-cell loss" : ""}>{sar(totals.due)}</b></div>
        <div><small>Left to invoice</small><b>{sar(totals.toInvoice)}</b></div>
      </div>
      <div className="client-progress"><ProgressBar value={pct(totals.paid, totals.ordered)} /><span className="muted-cell">{`${pct(totals.paid, totals.ordered)}% of the PO value has been paid`}</span></div>
    </Card>}

    <div className="section-tabs" role="group" aria-label="Client sections">
      {(one ? [["orders", "Purchase orders", FileText], ["invoices", "Invoices", ReceiptText]] as const : [["clients", "Clients", Users], ["orders", "Purchase orders", FileText], ["invoices", "Invoices", ReceiptText]] as const).map(([key, label, Icon]) =>
        <button key={key} className={activeTab === key ? "active" : ""} aria-pressed={activeTab === key} onClick={() => setTab(key)}><Icon size={15} aria-hidden="true" />{label}{key === "invoices" && overdueCount > 0 && <span className="tab-count">{overdueCount}</span>}</button>)}
    </div>

    {activeTab === "clients" && <Card flush>
      <PanelHeader padded title="Clients" subtitle="What each client has ordered, been invoiced and paid. Click a client to see their POs and invoices." />
      <Paged rows={clientRows} resetKey={q}>{(visible) => <div className="tablewrap" role="region" aria-label="Clients" tabIndex={0}>
        <table className="table" aria-label="Clients">
          <thead><tr><th scope="col">Client ID</th><th scope="col">Client</th><th scope="col">Contact person</th><th scope="col">Phone</th><th scope="col">City</th><th scope="col">VAT no.</th><th scope="col">POs</th><th scope="col">PO value</th><th scope="col">Invoiced</th><th scope="col">Not invoiced yet</th><th scope="col">Paid</th><th scope="col">Balance due</th><th scope="col">Overdue</th><th scope="col" className="actions-col"><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>{visible.map(({ client: c, orders: os, totals: t }) => <tr key={c.id}>
            <td className="nowrap muted-cell">{c.id}</td>
            <td className="nowrap"><button className="person-link" onClick={() => showClient(c.id)}>{c.name}</button></td>
            <td className="nowrap">{c.contactPerson}</td>
            <td className="nowrap">{c.phone}</td>
            <td>{c.city}</td>
            <td className="nowrap muted-cell">{c.vatNumber ?? "—"}</td>
            <td>{os.length}</td>
            <td className="nowrap">{sar(t.ordered)}</td>
            <td className="nowrap">{sar(t.invoiced)}</td>
            <td className="nowrap">{money0(t.toInvoice)}</td>
            <td className="nowrap"><span className="pl-cell profit">{sar(t.paid)}</span></td>
            <td className="nowrap">{t.due ? <span className="pl-cell loss">{sar(t.due)}</span> : money0(0)}</td>
            <td className="nowrap">{t.overdue ? <span className="pl-cell loss">{sar(t.overdue)}</span> : money0(0)}</td>
            <td className="actions-col"><TableActionMenu label={c.name}>
              <button onClick={() => showClient(c.id)}>View POs and invoices</button>
              <button onClick={() => setNewOrderFor(c.id)}>New PO</button>
              <button onClick={() => setEditing(c)}>Edit client</button>
            </TableActionMenu></td>
          </tr>)}</tbody>
        </table>
      </div>}</Paged>
      {clientRows.length === 0 && <div className="emptystate" role="status">{clients.length ? "No clients match this search." : "No clients yet. Add one with Add client."}</div>}
    </Card>}

    {activeTab === "orders" && <Card flush>
      <PanelHeader padded title={one ? `Purchase orders · ${one.name}` : "Purchase orders"} subtitle="Each PO with its invoices. Click a PO number to show or hide its invoices." />
      <Paged rows={orderRows} resetKey={`${clientId}|${q}`}>{(visible) => <div className="tablewrap" role="region" aria-label="Purchase orders" tabIndex={0}>
        <table className="table po-table" aria-label="Purchase orders and invoices">
          <thead><tr><th scope="col">PO number</th>{!one && <th scope="col">Client</th>}<th scope="col">Description</th><th scope="col">Project</th><th scope="col">PO date</th><th scope="col">PO amount</th><th scope="col">Invoiced</th><th scope="col">Left to invoice</th><th scope="col">Paid</th><th scope="col">Balance due</th><th scope="col">Paid % of PO</th><th scope="col" className="actions-col"><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>{visible.map((o) => {
            const t = totalsFor([o], invoices);
            const list = invoicesOf(o.id);
            const expanded = open.has(o.id) || (!!one && !open.has(`closed:${o.id}`));
            const flip = () => (one ? toggle(`closed:${o.id}`) : toggle(o.id));
            return <Fragment key={o.id}>
              <tr className="po-row">
                <td className="nowrap"><button className="person-link po-toggle" aria-expanded={expanded} onClick={flip}>{expanded ? <ChevronDown size={15} aria-hidden="true" /> : <ChevronRight size={15} aria-hidden="true" />}{o.number}</button></td>
                {!one && <td className="nowrap"><button className="linkbtn" onClick={() => showClient(o.clientId)}>{clientOf(o.clientId)?.name ?? "—"}</button></td>}
                <td>{o.description}</td>
                <td>{projectName(o.projectId) ?? "—"}</td>
                <td className="nowrap muted-cell">{formatDate(o.date)}</td>
                <td className="nowrap"><strong className="strong-cell">{sar(o.amount)}</strong></td>
                <td className="nowrap">{sar(t.invoiced)}</td>
                <td className="nowrap">{money0(t.toInvoice)}</td>
                <td className="nowrap"><span className="pl-cell profit">{sar(t.paid)}</span></td>
                <td className="nowrap">{t.due ? <span className="pl-cell loss">{sar(t.due)}</span> : money0(0)}</td>
                <td className="used-cell"><ProgressBar value={pct(t.paid, o.amount)} /><span className="muted-cell">{`${pct(t.paid, o.amount)}%`}</span></td>
                <td className="actions-col nowrap"><button className="outline small-btn" disabled={t.toInvoice <= 0} onClick={() => setNewInvoiceFor(o.id)}><FilePlus2 size={14} aria-hidden="true" /> Invoice</button></td>
              </tr>
              {expanded && <tr className="po-invoices"><td colSpan={one ? 11 : 12}>
                {list.length ? <Paged rows={list} quiet>{(shown) => <table className="table invoice-subtable" aria-label={`Invoices on PO ${o.number}`}>
                  <thead><tr><th scope="col">Invoice</th><th scope="col">Invoice date</th><th scope="col">Due date</th><th scope="col">Amount</th><th scope="col">Paid</th><th scope="col">Balance due</th><th scope="col">Status</th><th scope="col">Note</th><th scope="col" className="actions-col"><span className="sr-only">Actions</span></th></tr></thead>
                  <tbody>{shown.map((i) => invoiceCells(i, false))}</tbody>
                </table>}</Paged> : <p className="muted-cell po-empty">No invoices on this PO yet.</p>}
              </td></tr>}
            </Fragment>;
          })}</tbody>
          {orderRows.length > 0 && (() => { const ft = totalsFor(orderRows, invoices); return <tfoot><tr><td colSpan={one ? 4 : 5}><strong>Total</strong></td>
            <td className="nowrap"><strong>{sar(ft.ordered)}</strong></td>
            <td className="nowrap"><strong>{sar(ft.invoiced)}</strong></td>
            <td className="nowrap"><strong>{sar(ft.toInvoice)}</strong></td>
            <td className="nowrap"><strong className="pl-cell profit">{sar(ft.paid)}</strong></td>
            <td className="nowrap"><strong className="pl-cell loss">{sar(ft.due)}</strong></td>
            <td colSpan={2} />
          </tr></tfoot>; })()}
        </table>
      </div>}</Paged>
      {orderRows.length === 0 && <div className="emptystate" role="status">{scopeOrders.length ? "No POs match this search." : one ? `${one.name} has no purchase orders yet. Add one with New PO.` : "No purchase orders yet."}</div>}
    </Card>}

    {activeTab === "invoices" && <Card flush>
      <PanelHeader padded title={one ? `Invoices · ${one.name}` : "Invoices"} subtitle="Every invoice with what has been paid and what is still due." />
      <Paged rows={invoiceRows} resetKey={`${clientId}|${status}|${q}`}>{(visible) => <div className="tablewrap" role="region" aria-label="Invoices" tabIndex={0}>
        <table className="table" aria-label="Invoices">
          <thead><tr><th scope="col">Invoice</th>{!one && <th scope="col">Client</th>}<th scope="col">PO number</th><th scope="col">Invoice date</th><th scope="col">Due date</th><th scope="col">Amount</th><th scope="col">Paid</th><th scope="col">Balance due</th><th scope="col">Status</th><th scope="col">Note</th><th scope="col" className="actions-col"><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>{visible.map((i) => invoiceCells(i, true))}</tbody>
        </table>
      </div>}</Paged>
      {invoiceRows.length === 0 && <div className="emptystate" role="status">{scopeInvoices.length ? "No invoices match these filters." : "No invoices yet. Raise one from a PO."}</div>}
    </Card>}

    {adding && <ClientFormModal clients={clients} onSave={addClient} onClose={onCloseAdd} />}
    {editing && <ClientFormModal client={editing} clients={clients} onSave={saveClient} onClose={() => setEditing(null)} />}
    {newOrderFor !== null && <OrderFormModal clients={[...clients].sort((a, b) => a.name.localeCompare(b.name))} projects={projects} orders={orders} clientId={newOrderFor || undefined} onSave={addOrder} onClose={() => setNewOrderFor(null)} />}
    {newInvoiceFor !== null && <InvoiceFormModal clients={clients} orders={scopeOrders.filter((o) => totalsFor([o], invoices).toInvoice > 0 || o.id === newInvoiceFor)} invoices={invoices} poId={newInvoiceFor || undefined} invoiceId={invoiceId} onSave={addInvoice} onClose={() => setNewInvoiceFor(null)} />}
    {payingInvoice && <PaymentModal invoice={payingInvoice} order={orderOf(payingInvoice.poId)} client={clientOf(orderOf(payingInvoice.poId)?.clientId ?? "")} onSave={addPayment} onClose={() => setPaying(null)} />}
  </>;
}
