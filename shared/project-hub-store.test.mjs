import test from "node:test";
import assert from "node:assert/strict";
import {
  addActivity,
  addProject,
  addRecord,
  createStore,
  isActivityOverdue,
  migrateStore,
  openItemsForProject,
  recordsForProject,
  saveMessageToStore,
  timelineForProject,
  updateActivity,
  updateRecord,
} from "./project-hub-store.mjs";

test("a project keeps records and open items in project context", () => {
  let store = createStore();
  const projectResult = addProject(store, {
    name: "North Road Upgrade",
    location: "Local test site",
    status: "active",
  });
  store = projectResult.store;
  const project = projectResult.project;

  const recordResult = addRecord(store, {
    projectId: project.id,
    type: "daily-log",
    title: "Monday progress",
    summary: "Reinforcement checked.",
    open: false,
  });
  store = recordResult.store;
  store = addRecord(store, {
    projectId: project.id,
    type: "checklist",
    title: "Excavation review",
    summary: "Edge protection needs attention.",
    open: true,
  }).store;

  assert.equal(recordsForProject(store, project.id).length, 2);
  assert.equal(openItemsForProject(store, project.id).length, 1);
  assert.equal(openItemsForProject(store, "missing").length, 0);

  store = updateRecord(store, recordsForProject(store, project.id)[0].id, { open: false });
  assert.equal(openItemsForProject(store, project.id).length, 0);
});

test("Hub accepts all three demo record types only for an existing project", () => {
  const projectResult = addProject(createStore(), { name: "Test project", location: "Test site" });
  let store = projectResult.store;
  const project = projectResult.project;
  const cases = [
    ["http://localhost:3000", "daily-log", "Reviewed daily report", "Activities and defects reviewed."],
    ["http://localhost:3001", "rfi", "Reviewed RFI", "Questions and source pages reviewed."],
    ["http://localhost:3002", "checklist", "Reviewed checklist", "Checklist items reviewed."],
  ];

  for (const [origin, type, title, summary] of cases) {
    const result = saveMessageToStore(store, origin, {
      channel: "conya-project-hub",
      version: 1,
      type: "project-record-save",
      projectId: project.id,
      record: { type, title, summary, open: type === "checklist" },
    });
    assert.equal(result.ok, true);
    store = result.store;
  }

  assert.equal(recordsForProject(store, project.id).length, 3);
  assert.equal(recordsForProject(store, project.id)[0].projectId, project.id);
});

test("Hub rejects invalid origin, schema, project, and record bounds", () => {
  const projectResult = addProject(createStore(), { name: "Owned project" });
  const store = projectResult.store;
  const project = projectResult.project;
  const valid = {
    channel: "conya-project-hub",
    version: 1,
    type: "project-record-save",
    projectId: project.id,
    record: { type: "variation", title: "Variation review", summary: "Reviewed with source pages.", open: true },
  };

  assert.equal(saveMessageToStore(store, "https://example.com", valid).ok, false);
  assert.equal(saveMessageToStore(store, "http://localhost:3000", { ...valid, version: 2 }).ok, false);
  assert.equal(saveMessageToStore(store, "http://localhost:3001", { ...valid, projectId: "missing" }).ok, false);
  assert.equal(saveMessageToStore(store, "http://localhost:3002", {
    ...valid,
    record: { ...valid.record, summary: "x".repeat(10_001) },
  }).ok, false);
});

test("saved records survive a store reload reconstruction", () => {
  const projectResult = addProject(createStore(), { name: "Reload project" });
  let store = projectResult.store;
  const saved = saveMessageToStore(store, "http://localhost:3000", {
    channel: "conya-project-hub",
    version: 1,
    type: "project-record-save",
    projectId: projectResult.project.id,
    record: { type: "daily-log", title: "Reload check", summary: "Still present after reload.", open: false },
  });
  store = saved.store;
  const reloaded = createStore(JSON.parse(JSON.stringify(store)));
  assert.equal(recordsForProject(reloaded, projectResult.project.id).length, 1);
  assert.equal(recordsForProject(reloaded, projectResult.project.id)[0].title, "Reload check");
});

