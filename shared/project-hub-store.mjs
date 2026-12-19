import { evidenceMimeType, MAX_EVIDENCE_FILE_BYTES, MAX_EVIDENCE_FILES, MAX_LIBRARY_BYTES } from "./project-hub-evidence.mjs";

export function createProjectId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function createStore(initial = {}) {
  return {
    version: 6,
    projects: Array.isArray(initial.projects) ? initial.projects : [],
    records: Array.isArray(initial.records) ? initial.records : [],
    activities: Array.isArray(initial.activities) ? initial.activities : [],
    evidence: Array.isArray(initial.evidence) ? initial.evidence : [],
    estimates: Array.isArray(initial.estimates) ? initial.estimates : [],
    costs: Array.isArray(initial.costs) ? initial.costs : [],
    materialRequests: Array.isArray(initial.materialRequests) ? initial.materialRequests : [],
  };
}

export function migrateStore(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Invalid project Hub data.");
  }
  if (!Array.isArray(value.projects) || !Array.isArray(value.records)) {
    throw new Error("Invalid project Hub data.");
  }
  if (value.version !== 1 && value.version !== 2 && value.version !== 3 && value.version !== 4 && value.version !== 5 && value.version !== 6) {
    throw new Error("Unsupported project Hub data version.");
  }
  if (value.version === 2 && !Array.isArray(value.activities)) {
    throw new Error("Invalid project Hub activities.");
  }
  if (value.version === 3 && (!Array.isArray(value.activities) || !Array.isArray(value.evidence))) {
    throw new Error("Invalid project Hub evidence data.");
  }
  if (value.version === 4 && (!Array.isArray(value.activities) || !Array.isArray(value.evidence) || !Array.isArray(value.estimates))) {
    throw new Error("Invalid project Hub estimate data.");
  }
  if (value.version === 5 && (!Array.isArray(value.activities) || !Array.isArray(value.evidence) || !Array.isArray(value.estimates) || !Array.isArray(value.costs))) {
    throw new Error("Invalid project Hub cost data.");
  }
  if (value.version === 6 && (!Array.isArray(value.activities) || !Array.isArray(value.evidence) || !Array.isArray(value.estimates) || !Array.isArray(value.costs) || !Array.isArray(value.materialRequests))) {
    throw new Error("Invalid project Hub materials data.");
  }
  const store = {
    version: 6,
    projects: value.projects,
    records: value.records,
    activities: value.version === 1 ? [] : value.activities,
    evidence: value.version >= 3 ? value.evidence : [],
    estimates: value.version >= 4 ? value.estimates : [],
    costs: value.version >= 5 ? value.costs : [],
    materialRequests: value.version === 6 ? value.materialRequests : [],
  };
  validateStoredEstimates(store);
  validateStoredCosts(store);
  validateStoredMaterialRequests(store);
  validateEvidenceLinks(store);
  return store;
}

function validateEvidenceLinks(store) {
  if (store.evidence.length > MAX_EVIDENCE_FILES) throw new Error("The evidence library contains too many files.");
  const ids = new Set();
  let totalBytes = 0;
  for (const entry of store.evidence) {
    if (
      !entry ||
      typeof entry !== "object" ||
      typeof entry.id !== "string" ||
      !entry.id ||
      ids.has(entry.id) ||
      typeof entry.projectId !== "string" ||
      typeof entry.fileName !== "string" ||
      typeof entry.mimeType !== "string" ||
      !Number.isSafeInteger(entry.size) ||
      entry.size < 1 ||
      entry.size > MAX_EVIDENCE_FILE_BYTES ||
      typeof entry.createdAt !== "string"
    ) {
      throw new Error("Invalid project Hub evidence entry.");
    }
    evidenceMimeType(entry.fileName, entry.mimeType);
    if (/[/\\\u0000-\u001f]/.test(entry.fileName) || entry.fileName.length > 255) {
      throw new Error("Invalid project Hub evidence file name.");
    }
    ids.add(entry.id);
    totalBytes += entry.size;
    if (totalBytes > MAX_LIBRARY_BYTES) throw new Error("The evidence library exceeds its storage limit.");
    if (!getProject(store, entry.projectId)) throw new Error("Evidence must belong to an existing project.");
    const recordId = typeof entry.recordId === "string" ? entry.recordId : "";
    const activityId = typeof entry.activityId === "string" ? entry.activityId : "";
    const costId = typeof entry.costId === "string" ? entry.costId : "";
    const materialRequestId = typeof entry.materialRequestId === "string" ? entry.materialRequestId : "";
    if ([recordId, activityId, costId, materialRequestId].filter(Boolean).length > 1) {
      throw new Error("Evidence can link to one record, follow-up, cost entry, or materials request.");
    }
    if (recordId) {
      const record = store.records.find((item) => item.id === recordId);
      if (!record || record.projectId !== entry.projectId) throw new Error("Linked record must belong to the evidence project.");
    }
    if (activityId) {
      const activity = store.activities.find((item) => item.id === activityId);
      if (!activity || activity.projectId !== entry.projectId) throw new Error("Linked follow-up must belong to the evidence project.");
    }
    if (costId) {
      const cost = store.costs.find((item) => item.id === costId);
      if (!cost || cost.projectId !== entry.projectId) throw new Error("Linked cost entry must belong to the evidence project.");
    }
    if (materialRequestId) {
      const request = store.materialRequests.find((item) => item.id === materialRequestId);
      if (!request || request.projectId !== entry.projectId) throw new Error("Linked materials request must belong to the evidence project.");
    }
  }
}

