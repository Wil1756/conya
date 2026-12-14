# Conya Project Hub

The Phase 5 Project Hub is a focused project workspace for civil/site supervisors. It stores projects and reviewed workflow records in this browser only, with export/import backup.

## Run locally

Start the hub on port 3003:

```sh
npm install
npm run dev -- --port 3003
```

Open `http://localhost:3003`.

Run the existing demos separately when needed:

```sh
# Photo Report
cd ../photo-report && npm run dev -- --port 3000

# RFI / Variation Drafter
cd ../rfi-drafter && npm run dev -- --port 3001

# Civil Checklist
cd ../checklist && npm run dev -- --port 3002
```

The Hub links these tools to `localhost` on those ports. It intentionally does not import images or source documents: retain original files separately. After reviewing a result in a demo, save a concise record in the Hub.

Open each demo with **Open workflow** in the Hub. The demo sends a schema-validated `postMessage` result only to `http://localhost:3003`; the Hub accepts replies only from `http://localhost:3000`, `:3001`, or `:3002`, and only for an existing project ID. Use **Save to Project Hub** after review. If popups, the opener relationship, or local ports are unavailable, use the demo's Markdown export and the Hub's JSON backup/import fallback.

## Storage and backup

Project, record, timeline activity, and source-link metadata use `localStorage` under the key `conya-project-hub-v1`. Phase 5 (`v1`) stores migrate to the current schema while retaining their projects and records. Data is not sent to a server, cloud service, model, or analytics system. Browser-local data can be lost if site data is cleared or a browser profile/device changes.

Add milestones and follow-up actions with optional due dates, owners, notes, and links to saved records. The timeline combines these items with daily reports, RFI/variation drafts, and checklists. Dates and completion status are user-managed; overdue indicators are based on the browser's local calendar date.

Use **Export backup** to download the full project, record, and timeline store as JSON. Use **Import backup** to restore a Phase 5 or current backup. Import replaces the current browser store; export first if data may need to be retained.
