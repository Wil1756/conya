import test from "node:test";
import assert from "node:assert/strict";
import {
  addCost,
  addMaterialRequest,
  addActivity,
  addEstimate,
  addEvidence,
  addProject,
  addRecord,
  archiveCost,
  calculateEstimate,
  compareCostsToEstimates,
  costSummaryForProject,
  costsForProject,
  createStore,
  estimatesForProject,
  evidenceForActivity,
  evidenceForCost,
  evidenceForMaterialRequest,
  evidenceForProject,
  evidenceForRecord,
  isActivityOverdue,
  formatEstimateCurrency,
  migrateStore,
  materialRequestsForProject,
  openItemsForProject,
  recordsForProject,
  saveMessageToStore,
  timelineForProject,
  updateEvidenceLink,
  updateActivity,
  updateCost,
  updateMaterialRequest,
  updateEstimate,
  updateRecord,
  validateEvidenceBackup,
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
  assert.equal(migrated.version, 6);
  assert.deepEqual(migrated.projects, legacy.projects);
  assert.deepEqual(migrated.records, legacy.records);
  assert.deepEqual(migrated.activities, []);
  assert.deepEqual(migrated.evidence, []);
  const phaseSix = migrateStore({
    ...legacy,
    version: 2,
    activities: [{ id: "a1", projectId: "p1", title: "Legacy action" }],
  });
  assert.equal(phaseSix.version, 6);
  assert.deepEqual(phaseSix.activities, [{ id: "a1", projectId: "p1", title: "Legacy action" }]);
  assert.deepEqual(phaseSix.evidence, []);
  assert.throws(() => migrateStore({ ...legacy, version: 99 }), /Unsupported/);
  assert.throws(() => migrateStore({ ...legacy, version: 2 }), /activities/);
});

