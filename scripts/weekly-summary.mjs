#!/usr/bin/env node

import { readdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const DEFAULT_INPUT = "weekly-exports";

function compareText(left, right) {
  return left < right ? -1 : left > right ? 1 : 0;
}

function parseDate(value, label) {
  if (!DATE_PATTERN.test(value)) {
    throw new Error(`${label} must use YYYY-MM-DD format.`);
  }
  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(parsed.valueOf()) || parsed.toISOString().slice(0, 10) !== value) {
    throw new Error(`${label} is not a valid calendar date.`);
  }
  return parsed;
}

function dateString(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function currentWeekStart(now = new Date()) {
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const daysSinceMonday = (monday.getDay() + 6) % 7;
  monday.setDate(monday.getDate() - daysSinceMonday);
  return dateString(monday);
}

function weekEnd(weekOf) {
  const end = parseDate(weekOf, "--week-of");
  if (end.getUTCDay() !== 1) {
    throw new Error("--week-of must be a Monday.");
  }
  end.setUTCDate(end.getUTCDate() + 6);
  return end.toISOString().slice(0, 10);
}

function getDate(markdown, filename) {
  const match = markdown.match(/^\s*-\s+\*\*Date:\*\*\s*(.*?)\s*$/im);
  if (!match || match[1].toLowerCase() === "not provided") return null;
  parseDate(match[1], `Date in ${filename}`);
  return match[1];
}

function firstHeading(markdown, filename) {
  const match = markdown.match(/^#\s+(.+?)\s*$/m);
  return match?.[1] ?? filename.replace(/\.md$/i, "");
}

function classify(title) {
  if (/daily site report/i.test(title)) return "daily";
  if (/checklist summary/i.test(title)) return "checklist";
  if (/request for information|variation\s*\/\s*claim response/i.test(title)) return "draft";
  return "unknown";
}

function sectionLines(markdown, sectionTitle) {
  const lines = markdown.split(/\r?\n/);
  const heading = `## ${sectionTitle}`.toLowerCase();
  const start = lines.findIndex((line) => line.trim().toLowerCase() === heading);
  if (start < 0) return [];
  const body = [];
  for (let index = start + 1; index < lines.length; index += 1) {
    if (/^#{1,6}\s/.test(lines[index].trim())) break;
    body.push(lines[index]);
  }
  return body;
}

function listItems(lines) {
  return lines
    .map((line) => line.match(/^\s*[-*]\s+(.+?)\s*$/)?.[1])
    .filter((item) => item && !/^(?:none(?: recorded)?|no defects recorded|no checklist items added|all items are marked verified complete)\b/i.test(item));
}

function fieldValue(markdown, field) {
  const escaped = field.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = markdown.match(new RegExp(`^-\\s+\\*\\*${escaped}:\\*\\*\\s*(.*?)\\s*$`, "im"));
  return match?.[1] ?? null;
}

function parseExport({ name, content }) {
  const filename = name.replace(/[\r\n]/g, " ");
  const title = firstHeading(content, filename);
  return {
    filename,
    title,
    date: getDate(content, filename),
    kind: classify(title),
    content,
  };
}

function codeFilename(filename) {
  return `\`${filename.replace(/`/g, "'")}\``;
}

function detailLines(source) {
  const lines = [];
  if (source.kind === "daily") {
    const location = fieldValue(source.content, "Location");
    const activities = listItems(sectionLines(source.content, "Activities"));
    const defects = listItems(sectionLines(source.content, "Defects"));
    const recommendations = listItems(sectionLines(source.content, "Recommendations"));
    if (location) lines.push(`- Location: ${location}`);
    lines.push(`- Activities: ${activities.length ? activities.join("; ") : "None recorded."}`);
    lines.push(`- Defects: ${defects.length ? defects.join("; ") : "None recorded."}`);
    lines.push(`- Recommendations: ${recommendations.length ? recommendations.join("; ") : "None recorded."}`);
  } else if (source.kind === "checklist") {
    const checklist = fieldValue(source.content, "Checklist");
    const statusCount = fieldValue(source.content, "Status count");
    const openItems = listItems(sectionLines(source.content, "Items for review or action"));
    if (checklist) lines.push(`- Checklist: ${checklist}`);
    if (statusCount) lines.push(`- Status count: ${statusCount}`);
    lines.push(`- Items for review/action: ${openItems.length ? openItems.join("; ") : "None listed."}`);
  } else if (source.kind === "draft") {
    lines.push("- Draft status: confirm with the project team whether this draft was reviewed or issued; the export itself does not establish that.");
  } else {
    lines.push("- Format not recognized; inspect the source export manually.");
  }
  return lines;
}

function actionsFor(source) {
  const actions = [];
  if (source.kind === "daily") {
    for (const defect of listItems(sectionLines(source.content, "Defects"))) {
      actions.push(`Defect to review: ${defect}`);
    }
    for (const recommendation of listItems(sectionLines(source.content, "Recommendations"))) {
      actions.push(`Recommendation: ${recommendation}`);
    }
  } else if (source.kind === "checklist") {
    for (const item of listItems(sectionLines(source.content, "Items for review or action"))) {
      actions.push(`Checklist follow-up: ${item}`);
    }
  } else if (source.kind === "draft") {
    actions.push("Confirm whether the draft was reviewed, approved, issued, or remains open.");
  }
  return actions;
}

export function buildSummary({ weekOf, exports }) {
  const endDate = weekEnd(weekOf);
  const sources = exports.map(parseExport);
  const dated = sources
    .filter((source) => source.date && source.date >= weekOf && source.date <= endDate)
    .sort((left, right) => compareText(left.date, right.date) || compareText(left.filename, right.filename));
  const undated = sources
    .filter((source) => !source.date)
    .sort((left, right) => compareText(left.filename, right.filename));
  const excluded = sources
    .filter((source) => source.date && (source.date < weekOf || source.date > endDate))
    .sort((left, right) => compareText(left.date, right.date) || compareText(left.filename, right.filename));
  const actions = [...dated, ...undated].flatMap((source) =>
    actionsFor(source).map((action) => ({
      action,
      date: source.date,
      filename: source.filename,
    })),
  );
  const lines = [
    "# Conya Weekly Site Summary",
    "",
    `- **Reporting week:** ${weekOf} to ${endDate}`,
    `- **Dated exports included:** ${dated.length}`,
    `- **Undated exports listed separately:** ${undated.length}`,
    `- **Dated exports excluded (outside week):** ${excluded.length}`,
    "",
    "## Dated exports",
    "",
  ];

  if (dated.length === 0) lines.push("- No dated exports matched this reporting week.", "");
  for (const source of dated) {
    lines.push(`### ${source.date} — ${source.title}`, "", `Source export: ${codeFilename(source.filename)}`, ...detailLines(source), "");
  }

  lines.push("## Undated exports (not assigned to the reporting week)", "");
  if (undated.length === 0) lines.push("- None.", "");
  for (const source of undated) {
    lines.push(`- ${codeFilename(source.filename)} — ${source.title}. No date field; review manually before assigning it to a reporting period.`);
  }
  if (undated.length > 0) lines.push("");

  lines.push("## Open actions to review", "");
  if (actions.length === 0) {
    lines.push("- No action items were extracted from the included exports. This does not confirm that all work is complete.", "");
  } else {
    for (const item of actions) {
      const dateLabel = item.date ?? "undated";
      lines.push(`- **${dateLabel} · ${codeFilename(item.filename)}:** ${item.action}`);
    }
    lines.push("");
  }

  lines.push("## Excluded dated exports (outside the selected week)", "");
  if (excluded.length === 0) {
    lines.push("- None.", "");
  } else {
    for (const source of excluded) {
      lines.push(`- ${source.date} — ${codeFilename(source.filename)} (not included in this week's summary).`);
    }
    lines.push("");
  }

  lines.push("## Sources", "");
  const included = [...dated, ...undated].sort((left, right) =>
    compareText(left.date ?? "9999-99-99", right.date ?? "9999-99-99") ||
    compareText(left.filename, right.filename),
  );
  if (included.length === 0) {
    lines.push("- No Markdown exports were included.", "");
  } else {
    for (const source of included) {
      lines.push(`- ${source.date ?? "Undated"} — ${codeFilename(source.filename)} (${source.title})`);
    }
    lines.push("");
  }

  lines.push(
    "## Limitations",
    "",
    "- This report contains only manually selected Markdown exports; it cannot access live browser state, original PDFs, or photo bytes.",
    "- Extracted actions are prompts for human review, not proof of status, ownership, completion, compliance, or contractual position.",
    "- Check each source export and the project record. No AI, network, telemetry, database, or external service was used.",
    "- The summary is a new local file; source exports are not changed. Keep both input and output on an approved device.",
    "",
  );
  return lines.join("\n");
}

export function parseArgs(args, now = new Date()) {
  const options = {
    weekOf: currentWeekStart(now),
    input: DEFAULT_INPUT,
    output: null,
    help: false,
  };
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === "--help" || arg === "-h") {
      options.help = true;
      continue;
    }
    const key = arg === "--week-of" ? "weekOf" : arg === "--input" ? "input" : arg === "--output" ? "output" : null;
    if (!key) throw new Error(`Unknown option: ${arg}`);
    const value = args[index + 1];
    if (!value || value.startsWith("--")) throw new Error(`Missing value for ${arg}.`);
    options[key] = value;
    index += 1;
  }
  return options;
}

