"use client";

import { ChangeEvent, DragEvent, FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { mountThemeControls } from "../../../shared/theme-controls.mjs";
import { appBasePath, serviceBaseUrl, serviceOrigin } from "../../../shared/service-urls.mjs";

type Severity = "low" | "medium" | "high" | "unassessed";
type Defect = { description: string; severity: Severity; photoRefs: string[] };
type DailyReport = {
  schemaVersion: 1;
  date: string;
  location: string;
  weather: string;
  activities: string[];
  defects: Defect[];
  referencedPhotos: string[];
  recommendations: string[];
};
type Photo = { id: string; file: File; preview: string };
type ProviderId = "gemini" | "openrouter" | "ollama";
type ProviderInfo = { id: ProviderId; label: string; model: string };
type ReportMode = "local" | ProviderId;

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

function localDate() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function cleanLines(value: string) {
  return value.split("\n").map((line) => line.trim()).filter(Boolean);
}

function makeLocalReport(input: { date: string; location: string; weather: string; notes: string; photoNames: string[] }): DailyReport {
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
    schemaVersion: 1,
    date: input.date,
    location: input.location,
    weather: input.weather,
    activities,
    defects,
    referencedPhotos: input.photoNames,
    recommendations: defects.length
      ? ["Review each flagged item and confirm severity and required follow-up before distribution."]
      : [],
  };
}