export function addEvidence(store, input) {
  if (!getProject(store, input.projectId)) throw new Error("Project was not found.");
  if (
    typeof input.fileName !== "string" ||
    !input.fileName.trim() ||
    input.fileName.trim().length > 255 ||
    /[/\\\u0000-\u001f]/.test(input.fileName)
  ) {
    throw new Error("Evidence file name is invalid.");
  }
  const mimeType = evidenceMimeType(input.fileName, input.mimeType);
  if (!Number.isSafeInteger(input.size) || input.size < 1 || input.size > MAX_EVIDENCE_FILE_BYTES) {
    throw new Error("Evidence file size is invalid or exceeds the per-file limit.");
  }
  if (store.evidence.length >= MAX_EVIDENCE_FILES) throw new Error("The evidence library has reached its file limit.");
  if (store.evidence.reduce((total, entry) => total + entry.size, 0) + input.size > MAX_LIBRARY_BYTES) {
    throw new Error("The evidence library has reached its storage limit.");
  }
  const recordId = input.recordId?.trim() ?? "";
  const activityId = input.activityId?.trim() ?? "";
  const costId = input.costId?.trim() ?? "";
  const materialRequestId = input.materialRequestId?.trim() ?? "";
  if ([recordId, activityId, costId, materialRequestId].filter(Boolean).length > 1) {
    throw new Error("Choose one linked record, follow-up, cost entry, or materials request.");
  }
  if (recordId) {
    const record = store.records.find((item) => item.id === recordId);
    if (!record || record.projectId !== input.projectId) throw new Error("Linked record must belong to this project.");
  }
  if (activityId) {
    const activity = store.activities.find((item) => item.id === activityId);
    if (!activity || activity.projectId !== input.projectId) throw new Error("Linked follow-up must belong to this project.");
  }
  if (costId) {
    const cost = store.costs.find((item) => item.id === costId);
    if (!cost || cost.projectId !== input.projectId) throw new Error("Linked cost entry must belong to this project.");
  }
  if (materialRequestId) {
    const request = store.materialRequests.find((item) => item.id === materialRequestId);
    if (!request || request.projectId !== input.projectId) throw new Error("Linked materials request must belong to this project.");
  }
  const evidence = {
    id: input.id?.trim() || createProjectId(),
    projectId: input.projectId,
    recordId,
    activityId,
    costId,
    materialRequestId,
    fileName: input.fileName.trim(),
    mimeType,
    size: input.size,
    createdAt: new Date().toISOString(),
  };
  if (store.evidence.some((entry) => entry.id === evidence.id)) {
    throw new Error("Evidence identifier already exists.");
  }
  return {
    store: { ...store, evidence: [evidence, ...store.evidence] },
    evidence,
  };
}

export function updateEvidenceLink(store, evidenceId, input) {
  const current = store.evidence.find((item) => item.id === evidenceId);
  if (!current) throw new Error("Evidence file was not found.");
  const recordId = input.recordId?.trim() ?? "";
  const activityId = input.activityId?.trim() ?? "";
  const costId = input.costId?.trim() ?? "";
  const materialRequestId = input.materialRequestId?.trim() ?? "";
  if ([recordId, activityId, costId, materialRequestId].filter(Boolean).length > 1) {
    throw new Error("Choose one linked record, follow-up, cost entry, or materials request.");
  }
  if (recordId) {
    const record = store.records.find((item) => item.id === recordId);
    if (!record || record.projectId !== current.projectId) throw new Error("Linked record must belong to this project.");
  }
  if (activityId) {
    const activity = store.activities.find((item) => item.id === activityId);
    if (!activity || activity.projectId !== current.projectId) throw new Error("Linked follow-up must belong to this project.");
  }
  if (costId) {
    const cost = store.costs.find((item) => item.id === costId);
    if (!cost || cost.projectId !== current.projectId) throw new Error("Linked cost entry must belong to this project.");
  }
  if (materialRequestId) {
    const request = store.materialRequests.find((item) => item.id === materialRequestId);
    if (!request || request.projectId !== current.projectId) throw new Error("Linked materials request must belong to this project.");
  }
  const evidence = store.evidence.map((item) =>
    item.id === evidenceId ? { ...item, recordId, activityId, costId, materialRequestId, updatedAt: new Date().toISOString() } : item,
  );
  return { ...store, evidence };
}

export function removeEvidence(store, evidenceId) {
  return { ...store, evidence: store.evidence.filter((entry) => entry.id !== evidenceId) };
}

export function evidenceForProject(store, projectId) {
  return store.evidence
    .filter((entry) => entry.projectId === projectId)
    .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
}

export function evidenceForRecord(store, recordId) {
  return store.evidence.filter((entry) => entry.recordId === recordId);
}

export function evidenceForActivity(store, activityId) {
  return store.evidence.filter((entry) => entry.activityId === activityId);
}

export function evidenceForCost(store, costId) {
  return store.evidence.filter((entry) => entry.costId === costId);
}

