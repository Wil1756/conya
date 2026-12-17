"use client";

import Link from "next/link";
import { ChangeEvent, DragEvent, FormEvent, useEffect, useMemo, useRef, useState } from "react";
import ConyaLogo from "../../_components/conya-logo";
import HeaderMenu from "../../_components/header-menu";
import ShareStrip from "../../_components/share-strip";
import DateField from "../../_components/date-field";
import { buildPhotoReportShareText } from "../../../shared/record-sharing.mjs";
import { appBasePath, serviceBaseUrl, serviceOrigin } from "../../../shared/service-urls.mjs";
import SiteFooter from "../../_components/site-footer";

type Severity = "low" | "medium" | "high" | "unassessed";
type Defect = { description: string; severity: Severity; photoRefs: string[] };
type ReviewState = "draft" | "in-review" | "reviewed";
type SignOffDecision = "approved" | "approved-with-comments" | "returned";
type SignOff = {
  reviewerName: string;
  reviewerRole: string;
  decision: SignOffDecision;
  comment: string;
  reviewedOn: string;
};
type Review = { state: ReviewState; signOff: SignOff | null };
type DailyReport = {
  schemaVersion: 2;
  date: string;
  location: string;
  weather: string;
  preparedBy: string;
  activities: string[];
  defects: Defect[];
  referencedPhotos: string[];
  recommendations: string[];
  review: Review;
};
type Photo = { id: string; file: File; preview: string };
type ProviderId = "gemini" | "openrouter" | "ollama";
type ProviderInfo = { id: ProviderId; label: string; model: string };
type ReportMode = "local" | ProviderId;

const SCHEMA_VERSION = 2 as const;
const MAX_PHOTOS = 8;
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const MAX_TOTAL_BYTES = 12 * 1024 * 1024;
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const severityLabels: Record<Severity, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
  unassessed: "Unassessed",
};
const reviewLabels: Record<ReviewState, string> = {
  draft: "Draft",
  "in-review": "In review",
  reviewed: "Reviewed",
};
const reviewHints: Record<ReviewState, string> = {
  draft: "Not reviewed yet. Check every detail, then mark the report ready for review.",
  "in-review": "Waiting for reviewer sign-off. Add the reviewer details below.",
  reviewed: "Sign-off recorded. A person checked this report; this does not confirm the work is complete.",
};
const decisionLabels: Record<SignOffDecision, string> = {
  approved: "Approved",
  "approved-with-comments": "Approved with comments",
  returned: "Returned for changes",
};
const emptySignOff: SignOff = {
  reviewerName: "",
  reviewerRole: "",
  decision: "approved",
  comment: "",
  reviewedOn: "",
};

function localDate() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function cleanLines(value: string) {
  return value.split("\n").map((line) => line.trim()).filter(Boolean);
}

function reportRef(report: DailyReport) {
  const compact = (report.date || "draft").replace(/[^0-9a-zA-Z]/g, "").toUpperCase();
  return `DSR-${compact || "DRAFT"}`;
}

function makeLocalReport(input: { date: string; location: string; weather: string; preparedBy: string; notes: string; photoNames: string[] }): DailyReport {
  const defectPattern = /\b(defect|crack(?:ed|ing)?|leak(?:ing)?|damage(?:d)?|exposed|corrosion|misalign(?:ed|ment)?|settlement|void|spall(?:ing)?|honeycomb|blocked|failure|failed|missing|loose|erosion|washout)\b/i;
  const severityPattern: Array<[Severity, RegExp]> = [
    ["high", /\b(critical|urgent|unsafe|dangerous|immediate|high severity)\b/i],
    ["medium", /\b(moderate|medium severity)\b/i],
    ["low", /\b(minor|low severity)\b/i],
  ];
  const activities: string[] = [];
  const defects: Defect[] = [];

  for (const line of cleanLines(input.notes)) {
    if (defectPattern.test(line)) {
      const severity = severityPattern.find(([, pattern]) => pattern.test(line))?.[0] ?? "unassessed";
      defects.push({ description: line, severity, photoRefs: [] });
    } else {
      activities.push(line);
    }
  }

  return {
    schemaVersion: SCHEMA_VERSION,
    date: input.date,
    location: input.location,
    weather: input.weather,
    preparedBy: input.preparedBy,
    activities,
    defects,
    referencedPhotos: input.photoNames,
    recommendations: defects.length
      ? ["Review each flagged item and confirm severity and required follow-up before distribution."]
      : [],
    review: { state: "draft", signOff: null },
  };
}

