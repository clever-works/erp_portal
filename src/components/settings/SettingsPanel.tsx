"use client";

import { useEffect, useState } from "react";
import { company, legacyCompanyNames } from "@/lib/data";
import { Card, PanelHeader } from "@/components/ui/Card";
import type { HolidayCalendar } from "@/lib/types";
import HolidayCalendarCard from "./HolidayCalendarCard";

type SettingKey = "Organization name" | "Work week" | "Leave approval" | "Theme";

const definitions: { key: SettingKey; description: string; options?: string[] }[] = [
  { key: "Organization name", description: "Your company display name" },
  { key: "Work week", description: "Standard work days", options: ["Sunday – Thursday", "Monday – Friday", "Monday – Saturday"] },
  { key: "Leave approval", description: "Approval workflow", options: ["Manager → HR", "Manager only", "HR only"] },
  { key: "Theme", description: "Workspace appearance", options: ["System default", "Light", "Dark"] },
];

/** Editable workspace settings, saved to this browser. `holidaysOnly` (HR portal): just public holidays and Ramadan, no company settings. */
export default function SettingsPanel({ dark, onThemeChange, notify, calendar, onCalendarChange, holidaysOnly = false }: { dark: boolean; onThemeChange: (mode: string) => void; notify: (message: string) => void; calendar: HolidayCalendar; onCalendarChange: (calendar: HolidayCalendar) => void; holidaysOnly?: boolean }) {
  const [values, setValues] = useState<Record<SettingKey, string>>({ "Organization name": company.name, "Work week": "Sunday – Thursday", "Leave approval": "Manager → HR", Theme: dark ? "Dark" : "Light" });
  const [editing, setEditing] = useState<SettingKey | null>(null);
  const [draft, setDraft] = useState("");

  useEffect(() => {
    try {
      const saved = localStorage.getItem("nexus-settings");
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<Record<SettingKey, string>>;
        // The demo company was renamed to Bcore: drop the old saved default name.
        if (parsed["Organization name"] && legacyCompanyNames.includes(parsed["Organization name"])) delete parsed["Organization name"];
        setValues((current) => ({ ...current, ...parsed }));
      }
    } catch { /* use the workspace defaults */ }
  }, []);

  const beginEdit = (key: SettingKey) => { setEditing(key); setDraft(values[key]); };
  const save = () => {
    if (!editing || (editing === "Organization name" && !draft.trim())) return;
    const updated = { ...values, [editing]: draft.trim() };
    setValues(updated);
    try { localStorage.setItem("nexus-settings", JSON.stringify(updated)); } catch { /* changes remain available for this session */ }
    if (editing === "Theme") onThemeChange(draft);
    notify(`${editing} updated`);
    setEditing(null);
  };

  if (holidaysOnly) return <HolidayCalendarCard calendar={calendar} onChange={onCalendarChange} notify={notify} />;

  return <><Card className="settings-panel">
    <PanelHeader title="Workspace settings" subtitle="Update organization preferences and defaults" />
    <div className="settings-list">{definitions.map(({ key, description, options }) => <div className="setting-row" key={key}>
      <div className="setting-label"><h3>{key}</h3><p>{description}</p></div>
      <div className="setting-value">{editing === key ? options
        ? <select className="filterselect" aria-label={`Edit ${key}`} value={draft} onChange={(event) => setDraft(event.target.value)}>{options.map((option) => <option key={option}>{option}</option>)}</select>
        : <input className="filterinput" aria-label="Edit organization name" value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") save(); }} />
        : <span>{values[key]}</span>}</div>
      <div className="setting-actions">{editing === key
        ? <><button className="primary" onClick={save}>Save</button><button className="outline" onClick={() => setEditing(null)}>Cancel</button></>
        : <button className="outline" aria-label={`Edit ${key}`} onClick={() => beginEdit(key)}>Edit</button>}</div>
    </div>)}</div>
  </Card>
  <HolidayCalendarCard calendar={calendar} onChange={onCalendarChange} notify={notify} />
  </>;
}
