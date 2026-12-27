/* eslint-disable @next/next/no-img-element -- small static logo files from /public/brand */

/** Bcore logo mark: the gold-and-blue diamond from the Bcore logo. */
export function BrandMark({ size = 20 }: { size?: number }) {
  return <img className="brandmark-img" src="/brand/bcore-mark.png" width={size} height={size} alt="" aria-hidden="true" draggable={false} />;
}

/** Clever Works, the studio that makes the portal: its logo badge and name, opening its site in a new tab. To change the logo, replace public/brand/clever-works-icon.png. */
export function CleverWorks({ className = "" }: { className?: string }) {
  return <a className={`cw-brand${className ? ` ${className}` : ""}`} href="https://clever-works.netlify.app/" target="_blank" rel="noopener noreferrer" aria-label="Clever Works" data-no-translate>
    <img src="/brand/clever-works-icon.png" width={30} height={30} alt="" draggable={false} /><span>Clever Works</span>
  </a>;
}

/**
 * Bcore brand.
 * - default: logo mark plus the BCORE wordmark (used in the sidebar, where it folds down to the mark).
 * - variant="logo": the full horizontal Bcore logo image (used on the sign-in page).
 */
export default function Brand({ className = "", variant = "mark" }: { className?: string; variant?: "mark" | "logo" }) {
  if (variant === "logo") return <div className={`brand brand-logo${className ? ` ${className}` : ""}`} data-no-translate>
    <img src="/brand/bcore-logo.png" alt="Bcore" width={637} height={167} draggable={false} />
  </div>;
  return <div className={`brand${className ? ` ${className}` : ""}`} aria-label="Bcore">
    <div className="brandmark"><BrandMark size={34} /></div>
    <div className="brandname"><span className="brandword" data-no-translate><b>B</b>CORE</span></div>
  </div>;
}
