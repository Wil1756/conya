# Conya Project Hub

The Project Hub is a browser-local civil/site-supervisor workspace for project records, follow-ups, and selected source evidence. It is an original, focused workflow tool; it does not upload, sync, authenticate, interpret files, or provide OCR.

## Run locally

Start the Hub on port 3003:

```sh
npm install
npm run dev -- --port 3003
```

Open `http://localhost:3003`.

The Hub and three demos share a light/dark theme toggle. With no saved choice, the page follows the device preference; an explicit choice is saved in browser storage. Use **Color guide** in the header to review the accent and status meanings.

Run the existing demos separately when needed:

```sh
# Photo Report
cd ../photo-report && npm run dev -- --port 3000

# RFI / Variation Drafter
cd ../rfi-drafter && npm run dev -- --port 3001

# Civil Checklist
cd ../checklist && npm run dev -- --port 3002
```

The Hub opens these tools with the selected project context. Their schema-validated `postMessage` record saves remain limited to the configured localhost ports and existing project IDs. Review the result in its workflow, save it to the Hub, then add selected evidence files from the Hub's **Project evidence** section. Files can be associated with that saved record or a project milestone/follow-up. A linked file reference is shown on the relevant record or timeline item.

## Evidence library and storage

Select JPEG, PNG, WebP, PDF, or UTF-8 `.txt` files in the Hub. Content headers/encoding, extension, size, and filename are checked before saving. Limits are 10 MB per file, 200 files, and 50 MB total across the browser's evidence library. File bytes are stored as binary `ArrayBuffer` records in browser IndexedDB; project, record, timeline, and file-index metadata stay in local storage. The UI displays the browser's reported storage usage when the browser provides it and warns when reported usage is high.

The files are available offline in the same browser profile. They are not uploaded or synchronized, but browser data can be cleared, quota-limited, or removed by the browser or device. IndexedDB is not a guaranteed archival system; keep a complete export in an approved local location.

## Migration and backup

Phase 5 (`v1`) and Phase 6 (`v2`) Hub data migrate to the current schema while preserving existing projects, records, and timeline items. Migration does not discard v3 evidence metadata. If file bytes are missing, the Hub reports the missing items rather than treating the metadata as a complete file.

**Export backup** produces JSON containing all project data and the selected files' binary contents (base64). **Import backup** restores both the metadata and file bytes for offline use and replaces the current Hub data. Imports support older v1/v2 backups that contain no evidence files. Complete backups are limited to 75 MB; the library's 50 MB content cap keeps ordinary complete exports within that bound, though JSON encoding adds overhead. Protect backup files because they contain original source material.

No hosted storage, server, sync, account, analytics, paid service, OCR, or image interpretation is used.
