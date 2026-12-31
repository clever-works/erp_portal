import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

/** `state`: "due" has something waiting (gold), "late" is overdue (red); without it there is nothing to do. */
export type ActionTile = { key: string; label: string; value: ReactNode; hint: string; icon: LucideIcon; state?: "due" | "late"; onClick: () => void };

/** A row of small tiles inside a dashboard card. Each one opens the page where the work is done. */
export default function ActionTiles({ tiles }: { tiles: ActionTile[] }) {
  return <div className="todo-grid">{tiles.map(({ key, label, value, hint, icon: Icon, state, onClick }) => <button type="button" key={key} className={state} onClick={onClick}>
    <span className="todo-icon" aria-hidden="true"><Icon size={18} /></span>
    <span className="todo-label">{label}</span>
    <strong className="todo-value"><bdi>{value}</bdi></strong>
    <span className="todo-hint">{hint}</span>
  </button>)}</div>;
}