function downloadMarkdown(report: DailyReport) {
  const signOff = report.review.signOff;
  const lines = [
    "# Daily Site Report",
    "",
    `- **Report ref:** ${reportRef(report)}`,
    `- **Review state:** ${reviewLabels[report.review.state]}`,
    `- **Date:** ${report.date || "Not provided"}`,
    `- **Location:** ${report.location || "Not provided"}`,
    `- **Weather:** ${report.weather || "Not provided"}`,
    `- **Prepared by:** ${report.preparedBy || "Not provided"}`,
    "",
    "## Activities",
    ...(report.activities.length ? report.activities.map((item) => `- ${item}`) : ["- None recorded"]),
    "",
    "## Defects",
    ...(report.defects.length
      ? report.defects.map((item) => `- **${severityLabels[item.severity]}:** ${item.description}${item.photoRefs.length ? ` (Photos: ${item.photoRefs.join(", ")})` : ""}`)
      : ["- No defects recorded in the supplied notes"]),
    "",
    "## Referenced photos",
    ...(report.referencedPhotos.length ? report.referencedPhotos.map((name) => `- ${name}`) : ["- None"]),
    "",
    "## Recommendations",
    ...(report.recommendations.length ? report.recommendations.map((item) => `- ${item}`) : ["- None recorded"]),
    "",
    "## Reviewer sign-off",
    ...(signOff
      ? [
          `- **Reviewer:** ${signOff.reviewerName} (${signOff.reviewerRole})`,
          `- **Decision:** ${decisionLabels[signOff.decision]}`,
          `- **Review date:** ${signOff.reviewedOn || "Not provided"}`,
          `- **Comment:** ${signOff.comment || "None"}`,
        ]
      : ["- Not signed off."]),
    "",
    `> Review state: ${reviewLabels[report.review.state]}. A qualified site professional must review this work record before use.`,
    "",
  ];
  const blob = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `conya-daily-report-${report.date || "draft"}.md`;
  link.click();
  URL.revokeObjectURL(url);
}

function makeId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
}

function fileAsBase64(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error(`Could not read ${file.name}.`));
    reader.onload = () => {
      const result = reader.result;
      if (typeof result !== "string") {
        reject(new Error(`Could not read ${file.name}.`));
        return;
      }
      resolve(result.slice(result.indexOf(",") + 1));
    };
    reader.readAsDataURL(file);
  });
}

