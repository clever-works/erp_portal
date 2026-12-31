import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

/** One boxed topic with its icon and title: used by My profile and by the employee details pop-up, so both look the same. */
export function Section({ title, count, icon: Icon, action, children }: { title: string; count?: number; icon: LucideIcon; action?: ReactNode; children: ReactNode }) {
  return <section className="card pf-card">
    <header className="pf-card-head"><span className="pf-card-icon"><Icon size={17} aria-hidden="true" /></span><h2>{title}</h2>{count !== undefined && <span className="pf-count">{count}</span>}{action}</header>
    <div className="pf-card-body">{children}</div>
  </section>;
}

export type Row = [label: string, value: ReactNode];
export const blank = (value: ReactNode) => value === "" || value === "—" || value == null;
/** Only the details that are filled in; the empty ones are named once in a single quiet line instead of a column of dashes. */
export function Rows({ items }: { items: Row[] }) {
  const filled = items.filter(([, value]) => !blank(value));
  const missing = items.filter(([, value]) => blank(value));
  return <>
    {filled.length > 0 && <dl className="pf-rows">{filled.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{typeof value === "string" ? <bdi>{value}</bdi> : value}</dd></div>)}</dl>}
    {missing.length > 0 && <p className="pf-missing"><b>Not added yet</b>{missing.map(([label]) => <span key={label}>{label}</span>)}</p>}
  </>;
}
