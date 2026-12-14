// Base URLs for the Conya services.
//
// One Vercel project deploys all four apps (see the root `vercel.json`). Each
// tool is served under its own path prefix on the shared domain, and the Hub
// owns `/`. Locally each app keeps its own port, so links do not change for
// `npm run dev`.
//
// Set NEXT_PUBLIC_PROJECT_HUB_URL, NEXT_PUBLIC_PHOTO_REPORT_URL,
// NEXT_PUBLIC_RFI_DRAFTER_URL, or NEXT_PUBLIC_CHECKLIST_URL to override a base
// URL, for example when a tool is deployed to a different host.

const CONFIGURED_BASE_URLS = {
  hub: process.env.NEXT_PUBLIC_PROJECT_HUB_URL,
  "photo-report": process.env.NEXT_PUBLIC_PHOTO_REPORT_URL,
  "rfi-drafter": process.env.NEXT_PUBLIC_RFI_DRAFTER_URL,
  checklist: process.env.NEXT_PUBLIC_CHECKLIST_URL,
};

const DEV_PORTS = {
  hub: 3003,
  "photo-report": 3000,
  "rfi-drafter": 3001,
  checklist: 3002,
};

const PUBLIC_PATHS = {
  hub: "",
  "photo-report": "/photo-report",
  "rfi-drafter": "/rfi-drafter",
  checklist: "/checklist",
};

function isLocalHost() {
  if (typeof window === "undefined") return false;
  const host = window.location.hostname;
  return host === "localhost" || host === "127.0.0.1" || host === "::1" || host === "[::1]";
}

function currentOrigin() {
  return typeof window === "undefined" ? "" : window.location.origin;
}

/** Public base URL of a service, without a trailing slash. */
export function serviceBaseUrl(name) {
  const configured = CONFIGURED_BASE_URLS[name];
  if (configured) return new URL(configured, `${currentOrigin()}/`).toString().replace(/\/$/, "");
  if (isLocalHost()) return `http://localhost:${DEV_PORTS[name]}`;
  return `${currentOrigin()}${PUBLIC_PATHS[name] ?? ""}`;
}

/** Origin used for `postMessage` target and event origin checks. */
export function serviceOrigin(name) {
  const base = serviceBaseUrl(name);
  return base ? new URL(base).origin : "";
}

/**
 * Path prefix the current page is served under, or "" when it is served at the
 * root. Read from the address bar so it stays correct behind the Vercel rewrite
 * and in local development.
 */
export function appBasePath(name) {
  const path = PUBLIC_PATHS[name];
  if (!path || typeof window === "undefined") return "";
  const current = window.location.pathname;
  return current === path || current.startsWith(`${path}/`) ? path : "";
}