function PrintSheet({ report, projectName }: { report: DailyReport; projectName: string }) {
  const signOff = report.review.signOff;
  return (
    <article className="print-sheet" aria-hidden="true">
      <div className="print-band" />
      <header className="print-letterhead">
        <div className="print-brand">
          <ConyaLogo />
        </div>
        <div className="print-doc-meta"><span>Daily site report</span><strong>{reportRef(report)}</strong></div>
      </header>

      <div className="print-title-row">
        <h1>Daily Site Report</h1>
        <span className={`print-status print-status-${report.review.state}`}>{reviewLabels[report.review.state]}</span>
      </div>

      <dl className="print-meta">
        <div><dt>Date of work</dt><dd>{report.date || "Not provided"}</dd></div>
        <div><dt>Work area / location</dt><dd>{report.location || "Not provided"}</dd></div>
        <div><dt>Weather</dt><dd>{report.weather || "Not provided"}</dd></div>
        <div><dt>Prepared by</dt><dd>{report.preparedBy || "Not provided"}</dd></div>
        {projectName && <div className="print-meta-wide"><dt>Project</dt><dd>{projectName}</dd></div>}
      </dl>

      <section className="print-section">
        <h2>Activities</h2>
        {report.activities.length
          ? <ul>{report.activities.map((item, index) => <li key={index}>{item}</li>)}</ul>
          : <p className="print-empty">None recorded.</p>}
      </section>

      <section className="print-section">
        <h2>Defects</h2>
        {report.defects.length ? (
          <table className="print-table">
            <thead><tr><th>#</th><th>Severity</th><th>Description</th><th>Photos</th></tr></thead>
            <tbody>
              {report.defects.map((defect, index) => (
                <tr key={index}>
                  <td>{String(index + 1).padStart(2, "0")}</td>
                  <td><span className={`print-severity print-severity-${defect.severity}`}>{severityLabels[defect.severity]}</span></td>
                  <td>{defect.description || "—"}</td>
                  <td>{defect.photoRefs.length ? defect.photoRefs.join(", ") : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <p className="print-empty">No defects recorded.</p>}
      </section>

      <section className="print-section">
        <h2>Referenced photos</h2>
        {report.referencedPhotos.length
          ? <ul className="print-photos">{report.referencedPhotos.map((name) => <li key={name}>{name}</li>)}</ul>
          : <p className="print-empty">None.</p>}
      </section>

      <section className="print-section">
        <h2>Recommendations</h2>
        {report.recommendations.length
          ? <ul>{report.recommendations.map((item, index) => <li key={index}>{item}</li>)}</ul>
          : <p className="print-empty">None recorded.</p>}
      </section>

      <section className="print-section print-signoff">
        <h2>Reviewer sign-off</h2>
        {signOff ? (
          <div className="print-signoff-grid">
            <div><span>Reviewer</span><strong>{signOff.reviewerName}</strong></div>
            <div><span>Role</span><strong>{signOff.reviewerRole}</strong></div>
            <div><span>Decision</span><strong>{decisionLabels[signOff.decision]}</strong></div>
            <div><span>Review date</span><strong>{signOff.reviewedOn}</strong></div>
            {signOff.comment && <div className="print-wide"><span>Comment</span><strong>{signOff.comment}</strong></div>}
          </div>
        ) : (
          <div className="print-signoff-grid">
            <div><span>Reviewer</span><strong className="print-line" /></div>
            <div><span>Role</span><strong className="print-line" /></div>
            <div><span>Review date</span><strong className="print-line" /></div>
            <div><span>Status</span><strong>Not signed off — {reviewLabels[report.review.state]}</strong></div>
          </div>
        )}
        <div className="print-signature"><span>Signature</span><i /></div>
      </section>

      <footer className="print-foot">
        <span>Prepared with Conya · {reportRef(report)} · {reviewLabels[report.review.state]}</span>
        <span>Conya prepares draft work records only. A qualified site professional must review this report before use.</span>
      </footer>
    </article>
  );
}

export default function Home() {
  const inputRef = useRef<HTMLInputElement>(null);
  const photoUrls = useRef(new Set<string>());
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [notes, setNotes] = useState("");
  const [date, setDate] = useState("");
  const [location, setLocation] = useState("");
  const [weather, setWeather] = useState("");
  const [preparedBy, setPreparedBy] = useState("");
  const [providers, setProviders] = useState<ProviderInfo[]>([]);
  const [selectedProvider, setSelectedProvider] = useState<string>("");
  const [useAi, setUseAi] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [mode, setMode] = useState<ReportMode | null>(null);
  const [report, setReport] = useState<DailyReport | null>(null);
  const [signOff, setSignOff] = useState<SignOff>(emptySignOff);
  const [signOffError, setSignOffError] = useState("");
  const [reviewNotice, setReviewNotice] = useState("");
  const [projectName, setProjectName] = useState("");
  const [projectId, setProjectId] = useState("");
  const [saveStatus, setSaveStatus] = useState("");
  const [hubHref, setHubHref] = useState("");
  const [appOrigin, setAppOrigin] = useState("");

  useEffect(() => {
    const activeUrls = photoUrls.current;
    const params = new URLSearchParams(window.location.search);
    setProjectName(params.get("project") ?? "");
    setProjectId(params.get("projectId") ?? "");
    setDate(localDate());
    setHubHref(serviceBaseUrl("hub"));
    setAppOrigin(serviceOrigin("hub"));
    fetch(`${appBasePath("photo-report")}/api/generate`)
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not check the optional model configuration.");
        const data = (await response.json()) as { providers?: ProviderInfo[]; defaultProvider?: ProviderId | null };
        const available = Array.isArray(data.providers) ? data.providers : [];
        setProviders(available);
        setSelectedProvider(data.defaultProvider ?? available[0]?.id ?? "");
      })
      .catch(() => setProviders([]));
    function receiveHubAck(event: MessageEvent) {
      if (event.origin !== serviceOrigin("hub")) return;
      if (event.data?.channel !== "conya-project-hub" || event.data?.version !== 1) return;
      if (event.data.type === "project-record-saved") setSaveStatus("Saved to Project Hub.");
      if (event.data.type === "project-record-save-rejected") setSaveStatus(event.data.error || "The Project Hub rejected the save.");
    }
    window.addEventListener("message", receiveHubAck);
    return () => {
      activeUrls.forEach((url) => URL.revokeObjectURL(url));
      window.removeEventListener("message", receiveHubAck);
    };
  }, []);

  // Print on white paper even when the screen is in dark mode. Restore the screen theme after printing.
  useEffect(() => {
    let previousTheme: string | null = null;
    function beforePrint() {
      previousTheme = document.documentElement.getAttribute("data-theme");
      document.documentElement.setAttribute("data-theme", "light");
    }
    function afterPrint() {
      if (previousTheme === null) document.documentElement.removeAttribute("data-theme");
      else document.documentElement.setAttribute("data-theme", previousTheme);
    }
    window.addEventListener("beforeprint", beforePrint);
    window.addEventListener("afterprint", afterPrint);
    return () => {
      window.removeEventListener("beforeprint", beforePrint);
      window.removeEventListener("afterprint", afterPrint);
    };
  }, []);

  const photoNames = useMemo(() => photos.map((photo) => photo.file.name), [photos]);
  const selectedProviderInfo = providers.find((item) => item.id === selectedProvider) ?? providers[0] ?? null;
  const shareText = useMemo(() => report
    ? buildPhotoReportShareText(report, { projectName: projectName || undefined, appUrl: appOrigin || undefined })
    : "", [report, projectName, appOrigin]);

  function addPhotos(files: FileList | File[]) {
    setError("");
    const incoming = Array.from(files);
    if (!incoming.length) return;
    const existingBytes = photos.reduce((sum, photo) => sum + photo.file.size, 0);
    const accepted: Photo[] = [];
    let totalBytes = existingBytes;
    for (const file of incoming) {
      if (!ALLOWED_TYPES.includes(file.type)) {
        setError(`${file.name} is not a supported image. Use JPEG, PNG, or WebP.`);
        continue;
      }
      if (file.size > MAX_PHOTO_BYTES) {
        setError(`${file.name} is larger than 5 MB.`);
        continue;
      }
      if (photos.length + accepted.length >= MAX_PHOTOS) {
        setError(`You can add up to ${MAX_PHOTOS} photos.`);
        break;
      }
      if (totalBytes + file.size > MAX_TOTAL_BYTES) {
        setError("Selected photos must total 12 MB or less.");
        break;
      }
      totalBytes += file.size;
      const preview = URL.createObjectURL(file);
      photoUrls.current.add(preview);
      accepted.push({ id: makeId(), file, preview });
    }
    if (accepted.length) setPhotos((current) => [...current, ...accepted]);
  }

  function removePhoto(id: string) {
    const removed = photos.find((photo) => photo.id === id);
    if (removed) {
      URL.revokeObjectURL(removed.preview);
      photoUrls.current.delete(removed.preview);
    }
    setPhotos((current) => current.filter((photo) => photo.id !== id));
  }

  function saveToProjectHub() {
    if (!report) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("hubOrigin") !== serviceOrigin("hub") || !projectId || !window.opener) {
      setSaveStatus("Open this workflow from the Project Hub to enable direct saving.");
      return;
    }
    const defectSummary = report.defects.length
      ? report.defects.map((defect) => `${severityLabels[defect.severity]}: ${defect.description}`).join("\n")
      : "No defects recorded.";
    const signOffLine = report.review.signOff
      ? `Reviewer: ${report.review.signOff.reviewerName} (${report.review.signOff.reviewerRole}) — ${decisionLabels[report.review.signOff.decision]} on ${report.review.signOff.reviewedOn}`
      : "Not signed off.";
    const summary = [
      `Report ref: ${reportRef(report)}`,
      `Review state: ${reviewLabels[report.review.state]}`,
      `Date: ${report.date || "Not provided"}`,
      `Location: ${report.location || "Not provided"}`,
      `Weather: ${report.weather || "Not provided"}`,
      `Prepared by: ${report.preparedBy || "Not provided"}`,
      `Activities:\n${report.activities.length ? report.activities.join("\n") : "None recorded"}`,
      `Defects:\n${defectSummary}`,
      `Recommendations:\n${report.recommendations.length ? report.recommendations.join("\n") : "None recorded"}`,
      `Review sign-off:\n${signOffLine}`,
    ].join("\n\n");
    window.opener.postMessage({
      channel: "conya-project-hub",
      version: 1,
      type: "project-record-save",
      projectId,
      record: {
        type: "daily-log",
        title: `Daily report — ${report.date || "draft"} (${reviewLabels[report.review.state]})`,
        summary,
        open: report.defects.length > 0 && report.review.state !== "reviewed",
      },
    }, serviceOrigin("hub"));
    setSaveStatus("Save request sent to the Project Hub.");
  }

  function onFileChange(event: ChangeEvent<HTMLInputElement>) {
    if (event.target.files) addPhotos(event.target.files);
    event.target.value = "";
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    addPhotos(event.dataTransfer.files);
  }

  function updateReport<K extends keyof DailyReport>(key: K, value: DailyReport[K]) {
    if (!report) return;
    if (report.review.state === "reviewed") {
      setReport({
        ...report,
        [key]: value,
        review: { state: "in-review", signOff: null },
      });
      setReviewNotice("Editing reopened the signed report for review. Record sign-off again after the changes.");
      setSignOffError("");
      return;
    }
    setReport({ ...report, [key]: value });
  }

  function startReview() {
    if (!report) return;
    setReport({ ...report, review: { state: "in-review", signOff: null } });
    setReviewNotice("");
    setSignOffError("");
  }

  function reopenSigned() {
    if (!report || !report.review.signOff) return;
    setSignOff(report.review.signOff);
    setReport({ ...report, review: { state: "in-review", signOff: null } });
    setReviewNotice("Signed report reopened for review. Record sign-off again when the changes are checked.");
    setSignOffError("");
  }

  function recordSignOff() {
    if (!report) return;
    const clean: SignOff = {
      reviewerName: signOff.reviewerName.trim(),
      reviewerRole: signOff.reviewerRole.trim(),
      decision: signOff.decision,
      comment: signOff.comment.trim(),
      reviewedOn: signOff.reviewedOn.trim(),
    };
    if (!clean.reviewerName || !clean.reviewerRole || !clean.reviewedOn) {
      setSignOffError("Add the reviewer name, role and review date before you record sign-off.");
      return;
    }
    if (clean.decision === "returned" && !clean.comment) {
      setSignOffError("Add a short comment so the team knows what to change.");
      return;
    }
    const returned = clean.decision === "returned";
    setReport({ ...report, review: { state: returned ? "draft" : "reviewed", signOff: clean } });
    setSignOffError("");
    setReviewNotice(
      returned
        ? "Reviewer returned the report for changes. Edit it, then mark it ready for review again."
        : "Sign-off recorded. A reviewer checked this report; this does not confirm the work is complete.",
    );
    setSaveStatus("");
  }

  function updateSignOff<K extends keyof SignOff>(key: K, value: SignOff[K]) {
    setSignOff((current) => ({ ...current, [key]: value }));
    setSignOffError("");
  }

  async function generateReport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!notes.trim() && !photos.length) {
      setError("Add at least one site note or photo to create a report.");
      return;
    }
    if (useAi && !selectedProviderInfo) {
      setError("No AI provider is configured on this server. Use local demo mode.");
      return;
    }
    setBusy(true);
    try {
      if (!useAi) {
        setReport(makeLocalReport({ date, location, weather, preparedBy, notes, photoNames }));
        setMode("local");
        setSignOff(emptySignOff);
        setSignOffError("");
        setReviewNotice("");
        setSaveStatus("");
        return;
      }
      const requestPhotos = await Promise.all(photos.map(async ({ file }) => ({
        name: file.name,
        mimeType: file.type,
        base64: await fileAsBase64(file),
      })));
      const response = await fetch(`${appBasePath("photo-report")}/api/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date,
          location,
          weather,
          preparedBy,
          notes,
          photos: requestPhotos,
          provider: selectedProviderInfo?.id,
        }),
      });
      const data = (await response.json()) as {
        report?: DailyReport;
        meta?: { provider: ProviderId; model: string };
        error?: string;
      };
      if (!response.ok || !data.report || !data.meta) throw new Error(data.error || "The report could not be generated.");
      setReport(data.report);
      setMode(data.meta.provider);
      setSignOff(emptySignOff);
      setSignOffError("");
      setReviewNotice("");
      setSaveStatus("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The report could not be generated. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <main className={`app-shell${report ? " has-print" : ""}`}>
        <header className="cb-bar">
          <div className="cb-bar-inner">
            <Link className="cb-brand" href="/" aria-label="Conya home">
              <ConyaLogo />
            </Link>
            <nav className="cb-nav" aria-label="Location">
              <a className="cb-crumb" href={hubHref}>Project Hub</a>
              <span className="cb-crumb-sep" aria-hidden="true">/</span>
              <span className="cb-crumb-current">Photo Report</span>
            </nav>
            <div className="cb-bar-actions">
              <span className="cb-step-pill"><b>Step 1 of 3</b> Capture</span>
              <HeaderMenu />
              <a className="cb-hub-link" href={hubHref}>Project Hub</a>
            </div>
          </div>
        </header>

        {projectName && (
          <div className="project-context" role="status">
            Project context: {projectName}
          </div>
        )}

        <section className="intro">
          <div className="eyebrow"><span className="eyebrow-line" /> DAILY SITE REPORT</div>
          <h1>From the field.<br /><span>Ready for the record.</span></h1>
          <p>Turn site photos and notes into a clear daily report that you can check, edit, and keep with the project.</p>
          <div className="intro-meta"><span>01 — ADD NOTES</span><i /> <span>02 — REVIEW AND SIGN OFF</span><i /> <span>03 — SAVE OR PRINT</span></div>
        </section>
        <p className="workflow-help">Step 1 of the Conya workflow. For a project-linked report, choose a project in Project Hub and open this tool there. Add the date, work area, known observations, and photos; prepare the report, then check every detail. Conya prepares work records only; have a qualified site professional review the report before use.</p>

        <div className="workspace">
          <form className="capture-panel" onSubmit={generateReport}>
            <div className="panel-heading">
              <div><span className="step-number">01</span><h2>Add site details</h2></div>
              <span className="required-note">Add a note or photo to continue</span>
            </div>

            <div className="field-grid">
              <label className="field">
                <span>Date of work</span>
                <DateField label="Date of work" value={date} onChange={setDate} />
              </label>
              <label className="field">
                <span>Work area or location <small>Optional</small></span>
                <input value={location} onChange={(event) => setLocation(event.target.value)} placeholder="e.g. North retaining wall" maxLength={120} />
              </label>
            </div>
            <div className="field-grid field-grid-second">
              <label className="field">
                <span>Weather <small>Optional · only record if known</small></span>
                <input value={weather} onChange={(event) => setWeather(event.target.value)} placeholder="e.g. Overcast, light rain" maxLength={120} />
              </label>
              <label className="field">
                <span>Prepared by <small>Optional</small></span>
                <input value={preparedBy} onChange={(event) => setPreparedBy(event.target.value)} placeholder="e.g. A. Okello, site supervisor" maxLength={120} />
              </label>
            </div>

            <div className="section-rule"><span>SITE PHOTOS</span><span>{photos.length} / {MAX_PHOTOS}</span></div>
            <div
              className={`drop-zone${dragging ? " is-dragging" : ""}`}
              onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
              onDragLeave={() => setDragging(false)}
              onDrop={onDrop}
            >
              <input ref={inputRef} className="visually-hidden" type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={onFileChange} aria-label="Choose site photos" />
              <button type="button" className="upload-icon" onClick={() => inputRef.current?.click()} aria-label="Choose site photos" title="Choose site photos">↑</button>
              <p><button className="text-button" type="button" onClick={() => inputRef.current?.click()}>Choose photos</button> or drop them here</p>
              <span>JPEG, PNG or WebP · up to 5 MB each</span>
            </div>
            {photos.length > 0 && (
              <div className="photo-grid">
                {photos.map((photo) => (
                  <figure className="photo-card" key={photo.id}>
                    {/* Local object URLs are used only for the selected image preview. */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={photo.preview} alt={`Selected site photo: ${photo.file.name}`} />
                    <figcaption title={photo.file.name}>{photo.file.name}</figcaption>
                    <button type="button" className="remove-photo" onClick={() => removePhoto(photo.id)} aria-label={`Remove ${photo.file.name}`}>×</button>
                  </figure>
                ))}
              </div>
            )}

            <div className="field notes-field">
              <div className="field-label-row">
                <span>Field notes <small>Messy is fine</small></span>
                <button
                  type="button"
                  className="small-action"
                  onClick={() => {
                    setDate(localDate());
                    setLocation("West retaining wall, grid C");
                    setWeather("Overcast, 24°C");
                    setPreparedBy("A. Okello, site supervisor");
                    setNotes("Poured west footing for grid C, 4-person crew on site.\nFormwork line and level checked and accepted.\nRebar is exposed at grid C3 near the construction joint; engineer inspection requested before close.\n12 m³ ready-mix concrete delivered, slump test passed.\nMinor honeycombing at the east formwork face; patch before curing.");
                    setError("");
                  }}
                >Use example notes</button>
              </div>
              <textarea value={notes} onChange={(event) => setNotes(event.target.value)} placeholder={"Paste today's observations, voice-to-text, or quick site notes…\n\nExample: poured west footing, 4 crew, rebar exposed at grid C3, needs engineer to inspect before close."} maxLength={10000} rows={6} />
              <span className="character-count">{notes.length.toLocaleString()} / 10,000</span>
            </div>

            <div className={`mode-card${selectedProviderInfo ? " provider-ready" : ""}`}>
              <div className="mode-icon" aria-hidden="true">{selectedProviderInfo ? "✳" : "◎"}</div>
              <div className="mode-copy">
                <strong>{selectedProviderInfo ? `Optional ${selectedProviderInfo.label} model available` : "Local demo mode"}</strong>
                <p>{selectedProviderInfo ? "Off by default. Local mode runs entirely in your browser; notes and photos are not uploaded." : "Rules-based and browser-only. Notes and photos are not uploaded or stored; photo contents are not interpreted."}</p>
                {providers.length > 1 && (
                  <label className="consent-toggle">
                    <span>Provider</span>
                    <select value={selectedProvider} onChange={(event) => setSelectedProvider(event.target.value)}>
                      {providers.map((item) => <option key={item.id} value={item.id}>{item.label} — {item.model}</option>)}
                    </select>
                  </label>
                )}
                {selectedProviderInfo && (
                  <label className="consent-toggle">
                    <input type="checkbox" checked={useAi} onChange={(event) => setUseAi(event.target.checked)} />
                    <span>Send my notes and selected photos to {selectedProviderInfo.label} ({selectedProviderInfo.model}) for this report</span>
                  </label>
                )}
              </div>
            </div>
            {useAi && selectedProviderInfo && (
              <p className="privacy-warning"><strong>Before you continue:</strong> notes and images will leave this browser and be sent to {selectedProviderInfo.label}. Free plans may use content to improve their products or review it by hand. Do not send confidential records. Free limits are not guaranteed.</p>
            )}
            {error && <p className="error-message" role="alert">{error}</p>}
            <button type="submit" className="generate-button" disabled={busy}>
              {busy ? <><span className="spinner" /> Preparing report…</> : <>Generate report <span aria-hidden="true">↗</span></>}
            </button>
            <p className="form-footnote">This page keeps work in the current browser session. Export it or choose Save to Project Hub; have a qualified site professional review it first.</p>
          </form>

          <section className="report-panel" aria-live="polite">
            <div className="panel-heading report-heading">
              <div><span className="step-number">02</span><h2>Review the report</h2></div>
              {report && (
                <div className="report-pills">
                  <span className={`review-pill review-${report.review.state}`}>{reviewLabels[report.review.state]}</span>
                  <span className={`mode-pill ${mode && mode !== "local" ? "mode-ai" : ""}`}>{mode && mode !== "local" ? `${providers.find((item) => item.id === mode)?.label ?? mode} draft` : "Local demo"}</span>
                </div>
              )}
            </div>
            {!report ? (
              <div className="empty-report">
                <div className="paper-illustration" aria-hidden="true"><span /><span /><span /><i /></div>
                <strong>Your report will take shape here.</strong>
                <p>After generating, review and edit each detail, record sign-off, then print or save a clean Markdown draft.</p>
                <div className="empty-footer"><span>REVIEW · SIGN OFF · PRINT</span><span>QUALIFIED REVIEW REQUIRED</span></div>
              </div>
            ) : (
              <div className="report-editor">
                <div className="report-title-row">
                  <div><span className="report-kicker">DAILY SITE REPORT · {reportRef(report)}</span><h3>Field report</h3></div>
                  <div className="report-actions">
                    {projectId && <button className="export-button secondary" type="button" onClick={saveToProjectHub}>Save to Hub</button>}
                    <button className="export-button secondary" type="button" onClick={() => window.print()}>⎙ <span>Print / Save PDF</span></button>
                    <button className="export-button" type="button" onClick={() => downloadMarkdown(report)}>↓ <span>Export .md</span></button>
                  </div>
                </div>
                {saveStatus && <p role="status" className="form-footnote">{saveStatus}</p>}

                <div className="review-bar">
                  <div className="review-bar-copy">
                    <strong>Review state: {reviewLabels[report.review.state]}</strong>
                    <p>{reviewHints[report.review.state]}</p>
                  </div>
                  {report.review.state === "draft" && (
                    <button className="review-action" type="button" onClick={startReview}>
                      {report.review.signOff?.decision === "returned" ? "Resubmit for review" : "Mark ready for review"}
                    </button>
                  )}
                  {report.review.state === "reviewed" && (
                    <button className="review-action secondary" type="button" onClick={reopenSigned}>Reopen for editing</button>
                  )}
                </div>
                {reviewNotice && <p className="review-note" role="status">{reviewNotice}</p>}

                <div className="report-fields">
                  <label className="field"><span>Date</span><DateField label="Date" value={report.date} onChange={(value) => updateReport("date", value)} /></label>
                  <label className="field"><span>Prepared by</span><input value={report.preparedBy} onChange={(event) => updateReport("preparedBy", event.target.value)} placeholder="Not provided" maxLength={120} /></label>
                  <label className="field"><span>Location</span><input value={report.location} onChange={(event) => updateReport("location", event.target.value)} placeholder="Not provided" maxLength={120} /></label>
                  <label className="field"><span>Weather</span><input value={report.weather} onChange={(event) => updateReport("weather", event.target.value)} placeholder="Not provided" maxLength={120} /></label>
                </div>
                <label className="field editor-section">
                  <span>Activities <small>One item per line</small></span>
                  <textarea value={report.activities.join("\n")} onChange={(event) => updateReport("activities", cleanLines(event.target.value))} rows={Math.max(3, Math.min(7, report.activities.length + 1))} placeholder="No activities recorded" />
                </label>
                <div className="editor-section">
                  <div className="field-label-row"><span>Defects <small>{report.defects.length} noted</small></span><button type="button" className="small-action" onClick={() => updateReport("defects", [...report.defects, { description: "", severity: "unassessed", photoRefs: [] }])}>+ Add</button></div>
                  {report.defects.length ? report.defects.map((defect, index) => (
                    <div className="defect-card" key={`${index}-${defect.description}`}>
                      <div className="defect-card-head"><span className={`severity-dot severity-${defect.severity}`} /> <span>DEFECT {String(index + 1).padStart(2, "0")}</span><button type="button" onClick={() => updateReport("defects", report.defects.filter((_, current) => current !== index))} aria-label={`Remove defect ${index + 1}`}>Remove</button></div>
                      <textarea value={defect.description} onChange={(event) => updateReport("defects", report.defects.map((item, current) => current === index ? { ...item, description: event.target.value } : item))} aria-label={`Defect ${index + 1} description`} rows={2} placeholder="Describe the defect" />
                      <label className="severity-select"><span>Severity</span><select value={defect.severity} onChange={(event) => updateReport("defects", report.defects.map((item, current) => current === index ? { ...item, severity: event.target.value as Severity } : item))}>{Object.entries(severityLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
                      {photoNames.length > 0 && <fieldset className="photo-reference"><legend>Related photos</legend>{photoNames.map((name) => <label key={name}><input type="checkbox" checked={defect.photoRefs.includes(name)} onChange={(event) => updateReport("defects", report.defects.map((item, current) => current === index ? { ...item, photoRefs: event.target.checked ? [...item.photoRefs, name] : item.photoRefs.filter((ref) => ref !== name) } : item))} />{name}</label>)}</fieldset>}
                    </div>
                  )) : <p className="no-items">No defects mentioned in the supplied notes.</p>}
                </div>
                {report.referencedPhotos.length > 0 && <div className="editor-section"><span className="field-label">Referenced photos</span><div className="reference-chips">{report.referencedPhotos.map((name) => <span key={name}>▧ {name}</span>)}</div></div>}
                <label className="field editor-section">
                  <span>Recommendations <small>One item per line</small></span>
                  <textarea value={report.recommendations.join("\n")} onChange={(event) => updateReport("recommendations", cleanLines(event.target.value))} rows={Math.max(2, Math.min(5, report.recommendations.length + 1))} placeholder="No recommendations recorded" />
                </label>

                <section className="signoff-block" aria-label="Reviewer sign-off">
                  <div className="signoff-head">
                    <h4>Reviewer sign-off</h4>
                    <span>{reviewLabels[report.review.state]}</span>
                  </div>
                  {report.review.state === "reviewed" && report.review.signOff ? (
                    <>
                      <div className="signoff-signed">
                        <div><span>Reviewer</span><strong>{report.review.signOff.reviewerName}</strong></div>
                        <div><span>Role</span><strong>{report.review.signOff.reviewerRole}</strong></div>
                        <div><span>Decision</span><strong>{decisionLabels[report.review.signOff.decision]}</strong></div>
                        <div><span>Review date</span><strong>{report.review.signOff.reviewedOn}</strong></div>
                        {report.review.signOff.comment && <div className="wide"><span>Comment</span><strong>{report.review.signOff.comment}</strong></div>}
                      </div>
                      <div className="signoff-signature"><span>Signature</span><i /></div>
                    </>
                  ) : report.review.state === "in-review" ? (
                    <>
                      <div className="signoff-grid">
                        <label className="field"><span>Reviewer name</span><input value={signOff.reviewerName} onChange={(event) => updateSignOff("reviewerName", event.target.value)} placeholder="e.g. J. Namukasa" maxLength={120} /></label>
                        <label className="field"><span>Role</span><input value={signOff.reviewerRole} onChange={(event) => updateSignOff("reviewerRole", event.target.value)} placeholder="e.g. Resident engineer" maxLength={120} /></label>
                        <label className="field"><span>Review date</span><DateField label="Review date" value={signOff.reviewedOn} onChange={(value) => updateSignOff("reviewedOn", value)} /></label>
                        <label className="field"><span>Decision</span><select value={signOff.decision} onChange={(event) => updateSignOff("decision", event.target.value as SignOffDecision)}>{Object.entries(decisionLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
                        <label className="field signoff-wide"><span>Comment <small>{signOff.decision === "returned" ? "Required when returned" : "Optional"}</small></span><textarea value={signOff.comment} onChange={(event) => updateSignOff("comment", event.target.value)} rows={2} placeholder="What did you check or what must change?" maxLength={1000} /></label>
                      </div>
                      {signOffError && <p className="error-message signoff-error" role="alert">{signOffError}</p>}
                      <button className="review-action signoff-submit" type="button" onClick={recordSignOff}>Record sign-off</button>
                    </>
                  ) : report.review.signOff?.decision === "returned" ? (
                    <p className="signoff-hint">Returned for changes by {report.review.signOff.reviewerName} on {report.review.signOff.reviewedOn}: {report.review.signOff.comment}. Edit the report, then resubmit it for review.</p>
                  ) : (
                    <p className="signoff-hint">Not signed off. Check the report, then use “Mark ready for review” to open the sign-off block. The reviewer records their name, role, review date and decision here.</p>
                  )}
                </section>

                <ShareStrip text={shareText} />

                <div className="draft-note"><span>✳</span><p>{report.review.state === "reviewed" ? "Signed off by a reviewer. Sign-off means a person checked this report; it does not confirm the work is complete." : "This is a draft work record, not a verified site record. A qualified site professional must review it before use."}</p></div>
              </div>
            )}
          </section>
        </div>
        <SiteFooter />
      </main>
      {report && <PrintSheet report={report} projectName={projectName} />}
    </>
  );
}
