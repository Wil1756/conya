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

## Storage and backup

Project and record metadata use `localStorage` under the key `conya-project-hub-v1`. It is not sent to a server, cloud service, model, or analytics system. Browser-local data can be lost if site data is cleared or a browser profile/device changes.

Use **Export backup** to download the full project and record store as JSON. Use **Import backup** to restore it. Import replaces the current browser store; export first if data may need to be retained.
