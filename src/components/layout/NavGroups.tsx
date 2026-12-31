"use client";

import { useId, useState } from "react";
import { ChevronDown } from "lucide-react";
import type { NavGroup, NavItem } from "@/lib/types";

export type NavBadges = Partial<Record<NonNullable<NavItem["count"]>, number>>;

/** A menu this short always fits, so its sections stay open. */
const SHORT_MENU = 8;

/**
 * Grouped navigation list, shared by the desktop sidebar and the mobile drawer.
 * With `collapsible`, the section headings open and close, one open at a time, so every section fits in view.
 */
export default function NavGroups({ groups, page, onNavigate, badges = {}, collapsible = false }: { groups: NavGroup[]; page: string; onNavigate: (page: string) => void; badges?: NavBadges; collapsible?: boolean }) {
  const id = useId();
  const current = groups.find((group) => group.items.some((item) => item.label === page))?.title ?? null;
  const [open, setOpen] = useState(current);
  // Going to a page in another section opens that section.
  const [lastCurrent, setLastCurrent] = useState(current);
  if (current !== lastCurrent) { setLastCurrent(current); if (current) setOpen(current); }

  const folds = collapsible && groups.reduce((total, group) => total + group.items.length, 0) > SHORT_MENU;
  return <>{groups.map((group, index) => {
    const foldable = folds && group.items.length > 1; // a section with one menu shows that menu itself
    const expanded = !foldable || open === group.title;
    const waiting = group.items.reduce((total, { count }) => total + (count ? badges[count] ?? 0 : 0), 0);
    const urgent = group.items.some(({ count }) => count === "incidents" && (badges.incidents ?? 0) > 0);
    return <div className={`navgroup${folds ? " folds" : ""}`} key={group.title}>
    {foldable ? <button type="button" className={`navsection${!expanded && current === group.title ? " current" : ""}`} aria-expanded={expanded} aria-controls={expanded ? `${id}-${index}` : undefined} onClick={() => setOpen(expanded ? null : group.title)}>
      <span className="navtext">{group.title}</span>
      {!expanded && waiting > 0 && <span className={`count${urgent ? " urgent" : ""}`} aria-label={`${waiting} waiting in this section`}>{waiting}</span>}
      <ChevronDown size={16} aria-hidden="true" />
    </button> : !folds && <div className="navlabel">{group.title}</div>}
    {expanded && <div className="navitems" id={`${id}-${index}`}>{group.items.map(({ label, icon: Icon, count }) => {
      const badge = count ? badges[count] ?? 0 : 0;
      return <button key={label} className={page === label ? "active" : ""} aria-current={page === label ? "page" : undefined} onClick={() => onNavigate(label)}>
        <Icon size={17} aria-hidden="true" />
        <span className="navtext">{label}</span>
        {badge > 0 && <span className={`count${count === "incidents" ? " urgent" : ""}`} aria-label={count === "docs" ? `${badge} documents expired or expiring` : count === "incidents" ? `${badge} open incident${badge === 1 ? "" : "s"}` : `${badge} pending requests`}>{badge}</span>}
      </button>;
    })}</div>}
    </div>;
  })}</>;
}
