import { HandCoins, IdCard, Receipt, Wallet } from "lucide-react";
import { totalsFor, type ClientBook } from "@/lib/clients";
import type { ContractPayment, Employee, ExpenseClaim, OvertimeApproval, PayrollRecords } from "@/lib/types";
import { awaitingAdmin } from "@/lib/approvals";
import { formatDate } from "@/lib/documents";
import { claimStatus, paydayOf, payrollLines, payrollMonths } from "@/lib/finance";
import { formatSAR } from "@/lib/payroll";
import { localDateKey } from "@/lib/utils";
import { Card, PanelHeader } from "@/components/ui/Card";
import ActionTiles, { type ActionTile } from "./ActionTiles";

export type FinanceData = { claims: ExpenseClaim[]; payroll: PayrollRecords; overtime: OvertimeApproval[]; clientBook: ClientBook; contractPayments: ContractPayment[] };

export const sar = (n: number) => formatSAR(Math.round(n * 100) / 100).replace(/\.00$/, "");
const total = (items: { amount: number }[]) => items.reduce((sum, item) => sum + item.amount, 0);

/**
 * Admin dashboard: money still to collect or pay, each tile opening its page (R, 2026-12-31).
 * The figures use the same calculations as those pages. A tile shows only when the account can open its page.
 */
export default function PendingPaymentsCard({ employees, claims, payroll, overtime, clientBook, contractPayments, canOpen, onNavigate, className = "" }: FinanceData & { employees: Employee[]; canOpen: (page: string) => boolean; onNavigate: (page: string) => void; className?: string }) {
  const clients = totalsFor(clientBook.orders, clientBook.invoices);
  // Every salary not marked paid, up to the next payday. Months whose payday has passed count as overdue.
  const today = localDateKey(new Date());
  const months = payrollMonths(payroll);
  const unpaid = months.map((month) => ({ payday: paydayOf(month), amount: payrollLines(employees, claims, payroll, month, overtime).filter((l) => l.entry.status !== "Paid").reduce((sum, l) => sum + l.net, 0) }));
  const late = unpaid.filter((m) => m.payday < today && m.amount > 0);
  const claimsToPay = claims.filter((c) => claimStatus(c, payroll) === "Approved");
  const contractWaiting = contractPayments.filter(awaitingAdmin);

  const tiles: (ActionTile & { page: string })[] = [
    { page: "Clients", label: "Owed by clients", amount: clients.due, hint: clients.overdue ? `${sar(clients.overdue)} overdue` : "nothing overdue", late: clients.overdue > 0, icon: Wallet },
    { page: "Payroll", label: "Salaries to pay", amount: total(unpaid), hint: late.length ? `${sar(total(late))} overdue since ${formatDate(late[late.length - 1].payday)}` : `payday ${formatDate(paydayOf(months[0]))}`, late: late.length > 0, icon: HandCoins },
    { page: "Finance", label: "Approved claims to pay back", amount: total(claimsToPay), hint: claimsToPay.length ? "included in salaries to pay" : "nothing waiting", late: false, icon: Receipt },
    { page: "Contract workers", label: "Contract worker payments", amount: total(contractWaiting), hint: contractWaiting.length ? "waiting for your approval" : "nothing waiting", late: false, icon: IdCard },
  ].map(({ amount, late: isLate, ...tile }) => ({ ...tile, key: tile.page, value: sar(amount), state: isLate ? "late" as const : amount > 0 ? "due" as const : undefined, onClick: () => onNavigate(tile.page) }));
  const shown = tiles.filter((tile) => canOpen(tile.page));
  if (!shown.length) return null;

  return <Card className={className}>
    <PanelHeader title="Pending payments" subtitle="What clients still owe you and what you still have to pay" />
    <ActionTiles tiles={shown} />
  </Card>;
}
