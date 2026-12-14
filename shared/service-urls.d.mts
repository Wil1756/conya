export type ConyaService = "hub" | "photo-report" | "rfi-drafter" | "checklist";

/** Public base URL of a service, without a trailing slash. */
export function serviceBaseUrl(name: ConyaService): string;

/** Origin used for `postMessage` target and event origin checks. */
export function serviceOrigin(name: ConyaService): string;

/** Path prefix the current page is served under, or "" at the root. */
export function appBasePath(name: ConyaService): string;
