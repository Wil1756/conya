import test from "node:test";
import assert from "node:assert/strict";
import {
  addProject,
  addRecord,
  createStore,
  openItemsForProject,
  recordsForProject,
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
