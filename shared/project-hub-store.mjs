export function createProjectId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function createStore(initial = {}) {
  return {
    version: 2,
    projects: Array.isArray(initial.projects) ? initial.projects : [],
    records: Array.isArray(initial.records) ? initial.records : [],
    activities: Array.isArray(initial.activities) ? initial.activities : [],
  };
}

export function migrateStore(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Invalid project Hub data.");
  }
  if (!Array.isArray(value.projects) || !Array.isArray(value.records)) {
    throw new Error("Invalid project Hub data.");
  }
  if (value.version !== 1 && value.version !== 2) {
    throw new Error("Unsupported project Hub data version.");
  }
  if (value.version === 2 && !Array.isArray(value.activities)) {
    throw new Error("Invalid project Hub activities.");
  }
  return {
    version: 2,
    projects: value.projects,
    records: value.records,
    activities: value.version === 2 ? value.activities : [],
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

export function addActivity(store, input) {
  if (!getProject(store, input.projectId)) throw new Error("Project was not found.");
  if (typeof input.title !== "string" || !input.title.trim() || input.title.trim().length > 200) {
    throw new Error("Activity title must be 1–200 characters.");
  }
  if (input.kind !== "milestone" && input.kind !== "action") {
    throw new Error("Activity type is not allowed.");
  }
  const dueDate = input.dueDate?.trim() ?? "";
  if (dueDate && !/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) throw new Error("Due date must be a calendar date.");
  const recordId = input.recordId?.trim() ?? "";
  if (recordId) {
    const source = store.records.find((record) => record.id === recordId);
    if (!source || source.projectId !== input.projectId) {
      throw new Error("Linked record must belong to this project.");
    }
  }
  const activity = {
    id: createProjectId(),
    projectId: input.projectId,
    kind: input.kind,
    title: input.title.trim(),
    dueDate,
    status: input.status === "complete" ? "complete" : "open",
    owner: input.owner?.trim() ?? "",
    notes: input.notes?.trim() ?? "",
    recordId,
    createdAt: new Date().toISOString(),
  };
  return { store: { ...store, activities: [activity, ...store.activities] }, activity };
}

export function updateActivity(store, activityId, patch) {
  const current = store.activities.find((activity) => activity.id === activityId);
  if (!current) return store;
  const next = { ...current, ...patch };
  if (typeof next.title !== "string" || !next.title.trim() || next.title.trim().length > 200) {
    throw new Error("Activity title must be 1–200 characters.");
  }
  if (next.kind !== "milestone" && next.kind !== "action") throw new Error("Activity type is not allowed.");
  if (next.status !== "open" && next.status !== "complete") throw new Error("Activity status is not allowed.");
  if (typeof next.dueDate !== "string" || (next.dueDate && !/^\d{4}-\d{2}-\d{2}$/.test(next.dueDate))) {
    throw new Error("Due date must be a calendar date.");
  }
  const recordId = typeof next.recordId === "string" ? next.recordId.trim() : "";
  if (recordId) {
    const source = store.records.find((record) => record.id === recordId);
    if (!source || source.projectId !== current.projectId) {
      throw new Error("Linked record must belong to this project.");
    }
  }
  const activities = store.activities.map((activity) =>
    activity.id === activityId
      ? {
          ...next,
          title: next.title.trim(),
          owner: typeof next.owner === "string" ? next.owner.trim() : "",
          notes: typeof next.notes === "string" ? next.notes.trim() : "",
          recordId,
          updatedAt: new Date().toISOString(),
        }
      : activity,
  );
  return { ...store, activities };
}

export function recordsForProject(store, projectId) {
  return store.records
    .filter((record) => record.projectId === projectId)
    .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
}

export function activitiesForProject(store, projectId) {
  return store.activities
    .filter((activity) => activity.projectId === projectId)
    .sort((a, b) => (a.dueDate || a.createdAt || "").localeCompare(b.dueDate || b.createdAt || ""));
}

export function timelineForProject(store, projectId) {
  const entries = [
    ...recordsForProject(store, projectId).map((record) => ({
      kind: "record",
      id: record.id,
      date: record.createdAt || "",
      record,
    })),
    ...activitiesForProject(store, projectId).map((activity) => ({
      kind: "activity",
      id: activity.id,
      date: activity.dueDate || activity.createdAt || "",
      activity,
    })),
  ];
  return entries.sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
}

function localDateString(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function isActivityOverdue(activity, today = localDateString(new Date())) {
  return activity.status !== "complete" && /^\d{4}-\d{2}-\d{2}$/.test(activity.dueDate) && activity.dueDate < today;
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
