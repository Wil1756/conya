// Pure text builders for sharing Conya work records in chat apps.
// No network, storage, DOM, or React. The UI decides how to open or copy the text.

export const SHARE_LIMITS = Object.freeze({
  maxMessageLength: 1600,
  maxActivities: 8,
  maxDefects: 8,
  maxRecommendations: 4,
  maxChecklistItems: 12,
  maxLineLength: 220,
});

const REVIEW_LABELS = { draft: "Draft", "in-review": "In review", reviewed: "Reviewed" };
const DECISION_LABELS = {
  approved: "Approved",
  "approved-with-comments": "Approved with comments",
  returned: "Returned for changes",
};
const SEVERITY_LABELS = { low: "Low", medium: "Medium", high: "High", unassessed: "Unassessed" };
const CHECKLIST_STATUS_LABELS = {
  "not-checked": "Not checked",
  "suggested-complete": "Suggested complete",
  "verified-complete": "Verified complete",
  "needs-action": "Needs action",
};

function list(value) {
  return Array.isArray(value) ? value : [];
}

function oneLine(value, max = SHARE_LIMITS.maxLineLength) {
  const clean = String(value ?? "").replace(/\s+/g, " ").trim();
  if (!clean) return "";
  return clean.length > max ? `${clean.slice(0, max - 1).trimEnd()}…` : clean;
}

function addMore(lines, shown, total, noun) {
  if (total > shown) lines.push(`• …and ${total - shown} more ${noun}`);
}

function finish(lines) {
  const message = lines.join("\n").replace(/\n{3,}/g, "\n\n").trim();
  if (message.length <= SHARE_LIMITS.maxMessageLength) return message;
  return `${message.slice(0, SHARE_LIMITS.maxMessageLength - 1).trimEnd()}…`;
}

function footer(appUrl) {
  const app = oneLine(appUrl, 90).replace(/\/$/, "");
  return app ? `Prepared with Conya · ${app}` : "Prepared with Conya";
}

function reportRef(date) {
  const compact = (date || "draft").replace(/[^0-9a-zA-Z]/g, "").toUpperCase();
  return `DSR-${compact || "DRAFT"}`;
}

export function buildPhotoReportShareText(report, options = {}) {
  const source = report && typeof report === "object" ? report : {};
  const review = source.review && typeof source.review === "object" ? source.review : {};
  const state = review.state === "in-review" || review.state === "reviewed" ? review.state : "draft";
  const signOff = review.signOff && typeof review.signOff === "object" ? review.signOff : null;
  const rawDate = oneLine(source.date, 32);
  const date = rawDate || "Not provided";
  const lines = [`*Daily Site Report · ${reportRef(rawDate)}*`, `Status: ${REVIEW_LABELS[state]}`];

  const project = oneLine(options.projectName, 90);
  if (project) lines.push(`Project: ${project}`);
  lines.push(`Date: ${date}`);
  const location = oneLine(source.location, 90);
  if (location) lines.push(`Location: ${location}`);
  const weather = oneLine(source.weather, 60);
  if (weather) lines.push(`Weather: ${weather}`);
  const preparedBy = oneLine(source.preparedBy, 80);
  if (preparedBy) lines.push(`Prepared by: ${preparedBy}`);

  const activities = list(source.activities).map((item) => oneLine(item)).filter(Boolean);
  lines.push("", `*Activities (${activities.length})*`);
  if (activities.length) {
    const shown = activities.slice(0, SHARE_LIMITS.maxActivities);
    for (const item of shown) lines.push(`• ${item}`);
    addMore(lines, shown.length, activities.length, "activities");
  } else {
    lines.push("None recorded.");
  }

  const defects = list(source.defects).filter((item) => item && typeof item === "object");
  lines.push("", `*Defects (${defects.length})*`);
  if (defects.length) {
    const shown = defects.slice(0, SHARE_LIMITS.maxDefects);
    for (const defect of shown) {
      const severity = SEVERITY_LABELS[defect.severity] ?? "Unassessed";
      const description = oneLine(defect.description) || "No description";
      const photoRefs = list(defect.photoRefs).map((name) => oneLine(name, 60)).filter(Boolean);
      const photoNote = photoRefs.length ? ` [photos: ${photoRefs.join(", ")}]` : "";
      lines.push(`• [${severity}] ${description}${photoNote}`);
    }
    addMore(lines, shown.length, defects.length, "defects");
  } else {
    lines.push("None recorded.");
  }

  const recommendations = list(source.recommendations).map((item) => oneLine(item)).filter(Boolean);
  if (recommendations.length) {
    lines.push("", `*Recommendations (${recommendations.length})*`);
    const shown = recommendations.slice(0, SHARE_LIMITS.maxRecommendations);
    for (const item of shown) lines.push(`• ${item}`);
    addMore(lines, shown.length, recommendations.length, "recommendations");
  }

  const photos = list(source.referencedPhotos).map((name) => oneLine(name, 60)).filter(Boolean);
  if (photos.length) {
    const shown = photos.slice(0, 4);
    const extra = photos.length > shown.length ? ` (+${photos.length - shown.length} more)` : "";
    lines.push("", `*Photo references:* ${shown.join(", ")}${extra}`);
  }

  lines.push("", "*Review and sign-off*");
  if (signOff) {
    const reviewer = oneLine(signOff.reviewerName, 80) || "Reviewer";
    const role = oneLine(signOff.reviewerRole, 80);
    const decision = DECISION_LABELS[signOff.decision] ?? "Reviewed";
    const reviewedOn = oneLine(signOff.reviewedOn, 32);
    const person = `${reviewer}${role ? ` (${role})` : ""}`;
    if (signOff.decision === "returned") {
      lines.push(`Returned for changes by ${person}${reviewedOn ? ` on ${reviewedOn}` : ""}`);
    } else {
      lines.push(`${person} — ${decision}${reviewedOn ? ` on ${reviewedOn}` : ""}`);
    }
    const comment = oneLine(signOff.comment);
    if (comment) lines.push(`Comment: ${comment}`);
  } else if (state === "reviewed") {
    lines.push("Signed off. Reviewer details were not recorded.");
  } else {
    lines.push("Not signed off.");
  }

  lines.push("", footer(options.appUrl), "Draft work record for qualified review.");
  return finish(lines);
}

