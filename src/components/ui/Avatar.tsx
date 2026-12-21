import { tint } from "@/lib/utils";

/** Round initials avatar in the brand colour, or the person's photo when there is one. */
export function Avatar({ initials, large = false, photo }: { initials: string; large?: boolean; photo?: string }) {
  return <div className={`avatar${large ? " profile-large" : ""}${photo ? " has-photo" : ""}`} aria-hidden="true">
    {/* eslint-disable-next-line @next/next/no-img-element -- a private photo held in memory, not a public file */}
    {photo ? <img src={photo} alt="" /> : initials}
  </div>;
}

/** Smaller avatar with a per-person tint, used in lists and tables. */
export function MiniAvatar({ initials, color }: { initials: string; color: string }) {
  return <div className="miniavatar" aria-hidden="true" style={{ background: tint(color) }}>{initials}</div>;
}
