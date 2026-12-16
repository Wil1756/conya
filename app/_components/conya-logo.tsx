export default function ConyaLogo() {
  return (
    <>
      <span className="cb-brand-mark" aria-hidden="true">
        <svg viewBox="0 0 48 48" focusable="false">
          <rect x="1.5" y="1.5" width="45" height="45" rx="12.5" className="cb-logo-tile" />
          <path d="M32.8 15.2A12.5 12.5 0 1 0 33 32.6" className="cb-logo-c" />
          <circle cx="36.4" cy="22.4" r="3" className="cb-logo-dot" />
        </svg>
      </span>
      <span className="cb-brand-text">
        <span className="cb-brand-word">conya<span className="cb-brand-dot">.</span></span>
        <span className="cb-brand-tagline">Site records you can sign</span>
      </span>
    </>
  );
}
