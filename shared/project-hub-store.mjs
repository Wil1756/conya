export function createProjectId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function createStore(initial = {}) {
  return {
    version: 1,
    projects: Array.isArray(initial.projects) ? initial.projects : [],
    records: Array.isArray(initial.records) ? initial.records : [],
  };
}

export function getProject(store, projectId) {
  return store.projects.find((project) => project.id === projectId) ?? null;
}

export function addProject(store, input) {
  const project = {
    id: createProjectId(),
    name: input.name.trim(),
    location: input.location?.trim() ?? "",
    status: input.status || "active",
    startDate: input.startDate?.trim() ?? "",
    endDate: input.endDate?.trim() ?? "",
    createdAt: new Date().toISOString(),
  };
  return { store: { ...store, projects: [project, ...store.projects] }, project };
}

export function addRecord(store, input) {
  const record = {
    id: createProjectId(),
    projectId: input.projectId,
    type: input.type,
    title: input.title.trim(),
    summary: input.summary.trim(),
    open: Boolean(input.open),
    createdAt: new Date().toISOString(),
  };
  return { store: { ...store, records: [record, ...store.records] }, record };
}

export function updateRecord(store, recordId, patch) {
  const records = store.records.map((record) =>
    record.id === recordId ? { ...record, ...patch, updatedAt: new Date().toISOString() } : record,
  );
  return { ...store, records };
}

export function recordsForProject(store, projectId) {
  return store.records
    .filter((record) => record.projectId === projectId)
    .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
}

export function openItemsForProject(store, projectId) {
  return recordsForProject(store, projectId).filter((record) => record.open);
}

const CHILD_ORIGINS = new Set([
  "http://localhost:3000",
  "http://localhost:3001",
  "http://localhost:3002",
]);

const RECORD_TYPES = new Set(["daily-log", "rfi", "variation", "checklist"]);

export function saveMessageToStore(store, origin, message) {
  if (!CHILD_ORIGINS.has(origin)) {
    return { ok: false, error: "Rejected: workflow origin is not allowed." };
  }
  if (!message || typeof message !== "object") {
    return { ok: false, error: "Rejected: invalid save message." };
  }
  if (message.channel !== "conya-project-hub" || message.version !== 1 || message.type !== "project-record-save") {
    return { ok: false, error: "Rejected: invalid message schema." };
  }
  if (typeof message.projectId !== "string" || !getProject(store, message.projectId)) {
    return { ok: false, error: "Rejected: project was not found in this browser." };
  }
  const record = message.record;
  if (!record || typeof record !== "object") {
    return { ok: false, error: "Rejected: record is missing." };
  }
  if (!RECORD_TYPES.has(record.type)) {
    return { ok: false, error: "Rejected: workflow record type is not allowed." };
  }
  if (typeof record.title !== "string" || record.title.trim().length < 1 || record.title.trim().length > 200) {
    return { ok: false, error: "Rejected: record title must be 1–200 characters." };
  }
  if (typeof record.summary !== "string" || record.summary.trim().length < 1 || record.summary.trim().length > 10_000) {
    return { ok: false, error: "Rejected: record summary must be 1–10,000 characters." };
  }
  if (typeof record.open !== "boolean") {
    return { ok: false, error: "Rejected: open status must be true or false." };
  }
  const result = addRecord(store, {
    projectId: message.projectId,
    type: record.type,
    title: record.title,
    summary: record.summary,
    open: record.open,
  });
  return { ok: true, store: result.store, record: result.record };
}
