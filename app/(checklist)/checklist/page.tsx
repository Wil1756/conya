"use client";

import Image from "next/image";
import { ChangeEvent, useEffect, useMemo, useRef, useState } from "react";
import ConyaLogo from "../../_components/conya-logo";
import HeaderMenu from "../../_components/header-menu";
import ShareStrip from "../../_components/share-strip";
import { buildChecklistShareText } from "../../../shared/record-sharing.mjs";
import { serviceBaseUrl, serviceOrigin } from "../../../shared/service-urls.mjs";

type Status = "not-checked" | "suggested-complete" | "verified-complete" | "needs-action";
type PhotoEvidence = { id: string; file: File; preview: string };
type ChecklistItem = {
  id: string;
  title: string;
  notes: string;
  status: Status;
  statusSource: "rules" | "user";
  feedback: string;
  photos: PhotoEvidence[];
};
type ChecklistId = "concrete-pour" | "excavation" | "health-safety" | "quality-assurance" | "custom";

const CHECKLISTS: Array<{ id: ChecklistId; name: string; items: string[] }> = [
  {
    id: "concrete-pour",
    name: "Concrete pour",
    items: [
      "Approved drawings and pour location confirmed",
      "Formwork dimensions, line, and level checked",
      "Reinforcement and cover checked against approved details",
      "Cast-in items and penetrations checked",
      "Access, exclusion zone, and pour sequence briefed",
      "Concrete delivery and test records captured",
      "Placement, compaction, and finishing monitored",
      "Curing and protection arrangements in place",
    ],
  },
  {
    id: "excavation",
    name: "Excavation",
    items: [
      "Service information and permit reviewed",
      "Set-out and excavation limits confirmed",
      "Ground conditions and water observed",
      "Excavation support or batter reviewed by responsible person",
      "Safe access and egress provided",
      "Spoil and plant kept clear of edges",
      "Barricades and edge protection in place",
      "Formation level and condition recorded",
    ],
  },
  {
    id: "health-safety",
    name: "Health & safety",
    items: [
      "Pre-start briefing or toolbox talk recorded",
      "Task hazards and controls reviewed with the crew",
      "Required PPE available and in use",
      "Plant and equipment checks recorded",
      "Work area access and emergency arrangements clear",
      "Public and adjacent work areas protected",
    ],
  },
  {
    id: "quality-assurance",
    name: "Quality assurance",
    items: [
      "Current approved drawings and specification available",
      "Inspection and test plan hold points reviewed",
      "Materials and delivery records checked",
      "Work inspected against the specified acceptance criteria",
      "Measurements and test results recorded where required",
      "Outstanding defects or rework assigned for follow-up",
      "Inspection records and approvals filed",
    ],
  },
  { id: "custom", name: "Custom checklist", items: [] },
];

const STATUS_LABELS: Record<Status, string> = {
  "not-checked": "Not checked",
  "suggested-complete": "Suggested complete",
  "verified-complete": "Verified complete",
  "needs-action": "Needs action",
};

const MAX_PHOTOS = 8;
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const MAX_TOTAL_PHOTO_BYTES = 12 * 1024 * 1024;
const ALLOWED_PHOTO_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const NEGATIVE_NOTE = /\b(?:failed?|incomplete|missing|unverified|unaccepted|not\s+(?:yet\s+)?(?:fully\s+)?(?:complete|completed|verified|installed|in place|passed|checked|done|accepted)|unsafe|cracked?|leaking|damaged?|rejected|non[- ]?conform(?:ance|ing)?|needs?\s+(?:repair|rework|action)|out of tolerance)\b/i;
const POSITIVE_NOTE = /\b(?:checked and complete|verified|confirmed|completed|complete|passed|in place|installed|signed off|accepted)\b/i;