test("evidence belongs to one project and links only to its records or follow-ups", () => {
  const first = addProject(createStore(), { name: "Evidence project" });
  const other = addProject(first.store, { name: "Other project" });
  const record = addRecord(first.store, {
    projectId: first.project.id,
    type: "checklist",
    title: "Concrete checklist",
    summary: "Review the pour.",
  }).record;
  const activity = addActivity(
    { ...first.store, records: [record] },
    { projectId: first.project.id, kind: "action", title: "Review curing" },
  ).activity;
  const projectStore = { ...first.store, projects: other.store.projects, records: [record], activities: [activity] };
  const saved = addEvidence(
    projectStore,
    {
      projectId: first.project.id,
      recordId: record.id,
      fileName: "pour.jpg",
      mimeType: "image/jpeg",
      size: 3,
    },
  );
  const withActionFile = addEvidence(saved.store, {
    projectId: first.project.id,
    activityId: activity.id,
    fileName: "spec.txt",
    mimeType: "text/plain",
    size: 5,
  });
  assert.equal(evidenceForProject(withActionFile.store, first.project.id).length, 2);
  assert.equal(evidenceForRecord(withActionFile.store, record.id).length, 1);
  assert.equal(evidenceForActivity(withActionFile.store, activity.id).length, 1);
  assert.throws(() => addEvidence(saved.store, {
    projectId: other.project.id,
    recordId: record.id,
    fileName: "cross-project.pdf",
    mimeType: "application/pdf",
    size: 10,
  }), /belong to this project/);
  assert.throws(() => addEvidence(saved.store, {
    projectId: first.project.id,
    recordId: record.id,
    activityId: activity.id,
    fileName: "ambiguous.txt",
    mimeType: "text/plain",
    size: 1,
  }), /one linked record/);
  assert.throws(() => migrateStore({
    ...withActionFile.store,
    evidence: [{ ...withActionFile.store.evidence[0], activityId: "foreign-id" }],
  }), /follow-up must belong/);

  const relinked = updateEvidenceLink(withActionFile.store, saved.evidence.id, { activityId: activity.id });
  assert.equal(evidenceForRecord(relinked, record.id).length, 0);
  assert.equal(evidenceForActivity(relinked, activity.id).length, 2);
  const reloaded = migrateStore(JSON.parse(JSON.stringify(relinked)));
  assert.equal(evidenceForProject(reloaded, first.project.id).length, 2);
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

test("estimate calculations use decimal arithmetic and round to the selected currency minor unit", () => {
  const usd = calculateEstimate({
    title: "Concrete works",
    currency: "USD",
    items: [
      { id: "a", description: "Concrete", quantity: "0.1", unit: "m3", unitRate: "0.1" },
      { id: "b", description: "Formwork", quantity: "3", unit: "m2", unitRate: "12.345" },
    ],
  });
  assert.deepEqual(usd.items.map((item) => item.amountMinor), [1n, 3704n]);
  assert.equal(usd.totalMinor, 3705n);

  const ugx = calculateEstimate({
    title: "Small quantities",
    currency: "UGX",
    items: [{ id: "a", description: "Aggregate", quantity: "1.5", unit: "t", unitRate: "1" }],
  });
  assert.equal(ugx.items[0].amountMinor, 2n);
  assert.equal(ugx.fractionDigits, 0);
  assert.match(formatEstimateCurrency(ugx.totalMinor, "UGX"), /UGX|USh/);
  assert.match(formatEstimateCurrency(3705n, "USD"), /37\.05/);
});

test("estimates validate user-entered values and reject unsafe or malformed amounts", () => {
  const valid = {
    title: "Drainage works",
    currency: "UGX",
    items: [{ id: "a", description: "Excavate trench", quantity: "25", unit: "m", unitRate: "1000" }],
  };
  assert.throws(() => calculateEstimate({ ...valid, items: [] }), /Add 1/);
  assert.throws(() => calculateEstimate({ ...valid, items: [{ ...valid.items[0], quantity: "0" }] }), /greater than zero/);
  assert.throws(() => calculateEstimate({ ...valid, items: [{ ...valid.items[0], unitRate: "-1" }] }), /non-negative number/);
  assert.throws(() => calculateEstimate({ ...valid, items: [{ ...valid.items[0], quantity: "1e2" }] }), /non-negative number/);
  assert.throws(() => calculateEstimate({ ...valid, currency: "USDX" }), /three-letter currency/);
  assert.throws(() => calculateEstimate({
    ...valid,
    items: [{ ...valid.items[0], quantity: "999999999999", unitRate: "999999999999" }],
  }), /too large to calculate safely/);
});

test("estimates persist, migrate with previous Hub versions, and appear on only their project's timeline", () => {
  const first = addProject(createStore(), { name: "Estimate project" });
  const second = addProject(first.store, { name: "Other project" });
  const created = addEstimate(first.store, {
    projectId: first.project.id,
    title: "Culvert proposal",
    currency: "UGX",
    items: [{ id: "line-1", description: "Supply culvert", quantity: "12", unit: "m", unitRate: "25000" }],
    scope: "Install the listed culvert.",
    exclusions: "No additional work is included.",
    assumptions: "Quantities are based on the user's measurement.",
  });
  const edited = updateEstimate(created.store, created.estimate.id, {
    ...created.estimate,
    title: "Revised culvert proposal",
    items: [{ id: "line-1", description: "Supply culvert", quantity: "14", unit: "m", unitRate: "25000" }],
  });
  const reloaded = migrateStore(JSON.parse(JSON.stringify(edited.store)));
  assert.equal(reloaded.version, 6);
  assert.equal(estimatesForProject(reloaded, first.project.id)[0].title, "Revised culvert proposal");
  assert.equal(estimatesForProject(reloaded, first.project.id)[0].totalMinor, "350000");
  assert.deepEqual(timelineForProject(reloaded, first.project.id).map((entry) => entry.kind), ["estimate"]);
  assert.equal(timelineForProject(reloaded, second.project.id).length, 0);

  const phaseSeven = migrateStore({ ...created.store, version: 3, estimates: undefined });
  assert.deepEqual(phaseSeven.estimates, []);
  assert.equal(phaseSeven.evidence.length, created.store.evidence.length);
  const phaseEight = migrateStore({ ...created.store, version: 4, costs: undefined });
  assert.equal(phaseEight.estimates[0].title, created.estimate.title);
  assert.deepEqual(phaseEight.costs, []);
  assert.throws(() => migrateStore({
    ...edited.store,
    estimates: [{ ...edited.estimate, totalMinor: "1" }],
  }), /totals do not match/);
});

test("cost entries validate manual amounts and use exact currency minor units without inferred values", () => {
  const project = addProject(createStore(), { name: "Cost project" });
  const details = {
    projectId: project.project.id,
    date: "2026-12-14",
    category: "Materials",
    description: "Cement bags delivered",
    amount: "125000",
    currency: "UGX",
    vendor: "Local supplier",
    reference: "Receipt 018",
  };
  const saved = addCost(project.store, details);
  assert.equal(saved.cost.amountMinor, "125000");
  assert.equal(saved.cost.archived, false);
  assert.equal(Object.hasOwn(saved.cost, "tax"), false);
  assert.equal(costSummaryForProject(saved.store, project.project.id)[0].totalMinor, 125000n);

  assert.throws(() => addCost(project.store, { ...details, amount: "0" }), /greater than zero/);
  assert.throws(() => addCost(project.store, { ...details, amount: "-5" }), /non-negative number/);
  assert.throws(() => addCost(project.store, { ...details, amount: "125000.5" }), /no more than 0 decimal places/);
  assert.throws(() => addCost(project.store, { ...details, date: "2026-02-30" }), /valid cost date/);
  assert.throws(() => addCost(project.store, { ...details, category: "Tax" }), /cost category/);
  assert.throws(() => addCost(project.store, { ...details, currency: "USDX" }), /three-letter currency/);

  const dollars = addCost(saved.store, { ...details, amount: "12.34", currency: "USD", category: "Other" });
  assert.equal(dollars.cost.amountMinor, "1234");
  assert.equal(costSummaryForProject(dollars.store, project.project.id).length, 2);
});

test("costs can be corrected, archived, restored, linked to evidence, and persist in migration", () => {
  const project = addProject(createStore(), { name: "Cost history project" });
  const created = addCost(project.store, {
    projectId: project.project.id,
    date: "2026-12-14",
    category: "Transport",
    description: "Material delivery",
    amount: "50000",
    currency: "UGX",
  });
  const evidence = addEvidence(created.store, {
    projectId: project.project.id,
    costId: created.cost.id,
    fileName: "receipt.pdf",
    mimeType: "application/pdf",
    size: 12,
  });
  assert.equal(evidenceForCost(evidence.store, created.cost.id).length, 1);
  assert.throws(() => addEvidence(evidence.store, {
    projectId: project.project.id,
    costId: "missing",
    recordId: "also-missing",
    fileName: "other.pdf",
    mimeType: "application/pdf",
    size: 12,
  }), /one linked record/);

  const corrected = updateCost(evidence.store, created.cost.id, {
    date: "2026-12-13",
    category: "Transport",
    description: "Corrected delivery amount",
    amount: "55000",
    currency: "UGX",
    vendor: "",
    reference: "Receipt corrected",
  });
  assert.equal(corrected.cost.amountMinor, "55000");
  assert.equal(corrected.cost.description, "Corrected delivery amount");
  const archived = archiveCost(corrected.store, created.cost.id);
  assert.equal(costSummaryForProject(archived, project.project.id).length, 0);
  assert.equal(costsForProject(archived, project.project.id)[0].archived, true);
  const restored = archiveCost(archived, created.cost.id, false);
  const reloaded = migrateStore(JSON.parse(JSON.stringify(restored)));
  assert.equal(reloaded.costs[0].amountMinor, "55000");
  assert.equal(evidenceForCost(reloaded, created.cost.id).length, 1);
  for (const version of [1, 2, 3, 4, 5]) {
    const old = {
      ...reloaded,
      version,
      activities: version === 1 ? undefined : reloaded.activities,
      evidence: version < 3 ? undefined : reloaded.evidence.map(({ costId, ...entry }) => entry),
      estimates: version < 4 ? undefined : reloaded.estimates,
      costs: version < 5 ? undefined : reloaded.costs,
      materialRequests: undefined,
    };
    const migrated = migrateStore(old);
    assert.deepEqual(migrated.costs, version < 5 ? [] : reloaded.costs);
    assert.equal(migrated.projects[0].id, project.project.id);
  }
});

test("materials requests validate quantities, dates, and partial receipt transitions", () => {
  const project = addProject(createStore(), { name: "Materials site" });
  const created = addMaterialRequest(project.store, {
    projectId: project.project.id,
    item: "Cement",
    quantity: "10",
    unit: "bags",
    neededBy: "2026-12-20",
    purpose: "Foundation blinding",
    status: "requested",
    receivedQuantity: "0",
    statusDate: "2026-12-14",
  });
  const ordered = updateMaterialRequest(created.store, created.request.id, {
    ...created.request,
    status: "ordered",
    statusDate: "2026-12-15",
  });
  const partial = updateMaterialRequest(ordered.store, created.request.id, {
    ...created.request,
    status: "partially-received",
    receivedQuantity: "4.5",
    statusDate: "2026-12-17",
    statusNote: "First delivery checked on site",
  });
  assert.equal(partial.request.statusHistory.length, 3);
  assert.equal(partial.request.statusHistory.at(-1).receivedQuantity, "4.5");
  assert.throws(() => updateMaterialRequest(partial.store, created.request.id, {
    ...partial.request,
    quantity: "4.4",
    receivedQuantity: "4",
    statusDate: "2026-12-18",
  }), /history cannot exceed the requested quantity/);
  assert.throws(() => updateMaterialRequest(partial.store, created.request.id, {
    ...partial.request,
    status: "partially-received",
    receivedQuantity: "10",
    statusDate: "2026-12-18",
  }), /less than the requested quantity/);
  assert.throws(() => updateMaterialRequest(partial.store, created.request.id, {
    ...partial.request,
    status: "received",
    receivedQuantity: "9",
    statusDate: "2026-12-18",
  }), /match the requested quantity/);

  const received = updateMaterialRequest(partial.store, created.request.id, {
    ...partial.request,
    status: "received",
    receivedQuantity: "10",
    statusDate: "2026-12-18",
  });
  const corrected = updateMaterialRequest(received.store, created.request.id, {
    ...received.request,
    item: "Cement (corrected)",
    status: "partially-received",
    receivedQuantity: "8",
    statusDate: "2026-12-19",
    statusNote: "Corrected after recount",
  });
  assert.equal(corrected.request.item, "Cement (corrected)");
  assert.equal(corrected.request.statusHistory.length, 5);
  assert.equal(corrected.request.statusHistory.at(-1).note, "Corrected after recount");
  assert.equal(materialRequestsForProject(corrected.store, project.project.id)[0].id, created.request.id);
  assert.equal(timelineForProject(corrected.store, project.project.id).some((entry) => entry.kind === "material-request"), true);
  assert.equal(migrateStore(JSON.parse(JSON.stringify(corrected.store))).materialRequests[0].receivedQuantity, "8");

  assert.throws(() => addMaterialRequest(project.store, {
    projectId: project.project.id, item: " ", quantity: "1", unit: "each", status: "requested", receivedQuantity: "0",
  }), /1–200 characters/);
  assert.throws(() => addMaterialRequest(project.store, {
    projectId: project.project.id, item: "Sand", quantity: "0", unit: "m³", status: "requested", receivedQuantity: "0",
  }), /greater than zero/);
  assert.throws(() => addMaterialRequest(project.store, {
    projectId: project.project.id, item: "Sand", quantity: "2", unit: "", status: "requested", receivedQuantity: "0",
  }), /Unit must/);
  assert.throws(() => addMaterialRequest(project.store, {
    projectId: project.project.id, item: "Sand", quantity: "2", unit: "m³", neededBy: "2026-02-30", status: "requested", receivedQuantity: "0",
  }), /valid needed-by date/);
  assert.throws(() => addMaterialRequest(project.store, {
    projectId: project.project.id, item: "Sand", quantity: "2", unit: "m³", status: "received", receivedQuantity: "1",
  }), /match the requested quantity/);
});

test("materials requests link only to same-project estimate lines, actual costs, and evidence; v5 migration and backup keep links", () => {
  const project = addProject(createStore(), { name: "Materials links" });
  const otherProject = addProject(project.store, { name: "Separate site" });
  const estimate = addEstimate(project.store, {
    projectId: project.project.id,
    title: "Concrete work",
    currency: "UGX",
    items: [{ id: "cement-line", description: "Cement for foundation", quantity: "10", unit: "bags", unitRate: "30000" }],
  });
  const cost = addCost(estimate.store, {
    projectId: project.project.id,
    date: "2026-12-14",
    category: "Materials",
    description: "Cement delivery receipt",
    amount: "300000",
    currency: "UGX",
  });
  const request = addMaterialRequest(cost.store, {
    projectId: project.project.id,
    item: "Cement",
    quantity: "10",
    unit: "bags",
    status: "requested",
    receivedQuantity: "0",
    estimateId: estimate.estimate.id,
    estimateLineId: "cement-line",
    costId: cost.cost.id,
    statusDate: "2026-12-14",
  });
  const evidence = addEvidence(request.store, {
    projectId: project.project.id,
    materialRequestId: request.request.id,
    fileName: "delivery.pdf",
    mimeType: "application/pdf",
    size: 12,
  });
  const linkedStore = { ...evidence.store, projects: otherProject.store.projects };
  assert.equal(evidenceForMaterialRequest(evidence.store, request.request.id).length, 1);
  assert.throws(() => addMaterialRequest(linkedStore, {
    projectId: project.project.id,
    item: "Sand",
    quantity: "1",
    unit: "m³",
    status: "requested",
    receivedQuantity: "0",
    estimateId: estimate.estimate.id,
    estimateLineId: "missing-line",
  }), /estimate line that is still available/);
  assert.throws(() => addMaterialRequest(linkedStore, {
    projectId: otherProject.project.id,
    item: "Sand",
    quantity: "1",
    unit: "m³",
    status: "requested",
    receivedQuantity: "0",
    estimateId: estimate.estimate.id,
  }), /estimate must belong/);
  assert.throws(() => addMaterialRequest(linkedStore, {
    projectId: otherProject.project.id,
    item: "Sand",
    quantity: "1",
    unit: "m³",
    status: "requested",
    receivedQuantity: "0",
    costId: cost.cost.id,
  }), /actual cost must belong/);
  assert.throws(() => addEvidence(linkedStore, {
    projectId: otherProject.project.id,
    materialRequestId: request.request.id,
    fileName: "foreign.pdf",
    mimeType: "application/pdf",
    size: 12,
  }), /materials request must belong/);

  const backup = JSON.parse(JSON.stringify({
    ...evidence.store,
    evidenceFiles: [{ id: evidence.store.evidence[0].id, fileName: "delivery.pdf", mimeType: "application/pdf", size: 12, data: "JVBERi0x" }],
  }));
  const restored = migrateStore(backup);
  validateEvidenceBackup(restored, backup.evidenceFiles);
  assert.equal(restored.materialRequests[0].estimateLineId, "cement-line");
  assert.equal(restored.materialRequests[0].costId, cost.cost.id);
  assert.equal(evidenceForMaterialRequest(restored, request.request.id).length, 1);

  const phaseNine = migrateStore({
    ...restored,
    version: 5,
    materialRequests: undefined,
    evidence: restored.evidence.map(({ materialRequestId, ...entry }) => entry),
  });
  assert.deepEqual(phaseNine.materialRequests, []);
  assert.equal(phaseNine.costs[0].id, cost.cost.id);
});

test("estimate comparisons require an explicit line link, unchanged scope, and matching currency", () => {
  const project = addProject(createStore(), { name: "Variance project" });
  const estimate = addEstimate(project.store, {
    projectId: project.project.id,
    title: "Drainage estimate",
    currency: "UGX",
    items: [
      { id: "line-a", description: "Supply culvert", quantity: "10", unit: "m", unitRate: "10000" },
      { id: "line-b", description: "Excavate trench", quantity: "5", unit: "m", unitRate: "2000" },
    ],
  });
  const linked = addCost(estimate.store, {
    projectId: project.project.id,
    date: "2026-12-14",
    category: "Materials",
    description: "Culvert delivery",
    amount: "80000",
    currency: "UGX",
    estimateId: estimate.estimate.id,
    estimateLineId: "line-a",
  });
  const secondActual = addCost(linked.store, {
    projectId: project.project.id,
    date: "2026-12-14",
    category: "Transport",
    description: "Delivery charge",
    amount: "10000",
    currency: "UGX",
    estimateId: estimate.estimate.id,
    estimateLineId: "line-a",
  });
  const usd = addCost(secondActual.store, {
    projectId: project.project.id,
    date: "2026-12-14",
    category: "Materials",
    description: "Imported fittings",
    amount: "10.00",
    currency: "USD",
    estimateId: estimate.estimate.id,
    estimateLineId: "line-a",
  });
  const unlinked = addCost(usd.store, {
    projectId: project.project.id,
    date: "2026-12-14",
    category: "Labour",
    description: "Unassigned labour",
    amount: "15000",
    currency: "UGX",
  });
  const comparisons = compareCostsToEstimates(unlinked.store, project.project.id);
  assert.equal(comparisons.find((item) => item.actualCurrency === "UGX").actualMinor, 90000n);
  assert.equal(comparisons.find((item) => item.actualCurrency === "UGX").varianceMinor, -10000n);
  assert.equal(comparisons.find((item) => item.actualCurrency === "USD").status, "currency-mismatch");
  assert.equal(comparisons.find((item) => item.description === "Excavate trench").status, "no-actual");
  assert.equal(comparisons.length, 3);

  const changedEstimate = updateEstimate(usd.store, estimate.estimate.id, {
    ...estimate.estimate,
    items: [
      { id: "line-a", description: "Supply and install culvert", quantity: "10", unit: "m", unitRate: "10000" },
      estimate.estimate.items[1],
    ],
  });
  const changed = compareCostsToEstimates(changedEstimate.store, project.project.id);
  assert.ok(changed.filter((item) => item.status === "scope-changed").length);
  assert.ok(changed.filter((item) => item.status === "scope-changed").every((item) => item.varianceMinor === null));
  assert.throws(() => addCost(changedEstimate.store, {
    projectId: project.project.id,
    date: "2026-12-14",
    category: "Materials",
    description: "Cross-project",
    amount: "1",
    currency: "UGX",
    estimateId: "missing",
  }), /belong to this project/);
});
