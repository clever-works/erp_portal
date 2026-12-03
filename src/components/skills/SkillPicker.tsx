"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import type { SkillCategory } from "@/lib/types";

/** Pick a category, then tick the skills under it. Counts show how many are ticked in each category. */
export default function SkillPicker({ catalog, selected, onToggle, idPrefix = "skill", summary = true }: { catalog: SkillCategory[]; selected: string[]; onToggle: (name: string) => void; idPrefix?: string; summary?: boolean }) {
  const [category, setCategory] = useState(catalog.find((c) => c.skills.some((s) => selected.includes(s)))?.name ?? catalog[0]?.name ?? "");
  const current = catalog.find((c) => c.name === category) ?? catalog[0];
  const count = (c: SkillCategory) => c.skills.filter((s) => selected.includes(s)).length;
  return <div className="skill-picker">
    <select id={`${idPrefix}-category`} aria-label="Skill category" value={current?.name} onChange={(e) => setCategory(e.target.value)}>
      {catalog.map((c) => <option key={c.name} value={c.name}>{c.name}{count(c) ? ` (${count(c)})` : ""}</option>)}
    </select>
    <div className="skill-ticks" role="group" aria-label={`${current?.name} skills`}>
      {current?.skills.map((s) => {
        const on = selected.includes(s);
        return <button key={s} type="button" className={on ? "on" : ""} aria-pressed={on} onClick={() => onToggle(s)}>
          <span className="tick" aria-hidden="true">{on && <Check size={13} strokeWidth={3} />}</span>{s}
        </button>;
      })}
    </div>
    {summary && selected.length > 0 && <p className="skill-picked"><b>{selected.length} selected:</b> {selected.join(", ")}</p>}
  </div>;
}
