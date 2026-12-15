// Paths for the Conya workflow.
//
// All four tools are routes in one Next.js app, so they share one origin and
// one deployment. The Hub owns `/`; the tools live under their own path.

const TOOL_PATHS = {
  hub: "/",
  "photo-report": "/photo-report",
  "rfi-drafter": "/rfi-drafter",
  checklist: "/checklist",
};

function currentOrigin() {
  return typeof window === "undefined" ? "" : window.location.origin;
}

/** Full URL of a tool route, without a trailing slash. */
export function serviceBaseUrl(name) {
  const path = TOOL_PATHS[name] ?? "/";
  return `${currentOrigin()}${path}`.replace(/\/$/, "") || "/";
}

/** Origin used for `postMessage` target and event origin checks. */
export function serviceOrigin() {
  return currentOrigin();
}

/** Route prefix for API calls, or "" at the root. */
export function appBasePath(name) {
  const path = TOOL_PATHS[name] ?? "/";
  return path === "/" ? "" : path;
}
