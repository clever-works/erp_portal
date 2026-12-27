import type { CSSProperties, ReactNode } from "react";
import { ArrowUpRight, type LucideIcon } from "lucide-react";

export type StatTone = "indigo" | "sky" | "amber" | "emerald" | "violet" | "coral";

/** KPI tile: label, big value, optional icon, trend chip and hint. */
export default function StatCard({ label, value, icon: Icon, tone = "indigo", change, hint, className = "", chart, onClick }: { label: string; value: string; icon?: LucideIcon; tone?: StatTone; change?: string; hint?: string; className?: string; chart?: ReactNode; /** Makes the whole tile a button (same look). */ onClick?: () => void }) {
  const figure = <>
    <div className="statvalue" style={{ "--chars": value.length } as CSSProperties}>{value}</div>
    <div className="trend">
      {change && <span className="trend-chip"><ArrowUpRight size={12} aria-hidden="true" />{change}</span>}
      {hint && <span>{hint}</span>}
    </div>
  </>;
  const classes = `card stat${chart ? " with-chart" : ""}${onClick ? " stat-clickable" : ""}${className ? ` ${className}` : ""}`;
  const body = <>
    <div className="stathead"><span>{label}</span>{Icon && !chart && <span className={`staticon ${tone}`} aria-hidden="true"><Icon size={18} /></span>}</div>
    {chart ? <div className="stat-body"><div>{figure}</div>{chart}</div> : figure}
  </>;
  return onClick
    ? <button type="button" className={classes} onClick={onClick}>{body}</button>
    : <article className={classes}>{body}</article>;
}

/** Grid wrapper for a row of stat cards. */
export function StatGrid({ children, compact = false }: { children: ReactNode; compact?: boolean }) {
  return <section className={`stats${compact ? " employee-stats" : ""}`}>{children}</section>;
}