export function buildChecklistShareText(input, options = {}) {
  const source = input && typeof input === "object" ? input : {};
  const name = oneLine(source.checklistName, 80) || "Checklist";
  const items = list(source.items).filter((item) => item && typeof item === "object");
  const lines = [`*${name} — checklist summary*`];

  const project = oneLine(options.projectName, 90);
  if (project) lines.push(`Project: ${project}`);
  lines.push(`Date: ${oneLine(source.date, 32) || "Not provided"}`);
  const site = oneLine(source.site, 90);
  if (site) lines.push(`Site / location: ${site}`);

  const counts = { verified: 0, suggested: 0, action: 0, notChecked: 0 };
  for (const item of items) {
    if (item.status === "verified-complete") counts.verified += 1;
    else if (item.status === "suggested-complete") counts.suggested += 1;
    else if (item.status === "needs-action") counts.action += 1;
    else counts.notChecked += 1;
  }
  lines.push(
    "",
    `*Status:* ${counts.verified} verified · ${counts.suggested} suggested · ${counts.action} needs action · ${counts.notChecked} not checked (${items.length} total)`,
  );

  const open = items.filter((item) => item.status !== "verified-complete");
  lines.push("", `*Needs review or action (${open.length})*`);
  if (!items.length) {
    lines.push("No checklist items added.");
  } else if (!open.length) {
    lines.push("All items are marked verified complete by the user. Confirm records and requirements independently.");
  } else {
    const shown = open.slice(0, SHARE_LIMITS.maxChecklistItems);
    for (const item of shown) {
      const status = CHECKLIST_STATUS_LABELS[item.status] ?? "Not checked";
      const title = oneLine(item.title, 120) || "Untitled item";
      const notes = oneLine(item.notes);
      lines.push(`• [${status}] ${title}${notes ? ` — ${notes}` : ""}`);
    }
    addMore(lines, shown.length, open.length, "checklist items");
  }

  const photoCount = items.reduce(
    (total, item) => total + list(item.photos).filter((nameValue) => oneLine(nameValue, 1)).length,
    0,
  );
  if (photoCount) {
    lines.push("", `Photo references: ${photoCount} (image files are not attached).`);
  }

  lines.push("", footer(options.appUrl), "Draft checklist summary for qualified review.");
  return finish(lines);
}

export function buildWhatsAppShareUrl(text) {
  const clean = String(text ?? "").slice(0, SHARE_LIMITS.maxMessageLength);
  return `https://wa.me/?text=${encodeURIComponent(clean)}`;
}
