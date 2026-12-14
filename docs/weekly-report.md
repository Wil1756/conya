# Local weekly report routine

This routine turns manually exported Markdown into a weekly review packet without connecting to a browser demo, cloud account, workflow service, or AI provider. It is deterministic and has no external dependencies or network calls.

## During the week

1. Use the [Photo Report](../demo/photo-report) for a daily record. Review facts, defect wording/severity, and photo filenames, then export its Markdown.
2. Use the [Civil Checklist](../demo/checklist) for a defined check. Review every item/status, note open work, and export the Markdown summary. Keep original photo files separately if they are needed as evidence.
3. When a project document needs clarification or a variation response, use the [RFI and Variation Drafter](../demo/rfi-drafter), verify its excerpts against the source, then export the draft. The current RFI/variation export has no date field; to assign it to a reporting week, add a `- **Date:** YYYY-MM-DD` line to your reviewed export. Otherwise the script lists it as undated and flags its issue/review status for confirmation.
4. Copy only the Markdown exports you intend to include into a local `weekly-exports/` folder. This is a manual handoff: the demos do not save or synchronize their in-browser working state. Do not put originals, confidential records, or exports into a public repository.

## Generate the report

Use Node.js 18 or newer. From the repository root:

```sh
mkdir -p weekly-exports
# Copy reviewed .md exports into weekly-exports/
node scripts/weekly-summary.mjs --week-of 2026-12-07
```

`--week-of` must be a Monday (`YYYY-MM-DD`). The script reads only top-level `.md` files in `weekly-exports/`, includes dated exports from that Monday through Sunday, lists undated exports separately, and notes dated files outside the selected week as excluded. With no `--week-of`, it uses the current Monday on the machine. By default, it writes `weekly-summary-YYYY-MM-DD.md` in the current directory; output creation fails rather than overwriting an existing file.

Options:

```text
node scripts/weekly-summary.mjs [--week-of YYYY-MM-DD] [--input DIRECTORY] [--output FILE]
```

Example with explicit paths:

```sh
node scripts/weekly-summary.mjs \
  --week-of 2026-12-07 \
  --input /path/to/weekly-exports \
  --output /path/to/reports/weekly-summary-2026-12-07.md
```

The result includes report dates, daily activities, defect/recommendation entries, checklist items under “Items for review or action,” each source filename, and a distinct action list. RFI/variation drafts are not treated as issued; the summary asks the project team to confirm their review/issue status. Read the source exports and generated report together, then assign owners and update the controlled project record manually.

## Optional local scheduling

The script has no scheduler or background service. If useful, run it weekly on a local machine with cron (macOS/Linux) or Windows Task Scheduler. For cron, choose a local weekly time, use an absolute repository path, and pass an absolute input directory, for example:

```cron
0 18 * * 0 cd /absolute/path/to/conya && node scripts/weekly-summary.mjs --input /absolute/path/to/weekly-exports
```

The current week is determined from the machine's local calendar date, and the dated output name is unique per week. In Task Scheduler, use a weekly trigger, set the repository as **Start in**, and run `node.exe` with `scripts/weekly-summary.mjs --input C:\path\to\weekly-exports` as arguments. Make sure Node is available to the scheduled account.

Scheduling only processes files already present at run time. The machine must be powered on, the account must have access to the folder, and the Markdown exports still need to be copied there manually; the browser apps do not export themselves on a schedule. No hosted n8n workflow or credential is needed.

## Scope and limitations

- The script never sees live browser state, original PDFs, or photo bytes; only the Markdown files selected by the user are read.
- It cannot determine whether an action is complete, who owns it, whether a report is accurate, or whether a contract/compliance requirement is satisfied. Human review is required.
- It never calls AI or a remote service. It writes a new file and refuses to replace an existing output; it does not modify source exports.
- The generated summary may contain sensitive project notes. Keep input/output local, follow the project's record-handling rules, and do not commit exports or summaries.