export function evidenceForMaterialRequest(store, materialRequestId) {
  return store.evidence.filter((entry) => entry.materialRequestId === materialRequestId);
}

export function evidenceByteCount(store, projectId) {
  return evidenceForProject(store, projectId).reduce((total, entry) => total + entry.size, 0);
}

export function validateEvidenceBackup(store, files) {
  if (!Array.isArray(files)) throw new Error("Backup evidence files are missing.");
  const expected = new Map(store.evidence.map((entry) => [entry.id, entry]));
  if (files.length !== expected.size) throw new Error("Backup evidence file count does not match its index.");
  const seen = new Set();
  for (const file of files) {
    const entry = expected.get(file?.id);
    if (!entry || seen.has(file.id) || typeof file.data !== "string") {
      throw new Error("Backup contains an invalid evidence file.");
    }
    seen.add(file.id);
    if (file.fileName !== entry.fileName || file.mimeType !== entry.mimeType || file.size !== entry.size) {
      throw new Error("Backup evidence metadata does not match its index.");
    }
  }
}

export function getProject(store, projectId) {
  return store.projects.find((project) => project.id === projectId) ?? null;
}

const MAX_ESTIMATE_LINES = 100;
const MAX_ESTIMATE_MINOR_UNITS = BigInt(Number.MAX_SAFE_INTEGER);

function currencyFractionDigits(currency) {
  if (typeof currency !== "string" || !/^[A-Z]{3}$/.test(currency)) {
    throw new Error("Choose a three-letter currency code.");
  }
  try {
    return new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions().maximumFractionDigits;
  } catch {
    throw new Error("Choose a currency code supported by this browser.");
  }
}

function parseDecimal(value, label) {
  if (typeof value !== "string" || !/^\d{1,12}(?:\.\d{1,6})?$/.test(value.trim())) {
    throw new Error(`${label} must be a non-negative number with up to 6 decimal places.`);
  }
  const [whole, fraction = ""] = value.trim().split(".");
  return { coefficient: BigInt(`${whole}${fraction}`), scale: fraction.length };
}

function roundedProductMinor(quantity, unitRate, fractionDigits) {
  const quantityValue = parseDecimal(quantity, "Quantity");
  const rateValue = parseDecimal(unitRate, "Unit rate");
  if (quantityValue.coefficient <= 0n) throw new Error("Quantity must be greater than zero.");
  const product = quantityValue.coefficient * rateValue.coefficient;
  const decimalPlaces = quantityValue.scale + rateValue.scale;
  const divisorPower = decimalPlaces - fractionDigits;
  const rounded = divisorPower > 0
    ? (product + (10n ** BigInt(divisorPower)) / 2n) / (10n ** BigInt(divisorPower))
    : product * (10n ** BigInt(-divisorPower));
  if (rounded > MAX_ESTIMATE_MINOR_UNITS) {
    throw new Error("A line amount is too large to calculate safely.");
  }
  return rounded;
}

function validateEstimateDraft(input) {
  if (!input || typeof input !== "object") throw new Error("Estimate details are missing.");
  const title = typeof input.title === "string" ? input.title.trim() : "";
  if (!title || title.length > 200) throw new Error("Estimate title must be 1–200 characters.");
  const currency = typeof input.currency === "string" ? input.currency.trim().toUpperCase() : "";
  const fractionDigits = currencyFractionDigits(currency);
  if (!Array.isArray(input.items) || input.items.length < 1 || input.items.length > MAX_ESTIMATE_LINES) {
    throw new Error(`Add 1–${MAX_ESTIMATE_LINES} estimate line items.`);
  }
  const itemIds = new Set();
  const items = input.items.map((item) => {
    if (!item || typeof item !== "object") throw new Error("Estimate line item is invalid.");
    const description = typeof item.description === "string" ? item.description.trim() : "";
    const unit = typeof item.unit === "string" ? item.unit.trim() : "";
    if (!description || description.length > 500) throw new Error("Each line needs a description of 1–500 characters.");
    if (!unit || unit.length > 30) throw new Error("Each line needs a unit of 1–30 characters.");
    const quantity = typeof item.quantity === "string" ? item.quantity.trim() : "";
    const unitRate = typeof item.unitRate === "string" ? item.unitRate.trim() : "";
    const amountMinor = roundedProductMinor(quantity, unitRate, fractionDigits);
    const id = typeof item.id === "string" && item.id.trim() ? item.id.trim() : createProjectId();
    if (itemIds.has(id)) throw new Error("Estimate line identifiers must be unique.");
    itemIds.add(id);
    return { id, description, quantity, unit, unitRate, amountMinor: amountMinor.toString() };
  });
  const scope = typeof input.scope === "string" ? input.scope.trim() : "";
  const exclusions = typeof input.exclusions === "string" ? input.exclusions.trim() : "";
  const assumptions = typeof input.assumptions === "string" ? input.assumptions.trim() : "";
  if (scope.length > 10_000 || exclusions.length > 10_000 || assumptions.length > 10_000) {
    throw new Error("Scope, exclusions, and assumptions must each be 10,000 characters or fewer.");
  }
  const totalMinor = items.reduce((total, item) => total + BigInt(item.amountMinor), 0n);
  if (totalMinor > MAX_ESTIMATE_MINOR_UNITS) throw new Error("The estimate total is too large to calculate safely.");
  return { title, currency, items, scope, exclusions, assumptions, totalMinor: totalMinor.toString() };
}

