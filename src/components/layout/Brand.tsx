/** Bcore logo mark: a "B" monogram with a small core dot, drawn on the brand gradient tile. */
export function BrandMark({ size = 20 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
    <path d="M6.5 4.5v15h7a4 4 0 0 0 0-8h-7m0 0h5.5a3.5 3.5 0 0 0 0-7H6.5" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx="19" cy="5" r="1.9" fill="currentColor" opacity=".75" />
  </svg>;
}

/** Bcore logo mark and wordmark. */
export default function Brand({ className = "" }: { className?: string }) {
  return <div className={`brand${className ? ` ${className}` : ""}`} aria-label="Bcore">
    <div className="brandmark"><BrandMark /></div>
    <div className="brandname">Bcore<small>ERP Workspace</small></div>
  </div>;
}
