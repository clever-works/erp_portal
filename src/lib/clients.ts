import { localDateKey } from "./utils";

/**
 * Client management (Admin, R 2026-12-08): clients, the purchase orders (POs) they place,
 * and the invoices raised against each PO with the payments received. Amounts are in SAR.
 */
export type Client = {
  id: string; name: string; contactPerson: string; phone: string; email: string; city: string;
  vatNumber?: string; address?: string; createdAt: string;
};
export type PurchaseOrder = {
  id: string; clientId: string;
  /** The client's own PO number, as printed on their order. */
  number: string;
  date: string; description: string; amount: number; projectId?: string;
};
export type PaymentMethod = "Bank transfer" | "Cheque" | "Cash";
export type InvoicePayment = { date: string; amount: number; method: PaymentMethod; reference?: string };
export type Invoice = { id: string; poId: string; date: string; dueDate: string; amount: number; payments: InvoicePayment[]; note?: string };
export type ClientBook = { clients: Client[]; orders: PurchaseOrder[]; invoices: Invoice[] };
export type InvoiceStatus = "Paid" | "Partly paid" | "Unpaid" | "Overdue";

export const paymentMethods: PaymentMethod[] = ["Bank transfer", "Cheque", "Cash"];

/** Rounds to halalas so sums of payments never leave 0.0000001 behind. */
export const money = (n: number) => Math.round(n * 100) / 100;
export const paidOf = (invoice: Invoice) => money(invoice.payments.reduce((s, p) => s + p.amount, 0));
export const dueOf = (invoice: Invoice) => money(Math.max(0, invoice.amount - paidOf(invoice)));

export function invoiceStatus(invoice: Invoice, today = localDateKey(new Date())): InvoiceStatus {
  const paid = paidOf(invoice);
  if (paid >= invoice.amount) return "Paid";
  if (invoice.dueDate < today) return "Overdue";
  return paid > 0 ? "Partly paid" : "Unpaid";
}

export type Totals = { ordered: number; invoiced: number; paid: number; due: number; toInvoice: number; overdue: number };

/** Totals for a set of POs: PO value, invoiced, paid, balance due (invoiced − paid), and PO value not invoiced yet. */
export function totalsFor(orders: PurchaseOrder[], invoices: Invoice[]): Totals {
  const ids = new Set(orders.map((o) => o.id));
  const mine = invoices.filter((i) => ids.has(i.poId));
  const ordered = money(orders.reduce((s, o) => s + o.amount, 0));
  const invoiced = money(mine.reduce((s, i) => s + i.amount, 0));
  const paid = money(mine.reduce((s, i) => s + paidOf(i), 0));
  const overdue = money(mine.filter((i) => invoiceStatus(i) === "Overdue").reduce((s, i) => s + dueOf(i), 0));
  return { ordered, invoiced, paid, due: money(invoiced - paid), toInvoice: money(Math.max(0, ordered - invoiced)), overdue };
}

/** Next id in a series, e.g. nextId(["CL-101"], "CL-", 100) → "CL-102". */
export function nextId(ids: string[], prefix: string, floor: number, pad = 0) {
  const n = Math.max(floor, ...ids.map((id) => Number(id.replace(/\D/g, "")) || 0)) + 1;
  return `${prefix}${pad ? String(n).padStart(pad, "0") : n}`;
}
/** Invoice numbers run per year: INV-2026-0011. */
export function nextInvoiceId(invoices: Invoice[]) {
  const year = new Date().getFullYear();
  const prefix = `INV-${year}-`;
  const n = Math.max(0, ...invoices.filter((i) => i.id.startsWith(prefix)).map((i) => Number(i.id.slice(prefix.length)) || 0)) + 1;
  return `${prefix}${String(n).padStart(4, "0")}`;
}
