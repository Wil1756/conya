import test from "node:test";
import assert from "node:assert/strict";
import {
  SHARE_LIMITS,
  buildChecklistShareText,
  buildPhotoReportShareText,
  buildWhatsAppShareUrl,
} from "./record-sharing.mjs";

const baseReport = {
  schemaVersion: 2,
  date: "2026-12-15",
  location: "West retaining wall, grid C",
  weather: "Overcast, 24°C",
  preparedBy: "A. Okello",
  activities: ["Poured west footing for grid C", "Slump test passed"],
  defects: [
    { description: "Rebar is exposed at grid C3", severity: "high", photoRefs: ["c3.jpg"] },
    { description: "Minor honeycombing", severity: "low", photoRefs: [] },
  ],
  referencedPhotos: ["c3.jpg", "east-face.jpg"],
  recommendations: ["Engineer inspection before close."],
  review: { state: "draft", signOff: null },
};

test("photo report share text includes ref, facts, defects, photos, and draft status", () => {
  const text = buildPhotoReportShareText(baseReport, {
    projectName: "Kampala Drainage Package 2",
    appUrl: "https://conya.vercel.app/",
  });
  assert.match(text, /^\*Daily Site Report · DSR-20261215\*/);
  assert.match(text, /Status: Draft/);
  assert.match(text, /Project: Kampala Drainage Package 2/);
  assert.match(text, /Prepared by: A\. Okello/);
  assert.match(text, /\*Activities \(2\)\*/);
  assert.match(text, /\[High\] Rebar is exposed at grid C3 \[photos: c3\.jpg\]/);
  assert.match(text, /\[Low\] Minor honeycombing/);
  assert.match(text, /Photo references:\* c3\.jpg, east-face\.jpg/);
  assert.match(text, /Not signed off\./);
  assert.match(text, /Prepared with Conya · https:\/\/conya\.vercel\.app/);
  assert.doesNotMatch(text, /undefined|null/);
});

test("photo report share text shows reviewed sign-off and returned reports", () => {
  const reviewed = buildPhotoReportShareText({
    ...baseReport,
    review: {
      state: "reviewed",
      signOff: {
        reviewerName: "J. Namukasa",
        reviewerRole: "Resident engineer",
        decision: "approved",
        comment: "Checked against the site photos.",
        reviewedOn: "2026-12-15",
      },
    },
  });
  assert.match(reviewed, /Status: Reviewed/);
  assert.match(reviewed, /J\. Namukasa \(Resident engineer\) — Approved on 2026-12-15/);
  assert.match(reviewed, /Comment: Checked against the site photos\./);

  const returned = buildPhotoReportShareText({
    ...baseReport,
    review: {
      state: "draft",
      signOff: {
        reviewerName: "J. Namukasa",
        reviewerRole: "Resident engineer",
        decision: "returned",
        comment: "Add the concrete test result.",
        reviewedOn: "2026-12-15",
      },
    },
  });
  assert.match(returned, /Status: Draft/);
  assert.match(returned, /Returned for changes by J\. Namukasa \(Resident engineer\) on 2026-12-15/);
});

test("photo report share text handles empty or malformed input safely", () => {
  const empty = buildPhotoReportShareText({ activities: [], defects: [], recommendations: [] });
  assert.match(empty, /DSR-DRAFT/);
  assert.match(empty, /Status: Draft/);
  assert.match(empty, /None recorded\./);
  assert.match(empty, /Not signed off\./);
  const malformed = buildPhotoReportShareText(null, { projectName: "  spaced\n name  " });
  assert.doesNotMatch(malformed, /undefined|\[object Object\]/);
  assert.match(malformed, /Project: spaced name/);
});

test("photo report share text caps long lists and total length", () => {
  const long = "x".repeat(500);
  const report = {
    ...baseReport,
    activities: Array.from({ length: 20 }, (_, i) => `${i + 1} ${long}`),
    defects: Array.from({ length: 20 }, (_, i) => ({ description: `${i + 1} ${long}`, severity: "unassessed", photoRefs: [long] })),
    recommendations: Array.from({ length: 10 }, () => long),
    referencedPhotos: Array.from({ length: 10 }, (_, i) => `photo-${i}.jpg`),
  };
  const text = buildPhotoReportShareText(report);
  assert.ok(text.length <= SHARE_LIMITS.maxMessageLength, `length ${text.length}`);
  assert.ok(text.length <= 1600);
  assert.ok(text.endsWith("…"));
  assert.doesNotMatch(text, /undefined/);
});

test("checklist share text focuses on status counts and open items", () => {
  const text = buildChecklistShareText({
    checklistName: "Concrete pour",
    date: "2026-12-15",
    site: "West wall",
    items: [
      { title: "Formwork checked", notes: "Line and level accepted", status: "verified-complete", photos: ["form.jpg"] },
      { title: "Rebar cover", notes: "Cover too small at C3", status: "needs-action", photos: [] },
      { title: "Curing plan", notes: "", status: "not-checked", photos: ["curing.jpg"] },
    ],
  }, { projectName: "Drainage Package 2", appUrl: "https://conya.vercel.app" });
  assert.match(text, /^\*Concrete pour — checklist summary\*/);
  assert.match(text, /Status:\* 1 verified · 0 suggested · 1 needs action · 1 not checked \(3 total\)/);
  assert.match(text, /\*Needs review or action \(2\)\*/);
  assert.match(text, /\[Needs action\] Rebar cover — Cover too small at C3/);
  assert.match(text, /\[Not checked\] Curing plan/);
  assert.doesNotMatch(text, /Formwork checked/);
  assert.match(text, /Photo references: 2 \(image files are not attached\)\./);
  assert.match(text, /Draft checklist summary for qualified review\./);
});

test("checklist share text handles empty lists and all-verified lists", () => {
  const empty = buildChecklistShareText({ checklistName: "Custom checklist", items: [] });
  assert.match(empty, /No checklist items added\./);
  assert.match(empty, /\(0 total\)/);
  const allVerified = buildChecklistShareText({
    checklistName: "Health & safety",
    items: [{ title: "PPE checked", status: "verified-complete" }],
  });
  assert.match(allVerified, /Needs review or action \(0\)/);
  assert.match(allVerified, /All items are marked verified complete/);
});

test("WhatsApp URL encodes the full message and stays inside the share limit", () => {
  const text = "Line 1 & 2 #3\nNext line";
  const url = buildWhatsAppShareUrl(text);
  assert.ok(url.startsWith("https://wa.me/?text="));
  assert.equal(decodeURIComponent(url.slice("https://wa.me/?text=".length)), text);
  const huge = buildWhatsAppShareUrl("y".repeat(5000));
  const encoded = huge.slice("https://wa.me/?text=".length);
  assert.equal(decodeURIComponent(encoded).length, SHARE_LIMITS.maxMessageLength);
  assert.equal(buildWhatsAppShareUrl(null), "https://wa.me/?text=");
});