function validateStoredEstimates(store) {
  if (!Array.isArray(store.estimates)) throw new Error("Invalid project Hub estimate data.");
  const estimateIds = new Set();
  for (const estimate of store.estimates) {
    if (
      !estimate ||
      typeof estimate !== "object" ||
      typeof estimate.id !== "string" ||
      !estimate.id ||
      estimateIds.has(estimate.id) ||
      typeof estimate.projectId !== "string" ||
      typeof estimate.createdAt !== "string" ||
      typeof estimate.updatedAt !== "string" ||
      estimate.status !== "draft"
    ) {
      throw new Error("Invalid project Hub estimate.");
    }
    if (!getProject(store, estimate.projectId)) throw new Error("Estimate must belong to an existing project.");
    if (!Array.isArray(estimate.items) || estimate.items.some((item) =>
      !item ||
      typeof item.id !== "string" ||
      !item.id.trim() ||
      typeof item.amountMinor !== "string"
    )) {
      throw new Error("Invalid stored estimate line item.");
    }
    const validated = validateEstimateDraft(estimate);
    if (
      typeof estimate.totalMinor !== "string" ||
      estimate.totalMinor !== validated.totalMinor ||
      estimate.items.some((item, index) => item.amountMinor !== validated.items[index].amountMinor)
    ) {
      throw new Error("Stored estimate totals do not match its line items.");
    }
    estimateIds.add(estimate.id);
  }
}

export function calculateEstimate(input) {
  const validated = validateEstimateDraft(input);
  return {
    currency: validated.currency,
    fractionDigits: currencyFractionDigits(validated.currency),
    items: validated.items.map((item) => ({ ...item, amountMinor: BigInt(item.amountMinor) })),
    totalMinor: BigInt(validated.totalMinor),
  };
}

export function formatEstimateCurrency(amountMinor, currency) {
  const fractionDigits = currencyFractionDigits(currency);
  const amount = typeof amountMinor === "bigint" ? amountMinor : BigInt(amountMinor);
  if (amount > MAX_ESTIMATE_MINOR_UNITS || amount < -MAX_ESTIMATE_MINOR_UNITS) {
    throw new Error("The amount is too large to display safely.");
  }
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency,
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(Number(amount) / (10 ** fractionDigits));
}

export function addEstimate(store, input) {
  if (!input || typeof input !== "object") throw new Error("Estimate details are missing.");
  if (!getProject(store, input.projectId)) throw new Error("Project was not found.");
  const details = validateEstimateDraft(input);
  const id = typeof input.id === "string" && input.id.trim() ? input.id.trim() : createProjectId();
  const estimate = {
    id,
    projectId: input.projectId,
    ...details,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    status: "draft",
  };
  if (store.estimates.some((item) => item.id === estimate.id)) throw new Error("Estimate identifier already exists.");
  return { store: { ...store, estimates: [estimate, ...store.estimates] }, estimate };
}

export function updateEstimate(store, estimateId, input) {
  const current = store.estimates.find((item) => item.id === estimateId);
  if (!current) throw new Error("Estimate was not found.");
  const details = validateEstimateDraft(input);
  const estimate = { ...current, ...details, updatedAt: new Date().toISOString() };
  return {
    store: { ...store, estimates: store.estimates.map((item) => item.id === estimateId ? estimate : item) },
    estimate,
  };
}

export function estimatesForProject(store, projectId) {
  return store.estimates
    .filter((estimate) => estimate.projectId === projectId)
    .sort((a, b) => (b.updatedAt || b.createdAt || "").localeCompare(a.updatedAt || a.createdAt || ""));
}

export const COST_CATEGORIES = ["Materials", "Labour", "Equipment", "Transport", "Subcontractor", "Other"];
const MAX_COST_MINOR_UNITS = BigInt(Number.MAX_SAFE_INTEGER);

function costAmountMinor(amount, currency) {
  const fractionDigits = currencyFractionDigits(currency);
  const parsed = parseDecimal(amount, "Amount");
  if (parsed.scale > fractionDigits) {
    throw new Error(`Amount can have no more than ${fractionDigits} decimal places in ${currency}.`);
  }
  const minor = parsed.coefficient * (10n ** BigInt(fractionDigits - parsed.scale));
  if (minor <= 0n) throw new Error("Amount must be greater than zero.");
  if (minor > MAX_COST_MINOR_UNITS) throw new Error("Amount is too large to save safely.");
  return minor;
}

function validCostDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function validateCostDetails(store, input, existing = null) {
  if (!input || typeof input !== "object") throw new Error("Cost entry details are missing.");
  const date = typeof input.date === "string" ? input.date.trim() : "";
  if (!validCostDate(date)) throw new Error("Enter a valid cost date.");
  const category = typeof input.category === "string" ? input.category.trim() : "";
  if (!COST_CATEGORIES.includes(category)) throw new Error("Choose a cost category.");
  const description = typeof input.description === "string" ? input.description.trim() : "";
  if (!description || description.length > 500) throw new Error("Description must be 1–500 characters.");
  const currency = typeof input.currency === "string" ? input.currency.trim().toUpperCase() : "";
  const amountMinor = costAmountMinor(input.amount, currency);
  const vendor = typeof input.vendor === "string" ? input.vendor.trim() : "";
  const reference = typeof input.reference === "string" ? input.reference.trim() : "";
  if (vendor.length > 200 || reference.length > 200) throw new Error("Vendor and reference must each be 200 characters or fewer.");
  const estimateId = typeof input.estimateId === "string" ? input.estimateId.trim() : "";
  const estimateLineId = typeof input.estimateLineId === "string" ? input.estimateLineId.trim() : "";
  let estimateLineDescription = "";
  if (estimateLineId && !estimateId) throw new Error("Choose a saved estimate before linking an estimate line.");
  if (estimateId) {
    const estimate = store.estimates.find((item) => item.id === estimateId);
    if (!estimate || estimate.projectId !== input.projectId) throw new Error("Linked estimate must belong to this project.");
    if (estimateLineId) {
      const line = estimate.items.find((item) => item.id === estimateLineId);
      if (line) {
        estimateLineDescription = line.description;
      } else if (existing?.estimateId === estimateId && existing?.estimateLineId === estimateLineId) {
        estimateLineDescription = existing.estimateLineDescription;
      } else {
        throw new Error("Choose an estimate line that is still available.");
      }
    }
  }
  return {
    date,
    category,
    description,
    amountMinor: amountMinor.toString(),
    currency,
    vendor,
    reference,
    estimateId,
    estimateLineId,
    estimateLineDescription,
  };
}

function validateStoredCosts(store) {
  if (!Array.isArray(store.costs)) throw new Error("Invalid project Hub cost data.");
  const ids = new Set();
  const totals = new Map();
  for (const cost of store.costs) {
    if (
      !cost ||
      typeof cost !== "object" ||
      typeof cost.id !== "string" ||
      !cost.id ||
      ids.has(cost.id) ||
      typeof cost.projectId !== "string" ||
      typeof cost.createdAt !== "string" ||
      typeof cost.updatedAt !== "string" ||
      typeof cost.archived !== "boolean" ||
      typeof cost.amountMinor !== "string" ||
      !/^[1-9]\d*$/.test(cost.amountMinor) ||
      BigInt(cost.amountMinor) > MAX_COST_MINOR_UNITS ||
      typeof cost.estimateLineDescription !== "string" ||
      cost.estimateLineDescription.length > 500
    ) {
      throw new Error("Invalid stored project cost entry.");
    }
    if (!getProject(store, cost.projectId)) throw new Error("Cost entry must belong to an existing project.");
    currencyFractionDigits(cost.currency);
    if (!validCostDate(cost.date)) throw new Error("Stored cost date is invalid.");
    if (!COST_CATEGORIES.includes(cost.category)) throw new Error("Stored cost category is invalid.");
    if (typeof cost.description !== "string" || !cost.description.trim() || cost.description.length > 500) {
      throw new Error("Stored cost description is invalid.");
    }
    if (typeof cost.vendor !== "string" || cost.vendor.length > 200 || typeof cost.reference !== "string" || cost.reference.length > 200) {
      throw new Error("Stored cost vendor or reference is invalid.");
    }
    if (cost.estimateLineId && !cost.estimateId) throw new Error("Stored estimate line has no estimate link.");
    if (!cost.estimateLineId && cost.estimateLineDescription) throw new Error("Stored estimate scope has no estimate line link.");
    if (cost.estimateId) {
      const estimate = store.estimates.find((item) => item.id === cost.estimateId);
      if (!estimate || estimate.projectId !== cost.projectId) throw new Error("Linked estimate must belong to the cost project.");
      if (cost.estimateLineId && !cost.estimateLineDescription) {
        throw new Error("Stored estimate line scope is missing.");
      }
    }
    if (!cost.archived) {
      const key = `${cost.projectId}\u0000${cost.currency}`;
      const total = (totals.get(key) ?? 0n) + BigInt(cost.amountMinor);
      if (total > MAX_COST_MINOR_UNITS) throw new Error("Active cost total is too large to calculate safely.");
      totals.set(key, total);
    }
    ids.add(cost.id);
  }
}

function validateActiveCostTotal(store, candidate, excludedId = "") {
  if (candidate.archived) return;
  const total = store.costs
    .filter((item) => item.id !== excludedId && item.projectId === candidate.projectId && item.currency === candidate.currency && !item.archived)
    .reduce((sum, item) => sum + BigInt(item.amountMinor), BigInt(candidate.amountMinor));
  if (total > MAX_COST_MINOR_UNITS) throw new Error("Active cost total is too large to calculate safely.");
}

