import Link from "next/link";
import ConyaLogo from "./conya-logo";

export default function SiteFooter() {
  return (
    <footer className="cb-footer">
      <div className="cb-footer-inner">
        <div className="cb-footer-brand">
          <Link className="cb-brand" href="/" aria-label="Conya Project Hub">
            <ConyaLogo />
          </Link>
          <p className="cb-footer-promise">Site evidence in. Paperwork you can sign out.</p>
          <p className="cb-footer-note">
            Free, local-first site records for civil and construction teams in Uganda and East Africa.
          </p>
        </div>
      </div>
      <div className="cb-footer-bottom">
        <span>© 2026 Conya</span>
        <nav className="cb-footer-links" aria-label="Footer">
          <Link href="/photo-report">Photo Report</Link>
          <Link href="/checklist">Civil Checklist</Link>
          <Link href="/rfi-drafter">RFI &amp; Variation</Link>
          <Link href="/">Project Hub</Link>
          <a href="https://conya.vercel.app/" target="_blank" rel="noreferrer">Live app</a>
          <a href="https://github.com/Wil1756/conya" target="_blank" rel="noreferrer">GitHub</a>
        </nav>
        <span>Draft work records · not a substitute for professional review</span>
      </div>
    </footer>
  );
}
