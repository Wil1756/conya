# Conya Project Hub

The Project Hub is a browser-local civil/site-supervisor workspace for project records, follow-ups, selected source evidence, estimate drafts, actual cost records, and materials requests/delivery history. It does not upload, sync, authenticate, interpret files, or provide OCR.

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

The Hub opens these tools with the selected project context. Their schema-validated `postMessage` record saves accept only the Hub's own origin, the tool's local port, and existing project IDs. Review the result in its workflow, save it to the Hub, then add selected evidence files from the Hub's **Project evidence** section. Files can be associated with that saved record, a project milestone/follow-up, an actual cost, or a materials request. A linked file reference is shown on the relevant record or timeline item.

## Evidence library and storage

Select JPEG, PNG, WebP, PDF, or UTF-8 `.txt` files in the Hub. Content headers/encoding, extension, size, and filename are checked before saving. Limits are 10 MB per file, 200 files, and 50 MB total across the browser's evidence library. File bytes are stored as binary `ArrayBuffer` records in browser IndexedDB; project, record, timeline, and file-index metadata stay in local storage. The UI displays the browser's reported storage usage when the browser provides it and warns when reported usage is high.

The files are available offline in the same browser profile. They are not uploaded or synchronized, but browser data can be cleared, quota-limited, or removed by the browser or device. IndexedDB is not a guaranteed archival system; keep a complete export in an approved local location.

## Migration and backup

Phase 5 (`v1`), Phase 6 (`v2`), Phase 7 (`v3`), Phase 8 (`v4`), and Phase 9 (`v5`) Hub data migrate to the current schema v6 while preserving existing projects, records, timeline items, estimates, costs, materials requests, and evidence metadata. If file bytes are missing, the Hub reports the missing items rather than treating the metadata as a complete file.

**Export backup** produces JSON containing all project data and the selected files' binary contents (base64). **Import backup** restores both the metadata and file bytes for offline use and replaces the current Hub data. Imports support older v1/v2 backups that contain no evidence files. Complete backups are limited to 75 MB; the library's 50 MB content cap keeps ordinary complete exports within that bound, though JSON encoding adds overhead. Protect backup files because they contain original source material.

No hosted storage, server, sync, account, analytics, paid service, OCR, or image interpretation is used.

## Estimate drafts

Select **Create estimate** inside a project, enter a title, currency, and each work description, quantity, unit, and unit rate, then continue to review. UGX is the default; currency selection is saved per estimate. Decimal line calculations round to the currency's minor unit. Save only after reviewing the displayed total, scope, exclusions, and assumptions; saved estimates remain editable drafts in that project's timeline and are included in ordinary Hub backups.

No price or productivity rate is looked up, suggested, or inferred. Taxes, VAT, contingencies, retention, markup, overhead, and margin are never added automatically; enter any applicable amount explicitly as an itemized line. Write scope, exclusions, and assumptions yourself. Verify quantities, rates, tax treatment, scope, and contractual terms with authorised staff. This draft is not accounting or legal advice, and Conya does not send, sign, approve, or submit estimates. Markdown download and browser print/save-to-PDF are manual exports.

## Actual project costs

Select **Record actual cost** to enter a dated amount, category, description, currency, and optional vendor/reference. UGX is the initial currency; choose another supported currency when needed. Entries can be edited/corrected or archived and restored. Archived actuals stay in project history but are excluded from active totals. Link a selected receipt or other evidence file to a cost from the Project evidence section.

Active totals are shown separately for each currency. A variance is available only for actual records explicitly linked to an unchanged saved-estimate line with the same currency. An estimate-level link, unlinked entry, changed/removed line, or currency mismatch is shown without a variance. Conya does not allocate unlinked costs, convert currencies, or infer taxes/VAT, overhead, retention, markup, margin, market prices, exchange rates, or profit. These summaries are project records, not accounting advice or verified financial statements.

## Materials requests and delivery history

Use **Add materials request** in a project to record an item the site needs, its quantity and unit, optional needed-by date, plain-language purpose, and optional supplier/reference. New requests start as **Requested**. Edit a request to record its status as Ordered, Partially received, Received, or Cancelled; partial and received statuses require a received quantity. Each status or received-quantity change has a date and appears in the request's status history. Corrected entries remain in the history rather than being silently replaced.

Links are optional and user-selected: choose an estimate or estimate line, an existing actual cost, or associate evidence explicitly in **Project evidence**. The Hub does not infer a supplier, purchase, material quantity, delivery, price, or cost; it does not create purchase orders, contact suppliers, track stock/inventory, or act as accounting. Materials requests and their links/history are stored with project data in browser local storage and included in JSON backup/restore. They are not uploaded or synchronized. Browser data can be cleared or limited, so export and securely store a backup in an approved local location.
