import type { WfhRequest } from "./types";
import { isWorkday } from "./attendance";
import { localDateKey } from "./utils";

const toDate = (key: string) => new Date(`${key}T00:00:00`);

/** Workdays (Sat–Thu, not a public holiday) between two yyyy-mm-dd dates, inclusive. Leave and WFH day counts use this. */
export function workdaysIn(start: string, end: string): string[] {
  const days: string[] = [];
  for (let d = toDate(start); d <= toDate(end); d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) if (isWorkday(d)) days.push(localDateKey(d));
  return days;
}

/** "Nov 26, 2026" or "Nov 26 – 27, 2026" or "Nov 30 – Dec 2, 2026". */
export function formatRange(start: string, end: string) {
  const a = toDate(start); const b = toDate(end);
  const md = (d: Date) => d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  if (start === end) return `${md(a)}, ${a.getFullYear()}`;
  if (a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear()) return `${md(a)} – ${b.getDate()}, ${b.getFullYear()}`;
  return `${md(a)} – ${md(b)}, ${b.getFullYear()}`;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const key = (y: string, m: string, d: string) => `${y}-${String(MONTHS.indexOf(m) + 1).padStart(2, "0")}-${d.padStart(2, "0")}`;

/** Reverse of formatRange, for requests saved before start/end were stored: "Nov 30 – Dec 2, 2026" → ["2026-11-30", "2026-12-02"]. */
export function parseRange(text: string): [string, string] | null {
  const m = text.match(/^([A-Z][a-z]{2}) (\d{1,2})(?: – (?:([A-Z][a-z]{2}) )?(\d{1,2}))?, (\d{4})$/);
  if (!m) return null;
  const [, m1, d1, m2, d2, y] = m;
  const start = key(y, m1, d1); const end = d2 ? key(y, m2 ?? m1, d2) : start;
  // A range that crosses New Year ("Dec 30 – Jan 2, 2027") starts in the previous year.
  return [start > end ? key(String(Number(y) - 1), m1, d1) : start, end];
}

/** Approved WFH days per employee, used to mark those days as Remote in attendance. */
export function remoteOverrides(requests: WfhRequest[]): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const r of requests) if (r.status === "Approved") out[r.employeeId] = [...(out[r.employeeId] ?? []), ...workdaysIn(r.start, r.end)];
  return out;
}
