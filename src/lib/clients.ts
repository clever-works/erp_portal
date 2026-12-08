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

const day = (offset: number) => { const d = new Date(); d.setDate(d.getDate() + offset); return localDateKey(d); };
const pay = (offset: number, amount: number, method: PaymentMethod = "Bank transfer", reference?: string): InvoicePayment => ({ date: day(offset), amount, method, reference });

/** Sample clients for the demo; they match the clients on the sample projects. */
export function seedClientBook(): ClientBook {
  const year = new Date().getFullYear();
  const inv = (n: number) => `INV-${year}-${String(n).padStart(4, "0")}`;
  return {
    clients: [
      { id: "CL-101", name: "Al Noor Developments", contactPerson: "Faisal Al Harbi", phone: "+966 55 123 4567", email: "procurement@alnoor-dev.sa", city: "Riyadh", vatNumber: "300123456700003", address: "King Fahd Rd, Al Olaya", createdAt: day(-90) },
      { id: "CL-102", name: "Sahara Real Estate", contactPerson: "Noura Al Qahtani", phone: "+966 50 987 1122", email: "accounts@sahara-re.sa", city: "Riyadh", vatNumber: "300456789100003", createdAt: day(-40) },
      { id: "CL-103", name: "Red Sea Retail Co.", contactPerson: "Khalid Bin Saeed", phone: "+966 56 222 3344", email: "finance@redsearetail.sa", city: "Jeddah", vatNumber: "300987654300003", address: "Prince Sultan Rd, Al Hamra", createdAt: day(-200) },
      { id: "CL-104", name: "Care Plus Medical", contactPerson: "Dr. Huda Al Shehri", phone: "+966 53 410 7788", email: "projects@careplus.sa", city: "Riyadh", createdAt: day(-10) },
      { id: "CL-105", name: "Gulf Shore Homes", contactPerson: "Omar Al Dossari", phone: "+966 54 600 9090", email: "omar@gulfshorehomes.sa", city: "Al Khobar", createdAt: day(-70) },
      { id: "CL-106", name: "Heritage Hospitality", contactPerson: "Reem Al Mutairi", phone: "+966 59 300 4455", email: "ap@heritagehospitality.sa", city: "Riyadh", vatNumber: "300555666700003", createdAt: day(-50) },
    ],
    orders: [
      { id: "PO-501", clientId: "CL-101", number: "ANDV-PO-2026-014", date: day(-75), description: "Supply and install 2 passenger lifts", amount: 85000, projectId: "PRJ-201" },
      { id: "PO-502", clientId: "CL-101", number: "ANDV-PO-2026-031", date: day(-20), description: "Escalator handrail upgrade", amount: 12500, projectId: "PRJ-201" },
      { id: "PO-503", clientId: "CL-102", number: "SRE-4471", date: day(-30), description: "MEP installation, floors 1 to 4", amount: 40000, projectId: "PRJ-202" },
      { id: "PO-504", clientId: "CL-103", number: "RSR/PO/0912", date: day(-180), description: "Annual maintenance contract", amount: 30000, projectId: "PRJ-203" },
      { id: "PO-505", clientId: "CL-105", number: "GSH-PO-118", date: day(-60), description: "Villa lift repairs", amount: 9500, projectId: "PRJ-205" },
      { id: "PO-506", clientId: "CL-106", number: "HH-PO-2026-07", date: day(-45), description: "Lobby fit-out and finishing", amount: 70000, projectId: "PRJ-206" },
    ],
    invoices: [
      { id: inv(1), poId: "PO-501", date: day(-70), dueDate: day(-40), amount: 34000, payments: [pay(-42, 34000, "Bank transfer", "TRF-88213")] },
      { id: inv(2), poId: "PO-501", date: day(-35), dueDate: day(-5), amount: 25500, payments: [pay(-8, 15000, "Cheque", "CHQ-004512")] },
      { id: inv(3), poId: "PO-501", date: day(-5), dueDate: day(25), amount: 12750, payments: [] },
      { id: inv(4), poId: "PO-503", date: day(-25), dueDate: day(5), amount: 16000, payments: [pay(-6, 16000, "Bank transfer", "TRF-90114")] },
      { id: inv(5), poId: "PO-503", date: day(-3), dueDate: day(27), amount: 8000, payments: [] },
      { id: inv(6), poId: "PO-504", date: day(-170), dueDate: day(-140), amount: 7500, payments: [pay(-145, 7500)] },
      { id: inv(7), poId: "PO-504", date: day(-80), dueDate: day(-50), amount: 7500, payments: [pay(-52, 7500)] },
      { id: inv(8), poId: "PO-504", date: day(-10), dueDate: day(20), amount: 7500, payments: [pay(-2, 3000)] },
      { id: inv(9), poId: "PO-505", date: day(-21), dueDate: day(9), amount: 9500, payments: [pay(-15, 9500, "Cash")] },
      { id: inv(10), poId: "PO-506", date: day(-40), dueDate: day(-10), amount: 21000, payments: [] },
    ],
  };
}
