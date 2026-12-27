import { toneByStatus } from "@/lib/data";

/** Statuses shown with a shorter name than the one the code uses (R, 2026-12-27). */
const shownAs: Record<string, string> = { "With manager": "Manager" };

/** Status tag; the colour is picked from the status text (Active, Pending, Rejected…). */
export default function Badge({ value }: { value: string }) {
  return <span className={`badge ${toneByStatus[value] ?? "neutral"}`}>{shownAs[value] ?? value}</span>;
}
