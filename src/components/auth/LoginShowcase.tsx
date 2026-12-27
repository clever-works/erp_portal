import { CalendarDays, Users } from "lucide-react";

const bars = [38, 52, 46, 64, 58, 72, 66, 84];

/** Floating glass "product preview" tiles shown beside the sign-in form. Decorative only: no figures, because nothing is loaded before sign-in. */
export default function LoginShowcase() {
  return <div className="auth-showcase" aria-hidden="true">
    <div className="float-tile tile-a">
      <span className="ft-icon"><Users size={16} /></span>
      <strong>People</strong>
      <span className="ft-label">Records and documents</span>
    </div>
    <div className="float-tile tile-b">
      <span className="ft-label">Attendance</span>
      <div className="ft-ring"><svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="26" className="track" /><circle cx="32" cy="32" r="26" className="value" /></svg><b>✓</b></div>
    </div>
    <div className="float-tile tile-c">
      <span className="ft-label">Projects and reports</span>
      <div className="ft-bars">{bars.map((h, i) => <i key={i} style={{ height: `${h}%` }} />)}</div>
    </div>
    <div className="float-tile tile-d">
      <span className="ft-icon coral"><CalendarDays size={16} /></span>
      <div><strong>Leave and claims</strong><span className="ft-label">approved step by step</span></div>
    </div>
  </div>;
}
