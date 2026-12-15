import Link from "next/link";

export default function SiteFooter() {
  return (
    <footer className="cb-footer">
      <div className="cb-footer-inner">
        <div className="cb-footer-brand">
          <Link className="cb-brand" href="/" aria-label="Conya Project Hub">
            <span className="cb-brand-mark" aria-hidden="true">C</span>
            <span>conya<span className="cb-brand-dot">.</span></span>
          </Link>
          <p className="cb-footer-promise">Site evidence in. Paperwork you can sign out.</p>
          <p className="cb-footer-note">
            Free, local-first site records for civil and construction teams in Uganda and East Africa.
          </p>
        </div>
        <nav className="cb-footer-col" aria-label="Workflow">
          <strong>Workflow</strong>
          <Link href="/photo-report">Photo Report</Link>
          <Link href="/checklist">Civil Checklist</Link>
          <Link href="/rfi-drafter">RFI &amp; Variation</Link>
          <Link href="/">Project Hub</Link>
        </nav>
        <div className="cb-footer-col">
          <strong>Trust</strong>
          <span>No account required</span>
          <span>Data stays in your browser</span>
          <span>Draft records only</span>
          <span>Qualified review required</span>
        </div>
        <div className="cb-footer-col">
          <strong>Project</strong>
          <a href="https://conya.vercel.app/" target="_blank" rel="noreferrer">Live app ↗</a>
          <a href="https://github.com/Wil1756/conya" target="_blank" rel="noreferrer">GitHub ↗</a>
          <Link href="/#create-project">Start a project</Link>
          <a href="https://github.com/Wil1756/conya/blob/main/docs/product-direction.md" target="_blank" rel="noreferrer">Product direction ↗</a>
        </div>
      </div>
      <div className="cb-footer-bottom">
        <span>© 2026 Conya</span>
        <span>Built for Uganda and East Africa</span>
        <span>Draft work records · not a substitute for professional review</span>
      </div>
    </footer>
  );
}