export const usage = `Usage: node scripts/weekly-summary.mjs [--week-of YYYY-MM-DD] [--input DIRECTORY] [--output FILE]

--week-of  Monday starting the reporting week (defaults to the current local week)
--input    Directory of top-level Markdown exports (defaults to ./weekly-exports)
--output   New summary file (defaults to ./weekly-summary-YYYY-MM-DD.md)
-h, --help Show this help`;

export async function runSummary({ weekOf, input = DEFAULT_INPUT, output, cwd = process.cwd() }) {
  const endDate = weekEnd(weekOf);
  const inputPath = resolve(cwd, input);
  const outputPath = resolve(cwd, output ?? `weekly-summary-${weekOf}.md`);
  const entries = await readdir(inputPath, { withFileTypes: true });
  const markdownFiles = entries
    .filter((entry) => entry.isFile() && /\.md$/i.test(entry.name))
    .map((entry) => entry.name)
    .sort(compareText);
  const exports = [];
  for (const name of markdownFiles) {
    const path = resolve(inputPath, name);
    if (path === outputPath) continue;
    exports.push({ name, content: await readFile(path, "utf8") });
  }
  const summary = buildSummary({ weekOf, exports });
  await writeFile(outputPath, summary, { encoding: "utf8", flag: "wx" });
  return { outputPath, endDate, sourceCount: exports.length };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  try {
    const options = parseArgs(process.argv.slice(2));
    if (options.help) {
      console.log(usage);
    } else {
      const result = await runSummary(options);
      console.log(`Wrote ${result.outputPath} from ${result.sourceCount} Markdown export(s) for ${options.weekOf} to ${result.endDate}.`);
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`Weekly summary failed: ${message}`);
    process.exitCode = 1;
  }
}