test("v1 browser data migrates without losing projects or records", () => {
  const legacy = {
    version: 1,
    projects: [{ id: "p1", name: "Legacy project" }],
    records: [{ id: "r1", projectId: "p1", title: "Legacy record" }],
  };
  const migrated = migrateStore(legacy);
  assert.equal(migrated.version, 2);
  assert.deepEqual(migrated.projects, legacy.projects);
  assert.deepEqual(migrated.records, legacy.records);
  assert.deepEqual(migrated.activities, []);
  assert.throws(() => migrateStore({ ...legacy, version: 99 }), /Unsupported/);
  assert.throws(() => migrateStore({ ...legacy, version: 2 }), /activities/);
});

test("activities can be created, edited, completed, reopened, and linked to project records", () => {
  const projectA = addProject(createStore(), { name: "Action project" });
  const projectB = addProject(projectA.store, { name: "Other project" });
  const recordResult = addRecord(projectB.store, {
    projectId: projectA.project.id,
    type: "checklist",
    title: "Drainage checklist",
    summary: "Check outlet protection.",
    open: true,
  });
  const record = recordResult.record;
  const created = addActivity(recordResult.store, {
    projectId: projectA.project.id,
    kind: "action",
    title: "Confirm outlet protection",
    dueDate: "2026-12-20",
    owner: "Site team",
    notes: "Before next inspection.",
    recordId: record.id,
  });
  assert.equal(created.activity.recordId, record.id);
  assert.equal(created.activity.status, "open");

  const edited = updateActivity(created.store, created.activity.id, { title: "Confirm protection", status: "complete" });
  const activity = edited.activities[0];
  assert.equal(activity.title, "Confirm protection");
  assert.equal(activity.status, "complete");
  assert.equal(activity.recordId, record.id);
  assert.throws(() => addActivity(edited, {
    projectId: projectB.project.id,
    kind: "action",
    title: "Cross-project link",
    recordId: record.id,
  }), /belong to this project/);

  const reloaded = migrateStore(JSON.parse(JSON.stringify(edited)));
  assert.equal(reloaded.activities[0].recordId, record.id);
  assert.equal(timelineForProject(reloaded, projectA.project.id).find((entry) => entry.kind === "activity").activity.id, activity.id);
});

test("project timeline sorts milestones, actions, and records newest-first", () => {
  const projectResult = addProject(createStore(), { name: "Timeline project" });
  const firstRecord = addRecord(projectResult.store, {
    projectId: projectResult.project.id,
    type: "daily-log",
    title: "First shift",
    summary: "Work started.",
  }).record;
  const storeWithActivity = addActivity(
    { ...projectResult.store, records: [firstRecord] },
    { projectId: projectResult.project.id, kind: "milestone", title: "Inspection", dueDate: "2026-12-15" },
  ).store;
  const timeline = timelineForProject({
    ...storeWithActivity,
    records: [{ ...firstRecord, createdAt: "2026-12-10T09:00:00.000Z" }],
    activities: storeWithActivity.activities.map((activity) => ({ ...activity, dueDate: "2026-12-20" })),
  }, projectResult.project.id);

  assert.deepEqual(timeline.map((entry) => entry.date), ["2026-12-20", "2026-12-10T09:00:00.000Z"]);
  assert.deepEqual(timeline.map((entry) => entry.kind), ["activity", "record"]);
});

test("overdue is date-based, ignores completed activities, and leaves undated actions open", () => {
  const openAction = { status: "open", dueDate: "2026-12-13" };
  assert.equal(isActivityOverdue(openAction, "2026-12-14"), true);
  assert.equal(isActivityOverdue(openAction, "2026-12-13"), false);
  assert.equal(isActivityOverdue({ ...openAction, status: "complete" }, "2026-12-14"), false);
  assert.equal(isActivityOverdue({ status: "open", dueDate: "" }, "2026-12-14"), false);
});