function downloadMarkdown(report: DailyReport) {
  const lines = [
    "# Daily Site Report",
    "",
    `- **Date:** ${report.date || "Not provided"}`,
    `- **Location:** ${report.location || "Not provided"}`,
    `- **Weather:** ${report.weather || "Not provided"}`,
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
    "> Draft for human review. Verify site facts, defect severity, and photo references before use.",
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

export default function Home() {
  useEffect(() => mountThemeControls(), []);
  const inputRef = useRef<HTMLInputElement>(null);
  const photoUrls = useRef(new Set<string>());
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [notes, setNotes] = useState("");
  const [date, setDate] = useState("");
  const [location, setLocation] = useState("");
  const [weather, setWeather] = useState("");
  const [providers, setProviders] = useState<ProviderInfo[]>([]);
  const [selectedProvider, setSelectedProvider] = useState<string>("");
  const [useAi, setUseAi] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [mode, setMode] = useState<ReportMode | null>(null);
  const [report, setReport] = useState<DailyReport | null>(null);
  const [projectName, setProjectName] = useState("");
  const [projectId, setProjectId] = useState("");
  const [saveStatus, setSaveStatus] = useState("");
  const [hubHref, setHubHref] = useState("");

  useEffect(() => {
    const activeUrls = photoUrls.current;
    const params = new URLSearchParams(window.location.search);
    setProjectName(params.get("project") ?? "");
    setProjectId(params.get("projectId") ?? "");
    setDate(localDate());
    setHubHref(serviceBaseUrl("hub"));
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

  const photoNames = useMemo(() => photos.map((photo) => photo.file.name), [photos]);
  const selectedProviderInfo = providers.find((item) => item.id === selectedProvider) ?? providers[0] ?? null;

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
    const summary = [
      `Date: ${report.date || "Not provided"}`,
      `Location: ${report.location || "Not provided"}`,
      `Weather: ${report.weather || "Not provided"}`,
      `Activities:\n${report.activities.length ? report.activities.join("\n") : "None recorded"}`,
      `Defects:\n${defectSummary}`,
      `Recommendations:\n${report.recommendations.length ? report.recommendations.join("\n") : "None recorded"}`,
    ].join("\n\n");
    window.opener.postMessage({
      channel: "conya-project-hub",
      version: 1,
      type: "project-record-save",
      projectId,
      record: {
        type: "daily-log",
        title: `Daily report — ${report.date || "draft"}`,
        summary,
        open: report.defects.length > 0,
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
    setReport((current) => current ? { ...current, [key]: value } : current);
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
        setReport(makeLocalReport({ date, location, weather, notes, photoNames }));
        setMode("local");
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
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The report could not be generated. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="app-shell">
      <header className="cb-bar">
        <div className="cb-bar-inner">
          <a className="cb-brand" href={hubHref} aria-label="Open Conya Project Hub">
            <span className="cb-brand-mark" aria-hidden="true">C</span>
            <span>conya<span className="cb-brand-dot">.</span></span>
          </a>
          <nav className="cb-nav" aria-label="Location">
            <a className="cb-crumb" href={hubHref}>Project Hub</a>
            <span className="cb-crumb-sep" aria-hidden="true">/</span>
            <span className="cb-crumb-current">Photo Report</span>
          </nav>
          <div className="cb-bar-actions">
            <span className="cb-step-pill"><b>Step 1 of 3</b> Capture</span>
            <div className="theme-controls-slot" />
            <a className="cb-hub-link" href={hubHref}>All tools</a>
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
        <div className="intro-meta"><span>01 — ADD NOTES</span><i /> <span>02 — REVIEW</span><i /> <span>03 — SAVE OR EXPORT</span></div>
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
              <input type="date" value={date} onChange={(event) => setDate(event.target.value)} />
            </label>
            <label className="field">
              <span>Work area or location <small>Optional</small></span>
              <input value={location} onChange={(event) => setLocation(event.target.value)} placeholder="e.g. North retaining wall" maxLength={120} />
            </label>
          </div>
          <label className="field weather-field">
            <span>Weather <small>Optional · only record if known</small></span>
            <input value={weather} onChange={(event) => setWeather(event.target.value)} placeholder="e.g. Overcast, light rain" maxLength={120} />
          </label>

          <div className="section-rule"><span>SITE PHOTOS</span><span>{photos.length} / {MAX_PHOTOS}</span></div>
          <div
            className={`drop-zone${dragging ? " is-dragging" : ""}`}
            onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
          >
            <input ref={inputRef} className="visually-hidden" type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={onFileChange} aria-label="Choose site photos" />
            <div className="upload-icon" aria-hidden="true">↑</div>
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
            {report && <span className={`mode-pill ${mode && mode !== "local" ? "mode-ai" : ""}`}>{mode && mode !== "local" ? `${providers.find((item) => item.id === mode)?.label ?? mode} draft` : "Local demo"}</span>}
          </div>
          {!report ? (
            <div className="empty-report">
              <div className="paper-illustration" aria-hidden="true"><span /><span /><span /><i /></div>
              <strong>Your report will take shape here.</strong>
              <p>After generating, review and edit each detail before exporting a clean Markdown draft.</p>
              <div className="empty-footer"><span>SAVE TO HUB OR DOWNLOAD</span><span>QUALIFIED REVIEW REQUIRED</span></div>
            </div>
          ) : (
            <div className="report-editor">
              <div className="report-title-row">
                <div><span className="report-kicker">DAILY SITE REPORT</span><h3>Field report</h3></div>
                <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                  {projectId && <button className="export-button" type="button" onClick={saveToProjectHub}>Save to Project Hub</button>}
                  <button className="export-button" type="button" onClick={() => downloadMarkdown(report)}>↓ <span>Export .md</span></button>
                </div>
              </div>
              {saveStatus && <p role="status" className="form-footnote">{saveStatus}</p>}
              <div className="report-fields">
                <label className="field"><span>Date</span><input type="date" value={report.date} onChange={(event) => updateReport("date", event.target.value)} /></label>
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
              <div className="draft-note"><span>✳</span><p>This is a draft, not a site record. Verify every detail before use.</p></div>
            </div>
          )}
        </section>
      </div>
      <footer className="site-footer"><span>CONYA <i>·</i> PHOTO REPORT</span><span>DRAFT WORK RECORD · QUALIFIED HUMAN REVIEW REQUIRED</span></footer>
    </main>
  );
}
