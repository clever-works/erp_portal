"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import type { HolidayCalendar, PublicHoliday, RamadanPeriod } from "@/lib/types";
import { RAMADAN_MINUTES, seedHolidayCalendar } from "@/lib/attendance";
import { Card, PanelHeader } from "@/components/ui/Card";

const toTime = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
const fromTime = (value: string) => { const [h, m] = value.split(":").map(Number); return (h || 0) * 60 + (m || 0); };
const clock = (minutes: number) => new Date(2000, 0, 1, Math.floor(minutes / 60), minutes % 60).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

/**
 * Settings card: the Saudi public holidays (Eid al-Fitr, Eid al-Adha, Founding Day, National Day…) and Ramadan dates for each year.
 * Eid and Ramadan follow the moon sighting, so admins correct the dates here once they are announced.
 * Holidays never count as leave days or absences; during Ramadan Muslim employees work a 6-hour day.
 */
export default function HolidayCalendarCard({ calendar, onChange, notify }: { calendar: HolidayCalendar; onChange: (calendar: HolidayCalendar) => void; notify: (message: string) => void }) {
  const thisYear = new Date().getFullYear();
  const years = [...new Set([thisYear, thisYear + 1, ...calendar.holidays.map((h) => Number(h.start.slice(0, 4))), ...calendar.ramadan.map((r) => Number(r.start.slice(0, 4)))])].filter(Boolean).sort();
  const [year, setYear] = useState(thisYear);
  const [draft, setDraft] = useState<HolidayCalendar | null>(null);
  const [error, setError] = useState("");
  const shown = draft ?? calendar;
  const inYear = (start: string) => start.startsWith(String(year));
  const holidays = shown.holidays.filter((h) => inYear(h.start)).sort((a, b) => a.start.localeCompare(b.start));
  const ramadan = shown.ramadan.find((r) => inYear(r.start));
  const editing = !!draft;

  const edit = (next: HolidayCalendar) => { setDraft(next); setError(""); };
  const setHoliday = (id: number, patch: Partial<PublicHoliday>) => edit({ ...shown, holidays: shown.holidays.map((h) => (h.id === id ? { ...h, ...patch, ...(patch.start && h.end < patch.start ? { end: patch.start } : {}) } : h)) });
  const addHoliday = () => { const start = `${year}-01-01`; edit({ ...shown, holidays: [...shown.holidays, { id: Date.now(), name: "", start, end: start }] }); };
  const removeHoliday = (id: number) => edit({ ...shown, holidays: shown.holidays.filter((h) => h.id !== id) });
  const setRamadan = (patch: Partial<RamadanPeriod>) => ramadan && edit({ ...shown, ramadan: shown.ramadan.map((r) => (r.id === ramadan.id ? { ...r, ...patch } : r)) });
  const addRamadan = () => edit({ ...shown, ramadan: [...shown.ramadan, { id: Date.now(), start: `${year}-03-01`, end: `${year}-03-29`, officeStart: 10 * 60, siteStart: 8 * 60 }] });
  const removeRamadan = () => ramadan && edit({ ...shown, ramadan: shown.ramadan.filter((r) => r.id !== ramadan.id) });

  const save = () => {
    if (!draft) return;
    if (draft.holidays.some((h) => !h.name.trim())) { setError("Give every holiday a name."); return; }
    if (draft.holidays.some((h) => !h.start || !h.end || h.end < h.start) || draft.ramadan.some((r) => !r.start || !r.end || r.end < r.start)) { setError("Each end date must be on or after its start date."); return; }
    onChange({ holidays: draft.holidays.map((h) => ({ ...h, name: h.name.trim() })), ramadan: draft.ramadan });
    setDraft(null);
    notify("Holiday calendar saved");
  };
  const restore = () => { edit(seedHolidayCalendar()); };

  return <Card className="settings-panel holiday-settings">
    <PanelHeader title="Public holidays & Ramadan" subtitle="Saudi official holidays don't count as leave days or absences. Eid and Ramadan follow the moon, so update the dates here once they are announced."
      action={<select className="filterselect" aria-label="Year" value={year} onChange={(e) => setYear(Number(e.target.value))}>{years.map((y) => <option key={y} value={y}>{y}</option>)}</select>} />

    <div className="holiday-table" role="table" aria-label={`Public holidays ${year}`}>
      <div className="holiday-row head" role="row"><span role="columnheader">Holiday</span><span role="columnheader">From</span><span role="columnheader">To</span><span role="columnheader"><span className="sr-only">Remove</span></span></div>
      {holidays.map((h) => <div className="holiday-row" role="row" key={h.id}>
        <input aria-label="Holiday name" placeholder="e.g. Eid al-Fitr" value={h.name} onChange={(e) => setHoliday(h.id, { name: e.target.value })} />
        <input type="date" aria-label={`${h.name || "Holiday"} first day`} value={h.start} onChange={(e) => setHoliday(h.id, { start: e.target.value })} />
        <input type="date" aria-label={`${h.name || "Holiday"} last day`} value={h.end} min={h.start} onChange={(e) => setHoliday(h.id, { end: e.target.value })} />
        <button type="button" className="iconbtn" aria-label={`Remove ${h.name || "holiday"}`} onClick={() => removeHoliday(h.id)}><Trash2 size={15} /></button>
      </div>)}
      {holidays.length === 0 && <p className="form-hint">No public holidays set for {year}.</p>}
    </div>
    <button type="button" className="outline holiday-add" onClick={addHoliday}><Plus size={15} /> Add holiday</button>

    <h3 className="holiday-sub">Ramadan {year}</h3>
    {ramadan ? <>
      <p className="form-hint">Muslim employees work {RAMADAN_MINUTES / 60} hours a day (Saudi labour law). Attendance and late marks use these start times. Employees marked Non-Muslim in their details keep normal hours.</p>
      <div className="holiday-ramadan">
        <label>First day<input type="date" value={ramadan.start} onChange={(e) => setRamadan({ start: e.target.value })} /></label>
        <label>Last day<input type="date" value={ramadan.end} min={ramadan.start} onChange={(e) => setRamadan({ end: e.target.value })} /></label>
        <label>Office starts<input type="time" value={toTime(ramadan.officeStart)} onChange={(e) => setRamadan({ officeStart: fromTime(e.target.value) })} /><small>until {clock(ramadan.officeStart + RAMADAN_MINUTES)}</small></label>
        <label>Site starts<input type="time" value={toTime(ramadan.siteStart)} onChange={(e) => setRamadan({ siteStart: fromTime(e.target.value) })} /><small>until {clock(ramadan.siteStart + RAMADAN_MINUTES)}</small></label>
        <button type="button" className="iconbtn" aria-label={`Remove Ramadan ${year}`} onClick={removeRamadan}><Trash2 size={15} /></button>
      </div>
    </> : <button type="button" className="outline holiday-add" onClick={addRamadan}><Plus size={15} /> Add Ramadan dates for {year}</button>}

    {error && <p className="field-error" role="alert">{error}</p>}
    <div className="holiday-actions">
      <button type="button" className="outline" onClick={restore}>Restore default dates</button>
      {editing && <button type="button" className="outline" onClick={() => { setDraft(null); setError(""); }}>Cancel</button>}
      <button type="button" className="primary" disabled={!editing} onClick={save}>Save changes</button>
    </div>
  </Card>;
}
