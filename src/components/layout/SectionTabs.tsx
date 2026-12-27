import { useEffect, useRef } from "react";
import type { NavGroup } from "@/lib/types";

/** Tab strip with the sibling modules of the current page (e.g. People: Employees · Departments · Attendance · Leave). */
export default function SectionTabs({ groups, page, onNavigate }: { groups: NavGroup[]; page: string; onNavigate: (page: string) => void }) {
  const strip = useRef<HTMLElement>(null);
  // On phones the tabs swipe sideways: bring the open one into view (the page itself does not move).
  useEffect(() => {
    const nav = strip.current, tab = nav?.querySelector(".active");
    if (!nav || !tab) return;
    const a = nav.getBoundingClientRect(), b = tab.getBoundingClientRect();
    nav.scrollBy({ left: b.left + b.width / 2 - (a.left + a.width / 2) });
  }, [page]);
  const group = groups.find((entry) => entry.items.some((item) => item.label === page));
  if (!group || group.items.length < 2) return null;
  return <nav ref={strip} className="section-tabs" aria-label={`${group.title} sections`}>
    {group.items.map(({ label, icon: Icon }) => <button key={label} className={label === page ? "active" : ""} aria-current={label === page ? "page" : undefined} onClick={() => onNavigate(label)}>
      <Icon size={15} aria-hidden="true" />{label === "Leave management" ? "Leave" : label === "My salary" ? "Salary" : label === "My skills" ? "Skills" : label}
    </button>)}
  </nav>;
}
