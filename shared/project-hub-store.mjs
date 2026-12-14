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
