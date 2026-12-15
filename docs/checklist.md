# Conya Checklist

Phase 3 prototype for preparing a reviewable civil site checklist with local photo evidence and item notes.

Part of the [Conya site-supervisor workflow](../README.md): use the [Photo Report](photo-report.md) for daily records, the [RFI and Variation Drafter](rfi-drafter.md) for document-backed questions, and the [weekly report routine](weekly-report.md) to combine exported Markdown.

## Run locally

From the repository root:

```sh
npm install
npm run dev
```

Open [http://localhost:3000/checklist](http://localhost:3000/checklist). This tool needs no account, API key, database, or external service.

## Workflow

1. Select the concrete pour, excavation, health and safety, or quality assurance checklist, or add items to a custom checklist.
2. Record notes and attach JPEG, PNG, or WebP evidence to the relevant item. Photos are previewed locally.
3. Optionally select **Suggest from note**. Simple local phrase rules suggest **Suggested complete** or **Needs action** only when a clear positive or issue phrase is present in that item's note. Ambiguous notes leave the status unchanged. Choose or revise every status yourself.
4. Review the open-items summary and export a Markdown draft with checklist notes and photo filenames. You can also use **Share on WhatsApp** or **Copy message** to send a short text summary with status counts and the items that still need review or action.

## Privacy, review, and limitations

- Notes and photos remain in browser memory; no upload, API, database, or persistence is used. Reloading or closing the page discards the working session.
- The suggestion helper examines only explicit text in each checklist note. It is not AI and does not infer a site outcome, measurement, or compliance result. It does not inspect photo pixels.
- Photo previews are local object URLs. Markdown exports contain filenames as references only; image files are not embedded and must be retained separately.
- WhatsApp sharing sends text only. Photo filenames and counts are referenced but photo files are not attached. The text is built in the browser by `shared/record-sharing.mjs`; no WhatsApp API, account, or paid service is used. Opening WhatsApp sends the text under WhatsApp's own terms.
- A suggested status is not verified. The export is a draft for human review, not a regulatory/legal compliance determination or a replacement for applicable project procedures or qualified inspection.
- The prototype has no authentication, collaboration, audit history, persistent storage, offline asset management, or construction-system integration. Photo upload is limited to eight JPEG/PNG/WebP files per checklist, five MB per file and 12 MB total.
