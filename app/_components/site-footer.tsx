import Link from "next/link";
import ConyaLogo from "./conya-logo";

export default function SiteFooter() {
  return (
    <footer className="cb-footer">
      <div className="cb-footer-inner">
        <div className="cb-footer-brand">
          <Link className="cb-brand" href="/" aria-label="Conya home">
            <ConyaLogo />
          </Link>
          <p className="cb-footer-promise">Site evidence in. Paperwork you can sign out.</p>
          <p className="cb-footer-note">
            Free, local-first site records for civil and construction teams in Uganda and East Africa.
          </p>
        </div>
        <div className="cb-footer-col">
          <strong>Conya</strong>
          <Link href="/#create-project">Start a project</Link>
          <span>Official social accounts are on the way.</span>
        </div>
      </div>

      <div className="cb-footer-review">
        <div className="cb-footer-review-inner">
          <div>
            <strong>Conya prepares work records only.</strong>
            <p>
              It does not provide or arrange construction services. A qualified project professional must review
              every record before you rely on it.
            </p>
          </div>
          <details className="cb-footer-why">
            <summary>Why this notice is here</summary>
            <p>
              Most software does not produce records that guide site decisions. Conya does. This notice makes the
              limit clear: the draft helps you record and check the work, while a qualified person remains
              responsible for the decision.
            </p>
          </details>
        </div>
      </div>

      <div className="cb-footer-bottom">
        <span>© 2026 Conya</span>
      </div>
    </footer>
  );
}
