"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { localDateKey } from "@/lib/utils";
import { holidayOn, isWeeklyOff } from "@/lib/attendance";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
/** Weekly day off: Friday only. Everyone works Saturday to Thursday (R, 2026-12-08). */
export const isWeekend = (d: Date) => isWeeklyOff(d);

/**
 * Month calendar for picking a date range. Workdays (Sat–Thu) are clickable;
 * Friday is shaded as the weekly day off, and Saudi public holidays (Eid, Founding Day, National Day)
 * are marked and can't be picked. Click a start day, then an end day.
 * `minDate` (yyyy-mm-dd) disables earlier days, e.g. today for annual leave. `compact` is the phone portal layout.
 */
export default function DateRangeCalendar({ start, end, onChange, minDate, blocked = [], compact = false }: { start: string; end: string; onChange: (start: string, end: string) => void; minDate?: string; blocked?: string[]; /** Phone layout: full width, bigger days and buttons. */ compact?: boolean }) {
  const first = start ? new Date(`${start}T00:00:00`) : new Date();
  const [view, setView] = useState(new Date(first.getFullYear(), first.getMonth(), 1));
  const today = localDateKey(new Date());

  const days: (Date | null)[] = [];
  for (let i = 0; i < view.getDay(); i++) days.push(null);
  const last = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate();
  for (let d = 1; d <= last; d++) days.push(new Date(view.getFullYear(), view.getMonth(), d));

  const pick = (key: string) => {
    if (!start || end) { onChange(key, ""); return; }          // first click, or start over
    if (key < start) { onChange(key, start); return; }           // clicked before the start: swap
    onChange(start, key);
  };

  // "Eid al-Fitr (Mar 20 – 23)" for the holidays in the month on screen.
  const groups: { name: string; from: Date; to: Date }[] = [];
  for (const d of days) {
    const name = d && holidayOn(localDateKey(d));
    if (!d || !name) continue;
    const prev = groups[groups.length - 1];
    if (prev && prev.name === name && d.getDate() - prev.to.getDate() === 1) prev.to = d; else groups.push({ name, from: d, to: d });
  }
  const monthHolidays = groups.map((g) => `${g.name} (${g.from.toLocaleDateString("en-US", { month: "short", day: "numeric" })}${g.to > g.from ? ` – ${g.to.getDate()}` : ""})`);
  const move = (n: number) => setView(new Date(view.getFullYear(), view.getMonth() + n, 1));

  return <div className={`range-cal${compact ? " compact" : ""}`}>
    <div className="range-cal-head">
      <button type="button" className="iconbtn" aria-label="Previous month" onClick={() => move(-1)}><ChevronLeft size={16} /></button>
      <strong>{view.toLocaleDateString("en-US", { month: "long", year: "numeric" })}</strong>
      <button type="button" className="iconbtn" aria-label="Next month" onClick={() => move(1)}><ChevronRight size={16} /></button>
    </div>
    <div className="range-cal-grid" role="grid">
      {WEEKDAYS.map((w, i) => <span key={w} className={`range-cal-dow${i === 5 ? " weekend" : ""}`}>{w}</span>)}
      {days.map((d, i) => {
        if (!d) return <span key={`b${i}`} />;
        const key = localDateKey(d);
        const weekend = isWeekend(d);
        const holiday = holidayOn(key);
        const disabled = weekend || !!holiday || (!!minDate && key < minDate) || blocked.includes(key);
        const inRange = start && (end ? key >= start && key <= end : key === start);
        const edge = key === start || key === end;
        return <button type="button" key={key} disabled={disabled} onClick={() => pick(key)} title={holiday}
          className={["range-cal-day", weekend && "weekend", holiday && "holiday", inRange && "in-range", edge && "edge", key === today && "today", blocked.includes(key) && "blocked"].filter(Boolean).join(" ")}
          aria-pressed={!!inRange} aria-label={`${d.toDateString()}${weekend ? ", weekly day off" : ""}${holiday ? `, public holiday: ${holiday}` : ""}${blocked.includes(key) ? ", already requested" : ""}`}>
          {d.getDate()}
        </button>;
      })}
    </div>
    {monthHolidays.length > 0 && <p className="range-cal-holidays">{monthHolidays.join(" · ")}</p>}
    <div className="range-cal-key">
      <span><i className="k-work" /> Business day</span>
      <span><i className="k-weekend" /> Day off (Fri)</span>
      <span><i className="k-holiday" /> Public holiday</span>
      <span><i className="k-picked" /> Selected</span>
      {blocked.length > 0 && <span><i className="k-blocked" /> Already requested</span>}
    </div>
  </div>;
}
