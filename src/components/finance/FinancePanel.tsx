"use client";

import { useMemo, useState } from "react";
import { Building2, Check, CircleDollarSign, Download, FileImage, HandCoins, Receipt, X } from "lucide-react";
import type { CrewAssignment, Employee, ExpenseClaim, Material, OvertimeApproval, PayrollRecords, Project } from "@/lib/types";
import { claimStatus, materialCostBySite, monthLabel, monthRange, paydayOf, payrollLines, payrollMonths } from "@/lib/finance";
import { formatDate } from "@/lib/documents";
import { formatSAR } from "@/lib/payroll";
import { timesheetRows } from "@/lib/site";
import { downloadCsv, localDateKey } from "@/lib/utils";
import ProgressBar from "@/components/ui/ProgressBar";
import Bento from "@/components/ui/Bento";
import { Card, PanelHeader } from "@/components/ui/Card";
import StatCard from "@/components/ui/StatCard";
import SearchBox from "@/components/ui/SearchBox";
import Badge from "@/components/ui/Badge";
import { MiniAvatar } from "@/components/ui/Avatar";
import Modal, { ModalActions } from "@/components/ui/Modal";
import Paged from "@/components/ui/Paged";
import { approvalLabel, awaitingAdmin, reviewNote } from "@/lib/approvals";

type Props = {
  employees: Employee[]; projects: Project[]; crew: CrewAssignment[]; claims: ExpenseClaim[]; materials: Material[];
  records: PayrollRecords; overtime: OvertimeApproval[];
  onDecide: (id: number, status: "Approved" | "Rejected", note?: string) => void; onOpenPayroll: () => void; notify: (message: string) => void;
};
type Tab = "claims" | "salaries" | "projects";

/** Plain amount for tables whose heading already says SAR. */
const num = (n: number) => n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const sar = (n: number) => formatSAR(Math.round(n * 100) / 100).replace(/\.00$/, "");