function makeId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random()}`;
}

function makeItems(titles: string[]): ChecklistItem[] {
  return titles.map((title) => ({
    id: makeId(),
    title,
    notes: "",
    status: "not-checked",
    statusSource: "user",
    feedback: "",
    photos: [],
  }));
}

function localDate() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function suggestFromNote(note: string): { status: Status; feedback: string } | null {
  if (NEGATIVE_NOTE.test(note)) {
    return {
      status: "needs-action",
      feedback: "An explicit issue phrase was found in the note. Confirm the wording and follow-up.",
    };
  }
  if (POSITIVE_NOTE.test(note)) {
    return {
      status: "suggested-complete",
      feedback: "An explicit completion phrase was found in the note. Review it before marking verified.",
    };
  }
  return null;
}

function statusDetail(item: ChecklistItem) {
  if (item.status === "suggested-complete" && item.statusSource === "rules") return "Suggested by note rules — not verified.";
  if (item.status === "suggested-complete") return "Marked suggested by user — not verified.";
  if (item.status === "verified-complete") return "Marked verified by user.";
  if (item.status === "needs-action" && item.statusSource === "rules") return "Suggested from an explicit issue phrase in the note.";
  if (item.status === "needs-action") return "Marked for action by user.";
  return "No completion or issue status recorded.";
}

function downloadMarkdown(input: {
  checklistName: string;
  date: string;
  site: string;
  items: ChecklistItem[];
}) {
  const verified = input.items.filter((item) => item.status === "verified-complete").length;
  const suggested = input.items.filter((item) => item.status === "suggested-complete").length;
  const actionItems = input.items.filter((item) => item.status === "needs-action").length;
  const notChecked = input.items.filter((item) => item.status === "not-checked").length;
  const lines = [
    `# ${input.checklistName} checklist summary`,
    "",
    "> DRAFT FOR HUMAN REVIEW — this checklist is not a regulatory or legal compliance determination. Confirm requirements, evidence, and statuses with the responsible project professional.",
    "",
    `- **Date:** ${input.date || "Not provided"}`,
    `- **Site / location:** ${input.site.trim() || "Not provided"}`,
    `- **Checklist:** ${input.checklistName}`,
    `- **Status count:** ${verified} verified, ${suggested} suggested complete, ${actionItems} needs action, ${notChecked} not checked (${input.items.length} total)`,
    "",
    "## Checklist items",
    ...(input.items.length
      ? input.items.flatMap((item) => [
        `### ${item.title}`,
        `- **Status:** ${STATUS_LABELS[item.status]} — ${statusDetail(item)}`,
        `- **Notes:** ${item.notes.trim() || "No notes recorded."}`,
        ...(item.photos.length
          ? ["- **Photo references:**", ...item.photos.map((photo) => `  - ${photo.file.name} (local file reference; image is not embedded)`)]
          : ["- **Photo references:** None"]),
        "",
      ])
      : ["- No checklist items added.", ""]),
    "## Items for review or action",
    ...(input.items.length === 0
      ? ["- No checklist items added."]
      : input.items.some((item) => item.status !== "verified-complete")
      ? input.items
        .filter((item) => item.status !== "verified-complete")
        .map((item) => `- **${STATUS_LABELS[item.status]}:** ${item.title}${item.notes.trim() ? ` — ${item.notes.trim()}` : ""}`)
      : ["- All items are marked verified complete by the user; independently confirm the records and applicable requirements."]),
    "",
    "## Method and evidence",
    "- Local suggestions use explicit wording in each item's note only. Photos are not interpreted; photo filenames are references supplied by the user.",
    "- A suggestion is not verification. The user must review each item, its note, and its photo evidence, then set the appropriate status.",
    "- Markdown export includes notes and photo filenames, not image files. Keep and share the original images separately if needed.",
    "",
  ];
  const blob = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = window.document.createElement("a");
  link.href = url;
  link.download = `conya-checklist-${input.date || "draft"}.md`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function Home() {
  const [checklistId, setChecklistId] = useState<ChecklistId>("concrete-pour");
  const [checklists, setChecklists] = useState<Record<ChecklistId, ChecklistItem[]>>(() => ({
    "concrete-pour": makeItems(CHECKLISTS[0].items),
    excavation: makeItems(CHECKLISTS[1].items),
    "health-safety": makeItems(CHECKLISTS[2].items),
    "quality-assurance": makeItems(CHECKLISTS[3].items),
    custom: [],
  }));
  const [date, setDate] = useState("");
  const [site, setSite] = useState("");
  const [newItem, setNewItem] = useState("");
  const [error, setError] = useState("");
  const [projectName, setProjectName] = useState("");
  const [projectId, setProjectId] = useState("");
  const [saveStatus, setSaveStatus] = useState("");
  const [hubHref, setHubHref] = useState("");
  const [appOrigin, setAppOrigin] = useState("");
  const photoUrls = useRef(new Set<string>());
  const currentItems = checklists[checklistId];
  const checklistName = useMemo(
    () => CHECKLISTS.find((checklist) => checklist.id === checklistId)?.name ?? "Custom checklist",
    [checklistId],
  );
  const allPhotos = currentItems.flatMap((item) => item.photos);
  const photoBytes = allPhotos.reduce((total, photo) => total + photo.file.size, 0);
  const counts = useMemo(() => ({
    verified: currentItems.filter((item) => item.status === "verified-complete").length,
    suggested: currentItems.filter((item) => item.status === "suggested-complete").length,
    action: currentItems.filter((item) => item.status === "needs-action").length,
    unchecked: currentItems.filter((item) => item.status === "not-checked").length,
  }), [currentItems]);
  const shareText = useMemo(() => currentItems.length
    ? buildChecklistShareText({
        checklistName,
        date,
        site,
        items: currentItems.map((item) => ({
          title: item.title,
          notes: item.notes,
          status: item.status,
          photos: item.photos.map((photo) => photo.file.name),
        })),
      }, { projectName: projectName || undefined, appUrl: appOrigin || undefined })
    : "", [checklistName, date, site, currentItems, projectName, appOrigin]);

  useEffect(() => {
    const activePhotoUrls = photoUrls.current;
    const params = new URLSearchParams(window.location.search);
    setProjectName(params.get("project") ?? "");
    setProjectId(params.get("projectId") ?? "");
    setDate(localDate());
    setHubHref(serviceBaseUrl("hub"));
    setAppOrigin(serviceOrigin("hub"));
    function receiveHubAck(event: MessageEvent) {
      if (event.origin !== serviceOrigin("hub")) return;
      if (event.data?.channel !== "conya-project-hub" || event.data?.version !== 1) return;
      if (event.data.type === "project-record-saved") setSaveStatus("Saved to Project Hub.");
      if (event.data.type === "project-record-save-rejected") setSaveStatus(event.data.error || "The Project Hub rejected the save.");
    }
    window.addEventListener("message", receiveHubAck);
    return () => {
      activePhotoUrls.forEach((url) => URL.revokeObjectURL(url));
      window.removeEventListener("message", receiveHubAck);
    };
  }, []);

  function updateItem(itemId: string, update: (item: ChecklistItem) => ChecklistItem) {
    setChecklists((current) => ({
      ...current,
      [checklistId]: current[checklistId].map((item) => item.id === itemId ? update(item) : item),
    }));
  }

  function setItemStatus(itemId: string, status: Status) {
    updateItem(itemId, (item) => ({
      ...item,
      status,
      statusSource: "user",
      feedback: "",
    }));
  }

  function suggestItemStatus(itemId: string) {
    updateItem(itemId, (item) => {
      const suggestion = suggestFromNote(item.notes);
      if (!suggestion) {
        return {
          ...item,
          feedback: "No explicit completion or issue wording found. Status left unchanged; review and set it yourself.",
        };
      }
      return {
        ...item,
        status: suggestion.status,
        statusSource: "rules",
        feedback: suggestion.feedback,
      };
    });
  }

  function addCustomItem() {
    const title = newItem.trim();
    if (!title) return;
    if (checklists.custom.some((item) => item.title.toLocaleLowerCase() === title.toLocaleLowerCase())) {
      setError("That checklist item is already on the list.");
      return;
    }
    setChecklists((current) => ({
      ...current,
      custom: [...current.custom, ...makeItems([title])],
    }));
    setNewItem("");
    setError("");
  }

  function addPhotos(itemId: string, files: FileList | File[]) {
    setError("");
    const incoming = Array.from(files);
    if (!incoming.length) return;
    const accepted: PhotoEvidence[] = [];
    let photoCount = allPhotos.length;
    let byteCount = photoBytes;
    for (const file of incoming) {
      if (!ALLOWED_PHOTO_TYPES.has(file.type)) {
        setError(`${file.name}: use a JPEG, PNG, or WebP image.`);
        continue;
      }
      if (file.size > MAX_PHOTO_BYTES) {
        setError(`${file.name}: each photo must be 5 MB or smaller.`);
        continue;
      }
      if (photoCount >= MAX_PHOTOS) {
        setError(`A checklist can contain up to ${MAX_PHOTOS} photos.`);
        break;
      }
      if (byteCount + file.size > MAX_TOTAL_PHOTO_BYTES) {
        setError("Photos for this checklist must total 12 MB or less.");
        break;
      }
      const preview = URL.createObjectURL(file);
      photoUrls.current.add(preview);
      accepted.push({ id: makeId(), file, preview });
      photoCount += 1;
      byteCount += file.size;
    }
    if (accepted.length) {
      updateItem(itemId, (item) => ({ ...item, photos: [...item.photos, ...accepted] }));
    }
  }

  function removePhoto(itemId: string, photoId: string) {
    const photo = currentItems.flatMap((item) => item.photos).find((candidate) => candidate.id === photoId);
    if (photo) {
      URL.revokeObjectURL(photo.preview);
      photoUrls.current.delete(photo.preview);
    }
    updateItem(itemId, (item) => ({ ...item, photos: item.photos.filter((candidate) => candidate.id !== photoId) }));
  }

  function updateNote(itemId: string, notes: string) {
    updateItem(itemId, (item) => ({ ...item, notes, feedback: "" }));
  }

  function onPhotosSelected(itemId: string, event: ChangeEvent<HTMLInputElement>) {
    if (event.target.files) addPhotos(itemId, event.target.files);
    event.target.value = "";
  }

  function saveToProjectHub() {
    const params = new URLSearchParams(window.location.search);
    if (params.get("hubOrigin") !== serviceOrigin("hub") || !projectId || !window.opener) {
      setSaveStatus("Open this workflow from the Project Hub to enable direct saving.");
      return;
    }
    const openItems = currentItems
      .filter((item) => item.status !== "verified-complete")
      .map((item) => `${STATUS_LABELS[item.status]}: ${item.title}${item.notes.trim() ? ` — ${item.notes.trim()}` : ""}`);
    const summary = [
      `Date: ${date || "Not provided"}`,
      `Site / location: ${site.trim() || "Not provided"}`,
      `Checklist: ${checklistName}`,
      `Status count: ${counts.verified} verified, ${counts.suggested} suggested complete, ${counts.action} needs action, ${counts.unchecked} not checked`,
      `Items for review or action:\n${openItems.length ? openItems.join("\n") : "All items are marked verified complete by the user."}`,
    ].join("\n\n");
    window.opener.postMessage({
      channel: "conya-project-hub",
      version: 1,
      type: "project-record-save",
      projectId,
      record: {
        type: "checklist",
        title: `${checklistName} checklist — ${date || "draft"}`,
        summary,
        open: openItems.length > 0,
      },
    }, serviceOrigin("hub"));
    setSaveStatus("Save request sent to the Project Hub.");
  }

  return (
    <main className="shell">
      <header className="cb-bar">
        <div className="cb-bar-inner">
          <a className="cb-brand" href={hubHref} aria-label="Open Conya Project Hub">
            <ConyaLogo />
          </a>
          <nav className="cb-nav" aria-label="Location">
            <a className="cb-crumb" href={hubHref}>Project Hub</a>
            <span className="cb-crumb-sep" aria-hidden="true">/</span>
            <span className="cb-crumb-current">Civil Checklist</span>
          </nav>
                      <div className="cb-bar-actions">
              <span className="cb-step-pill"><b>Step 2 of 3</b> Check</span>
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

      <section className="hero">
        <div className="eyebrow">PROJECT CHECKS &amp; FOLLOW-UP</div>
        <h1>Walk the site.<br /><em>Record what needs action.</em></h1>
        <p>Use this editable checklist to note what you checked, what needs attention, and who should follow up. It helps organise observations; it does not certify compliance or replace the approved inspection plan.</p>
        <p className="workflow-help">Step 2 of the Conya workflow. For a project-linked checklist, select a project in Project Hub and open this tool there. Then mark each item and add a plain-language note. Conya prepares work records only; a qualified project professional must review them before they are relied on.</p>
      </section>

      <div className="workspace">
        <section className="panel" aria-labelledby="checklist-heading">
          <div className="panel-heading">
            <h2 id="checklist-heading"><span className="step">01</span>Checklist and evidence</h2>
          </div>
          <label className="field">
            <span>Checklist type</span>
            <select value={checklistId} onChange={(event) => {
              setChecklistId(event.target.value as ChecklistId);
              setError("");
            }}>
              {CHECKLISTS.map((checklist) => <option key={checklist.id} value={checklist.id}>{checklist.name}</option>)}
            </select>
          </label>
          <div className="meta-grid">
            <label className="field">
              <span>Date</span>
              <input type="date" value={date} onChange={(event) => setDate(event.target.value)} />
            </label>
            <label className="field">
              <span>Site / location</span>
              <input value={site} onChange={(event) => setSite(event.target.value)} placeholder="Optional" />
            </label>
          </div>

          {checklistId === "custom" && (
            <form className="custom-form" onSubmit={(event) => { event.preventDefault(); addCustomItem(); }}>
              <label className="field">
                <span>Add a checklist item</span>
                <input value={newItem} onChange={(event) => setNewItem(event.target.value)} placeholder="e.g. Confirm temporary works inspection" />
              </label>
              <button className="button secondary" type="submit">Add item</button>
            </form>
          )}

          {error && <p className="error" role="alert">{error}</p>}

          <div className="privacy-note">
            <strong>Local-only evidence</strong>
            <span>Photos are previewed in this browser and never interpreted or uploaded. Add them to the item they support; the Markdown export includes their filenames, not image data.</span>
          </div>

          <div className="items">
            {currentItems.map((item, index) => (
              <article className="check-item" key={item.id}>
                <div className="item-heading">
                  <span className="item-number">{String(index + 1).padStart(2, "0")}</span>
                  <h3>{item.title}</h3>
                </div>
                <label className="field">
                  <span>What did you observe or check?</span>
                  <textarea rows={2} value={item.notes} onChange={(event) => updateNote(item.id, event.target.value)} placeholder="Record what was observed, measured, or checked. Keep conclusions explicit." />
                </label>
                <div className="status-row">
                  <label className="field status-field">
                    <span>Status</span>
                    <select value={item.status} onChange={(event) => setItemStatus(item.id, event.target.value as Status)}>
                      {Object.entries(STATUS_LABELS).map(([status, label]) => <option key={status} value={status}>{label}</option>)}
                    </select>
                  </label>
                  <button type="button" className="button secondary suggest-button" onClick={() => suggestItemStatus(item.id)}>Suggest from note</button>
                </div>
                <p className="status-detail">{statusDetail(item)}</p>
                {item.feedback && <p className="feedback" role="status">{item.feedback}</p>}
                <div className="evidence-heading">
                  <span className="label">Photos to support this item</span>
                  <label className="photo-picker">
                    Add photos
                    <input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={(event) => onPhotosSelected(item.id, event)} />
                  </label>
                </div>
                {item.photos.length > 0 && (
                  <div className="photo-grid">
                    {item.photos.map((photo) => (
                      <figure className="photo" key={photo.id}>
                        <Image src={photo.preview} alt={`Local preview of ${photo.file.name}`} width={220} height={120} unoptimized />
                        <figcaption>{photo.file.name}</figcaption>
                        <button type="button" onClick={() => removePhoto(item.id, photo.id)} aria-label={`Remove ${photo.file.name}`}>Remove</button>
                      </figure>
                    ))}
                  </div>
                )}
              </article>
            ))}
            {checklistId === "custom" && currentItems.length === 0 && (
              <div className="empty-items">Add a custom item to start your checklist.</div>
            )}
          </div>
          <p className="usage-note">{currentItems.length} items · {allPhotos.length}/{MAX_PHOTOS} photos · {Math.ceil(photoBytes / (1024 * 1024))} MB / 12 MB</p>
        </section>

        <aside className="panel summary" aria-labelledby="summary-heading">
          <div className="panel-heading">
            <h2 id="summary-heading"><span className="step">02</span>Review summary</h2>
          </div>
          <span className="draft-label">DRAFT · HUMAN REVIEW REQUIRED</span>
          <p className="summary-intro">{checklistName}{site.trim() ? ` · ${site.trim()}` : ""}{date ? ` · ${date}` : ""}</p>
          <div className="counts" aria-label="Checklist status counts">
            <div><strong>{counts.verified}</strong><span>Verified</span></div>
            <div><strong>{counts.suggested}</strong><span>Suggested</span></div>
            <div><strong>{counts.action}</strong><span>Needs action</span></div>
            <div><strong>{counts.unchecked}</strong><span>Not checked</span></div>
          </div>
          <div className="summary-section">
            <h3>Items for review or action</h3>
            {currentItems.length === 0 ? (
              <p className="empty-summary">Add at least one checklist item before reviewing or exporting a summary.</p>
            ) : currentItems.filter((item) => item.status !== "verified-complete").length > 0 ? (
              <ul className="action-list">
                {currentItems.filter((item) => item.status !== "verified-complete").map((item) => (
                  <li key={item.id}>
                    <span className={`status-mark ${item.status}`}>{STATUS_LABELS[item.status]}</span>
                    <strong>{item.title}</strong>
                    <small>{item.notes.trim() || "No note recorded; confirm status and evidence."}</small>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="empty-summary">All items are marked verified complete by the user. Confirm the records and applicable requirements independently.</p>
            )}
          </div>
          <div className="notice">
            “Suggested complete” and “Needs action” may be proposed only from explicit phrases in the item&apos;s note. Ambiguous notes are left unchanged. Photos are not analysed. Review and set every status yourself.
          </div>
          <button
            type="button"
            className="button full"
            onClick={() => downloadMarkdown({ checklistName, date, site, items: currentItems })}
          >
            Export Markdown summary
          </button>
          {projectId && (
            <button type="button" className="button full" onClick={saveToProjectHub}>
              Save checklist record to Project Hub
            </button>
          )}
          {saveStatus && <p className="export-note" role="status">{saveStatus}</p>}
          {currentItems.length > 0 && <ShareStrip text={shareText} primary={false} />}
          <p className="export-note">The export contains item notes and photo filenames, not the image files. This is a working record draft, not proof of regulatory or legal compliance.</p>
        </aside>
      </div>

      <footer className="footer">
        <span>CONYA · LOCAL PROJECT WORKFLOW</span>
        <span>DRAFT WORK RECORD · QUALIFIED HUMAN REVIEW REQUIRED</span>
      </footer>
    </main>
  );
}
