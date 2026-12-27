import { Card, PanelHeader } from "@/components/ui/Card";

type Segment = { label: string; value: number; tone: "present" | "remote" | "late" | "absent" | "leave" | "waiting" };

/** Ring gauge of today's attendance (On site, Off site, Late, Absent, On leave, Not in yet) with a small legend. The ring shows who is working. */
export default function AttendanceRing({ total, segments, dayOff, onOpen, className = "" }: { total: number; segments: Segment[]; /** Why nobody is expected today, e.g. a public holiday. */ dayOff?: string; onOpen?: () => void; className?: string }) {
  const present = segments.filter((segment) => !["leave", "absent", "waiting"].includes(segment.tone)).reduce((sum, segment) => sum + segment.value, 0);
  const pct = total ? Math.round((present / total) * 100) : 0;
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  return <Card className={`ring-tile ${className}`}>
    <PanelHeader title="Today's attendance" subtitle={dayOff ?? `${total} people scheduled`} action={onOpen && <button className="linkbtn" onClick={onOpen}>Open</button>} />
    <div className="ring-body">
      <div className="att-ring" role="img" aria-label={`${pct}% of the team is working today`}>
        <svg viewBox="0 0 128 128" aria-hidden="true">
          <circle className="ring-track" cx="64" cy="64" r={radius} />
          <circle className="ring-value" cx="64" cy="64" r={radius} strokeDasharray={circumference} strokeDashoffset={circumference * (1 - pct / 100)} />
        </svg>
        <div className="ring-label"><strong>{pct}%</strong><span>working</span></div>
      </div>
      <ul className="ring-legend">{segments.map((segment) => <li key={segment.label}><i className={segment.tone} style={segment.tone === "waiting" ? { background: "var(--line)" } : undefined} /><span>{segment.label}</span><b>{segment.value}</b></li>)}</ul>
    </div>
  </Card>;
}
