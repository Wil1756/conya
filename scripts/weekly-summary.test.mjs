import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { buildSummary, currentWeekStart, parseArgs, runSummary } from "./weekly-summary.mjs";

const weekOf = "2026-12-07";
const exports = [
  {
    name: "conya-daily-report-2026-12-07.md",
    content: `# Daily Site Report

- **Date:** 2026-12-07
- **Location:** North abutment

## Activities
- Formwork installed

## Defects
- **Unassessed:** Crack beside joint (Photos: joint.jpg)

## Recommendations
- Review the crack with the site engineer.
`,
  },
  {
    name: "conya-checklist-2026-12-08.md",
    content: `# Concrete pour checklist summary

- **Date:** 2026-12-08
- **Site / location:** North abutment
- **Checklist:** Concrete pour
- **Status count:** 2 verified, 1 suggested complete, 1 needs action, 0 not checked (4 total)

## Items for review or action
- **Needs action:** Confirm reinforcement cover — cover not measured.
- **Suggested complete:** Check slump result — not verified.
`,
  },
  {
    name: "conya-variation-draft.md",
    content: `# Variation / Claim Response — Drainage change

## Matter
Review drainage change.
`,
  },
  {
    name: "outside-week.md",
    content: `# Daily Site Report

- **Date:** 2026-12-14
`,
  },
];

test("builds a stable weekly summary with dates, source references, and review actions", () => {
  const summary = buildSummary({ weekOf, exports });

  assert.equal(summary, buildSummary({ weekOf, exports }));
  assert.equal(summary, buildSummary({ weekOf, exports: [...exports].reverse() }));
  assert.match(summary, /2026-12-07 to 2026-12-13/);
  assert.match(summary, /conya-daily-report-2026-12-07\.md/);
  assert.match(summary, /Formwork installed/);
  assert.match(summary, /Crack beside joint/);
  assert.match(summary, /Confirm reinforcement cover/);
  assert.match(summary, /\*\*Suggested complete:\*\* Check slump result/);
  assert.match(summary, /Undated exports \(not assigned to the reporting week\)/);
  assert.match(summary, /variation-draft\.md.*No date field/);
  assert.match(summary, /Confirm whether the draft was reviewed, approved, issued, or remains open/);
  assert.match(summary, /`outside-week\.md` \(not included in this week's summary\)/);
});

test("requires a Monday and a valid date field", () => {
  assert.throws(() => buildSummary({ weekOf: "2026-12-08", exports: [] }), /must be a Monday/);
  assert.throws(() => buildSummary({
    weekOf,
    exports: [{ name: "bad.md", content: "# Daily Site Report\n- **Date:** 2026-02-30\n" }],
  }), /not a valid calendar date/);
});

test("uses the current local Monday when no week is supplied", () => {
  const now = new Date(2026, 11, 13, 18, 30);
  assert.equal(currentWeekStart(now), "2026-12-07");
  assert.equal(parseArgs(["--input", "/tmp/exports"], now).weekOf, "2026-12-07");
});

test("writes a new summary without modifying sources or overwriting output", async (t) => {
  const temp = await mkdtemp(join(tmpdir(), "conya-weekly-summary-"));
  t.after(() => rm(temp, { recursive: true, force: true }));
  const input = join(temp, "exports");
  const output = join(temp, "summary.md");
  await mkdir(input);
  const source = join(input, "report.md");
  const original = exports[0].content;
  await writeFile(source, original, "utf8");

  const result = await runSummary({ weekOf, input, output });
  assert.equal(result.sourceCount, 1);
  assert.match(await readFile(output, "utf8"), /North abutment/);
  assert.equal(await readFile(source, "utf8"), original);
  await assert.rejects(runSummary({ weekOf, input, output }), { code: "EEXIST" });
  assert.equal(await readFile(source, "utf8"), original);
});
