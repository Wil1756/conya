import test from "node:test";
import assert from "node:assert/strict";
import {
  addProject,
  addRecord,
  createStore,
  openItemsForProject,
  recordsForProject,
  saveMessageToStore,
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
