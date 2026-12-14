"use client";

import { ChangeEvent, FormEvent, useEffect, useMemo, useRef, useState } from "react";
import {
  addProject,
  addRecord,
  createStore,
  openItemsForProject,
  recordsForProject,
  saveMessageToStore,
  updateRecord,
} from "../../../shared/project-hub-store.mjs";

type Project = {
  id: string;
  name: string;
  location: string;
  status: "active" | "planned" | "paused" | "closed";
  startDate: string;
  endDate: string;
  createdAt: string;
};

type HubRecord = {
  id: string;
  projectId: string;
  type: "daily-log" | "rfi" | "variation" | "checklist";
  title: string;
  summary: string;
  open: boolean;
  createdAt: string;
  updatedAt?: string;
};

type Store = { version: number; projects: Project[]; records: HubRecord[] };

const STORAGE_KEY = "conya-project-hub-v1";

const recordLabels: Record<HubRecord["type"], string> = {
  "daily-log": "Photo / daily report",
  rfi: "RFI draft",
  variation: "Variation draft",
  checklist: "Civil checklist",
};

function formatDate(value?: string) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(date);
}

export default function Home() {
  const [store, setStore] = useState<Store>(createStore());
  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [hydrated, setHydrated] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [projectName, setProjectName] = useState("");
  const [projectLocation, setProjectLocation] = useState("");
  const [projectStatus, setProjectStatus] = useState<Project["status"]>("active");
  const [projectStart, setProjectStart] = useState("");
  const [projectEnd, setProjectEnd] = useState("");

  const [recordType, setRecordType] = useState<HubRecord["type"]>("daily-log");
  const [recordTitle, setRecordTitle] = useState("");
  const [recordSummary, setRecordSummary] = useState("");
  const [recordOpen, setRecordOpen] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      const loaded = raw ? createStore(JSON.parse(raw) as Partial<Store>) : createStore();
      setStore(loaded as Store);
      setSelectedProjectId(loaded.projects[0]?.id ?? "");
    } catch {
      setError("Browser data could not be read. Check that local storage is allowed for this site.");
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch {
      setError("Changes could not be saved in this browser.");
    }
  }, [store, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    function receiveWorkflowSave(event: MessageEvent) {
      const result = saveMessageToStore(store, event.origin, event.data);
      if (!result.ok) {
        setError(result.error || "Rejected: invalid workflow save.");
        setNotice("");
        if (event.source && "postMessage" in event.source) {
          const source = event.source as Window;
          source.postMessage({
            channel: "conya-project-hub",
            version: 1,
            type: "project-record-save-rejected",
            error: result.error || "Rejected: invalid workflow save.",
          }, event.origin);
        }
        return;
      }
      setStore(result.store as Store);
      setNotice("Reviewed workflow result saved to project history.");
      setError("");
      if (event.source && "postMessage" in event.source) {
        const source = event.source as Window;
        source.postMessage({
          channel: "conya-project-hub",
          version: 1,
          type: "project-record-saved",
          recordId: result.record?.id,
        }, event.origin);
      }
    }
    window.addEventListener("message", receiveWorkflowSave);
    return () => window.removeEventListener("message", receiveWorkflowSave);
  }, [store, hydrated]);

  const selectedProject = useMemo(
    () => store.projects.find((project) => project.id === selectedProjectId) ?? null,
    [store.projects, selectedProjectId],
  );

  const projectRecords = useMemo(
    () => selectedProject ? recordsForProject(store, selectedProject.id) as HubRecord[] : [],
    [store, selectedProject],
  );

  const openItems = useMemo(
    () => selectedProject ? openItemsForProject(store, selectedProject.id) as HubRecord[] : [],
    [store, selectedProject],
  );

  function createProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    if (!projectName.trim()) {
      setError("Enter a project name.");
      return;
    }
    const result = addProject(store, {
      name: projectName,
      location: projectLocation,
      status: projectStatus,
      startDate: projectStart,
      endDate: projectEnd,
    });
    setStore(result.store as Store);
    setSelectedProjectId(result.project.id);
    setProjectName("");
    setProjectLocation("");
    setProjectStatus("active");
    setProjectStart("");
    setProjectEnd("");
    setNotice("Project created in this browser.");
  }

  function saveRecord(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    if (!selectedProject) {
      setError("Select or create a project first.");
      return;
    }
    if (!recordTitle.trim() || !recordSummary.trim()) {
      setError("Enter a record title and summary.");
      return;
    }
    const result = addRecord(store, {
      projectId: selectedProject.id,
      type: recordType,
      title: recordTitle,
      summary: recordSummary,
      open: recordOpen,
    });
    setStore(result.store as Store);
    setRecordTitle("");
    setRecordSummary("");
    setRecordOpen(false);
    setNotice("Reviewed record saved to project history.");
  }

  function closeRecord(record: HubRecord) {
    setStore(updateRecord(store, record.id, { open: false }) as Store);
    setNotice("Open item marked complete.");
  }

  function reopenRecord(record: HubRecord) {
    setStore(updateRecord(store, record.id, { open: true }) as Store);
    setNotice("Record returned to open items.");
  }

  function openWorkflow(port: number, project: Project) {
    const url = new URL(`http://localhost:${port}/`);
    url.searchParams.set("project", project.name);
    url.searchParams.set("projectId", project.id);
    url.searchParams.set("hubOrigin", "http://localhost:3003");
    window.open(url.toString(), "_blank");
  }

  function exportBackup() {
    const blob = new Blob([JSON.stringify(store, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `conya-project-hub-backup-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function importBackup(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setError("");
    setNotice("");
    try {
      const parsed = JSON.parse(await file.text()) as Partial<Store>;
      if (!Array.isArray(parsed.projects) || !Array.isArray(parsed.records)) {
        throw new Error("Invalid backup");
      }
      const restored = createStore(parsed) as Store;
      setStore(restored);
      setSelectedProjectId(restored.projects[0]?.id ?? "");
      setNotice("Backup restored.");
    } catch {
      setError("The selected file is not a valid Conya backup.");
    }
  }

  return (
    <main className="shell">
      <header className="topbar">
        <div className="brand">CONYA / PROJECT HUB</div>
        <div>
          <button className="button secondary" type="button" onClick={exportBackup}>Export backup</button>{" "}
          <button className="button secondary" type="button" onClick={() => fileInputRef.current?.click()}>Import backup</button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={importBackup}
            hidden
            aria-label="Import JSON backup"
          />
        </div>
      </header>

      <div className="layout">
        <aside className="sidebar" aria-label="Projects">
          <h2>Projects</h2>
          <div className="project-list">
            {store.projects.map((project) => (
              <button
                key={project.id}
                type="button"
                className={`project-button ${project.id === selectedProjectId ? "active" : ""}`}
                onClick={() => setSelectedProjectId(project.id)}
                aria-pressed={project.id === selectedProjectId}
              >
                {project.name}
                <small>{project.location || "Location not set"} · {project.status}</small>
              </button>
            ))}
          </div>
        </aside>

        <section className="content">
          {selectedProject ? (
            <>
              <div className="intro">
                <div>
                  <h1>{selectedProject.name}</h1>
                  <p className="muted">
                    {selectedProject.location || "Location not set"} · {selectedProject.status}
                    {selectedProject.startDate ? ` · Started ${selectedProject.startDate}` : ""}
                  </p>
                </div>
                <span className="badge">{projectRecords.length} saved records</span>
              </div>

              {notice && <div className="notice" role="status">{notice}</div>}
              {error && <div className="notice error" role="alert">{error}</div>}

              <div className="grid" aria-label="Project workflows">
                <article className="card workflow-card">
                  <h3>Photo / daily report</h3>
                  <p className="muted">Review photos and field notes into a dated daily record.</p>
                  <div className="workflow-actions">
                    <button className="link-button" type="button" onClick={() => openWorkflow(3000, selectedProject)}>Open workflow</button>
                  </div>
                </article>
                <article className="card workflow-card">
                  <h3>RFI / variation</h3>
                  <p className="muted">Draft a source-backed question or noncommittal variation response.</p>
                  <div className="workflow-actions">
                    <button className="link-button" type="button" onClick={() => openWorkflow(3001, selectedProject)}>Open workflow</button>
                  </div>
                </article>
                <article className="card workflow-card">
                  <h3>Civil checklist</h3>
                  <p className="muted">Record item notes, evidence references, statuses, and follow-up.</p>
                  <div className="workflow-actions">
                    <button className="link-button" type="button" onClick={() => openWorkflow(3002, selectedProject)}>Open workflow</button>
                  </div>
                </article>
              </div>

              <div className="columns">
                <section className="card">
                  <h2>Open items</h2>
                  {openItems.length ? (
                    <div className="record-list">
                      {openItems.map((record) => (
                        <article className="card record open" key={record.id}>
                          <div className="record-head">
                            <strong>{record.title}</strong>
                            <span className="badge open">Open</span>
                          </div>
                          <p>{record.summary}</p>
                          <small className="muted">{recordLabels[record.type]} · {formatDate(record.createdAt)}</small>
                          <p><button className="button secondary" type="button" onClick={() => closeRecord(record)}>Mark complete</button></p>
                        </article>
                      ))}
                    </div>
                  ) : (
                    <div className="empty">No open follow-up items. Add a saved record and mark it open when action is needed.</div>
                  )}
                </section>

                <section className="card">
                  <h2>Save a reviewed result</h2>
                  <form className="form" onSubmit={saveRecord}>
                    <label>
                      Workflow
                      <select value={recordType} onChange={(event) => setRecordType(event.target.value as HubRecord["type"])}>
                        <option value="daily-log">Photo / daily report</option>
                        <option value="rfi">RFI draft</option>
                        <option value="variation">Variation draft</option>
                        <option value="checklist">Civil checklist</option>
                      </select>
                    </label>
                    <label>
                      Record title
                      <input value={recordTitle} onChange={(event) => setRecordTitle(event.target.value)} placeholder="e.g. Friday pour review" />
                    </label>
                    <label>
                      Summary / review notes
                      <textarea value={recordSummary} onChange={(event) => setRecordSummary(event.target.value)} placeholder="Paste the reviewed outcome or concise findings. Keep source files separately." />
                    </label>
                    <label>
                      <span><input type="checkbox" checked={recordOpen} onChange={(event) => setRecordOpen(event.target.checked)} /> Follow-up is open</span>
                    </label>
                    <button className="button" type="submit">Save to project history</button>
                  </form>
                </section>
              </div>

              <section className="card" style={{ marginTop: 12 }}>
                <h2>Recent records</h2>
                {projectRecords.length ? (
                  <div className="record-list">
                    {projectRecords.map((record) => (
                      <details className="card record" key={record.id}>
                        <summary className="detail-summary">
                          <strong>{record.title}</strong>
                          {" · "}
                          <span className="muted">{recordLabels[record.type]} · {formatDate(record.createdAt)}</span>
                        </summary>
                        <p>{record.summary}</p>
                        <span className={`badge ${record.open ? "open" : ""}`}>{record.open ? "Open" : "Closed"}</span>
                        {record.open
                          ? <button className="button secondary" type="button" onClick={() => closeRecord(record)}>Mark complete</button>
                          : <button className="button secondary" type="button" onClick={() => reopenRecord(record)}>Reopen</button>}
                      </details>
                    ))}
                  </div>
                ) : (
                  <div className="empty">No records yet. Open a workflow, review the result, then save a concise record here.</div>
                )}
              </section>
            </>
          ) : (
            <div>
              <div className="intro">
                <div>
                  <h1>Project Hub</h1>
                  <p className="muted">Create a project to connect daily records, document drafts, and QA/checklist follow-up.</p>
                </div>
              </div>
              {notice && <div className="notice" role="status">{notice}</div>}
              {error && <div className="notice error" role="alert">{error}</div>}
              <div className="empty">No project selected. Create the first project below.</div>
            </div>
          )}

          <section className="card" style={{ marginTop: 12 }}>
            <h2>Create project</h2>
            <form className="form" onSubmit={createProject}>
              <div className="form-row">
                <label>
                  Project name
                  <input value={projectName} onChange={(event) => setProjectName(event.target.value)} placeholder="Project name" />
                </label>
                <label>
                  Site / location
                  <input value={projectLocation} onChange={(event) => setProjectLocation(event.target.value)} placeholder="Site or locality" />
                </label>
              </div>
              <div className="form-row">
                <label>
                  Status
                  <select value={projectStatus} onChange={(event) => setProjectStatus(event.target.value as Project["status"])}>
                    <option value="planned">Planned</option>
                    <option value="active">Active</option>
                    <option value="paused">Paused</option>
                    <option value="closed">Closed</option>
                  </select>
                </label>
                <label>
                  Start date
                  <input type="date" value={projectStart} onChange={(event) => setProjectStart(event.target.value)} />
                </label>
              </div>
              <label>
                End date
                <input type="date" value={projectEnd} onChange={(event) => setProjectEnd(event.target.value)} />
              </label>
              <button className="button" type="submit">Create project</button>
            </form>
          </section>

          <p className="muted" style={{ fontSize: 13 }}>
            Data stays in this browser profile. Export a JSON backup for data safety. This hub does not upload or sync site records.
          </p>
        </section>
      </div>
    </main>
  );
}
