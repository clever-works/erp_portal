"use client";

import { useState } from "react";
import { Card, PanelHeader } from "@/components/ui/Card";
import type { CompanySettings, HolidayCalendar } from "@/lib/types";
import { monthLabel } from "@/lib/finance";
import { paydayAppliesFrom, withPayday } from "@/lib/payday";
import HolidayCalendarCard from "./HolidayCalendarCard";

const WORK_WEEK = "Saturday – Thursday (Friday off)";

type SettingKey = "Organization name" | "Work week" | "Working hours" | "Payday" | "Leave approval" | "Theme";

/** Daily working hours Admin can pick, in half hours. Time worked beyond it is overtime. */
const hourChoices = Array.from({ length: 17 }, (_, i) => 4 + i / 2);
const hoursText = (hours: number) => `${hours} hours a day`;

/** Day of the month salaries are paid. In a shorter month it is the last day. */
const paydayText = (day: number) => `Day ${day} of the month`;
const paydayChoices = Array.from({ length: 31 }, (_, i) => paydayText(i + 1));

const definitions: { key: SettingKey; description: string; options?: string[]; fixed?: boolean }[] = [
  { key: "Organization name", description: "Shown on payslips, letters and profiles" },
  { key: "Work week", description: "Standard work days. Friday is the weekly day off.", fixed: true },
  { key: "Working hours", description: "Standard working hours for all employees. Time worked beyond this (check-out minus check-in) counts as overtime (OT).", options: hourChoices.map(hoursText) },
  { key: "Payday", description: "The day salaries are paid. In a shorter month it is the last day. Managers get the overtime reminder, and can approve, from two days before.", options: paydayChoices },
  { key: "Leave approval", description: "Leave goes to the person's manager, then to Admin for the final decision.", fixed: true },
  { key: "Theme", description: "Workspace appearance", options: ["System default", "Light", "Dark"] },
];

/** Workspace settings. The company name, working hours, payday and holidays are saved in the database; only the theme belongs to this browser. `holidaysOnly` (HR portal): just public holidays and Ramadan, no company settings. */
export default function SettingsPanel({ dark, onThemeChange, notify, calendar, onCalendarChange, workHours, onWorkHoursChange, company, onCompanyChange, holidaysOnly = false }: { dark: boolean; onThemeChange: (mode: string) => void; notify: (message: string) => void; calendar: HolidayCalendar; onCalendarChange: (calendar: HolidayCalendar) => void; workHours: number; onWorkHoursChange: (hours: number) => void; company: CompanySettings; onCompanyChange: (company: CompanySettings) => void; holidaysOnly?: boolean }) {
  const values: Record<SettingKey, string> = { "Organization name": company.name || "—", "Work week": WORK_WEEK, "Working hours": hoursText(workHours), Payday: paydayText(company.payday), "Leave approval": "Manager → Admin", Theme: dark ? "Dark" : "Light" };
  const [editing, setEditing] = useState<SettingKey | null>(null);
  const [draft, setDraft] = useState("");

  const beginEdit = (key: SettingKey) => { setEditing(key); setDraft(values[key]); };
  const save = () => {
    if (!editing || (editing === "Organization name" && !draft.trim())) return;
    if (editing === "Organization name") onCompanyChange({ ...company, name: draft.trim() });
    if (editing === "Theme") onThemeChange(draft);
    if (editing === "Working hours") onWorkHoursChange(parseFloat(draft));
    if (editing === "Payday") {
      const day = Number(draft.match(/\d+/)?.[0]);
      if (day !== company.payday) { onCompanyChange(withPayday(company, day)); notify(`New payday starts with ${monthLabel(paydayAppliesFrom(company))}`); }
    } else notify(`${editing} updated`);
    setEditing(null);
  };

  if (holidaysOnly) return <HolidayCalendarCard calendar={calendar} onChange={onCalendarChange} notify={notify} />;

  return <><Card className="settings-panel">
    <PanelHeader title="Workspace settings" subtitle="Update organization preferences and defaults" />
    <div className="settings-list">{definitions.map(({ key, description, options }) => <div className="setting-row" key={key}>
      <div className="setting-label"><h3>{key}</h3><p>{description}</p>{editing === key && key === "Payday" && <p>{`A new payday starts with ${monthLabel(paydayAppliesFrom(company))}. Earlier months keep theirs.`}</p>}</div>
      <div className="setting-value">{editing === key ? options
        ? <select className="filterselect" aria-label={`Edit ${key}`} value={draft} onChange={(event) => setDraft(event.target.value)}>{options.map((option) => <option key={option}>{option}</option>)}</select>
        : <input className="filterinput" aria-label="Edit organization name" value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") save(); }} />
        : <span>{values[key]}</span>}</div>
      <div className="setting-actions">{definitions.find((d) => d.key === key)?.fixed ? null : editing === key
        ? <><button className="primary" onClick={save}>Save</button><button className="outline" onClick={() => setEditing(null)}>Cancel</button></>
        : <button className="outline" aria-label={`Edit ${key}`} onClick={() => beginEdit(key)}>Edit</button>}</div>
    </div>)}</div>
  </Card>
  <HolidayCalendarCard calendar={calendar} onChange={onCalendarChange} notify={notify} />
  </>;
}