/** Admin Finance: expense claims to approve, salary payments by month, and what each project cost. */
export default function FinancePanel({ employees, projects, crew, claims, materials, records, overtime, onDecide, onOpenPayroll, notify }: Props) {
  const [tab, setTab] = useState<Tab>("claims");
  const months = payrollMonths(records);
  const [month, setMonth] = useState(months[0]);
  const [claimFilter, setClaimFilter] = useState("All");
  const [query, setQuery] = useState("");
  const [viewing, setViewing] = useState<ExpenseClaim | null>(null);
  const [rejecting, setRejecting] = useState<ExpenseClaim | null>(null);

  const person = (id: string) => employees.find((e) => e.id === id);
  const site = (id?: string) => projects.find((p) => p.id === id)?.name ?? "—";
  // Claims still with the employee's manager are not Admin's to decide yet.
  const pending = claims.filter(awaitingAdmin);
  const salaries = months.map((m) => { const lines = payrollLines(employees, claims, records, m, overtime); return { month: m, lines, net: lines.reduce((s, l) => s + l.net, 0), paid: lines.filter((l) => l.entry.status === "Paid"), approved: lines.filter((l) => l.entry.status === "Approved").length }; });
  const current = salaries[0];

  // Project costs for the chosen month: labour from timesheets, approved site claims, materials sent to the site.
  const { start, end } = monthRange(month);
  const sheet = timesheetRows(employees, projects, crew, start, end, overtime);
  const materialCost = materialCostBySite(materials, month);
  const costs = projects.map((p) => {
    const labour = sheet.filter((r) => r.projectId === p.id).reduce((s, r) => s + r.labourCost, 0);
    const claimTotal = claims.filter((c) => c.projectId === p.id && c.status === "Approved" && c.date.startsWith(month)).reduce((s, c) => s + c.amount, 0);
    const mats = materialCost.get(p.id) ?? 0;
    return { project: p, labour, claims: claimTotal, materials: mats, total: labour + claimTotal + mats };
  }).filter((c) => c.total > 0 || c.project.status === "Active");
  const costTotal = costs.reduce((s, c) => s + c.total, 0);

  // Whole job: everything spent since each project started, against what the client was quoted.
  const allLabour = useMemo(() => {
    const first = projects.reduce((min, p) => (p.start < min ? p.start : min), localDateKey(new Date()));
    const [y, m, d] = first.split("-").map(Number);
    return timesheetRows(employees, projects, crew, new Date(y, m - 1, d), new Date(), overtime);
  }, [employees, projects, crew, overtime]);
  const allMaterials = materialCostBySite(materials, ""); // "" matches every month
  const budgets = projects.filter((p) => p.status !== "Planned" || p.quote).map((p) => {
    const labour = allLabour.filter((r) => r.projectId === p.id).reduce((s, r) => s + r.labourCost, 0);
    const claimTotal = claims.filter((c) => c.projectId === p.id && c.status === "Approved").reduce((s, c) => s + c.amount, 0);
    const spent = labour + claimTotal + (allMaterials.get(p.id) ?? 0);
    const quote = p.quote ?? 0;
    // Remaining = quote − everything spent so far; zero or more is a profit, below zero a loss.
    return { project: p, quote, spent, remaining: quote - spent, used: quote ? Math.round((spent / quote) * 100) : 0 };
  });

  const claimRows = claims.filter((c) => (claimFilter === "All" || claimStatus(c, records) === claimFilter)
    && `${person(c.employeeId)?.name ?? ""} ${c.category} ${c.description} ${site(c.projectId)}`.toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) => Number(b.status === "Pending") - Number(a.status === "Pending") || b.date.localeCompare(a.date));

  const exportClaims = () => {
    downloadCsv("expense-claims.csv", ["Claim ID", "Date", "Employee ID", "Employee", "Site", "Category", "Description", "Amount (SAR)", "Status", "Paid with salary of", "Note"],
      claimRows.map((c) => [String(c.id), c.date, c.employeeId, person(c.employeeId)?.name ?? "", site(c.projectId), c.category, c.description, c.amount.toFixed(2), claimStatus(c, records), c.payMonth ? monthLabel(c.payMonth) : "", c.note ?? ""]));
    notify(`${claimRows.length} claim${claimRows.length === 1 ? "" : "s"} exported`);
  };
  const exportSalaries = () => {
    downloadCsv("salary-payments.csv", ["Month", "Payday", "People", "Net pay (SAR)", "Paid", "Approved", "Pending"],
      salaries.map((s) => [monthLabel(s.month), paydayOf(s.month), String(s.lines.length), s.net.toFixed(2), String(s.paid.length), String(s.approved), String(s.lines.length - s.paid.length - s.approved)]));
    notify("Salary payments exported");
  };
  const exportBudgets = () => {
    downloadCsv("project-profit.csv", ["Project", "Client", "Status", "Quoted (SAR)", "Spent (SAR)", "Remaining (SAR)", "Used %", "Profit / Loss"],
      budgets.map((b) => [b.project.name, b.project.client, b.project.status, b.quote ? b.quote.toFixed(2) : "", b.spent.toFixed(2), b.quote ? b.remaining.toFixed(2) : "", b.quote ? String(b.used) : "", !b.quote ? "No quote" : b.remaining >= 0 ? "Profit" : "Loss"]));
    notify("Project profit exported");
  };
  const exportCosts = () => {
    downloadCsv(`project-costs-${month}.csv`, ["Project", "Client", "Status", "Labour (SAR)", "Expense claims (SAR)", "Materials (SAR)", "Total (SAR)"],
      costs.map((c) => [c.project.name, c.project.client, c.project.status, c.labour.toFixed(2), c.claims.toFixed(2), c.materials.toFixed(2), c.total.toFixed(2)]));
    notify(`Project costs for ${monthLabel(month)} exported`);
  };

  return <>
    <Bento>
      <StatCard className="span-3" label="Claims to approve" value={String(pending.length)} hint={pending.length ? `${sar(pending.reduce((s, c) => s + c.amount, 0))} waiting` : "all caught up"} icon={Receipt} tone="amber" />
      <StatCard className="span-3" label={`Salaries · ${monthLabel(current.month).split(" ")[0]}`} value={sar(current.net)} hint={`payday ${formatDate(paydayOf(current.month))}`} icon={CircleDollarSign} tone="indigo" />
      <StatCard className="span-3" label="Salaries paid" value={`${current.paid.length} of ${current.lines.length}`} hint={`${current.approved} approved, not yet paid`} icon={HandCoins} tone="emerald" />
      <StatCard className="span-3" label={`Project costs · ${monthLabel(month).split(" ")[0]}`} value={sar(costTotal)} hint="labour, claims and materials" icon={Building2} tone="violet" />
    </Bento>

    <div className="section-tabs finance-tabs" role="group" aria-label="Finance sections">
      {([["claims", "Claims", Receipt], ["salaries", "Salaries", HandCoins], ["projects", "Project costs", Building2]] as const).map(([key, label, Icon]) =>
        <button key={key} className={tab === key ? "active" : ""} aria-pressed={tab === key} onClick={() => setTab(key)}><Icon size={15} aria-hidden="true" />{label}{key === "claims" && pending.length > 0 && <span className="tab-count">{pending.length}</span>}</button>)}
    </div>

    {tab === "claims" && <>
      <div className="filters page-filters">
        <SearchBox label="Search claims" placeholder="Search name, site or item…" value={query} onChange={setQuery} />
        <select className="filterselect" aria-label="Filter by status" value={claimFilter} onChange={(e) => setClaimFilter(e.target.value)}><option value="All">All statuses</option><option>Pending</option><option>Approved</option><option>Paid</option><option>Rejected</option></select>
        <span className="filters-count">{claimRows.length} claim{claimRows.length === 1 ? "" : "s"}</span>
        <button className="outline" disabled={claimRows.length === 0} onClick={exportClaims}><Download size={15} aria-hidden="true" /> Export CSV</button>
      </div>
      <Card flush>
        <PanelHeader padded title="Expense claims" subtitle="Bills site staff paid for the job. Approved claims are paid back with their next salary." />
        <Paged rows={claimRows} resetKey={`${claimFilter}|${query}`}>{(visible) => <div className="tablewrap" role="region" aria-label="Expense claims" tabIndex={0}>
          <table className="table" aria-label="Expense claims">
            <thead><tr><th scope="col">Employee</th><th scope="col">Date</th><th scope="col">Site</th><th scope="col">What for</th><th scope="col" className="num-col">Amount</th><th scope="col">Bill</th><th scope="col">Status</th><th scope="col" className="actions-col"><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>{visible.map((c) => { const who = person(c.employeeId); const st = claimStatus(c, records); return <tr key={c.id}>
              <td><div className="person">{who && <MiniAvatar initials={who.initials} color={who.color} />}<div><strong className="strong-cell">{who?.name ?? c.employeeId}</strong><span className="person-sub">{who?.role}</span></div></div></td>
              <td className="nowrap muted-cell">{formatDate(c.date)}</td>
              <td>{site(c.projectId)}</td>
              <td className="claim-what"><strong className="strong-cell">{c.category}</strong><span className="person-sub">{c.description}</span></td>
              <td className="num-col nowrap"><span className="num-cell">{sar(c.amount)}</span></td>
              <td>{c.receipt ? <button className="outline small-btn" onClick={() => setViewing(c)} aria-label={`View bill for ${who?.name ?? ""}'s ${c.category} claim`}><FileImage size={14} aria-hidden="true" /> View</button> : <span className="muted-cell">—</span>}</td>
              <td className="claim-status">{!awaitingAdmin(c) && <Badge value={approvalLabel(c, st)} />}{reviewNote(c.managerReview) && <span className="person-sub">{reviewNote(c.managerReview)}</span>}{st === "Approved" && c.payMonth && <span className="person-sub">with {monthLabel(c.payMonth).split(" ")[0]} salary</span>}{st === "Rejected" && c.note && <span className="person-sub">{c.note}</span>}</td>
              <td className="actions-col nowrap">{awaitingAdmin(c) && <div className="row-actions">
                <button className="primary small-btn" onClick={() => onDecide(c.id, "Approved")}><Check size={14} aria-hidden="true" /> Approve</button>
                <button className="outline small-btn danger" onClick={() => setRejecting(c)}><X size={14} aria-hidden="true" /> Reject</button>
              </div>}</td>
            </tr>; })}</tbody>
          </table>
        </div>}</Paged>
        {claimRows.length === 0 && <div className="emptystate" role="status">No claims match these filters.</div>}
      </Card>
    </>}

    {tab === "salaries" && <Card flush>
      <PanelHeader padded title="Salary payments" subtitle="Each month's payroll at a glance. Open Payroll to approve and pay people one by one."
        action={<div className="row-actions"><button className="outline small-btn" onClick={exportSalaries}><Download size={14} aria-hidden="true" /> CSV</button><button className="primary small-btn" onClick={onOpenPayroll}><HandCoins size={14} aria-hidden="true" /> Open payroll</button></div>} />
      <Paged rows={salaries} quiet>{(visible) => <div className="tablewrap" role="region" aria-label="Salary payments" tabIndex={0}>
        <table className="table" aria-label="Salary payments by month">
          <thead><tr><th scope="col">Month</th><th scope="col">Payday</th><th scope="col" className="num-col">People</th><th scope="col" className="num-col">Net pay</th><th scope="col" className="num-col">Paid</th><th scope="col">Status</th></tr></thead>
          <tbody>{visible.map((s) => { const done = s.paid.length === s.lines.length; return <tr key={s.month}>
            <td><strong className="strong-cell">{monthLabel(s.month)}</strong></td>
            <td className="nowrap muted-cell">{formatDate(paydayOf(s.month))}</td>
            <td className="num-col">{s.lines.length}</td>
            <td className="num-col nowrap"><span className="num-cell">{sar(s.net)}</span></td>
            <td className="num-col">{s.paid.length} of {s.lines.length}</td>
            <td><Badge value={done ? "Paid" : s.paid.length || s.approved ? "In progress" : "Pending"} /></td>
          </tr>; })}</tbody>
        </table>
      </div>}</Paged>
    </Card>}

    {tab === "projects" && <Card flush>
      <PanelHeader padded title="Quote vs spent" subtitle="Each whole job so far: what the client was quoted, what has been spent (labour, claims and materials) and what is left. Remaining below zero is a loss."
        action={<button className="outline small-btn" onClick={exportBudgets}><Download size={14} aria-hidden="true" /> CSV</button>} />
      <Paged rows={budgets}>{(visible) => <div className="tablewrap" role="region" aria-label="Quote vs spent" tabIndex={0}>
        <table className="table" aria-label="Quote vs spent">
          <thead><tr><th scope="col">Project</th><th scope="col">Status</th><th scope="col" className="num-col">Quoted (SAR)</th><th scope="col" className="num-col">Spent (SAR)</th><th scope="col">Used</th><th scope="col" className="num-col">Remaining (SAR)</th><th scope="col">Profit / Loss</th></tr></thead>
          <tbody>{visible.map((b) => <tr key={b.project.id}>
            <td><strong className="strong-cell">{b.project.name}</strong><span className="person-sub">{b.project.client}</span></td>
            <td><Badge value={b.project.status} /></td>
            <td className="num-col nowrap">{b.quote ? num(b.quote) : <span className="muted-cell">No quote</span>}</td>
            <td className="num-col nowrap">{num(b.spent)}</td>
            <td className="used-cell">{b.quote ? <><ProgressBar value={Math.min(100, b.used)} /><span className={b.used > 100 ? "warning-cell" : "muted-cell"}>{b.used}%</span></> : <span className="muted-cell">—</span>}</td>
            <td className={`num-col nowrap${b.quote && b.remaining < 0 ? " pl-cell loss" : ""}`}>{b.quote ? num(b.remaining) : "—"}</td>
            <td>{!b.quote ? <span className="muted-cell">Add a quote</span> : <span className={`pl-cell ${b.remaining >= 0 ? "profit" : "loss"}`}>{b.remaining >= 0 ? "Profit" : "Loss"}</span>}</td>
          </tr>)}</tbody>
        </table>
      </div>}</Paged>
      {budgets.length === 0 && <div className="emptystate">No projects yet.</div>}
    </Card>}

    {tab === "projects" && <div className="section-gap" />}
    {tab === "projects" && <Card flush>
      <PanelHeader padded title={`Project costs · ${monthLabel(month)}`} subtitle="Labour (days worked plus approved overtime), approved expense claims and materials sent to each site."
        action={<div className="row-actions"><select className="filterselect" aria-label="Month" value={month} onChange={(e) => setMonth(e.target.value)}>{months.map((m) => <option key={m} value={m}>{monthLabel(m)}</option>)}</select><button className="outline small-btn" onClick={exportCosts}><Download size={14} aria-hidden="true" /> CSV</button></div>} />
      <Paged rows={costs} resetKey={month}>{(visible) => <div className="tablewrap" role="region" aria-label="Project costs" tabIndex={0}>
        <table className="table" aria-label="Project costs">
          <thead><tr><th scope="col">Project</th><th scope="col">Status</th><th scope="col" className="num-col">Labour (SAR)</th><th scope="col" className="num-col">Claims (SAR)</th><th scope="col" className="num-col">Materials (SAR)</th><th scope="col" className="num-col">Total (SAR)</th></tr></thead>
          <tbody>{visible.map((c) => <tr key={c.project.id}>
            <td><strong className="strong-cell">{c.project.name}</strong><span className="person-sub">{c.project.client}</span></td>
            <td><Badge value={c.project.status} /></td>
            <td className="num-col nowrap">{num(c.labour)}</td>
            <td className="num-col nowrap">{num(c.claims)}</td>
            <td className="num-col nowrap">{num(c.materials)}</td>
            <td className="num-col nowrap"><span className="num-cell">{num(c.total)}</span></td>
          </tr>)}</tbody>
          {costs.length > 0 && <tfoot><tr><td colSpan={2}><strong>Total</strong></td>
            <td className="num-col nowrap"><strong>{num(costs.reduce((s, c) => s + c.labour, 0))}</strong></td>
            <td className="num-col nowrap"><strong>{num(costs.reduce((s, c) => s + c.claims, 0))}</strong></td>
            <td className="num-col nowrap"><strong>{num(costs.reduce((s, c) => s + c.materials, 0))}</strong></td>
            <td className="num-col nowrap"><strong>{num(costTotal)}</strong></td></tr></tfoot>}
        </table>
      </div>}</Paged>
      {costs.length === 0 && <div className="emptystate">No project costs in {monthLabel(month)}.</div>}
    </Card>}

    {viewing?.receipt && <Modal labelledBy="bill-title" onClose={() => setViewing(null)} focusClose>
      <h2 id="bill-title">Bill · {person(viewing.employeeId)?.name}</h2>
      <p>{viewing.category} · {sar(viewing.amount)} · {formatDate(viewing.date)}</p>
      {viewing.receipt.type.startsWith("image/")
        // eslint-disable-next-line @next/next/no-img-element -- the bill is a data URL kept in this browser
        ? <img className="bill-image" src={viewing.receipt.dataUrl} alt={`Bill for ${viewing.description}`} />
        : <p><a href={viewing.receipt.dataUrl} download={viewing.receipt.name}>Download {viewing.receipt.name}</a></p>}
      <ModalActions><button className="primary" onClick={() => setViewing(null)}>Done</button></ModalActions>
    </Modal>}
    {rejecting && <RejectModal claim={rejecting} name={person(rejecting.employeeId)?.name ?? ""} onClose={() => setRejecting(null)} onReject={(note) => { onDecide(rejecting.id, "Rejected", note); setRejecting(null); }} />}
  </>;
}

function RejectModal({ claim, name, onReject, onClose }: { claim: ExpenseClaim; name: string; onReject: (note: string) => void; onClose: () => void }) {
  const [note, setNote] = useState("");
  return <Modal labelledBy="reject-title" onClose={onClose}>
    <h2 id="reject-title">Reject {name}&apos;s claim?</h2>
    <p>{claim.category} · {sar(claim.amount)} · {claim.description}</p>
    <form onSubmit={(e) => { e.preventDefault(); onReject(note.trim()); }} noValidate>
      <div className="formrow"><label htmlFor="reject-note">Reason (shown to {name})</label><input id="reject-note" autoFocus placeholder="e.g. Tools are issued from the store" value={note} onChange={(e) => setNote(e.target.value)} /></div>
      <ModalActions><button type="button" className="outline" onClick={onClose}>Cancel</button><button type="submit" className="primary danger"><X size={15} /> Reject claim</button></ModalActions>
    </form>
  </Modal>;
}