export function addCost(store, input) {
  if (!input || typeof input !== "object") throw new Error("Cost entry details are missing.");
  if (!getProject(store, input.projectId)) throw new Error("Project was not found.");
  const details = validateCostDetails(store, input);
  const id = typeof input.id === "string" && input.id.trim() ? input.id.trim() : createProjectId();
  const cost = {
    id,
    projectId: input.projectId,
    ...details,
    archived: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  validateActiveCostTotal(store, cost);
  if (store.costs.some((item) => item.id === cost.id)) throw new Error("Cost entry identifier already exists.");
  return { store: { ...store, costs: [cost, ...store.costs] }, cost };
}

export function updateCost(store, costId, input) {
  const current = store.costs.find((item) => item.id === costId);
  if (!current) throw new Error("Cost entry was not found.");
  const details = validateCostDetails(store, { ...input, projectId: current.projectId }, current);
  const cost = { ...current, ...details, updatedAt: new Date().toISOString() };
  validateActiveCostTotal(store, cost, costId);
  return {
    store: { ...store, costs: store.costs.map((item) => item.id === costId ? cost : item) },
    cost,
  };
}

export function archiveCost(store, costId, archived = true) {
  const current = store.costs.find((item) => item.id === costId);
  if (!current) throw new Error("Cost entry was not found.");
  const cost = { ...current, archived: Boolean(archived), updatedAt: new Date().toISOString() };
  validateActiveCostTotal(store, cost, costId);
  return {
    ...store,
    costs: store.costs.map((item) => item.id === costId ? cost : item),
  };
}

export function costsForProject(store, projectId) {
  return store.costs
    .filter((cost) => cost.projectId === projectId)
    .sort((a, b) => (b.date || "").localeCompare(a.date || "") || (b.createdAt || "").localeCompare(a.createdAt || ""));
}

export function costSummaryForProject(store, projectId) {
  const totals = new Map();
  for (const cost of costsForProject(store, projectId)) {
    if (cost.archived) continue;
    totals.set(cost.currency, (totals.get(cost.currency) ?? 0n) + BigInt(cost.amountMinor));
  }
  return [...totals.entries()]
    .sort(([currencyA], [currencyB]) => currencyA.localeCompare(currencyB))
    .map(([currency, totalMinor]) => ({ currency, totalMinor }));
}

export function compareCostsToEstimates(store, projectId) {
  const comparisons = [];
  const activeCosts = costsForProject(store, projectId).filter((cost) => !cost.archived && cost.estimateId && cost.estimateLineId);
  for (const estimate of estimatesForProject(store, projectId)) {
    for (const line of estimate.items) {
      const linked = activeCosts.filter((cost) => cost.estimateId === estimate.id && cost.estimateLineId === line.id);
      if (!linked.length) {
        comparisons.push({
          estimateId: estimate.id,
          estimateTitle: estimate.title,
          estimateLineId: line.id,
          description: line.description,
          estimateCurrency: estimate.currency,
          estimateMinor: BigInt(line.amountMinor),
          actualCurrency: "",
          actualMinor: null,
          varianceMinor: null,
          status: "no-actual",
        });
        continue;
      }
      const matchingScope = linked.filter((cost) => cost.estimateLineDescription === line.description);
      const changedScope = linked.filter((cost) => cost.estimateLineDescription !== line.description);
      const byCurrency = new Map();
      for (const cost of matchingScope) {
        byCurrency.set(cost.currency, [...(byCurrency.get(cost.currency) ?? []), cost]);
      }
      for (const [currency, costs] of byCurrency) {
        const actualMinor = costs.reduce((total, cost) => total + BigInt(cost.amountMinor), 0n);
        const sameCurrency = currency === estimate.currency;
        comparisons.push({
          estimateId: estimate.id,
          estimateTitle: estimate.title,
          estimateLineId: line.id,
          description: line.description,
          estimateCurrency: estimate.currency,
          estimateMinor: BigInt(line.amountMinor),
          actualCurrency: currency,
          actualMinor,
          varianceMinor: sameCurrency ? actualMinor - BigInt(line.amountMinor) : null,
          status: sameCurrency ? "compared" : "currency-mismatch",
        });
      }
      if (changedScope.length) {
        const changedCurrencies = [...new Set(changedScope.map((cost) => cost.currency))];
        for (const currency of changedCurrencies) {
          comparisons.push({
            estimateId: estimate.id,
            estimateTitle: estimate.title,
            estimateLineId: line.id,
            description: line.description,
            estimateCurrency: estimate.currency,
            estimateMinor: BigInt(line.amountMinor),
            actualCurrency: currency,
            actualMinor: changedScope
              .filter((cost) => cost.currency === currency)
              .reduce((total, cost) => total + BigInt(cost.amountMinor), 0n),
            varianceMinor: null,
            status: "scope-changed",
          });
        }
      }
    }
  }
  for (const cost of activeCosts) {
    const estimate = store.estimates.find((item) => item.id === cost.estimateId);
    if (estimate && estimate.items.some((line) => line.id === cost.estimateLineId)) continue;
    comparisons.push({
      estimateId: estimate?.id ?? cost.estimateId,
      estimateTitle: estimate?.title ?? "Saved estimate",
      estimateLineId: cost.estimateLineId,
      description: cost.estimateLineDescription || cost.description,
      estimateCurrency: estimate?.currency ?? "",
      estimateMinor: null,
      actualCurrency: cost.currency,
      actualMinor: BigInt(cost.amountMinor),
      varianceMinor: null,
      status: "estimate-line-missing",
    });
  }
  return comparisons;
}

export const MATERIAL_REQUEST_STATUSES = ["requested", "ordered", "partially-received", "received", "cancelled"];

function compareMaterialQuantities(left, right) {
  const first = parseDecimal(left, "Quantity");
  const second = parseDecimal(right, "Quantity");
  const scale = Math.max(first.scale, second.scale);
  const firstValue = first.coefficient * (10n ** BigInt(scale - first.scale));
  const secondValue = second.coefficient * (10n ** BigInt(scale - second.scale));
  return firstValue < secondValue ? -1 : firstValue > secondValue ? 1 : 0;
}

function validateMaterialRequestDetails(store, input, existing = null) {
  if (!input || typeof input !== "object") throw new Error("Materials request details are missing.");
  if (!getProject(store, input.projectId)) throw new Error("Project was not found.");
  const item = typeof input.item === "string" ? input.item.trim() : "";
  if (!item || item.length > 200) throw new Error("Material or item must be 1–200 characters.");
  const quantity = typeof input.quantity === "string" ? input.quantity.trim() : "";
  const parsedQuantity = parseDecimal(quantity, "Quantity");
  if (parsedQuantity.coefficient <= 0n) throw new Error("Quantity must be greater than zero.");
  const unit = typeof input.unit === "string" ? input.unit.trim() : "";
  if (!unit || unit.length > 30) throw new Error("Unit must be 1–30 characters.");
  const neededBy = typeof input.neededBy === "string" ? input.neededBy.trim() : "";
  if (neededBy && !validCostDate(neededBy)) throw new Error("Enter a valid needed-by date.");
  const purpose = typeof input.purpose === "string" ? input.purpose.trim() : "";
  const supplier = typeof input.supplier === "string" ? input.supplier.trim() : "";
  const reference = typeof input.reference === "string" ? input.reference.trim() : "";
  if (purpose.length > 1000) throw new Error("Purpose and notes must be 1,000 characters or fewer.");
  if (supplier.length > 200 || reference.length > 200) throw new Error("Supplier and reference must each be 200 characters or fewer.");
  const status = typeof input.status === "string" ? input.status : "";
  if (!MATERIAL_REQUEST_STATUSES.includes(status)) throw new Error("Choose a materials request status.");
  const receivedQuantityInput = typeof input.receivedQuantity === "string" ? input.receivedQuantity.trim() : "";
  let receivedQuantity = receivedQuantityInput ? receivedQuantityInput : "0";
  const parsedReceived = parseDecimal(receivedQuantity, "Received quantity");
  if (parsedReceived.coefficient === 0n) receivedQuantity = "0";
  if (compareMaterialQuantities(receivedQuantity, quantity) > 0) {
    throw new Error("Received quantity cannot be greater than the requested quantity.");
  }
  if (status === "partially-received" && (parsedReceived.coefficient <= 0n || compareMaterialQuantities(receivedQuantity, quantity) >= 0)) {
    throw new Error("Enter a received quantity greater than zero and less than the requested quantity for a partial receipt.");
  }
  if (status === "received" && compareMaterialQuantities(receivedQuantity, quantity) !== 0) {
    throw new Error("Received quantity must match the requested quantity when marked received.");
  }
  if ((status === "requested" || status === "ordered") && parsedReceived.coefficient !== 0n) {
    throw new Error("Received quantity is only used for partial, received, or cancelled requests.");
  }

  const estimateId = typeof input.estimateId === "string" ? input.estimateId.trim() : "";
  const estimateLineId = typeof input.estimateLineId === "string" ? input.estimateLineId.trim() : "";
  let estimateLineDescription = "";
  if (estimateLineId && !estimateId) throw new Error("Choose a saved estimate before linking an estimate line.");
  if (estimateId) {
    const estimate = store.estimates.find((candidate) => candidate.id === estimateId);
    if (!estimate || estimate.projectId !== input.projectId) throw new Error("Linked estimate must belong to this project.");
    if (estimateLineId) {
      const line = estimate.items.find((candidate) => candidate.id === estimateLineId);
      if (line) {
        estimateLineDescription = line.description;
      } else if (existing?.estimateId === estimateId && existing?.estimateLineId === estimateLineId) {
        estimateLineDescription = existing.estimateLineDescription;
      } else {
        throw new Error("Choose an estimate line that is still available.");
      }
    }
  }

  const costId = typeof input.costId === "string" ? input.costId.trim() : "";
  if (costId) {
    const cost = store.costs.find((candidate) => candidate.id === costId);
    if (!cost || cost.projectId !== input.projectId) throw new Error("Linked actual cost must belong to this project.");
  }
  return { item, quantity, unit, neededBy, purpose, supplier, reference, status, receivedQuantity, estimateId, estimateLineId, estimateLineDescription, costId };
}

function validateStoredMaterialRequests(store) {
  if (!Array.isArray(store.materialRequests)) throw new Error("Invalid project Hub materials data.");
  const ids = new Set();
  for (const request of store.materialRequests) {
    if (
      !request ||
      typeof request !== "object" ||
      typeof request.id !== "string" ||
      !request.id ||
      ids.has(request.id) ||
      typeof request.projectId !== "string" ||
      typeof request.createdAt !== "string" ||
      typeof request.updatedAt !== "string" ||
      !Array.isArray(request.statusHistory) ||
      request.statusHistory.length < 1 ||
      request.statusHistory.length > 1000 ||
      typeof request.estimateLineDescription !== "string" ||
      request.estimateLineDescription.length > 500
    ) {
      throw new Error("Invalid stored materials request.");
    }
    if (!getProject(store, request.projectId)) throw new Error("Materials request must belong to an existing project.");
    const validated = validateMaterialRequestDetails(store, request, request);
    if (validated.item !== request.item || validated.quantity !== request.quantity || validated.unit !== request.unit) {
      throw new Error("Stored materials request details are invalid.");
    }
    for (const entry of request.statusHistory) {
      if (
        !entry ||
        typeof entry !== "object" ||
        !MATERIAL_REQUEST_STATUSES.includes(entry.status) ||
        !validCostDate(entry.date) ||
        typeof entry.receivedQuantity !== "string" ||
        typeof entry.note !== "string" ||
        entry.note.length > 500
      ) {
        throw new Error("Invalid materials request status history.");
      }
      const received = parseDecimal(entry.receivedQuantity, "Received quantity");
      if (compareMaterialQuantities(entry.receivedQuantity, request.quantity) > 0) {
        throw new Error("Materials request history cannot exceed the requested quantity.");
      }
      if (entry.status === "partially-received" && (received.coefficient <= 0n || compareMaterialQuantities(entry.receivedQuantity, request.quantity) >= 0)) {
        throw new Error("Materials request history has an invalid partial receipt.");
      }
      if (entry.status === "received" && compareMaterialQuantities(entry.receivedQuantity, request.quantity) !== 0) {
        throw new Error("Materials request history has an invalid received quantity.");
      }
      if ((entry.status === "requested" || entry.status === "ordered") && received.coefficient !== 0n) {
        throw new Error("Materials request history has a received quantity before delivery.");
      }
    }
    if (request.statusHistory[0].status !== "requested") throw new Error("Materials request history must start as requested.");
    const latest = request.statusHistory[request.statusHistory.length - 1];
    if (latest.status !== request.status || latest.receivedQuantity !== request.receivedQuantity) {
      throw new Error("Materials request status does not match its history.");
    }
    ids.add(request.id);
  }
}

export function addMaterialRequest(store, input) {
  const details = validateMaterialRequestDetails(store, input);
  const id = typeof input.id === "string" && input.id.trim() ? input.id.trim() : createProjectId();
  if (store.materialRequests.some((request) => request.id === id)) throw new Error("Materials request identifier already exists.");
  const now = new Date().toISOString();
  const statusDate = typeof input.statusDate === "string" && input.statusDate.trim() ? input.statusDate.trim() : localDateString(new Date());
  if (!validCostDate(statusDate)) throw new Error("Enter a valid status date.");
  if (details.status !== "requested") throw new Error("New materials requests must start as requested.");
  const request = {
    id,
    projectId: input.projectId,
    ...details,
    statusHistory: [{ status: "requested", date: statusDate, receivedQuantity: "0", note: "Request created" }],
    createdAt: now,
    updatedAt: now,
  };
  const nextStore = { ...store, materialRequests: [request, ...store.materialRequests] };
  validateStoredMaterialRequests(nextStore);
  return { store: nextStore, request };
}

export function updateMaterialRequest(store, requestId, input) {
  const current = store.materialRequests.find((request) => request.id === requestId);
  if (!current) throw new Error("Materials request was not found.");
  const details = validateMaterialRequestDetails(store, { ...input, projectId: current.projectId }, current);
  const statusHistory = current.statusHistory.map((entry) => ({ ...entry }));
  const statusNote = typeof input.statusNote === "string" ? input.statusNote.trim() : "";
  if (details.status !== current.status || details.receivedQuantity !== current.receivedQuantity || statusNote) {
    const statusDate = typeof input.statusDate === "string" ? input.statusDate.trim() : "";
    if (!validCostDate(statusDate)) throw new Error("Enter a valid status date.");
    if (statusNote.length > 500) throw new Error("Status note must be 500 characters or fewer.");
    statusHistory.push({
      status: details.status,
      date: statusDate,
      receivedQuantity: details.receivedQuantity,
      note: statusNote || (details.status === current.status ? "Received quantity corrected" : "Status updated"),
    });
  }
  const request = { ...current, ...details, statusHistory, updatedAt: new Date().toISOString() };
  const nextStore = {
    ...store,
    materialRequests: store.materialRequests.map((item) => item.id === requestId ? request : item),
  };
  validateStoredMaterialRequests(nextStore);
  return {
    store: nextStore,
    request,
  };
}

export function materialRequestsForProject(store, projectId) {
  return store.materialRequests
    .filter((request) => request.projectId === projectId)
    .sort((a, b) => (b.updatedAt || b.createdAt || "").localeCompare(a.updatedAt || a.createdAt || ""));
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
    ...estimatesForProject(store, projectId).map((estimate) => ({
      kind: "estimate",
      id: estimate.id,
      date: estimate.updatedAt || estimate.createdAt || "",
      estimate,
    })),
    ...costsForProject(store, projectId).map((cost) => ({
      kind: "cost",
      id: cost.id,
      date: cost.date || cost.createdAt || "",
      cost,
    })),
    ...materialRequestsForProject(store, projectId).map((request) => ({
      kind: "material-request",
      id: request.id,
      date: request.updatedAt || request.createdAt || "",
      materialRequest: request,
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

const RECORD_TYPES = new Set(["daily-log", "rfi", "variation", "checklist", "method-statement"]);

export function saveMessageToStore(store, origin, message, allowedOrigins = CHILD_ORIGINS) {
  if (!allowedOrigins.has(origin)) {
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
