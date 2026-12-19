"use client";

import Link from "next/link";
import { ChangeEvent, FormEvent, useEffect, useMemo, useRef, useState } from "react";
import ConyaLogo from "../_components/conya-logo";
import HeaderMenu from "../_components/header-menu";
import SiteFooter from "../_components/site-footer";
import DateField from "../_components/date-field";
import InfrastructureModel, { MODEL_META, type ModelKind, type ModelMarker } from "../_components/infrastructure-model";
import {
  COST_CATEGORIES,
  MATERIAL_REQUEST_STATUSES,
  addProject,
  addActivity,
  addCost,
  addEstimate,
  addMaterialRequest,
  addRecord,
  archiveCost,
  activitiesForProject,
  calculateEstimate,
  compareCostsToEstimates,
  costSummaryForProject,
  costsForProject,
  addEvidence,
  createProjectId,
  createStore,
  estimatesForProject,
  evidenceByteCount,
  evidenceForActivity,
  evidenceForCost,
  evidenceForMaterialRequest,
  evidenceForProject,
  evidenceForRecord,
  formatEstimateCurrency,
  isActivityOverdue,
  migrateStore,
  materialRequestsForProject,
  openItemsForProject,
  removeEvidence,
  recordsForProject,
  saveMessageToStore,
  timelineForProject,
  updateActivity,
  updateCost,
  updateEstimate,
  updateMaterialRequest,
  updateEvidenceLink,
  updateRecord,
  validateEvidenceBackup,
} from "../../shared/project-hub-store.mjs";
import {
  blobToBase64,
  decodeBackupEvidenceFile,
  deleteEvidenceBlob,
  formatByteCount,
  getEvidenceBlob,
  MAX_BACKUP_BYTES,
  MAX_EVIDENCE_FILE_BYTES,
  MAX_EVIDENCE_FILES,
  MAX_LIBRARY_BYTES,
  replaceEvidenceBlobs,
  saveEvidenceBlob,
  validateEvidenceFile,
} from "../../shared/project-hub-evidence.mjs";
import { serviceBaseUrl } from "../../shared/service-urls.mjs";

// The tools are routes in this same app, so a save arrives from this origin.
function allowedWorkflowOrigins() {
  return new Set([window.location.origin]);
}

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
  type: "daily-log" | "rfi" | "variation" | "checklist" | "method-statement";
  title: string;
  summary: string;
  open: boolean;
  createdAt: string;
  updatedAt?: string;
};

type HubActivity = {
  id: string;
  projectId: string;
  kind: "milestone" | "action";
  title: string;
  dueDate: string;
  status: "open" | "complete";
  owner: string;
  notes: string;
  recordId: string;
  createdAt: string;
  updatedAt?: string;
};

type HubEvidence = {
  id: string;
  projectId: string;
  recordId: string;
  activityId: string;
  costId: string;
  materialRequestId: string;
  fileName: string;
  mimeType: string;
  size: number;
  createdAt: string;
  updatedAt?: string;
};

type EstimateLine = {
  id: string;
  description: string;
  quantity: string;
  unit: string;
  unitRate: string;
  amountMinor: string;
};

type HubEstimate = {
  id: string;
  projectId: string;
  title: string;
  currency: string;
  items: EstimateLine[];
  scope: string;
  exclusions: string;
  assumptions: string;
  totalMinor: string;
  status: "draft";
  createdAt: string;
  updatedAt: string;
};

type HubCost = {
  id: string;
  projectId: string;
  date: string;
  category: string;
  description: string;
  amountMinor: string;
  currency: string;
  vendor: string;
  reference: string;
  estimateId: string;
  estimateLineId: string;
  estimateLineDescription: string;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
};

type MaterialRequestStatus = "requested" | "ordered" | "partially-received" | "received" | "cancelled";
type HubMaterialRequest = {
  id: string;
  projectId: string;
  item: string;
  quantity: string;
  unit: string;
  neededBy: string;
  purpose: string;
  supplier: string;
  reference: string;
  status: MaterialRequestStatus;
  receivedQuantity: string;
  estimateId: string;
  estimateLineId: string;
  estimateLineDescription: string;
  costId: string;
  statusHistory: { status: MaterialRequestStatus; date: string; receivedQuantity: string; note: string }[];
  createdAt: string;
  updatedAt: string;
};

type Store = {
  version: number;
  projects: Project[];
  records: HubRecord[];
  activities: HubActivity[];
  evidence: HubEvidence[];
  estimates: HubEstimate[];
  costs: HubCost[];
  materialRequests: HubMaterialRequest[];
};
type TimelineEntry =
  | { kind: "record"; id: string; date: string; record: HubRecord }
  | { kind: "activity"; id: string; date: string; activity: HubActivity }
  | { kind: "estimate"; id: string; date: string; estimate: HubEstimate }
  | { kind: "cost"; id: string; date: string; cost: HubCost }
  | { kind: "material-request"; id: string; date: string; materialRequest: HubMaterialRequest };
type TimelineFilter = "all" | "open" | "overdue" | "complete";
type HubTab = "overview" | "timeline" | "evidence" | "estimates" | "costs" | "materials";

const STORAGE_KEY = "conya-project-hub-v1";
const EVIDENCE_ACCEPT = ".jpg,.jpeg,.png,.webp,.pdf,.txt,application/pdf,text/plain,image/jpeg,image/png,image/webp";
const ESTIMATE_CURRENCIES = ["UGX", "USD", "KES", "TZS", "EUR", "GBP"];

function createEstimateLine(): EstimateLine {
  return { id: createProjectId(), description: "", quantity: "", unit: "", unitRate: "", amountMinor: "0" };
}

const recordLabels: Record<HubRecord["type"], string> = {
  "daily-log": "Photo / daily report",
  rfi: "RFI draft",
  variation: "Variation draft",
  checklist: "Civil checklist",
  "method-statement": "Method statement",
};

const materialStatusLabels: Record<MaterialRequestStatus, string> = {
  requested: "Requested",
  ordered: "Ordered",
  "partially-received": "Partially received",
  received: "Received",
  cancelled: "Cancelled",
};

function formatDate(value?: string) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(date);
}

function formatDueDate(value?: string) {
  if (!value) return "No due date";
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return value;
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(year, month - 1, day));
}

function localDateValue() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function ModelIcon({ kind }: { kind: ModelKind }) {
  if (kind === "building") {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 20V8l8-4 8 4v12" /><path d="M9 20v-6h6v6" /><path d="M8 10h.01M16 10h.01" />
      </svg>
    );
  }
  if (kind === "water") {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11Z" /><path d="M9 14a3 3 0 0 0 3 3" />
      </svg>
    );
  }
  if (kind === "safety") {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 3 3 8v5c0 5 4 7 9 8 5-1 9-3 9-8V8z" /><path d="m8.5 12 2.5 2.5 4.5-5" />
      </svg>
    );
  }
  if (kind === "bridge") {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 17h18" /><path d="M5 17V9" /><path d="M19 17V9" /><path d="M5 9h14" /><path d="M9 17V12" /><path d="M15 17V12" />
      </svg>
    );
  }
  if (kind === "dam") {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 20V6l8-3 8 3v14" /><path d="M4 20h16" /><path d="M12 3v17" />
      </svg>
    );
  }
  if (kind === "remodel") {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 20V10l6-4v14" /><path d="M10 20V6l10-3v17" /><path d="M13 10h4" /><path d="M13 14h4" />
      </svg>
    );
  }
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 20 9 4h6l5 16" /><path d="M7.5 13h9" /><path d="M6 17h12" />
    </svg>
  );
}

function minorUnitsInput(value: string, currency: string) {
  const digits = new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions().maximumFractionDigits;
  if (typeof digits !== "number") throw new Error("Currency precision is unavailable.");
  const amount = BigInt(value).toString().padStart(digits + 1, "0");
  if (!digits) return amount;
  return `${amount.slice(0, -digits)}.${amount.slice(-digits)}`.replace(/\.?0+$/, "");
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
  const [activityKind, setActivityKind] = useState<HubActivity["kind"]>("action");
  const [activityTitle, setActivityTitle] = useState("");
  const [activityDueDate, setActivityDueDate] = useState("");
  const [activityOwner, setActivityOwner] = useState("");
  const [activityNotes, setActivityNotes] = useState("");
  const [activityRecordId, setActivityRecordId] = useState("");
  const [editingActivityId, setEditingActivityId] = useState("");
  const [timelineFilter, setTimelineFilter] = useState<TimelineFilter>("all");
  const [activeTab, setActiveTab] = useState<HubTab>("overview");
  const [modelKind, setModelKind] = useState<ModelKind>("road");
  const [projectModelKind, setProjectModelKind] = useState<ModelKind>("road");
  const [sketchUrl, setSketchUrl] = useState("");
  const [evidenceLinkTarget, setEvidenceLinkTarget] = useState("");
  const [evidenceBusy, setEvidenceBusy] = useState(false);
  const [storageUsage, setStorageUsage] = useState("");
  const [mediaWarning, setMediaWarning] = useState("");
  const [storageWarning, setStorageWarning] = useState("");
  const [estimateTitle, setEstimateTitle] = useState("");
  const [estimateCurrency, setEstimateCurrency] = useState("UGX");
  const [estimateItems, setEstimateItems] = useState<EstimateLine[]>([]);
  const [estimateScope, setEstimateScope] = useState("");
  const [estimateExclusions, setEstimateExclusions] = useState("");
  const [estimateAssumptions, setEstimateAssumptions] = useState("");
  const [editingEstimateId, setEditingEstimateId] = useState("");
  const [estimateReview, setEstimateReview] = useState(false);
  const [printingEstimate, setPrintingEstimate] = useState<HubEstimate | null>(null);
  const [showCostForm, setShowCostForm] = useState(false);
  const [editingCostId, setEditingCostId] = useState("");
  const [costDate, setCostDate] = useState("");
  const [costCategory, setCostCategory] = useState("Materials");
  const [costDescription, setCostDescription] = useState("");
  const [costAmount, setCostAmount] = useState("");
  const [costCurrency, setCostCurrency] = useState("UGX");
  const [costVendor, setCostVendor] = useState("");
  const [costReference, setCostReference] = useState("");
  const [costEstimateLink, setCostEstimateLink] = useState("");
  const [showMaterialRequestForm, setShowMaterialRequestForm] = useState(false);
  const [editingMaterialRequestId, setEditingMaterialRequestId] = useState("");
  const [materialItem, setMaterialItem] = useState("");
  const [materialQuantity, setMaterialQuantity] = useState("");
  const [materialUnit, setMaterialUnit] = useState("");
  const [materialNeededBy, setMaterialNeededBy] = useState("");
  const [materialPurpose, setMaterialPurpose] = useState("");
  const [materialSupplier, setMaterialSupplier] = useState("");
  const [materialReference, setMaterialReference] = useState("");
  const [materialStatus, setMaterialStatus] = useState<MaterialRequestStatus>("requested");
  const [materialReceivedQuantity, setMaterialReceivedQuantity] = useState("0");
  const [materialStatusDate, setMaterialStatusDate] = useState("");
  const [materialStatusNote, setMaterialStatusNote] = useState("");
  const [materialEstimateLink, setMaterialEstimateLink] = useState("");
  const [materialCostId, setMaterialCostId] = useState("");
  const latestStore = useRef(store);
  latestStore.current = store;
  const activeObjectUrls = useRef(new Set<string>());
  const objectUrlTimers = useRef(new Map<string, number>());

  useEffect(() => {
    let loadedSuccessfully = false;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      const loaded = raw ? migrateStore(JSON.parse(raw)) : createStore();
      setStore(loaded as Store);
      setSelectedProjectId("");
      loadedSuccessfully = true;
    } catch {
      setError("Browser data could not be read or migrated. Import a valid Conya backup before continuing.");
    } finally {
      setHydrated(loadedSuccessfully);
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
    if (!hydrated || !navigator.storage?.estimate) return;
    let active = true;
    navigator.storage.estimate().then(({ usage, quota }) => {
      if (!active || typeof usage !== "number" || typeof quota !== "number") return;
      const percent = quota > 0 ? Math.round((usage / quota) * 100) : 0;
      setStorageUsage(`${formatByteCount(usage)} of ${formatByteCount(quota)} browser storage used (${percent}%).`);
      setStorageWarning(percent >= 80
        ? "Browser storage is nearly full. Export a backup and remove unneeded files or free browser storage space."
        : "");
    }).catch(() => {
      if (active) setStorageUsage("Browser storage usage is unavailable.");
    });
    return () => { active = false; };
  }, [store.evidence.length, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    let active = true;
    Promise.all(store.evidence.map(async (entry) => {
      const saved = await getEvidenceBlob(entry.id);
      return !saved || saved.fileName !== entry.fileName || saved.mimeType !== entry.mimeType || saved.size !== entry.size;
    })).then((missing) => {
      if (!active) return;
      const count = missing.filter(Boolean).length;
      setMediaWarning(count
        ? `${count} indexed evidence file${count === 1 ? " is" : "s are"} missing from browser storage. Import a complete backup to restore them.`
        : "");
    }).catch((cause) => {
      if (active) setMediaWarning(cause instanceof Error ? cause.message : "Evidence storage could not be checked.");
    });
    return () => { active = false; };
  }, [store.evidence, hydrated]);

  useEffect(() => () => {
    for (const timer of objectUrlTimers.current.values()) window.clearTimeout(timer);
    for (const url of activeObjectUrls.current) URL.revokeObjectURL(url);
    objectUrlTimers.current.clear();
    activeObjectUrls.current.clear();
  }, []);

  useEffect(() => {
    if (!printingEstimate) return;
    const timer = window.setTimeout(() => window.print(), 100);
    const clearPrint = () => setPrintingEstimate(null);
    window.addEventListener("afterprint", clearPrint);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("afterprint", clearPrint);
    };
  }, [printingEstimate]);

  useEffect(() => {
    if (!hydrated) return;
    function receiveWorkflowSave(event: MessageEvent) {
      const result = saveMessageToStore(latestStore.current, event.origin, event.data, allowedWorkflowOrigins());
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
      latestStore.current = result.store as Store;
      setStore(latestStore.current);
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
  }, [hydrated]);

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

  const projectActivities = useMemo(
    () => selectedProject ? activitiesForProject(store, selectedProject.id) as HubActivity[] : [],
    [store, selectedProject],
  );

  const projectEstimates = useMemo(
    () => selectedProject ? estimatesForProject(store, selectedProject.id) as HubEstimate[] : [],
    [store, selectedProject],
  );

  const projectCosts = useMemo(
    () => selectedProject ? costsForProject(store, selectedProject.id) as HubCost[] : [],
    [store, selectedProject],
  );
  const projectMaterialRequests = useMemo(
    () => selectedProject ? materialRequestsForProject(store, selectedProject.id) as HubMaterialRequest[] : [],
    [store, selectedProject],
  );
  const projectCostSummary = useMemo(
    () => selectedProject ? costSummaryForProject(store, selectedProject.id) : [],
    [store, selectedProject],
  );
  const estimateCostComparisons = useMemo(
    () => selectedProject ? compareCostsToEstimates(store, selectedProject.id) : [],
    [store, selectedProject],
  );

  const projectEvidence = useMemo(
    () => selectedProject ? evidenceForProject(store, selectedProject.id) as HubEvidence[] : [],
    [store, selectedProject],
  );
  const projectEvidenceBytes = useMemo(
    () => selectedProject ? evidenceByteCount(store, selectedProject.id) as number : 0,
    [store, selectedProject],
  );

  const projectTimeline = useMemo(
    () => selectedProject ? timelineForProject(store, selectedProject.id) as TimelineEntry[] : [],
    [store, selectedProject],
  );

  const modelMarkers = useMemo<ModelMarker[]>(() => {
    const markers: ModelMarker[] = [];
    const firstOpen = openItems[0];
    if (firstOpen) markers.push({ label: firstOpen.title, tone: "danger" });
    for (const activity of projectActivities.filter((item) => item.status === "open")) {
      if (markers.length >= 3) break;
      markers.push({ label: activity.title, tone: "accent" });
    }
    if (!markers.length) return MODEL_META[projectModelKind].markers;
    return markers;
  }, [openItems, projectActivities, projectModelKind]);

  const visibleTimeline = projectTimeline.filter((entry) => {
    if (timelineFilter === "all") return true;
    if (timelineFilter === "overdue") return entry.kind === "activity" && isActivityOverdue(entry.activity);
    if (entry.kind === "cost" || entry.kind === "estimate") return false;
    if (entry.kind === "material-request") {
      const complete = entry.materialRequest.status === "received" || entry.materialRequest.status === "cancelled";
      return timelineFilter === "open" ? !complete : timelineFilter === "complete" && complete;
    }
    if (entry.kind === "record") return timelineFilter === "open" ? entry.record.open : !entry.record.open;
    if (entry.kind === "activity") return timelineFilter === "open" ? entry.activity.status === "open" : entry.activity.status === "complete";
    return false;
  });

  const estimatePreview = useMemo(() => {
    if (!estimateReview) return null;
    try {
      return calculateEstimate({
        title: estimateTitle,
        currency: estimateCurrency,
        items: estimateItems,
        scope: estimateScope,
        exclusions: estimateExclusions,
        assumptions: estimateAssumptions,
      });
    } catch {
      return null;
    }
  }, [estimateReview, estimateTitle, estimateCurrency, estimateItems, estimateScope, estimateExclusions, estimateAssumptions]);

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
    setEvidenceLinkTarget("");
    resetMaterialRequestForm();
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

  function resetActivityForm() {
    setActivityKind("action");
    setActivityTitle("");
    setActivityDueDate("");
    setActivityOwner("");
    setActivityNotes("");
    setActivityRecordId("");
    setEditingActivityId("");
  }

  function saveActivity(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    if (!selectedProject) {
      setError("Select or create a project first.");
      return;
    }
    try {
      if (editingActivityId) {
        setStore(updateActivity(store, editingActivityId, {
          kind: activityKind,
          title: activityTitle,
          dueDate: activityDueDate,
          owner: activityOwner,
          notes: activityNotes,
          recordId: activityRecordId,
        }) as Store);
        setNotice("Timeline item updated.");
      } else {
        const result = addActivity(store, {
          projectId: selectedProject.id,
          kind: activityKind,
          title: activityTitle,
          dueDate: activityDueDate,
          owner: activityOwner,
          notes: activityNotes,
          recordId: activityRecordId,
        });
        setStore(result.store as Store);
        setNotice(activityKind === "milestone" ? "Milestone added to the timeline." : "Follow-up added to the timeline.");
      }
      resetActivityForm();
    } catch (activityError) {
      setError(activityError instanceof Error ? activityError.message : "Timeline item could not be saved.");
    }
  }

  function editActivity(activity: HubActivity) {
    setActiveTab("overview");
    setEditingActivityId(activity.id);
    setActivityKind(activity.kind);
    setActivityTitle(activity.title);
    setActivityDueDate(activity.dueDate);
    setActivityOwner(activity.owner);
    setActivityNotes(activity.notes);
    setActivityRecordId(activity.recordId || "");
    setError("");
    setNotice("");
    window.setTimeout(() => document.getElementById("activity-form")?.scrollIntoView({ behavior: "smooth" }), 0);
  }

  function changeActivityStatus(activity: HubActivity, status: HubActivity["status"]) {
    try {
      setStore(updateActivity(store, activity.id, { status }) as Store);
      setNotice(status === "complete" ? "Timeline item marked complete." : "Timeline item reopened.");
      setError("");
    } catch (activityError) {
      setError(activityError instanceof Error ? activityError.message : "Timeline item could not be updated.");
    }
  }

  function resetEstimateForm() {
    setEstimateTitle("");
    setEstimateCurrency("UGX");
    setEstimateItems([]);
    setEstimateScope("");
    setEstimateExclusions("");
    setEstimateAssumptions("");
    setEditingEstimateId("");
    setEstimateReview(false);
  }

  function startEstimate() {
    if (!selectedProject) return;
    setActiveTab("estimates");
    setEditingEstimateId("");
    setEstimateTitle(`${selectedProject.name} estimate`);
    setEstimateCurrency("UGX");
    setEstimateItems([createEstimateLine()]);
    setEstimateScope("");
    setEstimateExclusions("");
    setEstimateAssumptions("");
    setEstimateReview(false);
    setError("");
    setNotice("");
    window.setTimeout(() => document.getElementById("estimate-builder")?.scrollIntoView({ behavior: "smooth" }), 0);
  }

  function editEstimate(estimate: HubEstimate) {
    setActiveTab("estimates");
    setEditingEstimateId(estimate.id);
    setEstimateTitle(estimate.title);
    setEstimateCurrency(estimate.currency);
    setEstimateItems(estimate.items.map((item) => ({ ...item })));
    setEstimateScope(estimate.scope);
    setEstimateExclusions(estimate.exclusions);
    setEstimateAssumptions(estimate.assumptions);
    setEstimateReview(false);
    setError("");
    setNotice("");
    window.setTimeout(() => document.getElementById("estimate-builder")?.scrollIntoView({ behavior: "smooth" }), 0);
  }

  function estimateInput() {
    return {
      title: estimateTitle,
      currency: estimateCurrency,
      items: estimateItems,
      scope: estimateScope,
      exclusions: estimateExclusions,
      assumptions: estimateAssumptions,
    };
  }

  function reviewEstimateDraft(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    try {
      calculateEstimate(estimateInput());
      setEstimateReview(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Check the estimate details and line items.");
    }
  }

  function saveEstimateDraft() {
    if (!selectedProject) {
      setError("Select or create a project first.");
      return;
    }
    try {
      const input = { ...estimateInput(), projectId: selectedProject.id };
      const result = editingEstimateId
        ? updateEstimate(store, editingEstimateId, input)
        : addEstimate(store, input);
      setStore(result.store as Store);
      resetEstimateForm();
      setError("");
      setNotice("Estimate saved as a draft in this project's history.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Estimate could not be saved.");
    }
  }

  function resetCostForm() {
    setShowCostForm(false);
    setEditingCostId("");
    setCostDate("");
    setCostCategory("Materials");
    setCostDescription("");
    setCostAmount("");
    setCostCurrency("UGX");
    setCostVendor("");
    setCostReference("");
    setCostEstimateLink("");
  }

  function startCostEntry() {
    setActiveTab("costs");
    setEditingCostId("");
    setCostDate(localDateValue());
    setCostCategory("Materials");
    setCostDescription("");
    setCostAmount("");
    setCostCurrency("UGX");
    setCostVendor("");
    setCostReference("");
    setCostEstimateLink("");
    setShowCostForm(true);
    setError("");
    setNotice("");
  }

  function editCostEntry(cost: HubCost) {
    setActiveTab("costs");
    setEditingCostId(cost.id);
    setCostDate(cost.date);
    setCostCategory(cost.category);
    setCostDescription(cost.description);
    setCostAmount(minorUnitsInput(cost.amountMinor, cost.currency));
    setCostCurrency(cost.currency);
    setCostVendor(cost.vendor);
    setCostReference(cost.reference);
    setCostEstimateLink(cost.estimateId ? `${cost.estimateId}|${cost.estimateLineId}` : "");
    setShowCostForm(true);
    setError("");
    setNotice("");
  }

  function saveCostEntry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    if (!selectedProject) {
      setError("Select or create a project first.");
      return;
    }
    const [estimateId = "", estimateLineId = ""] = costEstimateLink.split("|", 2);
    try {
      const input = {
        projectId: selectedProject.id,
        date: costDate,
        category: costCategory,
        description: costDescription,
        amount: costAmount,
        currency: costCurrency,
        vendor: costVendor,
        reference: costReference,
        estimateId,
        estimateLineId,
      };
      if (editingCostId) {
        const result = updateCost(store, editingCostId, input);
        setStore(result.store as Store);
        setNotice("Actual cost record corrected in project history.");
      } else {
        const result = addCost(store, input);
        setStore(result.store as Store);
        setNotice("Actual cost recorded in project history.");
      }
      resetCostForm();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Cost entry could not be saved.");
    }
  }

  function changeCostArchive(cost: HubCost) {
    try {
      setStore(archiveCost(store, cost.id, !cost.archived) as Store);
      setNotice(cost.archived
        ? "Actual cost restored to the active project summary."
        : "Actual cost archived and excluded from active summaries.");
      setError("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Cost entry could not be updated.");
    }
  }

  function resetMaterialRequestForm() {
    setShowMaterialRequestForm(false);
    setEditingMaterialRequestId("");
    setMaterialItem("");
    setMaterialQuantity("");
    setMaterialUnit("");
    setMaterialNeededBy("");
    setMaterialPurpose("");
    setMaterialSupplier("");
    setMaterialReference("");
    setMaterialStatus("requested");
    setMaterialReceivedQuantity("0");
    setMaterialStatusDate("");
    setMaterialStatusNote("");
    setMaterialEstimateLink("");
    setMaterialCostId("");
  }

  function startMaterialRequest() {
    setActiveTab("materials");
    resetMaterialRequestForm();
    setMaterialStatusDate(localDateValue());
    setShowMaterialRequestForm(true);
    setError("");
    setNotice("");
  }

  function editMaterialRequest(request: HubMaterialRequest) {
    setActiveTab("materials");
    setEditingMaterialRequestId(request.id);
    setMaterialItem(request.item);
    setMaterialQuantity(request.quantity);
    setMaterialUnit(request.unit);
    setMaterialNeededBy(request.neededBy);
    setMaterialPurpose(request.purpose);
    setMaterialSupplier(request.supplier);
    setMaterialReference(request.reference);
    setMaterialStatus(request.status);
    setMaterialReceivedQuantity(request.receivedQuantity);
    setMaterialStatusDate(localDateValue());
    setMaterialStatusNote("");
    setMaterialEstimateLink(request.estimateId ? `${request.estimateId}|${request.estimateLineId}` : "");
    setMaterialCostId(request.costId);
    setShowMaterialRequestForm(true);
    setError("");
    setNotice("");
    window.setTimeout(() => document.getElementById("materials-requests")?.scrollIntoView({ behavior: "smooth" }), 0);
  }

  function saveMaterialRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    if (!selectedProject) {
      setError("Select or create a project first.");
      return;
    }
    const [estimateId = "", estimateLineId = ""] = materialEstimateLink.split("|", 2);
    try {
      const input = {
        projectId: selectedProject.id,
        item: materialItem,
        quantity: materialQuantity,
        unit: materialUnit,
        neededBy: materialNeededBy,
        purpose: materialPurpose,
        supplier: materialSupplier,
        reference: materialReference,
        status: materialStatus,
        receivedQuantity: materialReceivedQuantity,
        statusDate: materialStatusDate,
        statusNote: materialStatusNote,
        estimateId,
        estimateLineId,
        costId: materialCostId,
      };
      if (editingMaterialRequestId) {
        const result = updateMaterialRequest(store, editingMaterialRequestId, input);
        setStore(result.store as Store);
        setNotice("Materials request corrected in project history.");
      } else {
        const result = addMaterialRequest(store, input);
        setStore(result.store as Store);
        setNotice("Materials request saved to this project.");
      }
      resetMaterialRequestForm();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Materials request could not be saved.");
    }
  }

  function exportEstimate(estimate: HubEstimate) {
    const markdown = [
      `# Estimate draft: ${estimate.title}`,
      "",
      `Project: ${selectedProject?.name ?? ""}`,
      `Currency: ${estimate.currency}`,
      `Status: Draft`,
      "",
      "| Description | Quantity | Unit | Unit rate | Amount |",
      "| --- | ---: | --- | ---: | ---: |",
      ...estimate.items.map((item) =>
        `| ${item.description.replaceAll("|", "\\|").replaceAll("\n", "<br>")} | ${item.quantity} | ${item.unit.replaceAll("|", "\\|")} | ${item.unitRate} ${estimate.currency}/${item.unit} | ${formatEstimateCurrency(BigInt(item.amountMinor), estimate.currency)} |`,
      ),
      "",
      `**Total of listed items: ${formatEstimateCurrency(BigInt(estimate.totalMinor), estimate.currency)}**`,
      "",
      "## Scope provided by the user",
      estimate.scope || "Not provided.",
      "",
      "## Exclusions provided by the user",
      estimate.exclusions || "Not provided.",
      "",
      "## Assumptions provided by the user",
      estimate.assumptions || "Not provided.",
      "",
      "Review warning: Verify quantities, rates, tax treatment, scope, and contractual terms with authorised staff. This draft is not a substitute for accounting or legal advice.",
      "",
    ].join("\n");
    downloadBlob(new Blob([markdown], { type: "text/markdown;charset=utf-8" }), `${estimate.title.trim().replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase() || "estimate"}-draft.md`);
  }

  function goHome() {
    setSelectedProjectId("");
    setActiveTab("overview");
    setEvidenceLinkTarget("");
    window.scrollTo(0, 0);
  }

  function openProject(project: Project) {
    setSelectedProjectId(project.id);
    setActiveTab("overview");
    setEvidenceLinkTarget("");
    resetCostForm();
    resetMaterialRequestForm();
    setNotice(`${project.name} opened.`);
    setError("");
    window.setTimeout(() => window.scrollTo({ top: 0, behavior: "smooth" }), 0);
  }

  function openWorkflow(tool: "photo-report" | "rfi-drafter" | "checklist", project: Project) {
    const url = new URL(`${serviceBaseUrl(tool)}/`);
    url.searchParams.set("project", project.name);
    url.searchParams.set("projectId", project.id);
    url.searchParams.set("hubOrigin", window.location.origin);
    window.open(url.toString(), "_blank");
  }

  function downloadBlob(blob: Blob, fileName: string) {
    const url = URL.createObjectURL(blob);
    activeObjectUrls.current.add(url);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    try {
      link.click();
    } catch (cause) {
      URL.revokeObjectURL(url);
      activeObjectUrls.current.delete(url);
      throw cause;
    }
    const timer = window.setTimeout(() => {
      URL.revokeObjectURL(url);
      activeObjectUrls.current.delete(url);
      objectUrlTimers.current.delete(url);
    }, 1000);
    objectUrlTimers.current.set(url, timer);
  }

  async function downloadEvidence(entry: HubEvidence) {
    try {
      const saved = await getEvidenceBlob(entry.id);
      if (!saved || saved.fileName !== entry.fileName || saved.mimeType !== entry.mimeType || saved.size !== entry.size) {
        throw new Error(`“${entry.fileName}” is missing or does not match its saved index. Import a complete backup to restore it.`);
      }
      downloadBlob(saved.blob, entry.fileName);
      setError("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The evidence file could not be retrieved.");
    }
  }

  async function uploadEvidence(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (!selectedProject || !files.length) return;
    setError("");
    setNotice("");
    setEvidenceBusy(true);
    const savedIds: string[] = [];
    try {
      const currentStore = latestStore.current;
      if (currentStore.evidence.length + files.length > MAX_EVIDENCE_FILES) {
        throw new Error(`The browser library can contain up to ${MAX_EVIDENCE_FILES} evidence files.`);
      }
      const validated = await Promise.all(files.map(async (file) => ({ file, metadata: await validateEvidenceFile(file) })));
      const incomingBytes = validated.reduce((total, item) => total + item.metadata.size, 0);
      const currentLibraryBytes = currentStore.evidence.reduce((total, entry) => total + entry.size, 0);
      if (currentLibraryBytes + incomingBytes > MAX_LIBRARY_BYTES) {
        throw new Error("The evidence library is limited to 50 MB across all projects. Remove files or choose fewer/smaller files.");
      }
      let checkedStore = currentStore;
      const pending = validated.map(({ file, metadata }) => {
        const [targetType, targetId = ""] = evidenceLinkTarget.split(":", 2);
        const id = createProjectId();
        const result = addEvidence(checkedStore, {
          id,
          projectId: selectedProject.id,
          recordId: targetType === "record" ? targetId : "",
          activityId: targetType === "activity" ? targetId : "",
          costId: targetType === "cost" ? targetId : "",
          materialRequestId: targetType === "materials" ? targetId : "",
          ...metadata,
        });
        checkedStore = result.store as Store;
        return { file, metadata, evidence: result.evidence as HubEvidence };
      });
      for (const item of pending) {
        await saveEvidenceBlob(item.evidence.id, item.file, item.metadata);
        savedIds.push(item.evidence.id);
      }
      let nextStore = latestStore.current;
      for (const item of pending) {
        const result = addEvidence(nextStore, {
          id: item.evidence.id,
          projectId: item.evidence.projectId,
          recordId: item.evidence.recordId,
          activityId: item.evidence.activityId,
          costId: item.evidence.costId,
          materialRequestId: item.evidence.materialRequestId,
          ...item.metadata,
        });
        nextStore = result.store as Store;
      }
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextStore));
      latestStore.current = nextStore;
      setStore(nextStore);
      setNotice(`${pending.length} evidence file${pending.length === 1 ? "" : "s"} saved in this browser.`);
    } catch (cause) {
      const cleanupFailures: string[] = [];
      for (const id of savedIds) {
        try {
          await deleteEvidenceBlob(id);
        } catch {
          cleanupFailures.push(id);
        }
      }
      const detail = cause instanceof Error ? cause.message : "Evidence files could not be saved.";
      setError(cleanupFailures.length ? `${detail} Some temporary file data could not be removed; export a backup before continuing.` : detail);
    } finally {
      setEvidenceBusy(false);
    }
  }

  async function removeEvidenceFile(entry: HubEvidence) {
    if (!window.confirm(`Remove “${entry.fileName}” from this project? This cannot be undone without a backup.`)) return;
    setError("");
    setNotice("");
    try {
      const saved = await getEvidenceBlob(entry.id);
      const nextStore = removeEvidence(store, entry.id) as Store;
      await deleteEvidenceBlob(entry.id);
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextStore));
      } catch (cause) {
        if (saved) await saveEvidenceBlob(entry.id, saved.blob, entry);
        throw cause;
      }
      setStore(nextStore);
      setNotice("Evidence file removed from the project.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Evidence file could not be removed.");
    }
  }

  function changeEvidenceLink(entry: HubEvidence, value: string) {
    try {
      const [targetType, targetId = ""] = value.split(":", 2);
      const nextStore = updateEvidenceLink(store, entry.id, {
        recordId: targetType === "record" ? targetId : "",
        activityId: targetType === "activity" ? targetId : "",
        costId: targetType === "cost" ? targetId : "",
        materialRequestId: targetType === "materials" ? targetId : "",
      }) as Store;
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextStore));
      setStore(nextStore);
      setError("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Evidence link could not be updated.");
    }
  }

  function evidenceLinkValue(entry: HubEvidence) {
    if (entry.recordId) return `record:${entry.recordId}`;
    if (entry.activityId) return `activity:${entry.activityId}`;
    if (entry.costId) return `cost:${entry.costId}`;
    if (entry.materialRequestId) return `materials:${entry.materialRequestId}`;
    return "";
  }

  function evidenceLinkLabel(entry: HubEvidence) {
    const record = projectRecords.find((item) => item.id === entry.recordId);
    if (record) return `Record: ${record.title}`;
    const activity = projectActivities.find((item) => item.id === entry.activityId);
    if (activity) return `Follow-up: ${activity.title}`;
    const cost = projectCosts.find((item) => item.id === entry.costId);
    if (cost) return `Cost: ${cost.description}`;
    const request = projectMaterialRequests.find((item) => item.id === entry.materialRequestId);
    if (request) return `Materials request: ${request.item}`;
    return "Not linked";
  }

  function renderEvidenceReferences(entries: HubEvidence[]) {
    if (!entries.length) return null;
    return (
      <div className="evidence-references">
        <strong>Evidence:</strong>
        {entries.map((entry) => (
          <button className="evidence-reference" key={entry.id} type="button" onClick={() => downloadEvidence(entry)}>
            {entry.fileName}
          </button>
        ))}
      </div>
    );
  }

  async function exportBackup() {
    setError("");
    setEvidenceBusy(true);
    try {
      const evidenceFiles = [];
      for (const entry of store.evidence) {
        const saved = await getEvidenceBlob(entry.id);
        if (!saved || saved.fileName !== entry.fileName || saved.mimeType !== entry.mimeType || saved.size !== entry.size) {
          throw new Error(`Backup stopped: “${entry.fileName}” is missing from browser storage.`);
        }
        evidenceFiles.push({
          id: entry.id,
          fileName: entry.fileName,
          mimeType: entry.mimeType,
          size: entry.size,
          data: await blobToBase64(saved.blob),
        });
      }
      const backup = { ...store, evidenceFiles };
      validateEvidenceBackup(store, evidenceFiles);
      const contents = JSON.stringify(backup, null, 2);
      if (new TextEncoder().encode(contents).byteLength > MAX_BACKUP_BYTES) {
        throw new Error("The complete backup exceeds 75 MB. Export fewer project files at a time by removing unneeded evidence first.");
      }
      downloadBlob(new Blob([contents], { type: "application/json" }), `conya-project-hub-backup-${new Date().toISOString().slice(0, 10)}.json`);
      setNotice(`Backup exported with ${evidenceFiles.length} evidence file${evidenceFiles.length === 1 ? "" : "s"}.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The backup could not be created.");
    } finally {
      setEvidenceBusy(false);
    }
  }

  async function importBackup(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setError("");
    setNotice("");
    setEvidenceBusy(true);
    try {
      if (file.size > MAX_BACKUP_BYTES) throw new Error("Backup files are limited to 75 MB.");
      const parsed = JSON.parse(await file.text()) as Partial<Store> & { evidenceFiles?: Array<Record<string, unknown>> };
      const restored = migrateStore(parsed) as Store;
      const evidenceFiles = parsed.evidenceFiles ?? [];
      validateEvidenceBackup(restored, evidenceFiles);
      if (restored.evidence.length > MAX_EVIDENCE_FILES) throw new Error(`A project backup can contain up to ${MAX_EVIDENCE_FILES} evidence files.`);
      let restoredBytes = 0;
      const decodedFiles = [];
      for (const entry of evidenceFiles) {
        const decoded = await decodeBackupEvidenceFile(entry as Parameters<typeof decodeBackupEvidenceFile>[0]);
        restoredBytes += decoded.size;
        if (restoredBytes > MAX_LIBRARY_BYTES) {
          throw new Error("The backup exceeds the 50 MB evidence library limit.");
        }
        decodedFiles.push(decoded);
      }
      const oldFiles = await Promise.all(store.evidence.map(async (entry) => {
        const saved = await getEvidenceBlob(entry.id);
        return saved ? { id: entry.id, fileName: entry.fileName, mimeType: entry.mimeType, size: entry.size, blob: saved.blob } : null;
      }));
      if (restored.evidence.length || store.evidence.length) {
        await replaceEvidenceBlobs(decodedFiles);
      }
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(restored));
      } catch (cause) {
        if (restored.evidence.length || store.evidence.length) {
          try {
            await replaceEvidenceBlobs(oldFiles.filter((entry): entry is NonNullable<typeof entry> => entry !== null));
          } catch {
            throw new Error("Backup metadata could not be saved, and previous file data could not be restored. Keep this backup file safe.");
          }
        }
        throw cause;
      }
      setStore(restored);
      setSelectedProjectId(restored.projects[0]?.id ?? "");
      setHydrated(true);
      setNotice(`Backup restored with ${restored.evidence.length} evidence file${restored.evidence.length === 1 ? "" : "s"}.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The selected file is not a valid Conya backup.");
    } finally {
      setEvidenceBusy(false);
    }
  }

  function loadSampleProject() {
    setError("");
    setNotice("");
    try {
      const existing = store.projects.find((project) => project.name.startsWith("Sample · "));
      if (existing) {
        setSelectedProjectId(existing.id);
        setActiveTab("overview");
        setNotice("Sample project is ready. Explore each tab, or open a workflow.");
        return;
      }
      const today = new Date();
      const isoDate = (offset: number) => {
        const date = new Date(today);
        date.setDate(date.getDate() + offset);
        return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
      };
      let next = store;
      const projectResult = addProject(next, {
        name: "Sample · Kampala Drainage Package 2",
        location: "Kampala, Uganda",
        status: "active",
        startDate: isoDate(-18),
        endDate: isoDate(60),
      });
      next = projectResult.store as Store;
      const projectId = projectResult.project.id;
      const daily = addRecord(next, {
        projectId,
        type: "daily-log",
        title: "Daily report — West retaining wall",
        summary: "Poured the west footing for grid C with a 4-person crew. Formwork line and level checked and accepted. Rebar is exposed at grid C3 near the construction joint; engineer inspection requested before close. 12 m³ ready-mix delivered, slump test passed.",
        open: true,
      });
      next = daily.store as Store;
      const checklist = addRecord(next, {
        projectId,
        type: "checklist",
        title: "Concrete pour checklist — West footing",
        summary: "11 of 14 items verified complete. Formwork dimensions, line, and level checked. Cover at the wall-to-base junction still needs confirmation. Two items remain open for follow-up.",
        open: true,
      });
      next = checklist.store as Store;
      const rfi = addRecord(next, {
        projectId,
        type: "rfi",
        title: "RFI 014 — Cover at wall-to-base junction",
        summary: "Draft question on the specified concrete cover at the wall-to-base junction, citing drawing S-204 and specification clause 5.3.2. Awaiting reviewer sign-off before issue.",
        open: false,
      });
      next = rfi.store as Store;
      next = addActivity(next, {
        projectId,
        kind: "action",
        title: "Close out rebar cover observation at grid C3",
        dueDate: isoDate(-1),
        status: "open",
        owner: "Site engineer",
        notes: "Inspect before the footing is closed. Link photos and the inspection note.",
        recordId: daily.record.id,
      }).store as Store;
      next = addActivity(next, {
        projectId,
        kind: "milestone",
        title: "Complete west footing pour",
        dueDate: isoDate(3),
        status: "open",
        owner: "Site team",
        notes: "",
        recordId: "",
      }).store as Store;
      next = addActivity(next, {
        projectId,
        kind: "action",
        title: "Confirm sheet piling delivery date",
        dueDate: isoDate(6),
        status: "open",
        owner: "Procurement",
        notes: "Supplier to confirm the delivery slot for the east trench.",
        recordId: "",
      }).store as Store;
      const estimate = addEstimate(next, {
        projectId,
        title: "Drainage Package 2 — estimate draft",
        currency: "UGX",
        items: [
          { description: "Excavate trench to formation level", quantity: "240", unit: "m³", unitRate: "18000" },
          { description: "Supply and place concrete class 20/25", quantity: "85", unit: "m³", unitRate: "420000" },
          { description: "Reinforcement bar, cut and fix", quantity: "4.5", unit: "tonne", unitRate: "3800000" },
        ],
        scope: "Trench excavation, concrete footing, and reinforcement for the west retaining wall.",
        exclusions: "Sheet piling, dewatering, and reinstatement of the carriageway.",
        assumptions: "Rates supplied by the site team. Verify quantities and tax treatment before use.",
      });
      next = estimate.store as Store;
      const cost = addCost(next, {
        projectId,
        date: isoDate(-4),
        category: "Materials",
        description: "Reinforcement bar delivered — batch 1",
        amount: "9500000",
        currency: "UGX",
        vendor: "Steel & Tube Uganda",
        reference: "DN-0412",
        estimateId: estimate.estimate.id,
        estimateLineId: estimate.estimate.items[2].id,
      });
      next = cost.store as Store;
      const materials = addMaterialRequest(next, {
        projectId,
        item: "Deformed reinforcement bar 16 mm",
        quantity: "4.5",
        unit: "tonne",
        neededBy: isoDate(4),
        purpose: "West footing and starter bars at grid C",
        supplier: "Steel & Tube Uganda",
        reference: "MR-022",
        status: "requested",
        receivedQuantity: "0",
        statusDate: isoDate(-2),
      });
      next = materials.store as Store;
      setStore(next);
      setSelectedProjectId(projectId);
      setActiveTab("overview");
      setNotice("Sample project loaded. It uses fake data; explore the tabs or open a workflow.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The sample project could not be loaded.");
    }
  }

  function renderCreateProjectForm() {
    return (
      <form className="form create-form" onSubmit={createProject}>
        <div className="form-row">
          <label>
            Project name
            <input value={projectName} onChange={(event) => setProjectName(event.target.value)} placeholder="e.g. Kampala Drainage Package 2" />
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
            <DateField label="Start date" value={projectStart} onChange={setProjectStart} />
          </label>
        </div>
        <label>
          End date
          <DateField label="End date" value={projectEnd} onChange={setProjectEnd} />
        </label>
        <button className="button" type="submit" disabled={!hydrated || evidenceBusy}>Create project</button>
      </form>
    );
  }

  return (
    <main className="shell">
      <header className="cb-bar">
        <div className="cb-bar-inner">
          <Link className="cb-brand" href="/" aria-label="Conya home" onClick={goHome}>
            <ConyaLogo />
          </Link>
          <nav className="cb-nav" aria-label="Location">
            <span className="cb-crumb-current">Project Hub</span>
          </nav>
          <div className="cb-bar-actions">
            <HeaderMenu
              backup={{
                disabled: !hydrated || evidenceBusy,
                onExport: exportBackup,
                onRestore: () => fileInputRef.current?.click(),
              }}
            />
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              onChange={importBackup}
              hidden
              aria-label="Import JSON backup"
            />
          </div>
        </div>
      </header>

      {printingEstimate && (
        <article className="estimate-print">
          <h1>Estimate draft: {printingEstimate.title}</h1>
          <p>Project: {store.projects.find((project) => project.id === printingEstimate.projectId)?.name ?? "Project"}</p>
          <p>Status: Draft · Currency: {printingEstimate.currency}</p>
          <table>
            <thead>
              <tr><th>Description</th><th>Quantity</th><th>Unit</th><th>Unit rate</th><th>Amount</th></tr>
            </thead>
            <tbody>
              {printingEstimate.items.map((item) => (
                <tr key={item.id}>
                  <td>{item.description}</td>
                  <td>{item.quantity}</td>
                  <td>{item.unit}</td>
                  <td>{item.unitRate} {printingEstimate.currency}</td>
                  <td>{formatEstimateCurrency(BigInt(item.amountMinor), printingEstimate.currency)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot><tr><th colSpan={4}>Total of listed items</th><th>{formatEstimateCurrency(BigInt(printingEstimate.totalMinor), printingEstimate.currency)}</th></tr></tfoot>
          </table>
          <h2>Scope provided by the user</h2><p>{printingEstimate.scope || "Not provided."}</p>
          <h2>Exclusions provided by the user</h2><p>{printingEstimate.exclusions || "Not provided."}</p>
          <h2>Assumptions provided by the user</h2><p>{printingEstimate.assumptions || "Not provided."}</p>
          <p><strong>Review warning:</strong> Verify quantities, rates, tax treatment, scope, and contractual terms with authorised staff. This draft is not a substitute for accounting or legal advice.</p>
        </article>
      )}

      {!hydrated ? (
        <div className="solo"><section className="content"><p className="muted">Loading your project…</p></section></div>
      ) : (
      <div className={selectedProject ? "layout" : "solo"}>
        {selectedProject && store.projects.length > 0 && (
        <aside className="sidebar" aria-label="Projects">
          <h2>Projects</h2>
          <div className="project-list">
            {store.projects.map((project) => (
              <button
                key={project.id}
                type="button"
                disabled={!hydrated || evidenceBusy}
                className={`project-button ${project.id === selectedProjectId ? "active" : ""}`}
                onClick={() => openProject(project)}
                aria-pressed={project.id === selectedProjectId}
              >
                {project.name}
                <small>{project.location || "Location not set"} · {project.status}</small>
              </button>
            ))}
          </div>
          <details className="sidebar-create">
            <summary>+ New project</summary>
            {renderCreateProjectForm()}
          </details>
          <p className="sidebar-note">Saved in this browser only. Export a backup to keep your records safe.</p>
        </aside>
        )}

        <section className="content">
          {selectedProject ? (
            <>
              <section className="project-hero">
                <div className="project-hero-main">
                  <p className="eyebrow">Project Hub</p>
                  <h1>{selectedProject.name}</h1>
                  <div className="meta-chips">
                    <span className="meta-chip">{selectedProject.location || "Location not set"}</span>
                    <span className="meta-chip">{selectedProject.status}</span>
                    {selectedProject.startDate && <span className="meta-chip">Started {selectedProject.startDate}</span>}
                  </div>
                </div>
                <div className="hero-stats" aria-label="Project totals">
                  <div><strong>{openItems.length}</strong><span>Open items</span></div>
                  <div><strong>{projectRecords.length}</strong><span>Records</span></div>
                  <div><strong>{projectActivities.filter((item) => item.status === "open").length}</strong><span>Open actions</span></div>
                  <div><strong>{projectEvidence.length}</strong><span>Evidence files</span></div>
                </div>
              </section>

              {notice && <div className="notice" role="status">{notice}</div>}
              {error && <div className="notice error" role="alert">{error}</div>}
              {mediaWarning && <div className="notice error" role="alert">{mediaWarning}</div>}
              {storageWarning && <div className="notice" role="status">{storageWarning}</div>}

              <section className="flow-section" aria-label="Project workflows">
                <div className="flow-head">
                  <div>
                    <h2>One workflow, start to signed record</h2>
                    <p className="muted">Use the steps in order, or jump to the task you need. Every tool prepares a draft for your review.</p>
                  </div>
                </div>
                <div className="flow-grid">
                  <article className="flow-card">
                    <div className="flow-top"><span className="flow-step">Step 01 · Capture</span><span className="flow-icon" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 7h3l2-2h6l2 2h3v12H4z" /><circle cx="12" cy="13" r="3.5" /></svg></span></div>
                    <h3>Photo Report</h3>
                    <p>Turn site photos and rough notes into a dated daily report with a clear defect list.</p>
                    <div className="flow-foot">
                      <span className="flow-meta">Daily log</span>
                      <button className="flow-open" type="button" disabled={!hydrated || evidenceBusy} onClick={() => openWorkflow("photo-report", selectedProject)}>Open tool <span aria-hidden="true">↗</span></button>
                    </div>
                  </article>
                  <article className="flow-card">
                    <div className="flow-top"><span className="flow-step">Step 02 · Check</span><span className="flow-icon" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="4" y="4" width="16" height="16" rx="3" /><path d="m8.5 12.5 2.5 2.5 4.5-5" /></svg></span></div>
                    <h3>Civil Checklist</h3>
                    <p>Walk the site with a defined list. Add notes, photos, and the status for every item.</p>
                    <div className="flow-foot">
                      <span className="flow-meta">Walkthrough</span>
                      <button className="flow-open" type="button" disabled={!hydrated || evidenceBusy} onClick={() => openWorkflow("checklist", selectedProject)}>Open tool <span aria-hidden="true">↗</span></button>
                    </div>
                  </article>
                  <article className="flow-card">
                    <div className="flow-top"><span className="flow-step">Step 03 · Document</span><span className="flow-icon" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M7 3h7l4 4v14H7z" /><path d="M14 3v5h5" /><path d="M10 13h5M10 17h5" /></svg></span></div>
                    <h3>RFI / Variation Drafter</h3>
                    <p>Turn a PDF or text instruction into a source-backed question or variation-response draft.</p>
                    <div className="flow-foot">
                      <span className="flow-meta">Formal document</span>
                      <button className="flow-open" type="button" disabled={!hydrated || evidenceBusy} onClick={() => openWorkflow("rfi-drafter", selectedProject)}>Open tool <span aria-hidden="true">↗</span></button>
                    </div>
                  </article>
                </div>
              </section>

              <div className="tabbar" role="tablist" aria-label="Project sections">
                {([
                  ["overview", "Overview", openItems.length],
                  ["timeline", "Timeline", projectTimeline.length],
                  ["evidence", "Evidence", projectEvidence.length],
                  ["estimates", "Estimates", projectEstimates.length],
                  ["costs", "Costs", projectCosts.length],
                  ["materials", "Materials", projectMaterialRequests.length],
                ] as Array<[HubTab, string, number]>).map(([id, label, count]) => (
                  <button
                    key={id}
                    role="tab"
                    id={`tab-${id}`}
                    aria-selected={activeTab === id}
                    aria-controls={`panel-${id}`}
                    className={`tab ${activeTab === id ? "active" : ""}`}
                    type="button"
                    onClick={() => setActiveTab(id)}
                  >
                    {label}<span className="tab-count">{count}</span>
                  </button>
                ))}
              </div>

              {activeTab === "overview" && (
              <div className="tab-panel" id="panel-overview" role="tabpanel" aria-labelledby="tab-overview">
              <section className="card project-model-card">
                <div className="project-model-copy">
                  <p className="eyebrow">Live project model</p>
                  <h2>{selectedProject.name}</h2>
                  <p className="muted">Choose the site type. Open items and follow-ups show as numbered markers on the model.</p>
                  <div className="model-kind-tabs" role="group" aria-label="Model type">
                    {(Object.keys(MODEL_META) as ModelKind[]).map((kind) => (
                      <button
                        key={kind}
                        type="button"
                        className={projectModelKind === kind ? "is-active" : ""}
                        aria-pressed={projectModelKind === kind}
                        onClick={() => setProjectModelKind(kind)}
                      >
                        {MODEL_META[kind].label}
                      </button>
                    ))}
                  </div>
                  <div className="project-model-stats">
                    <div><strong>{openItems.length}</strong><span>Open items</span></div>
                    <div><strong>{projectActivities.filter((item) => item.status === "open").length}</strong><span>Open actions</span></div>
                    <div><strong>{projectEvidence.length}</strong><span>Evidence files</span></div>
                  </div>
                </div>
                <InfrastructureModel
                  key={projectModelKind}
                  kind={projectModelKind}
                  markers={modelMarkers}
                  label={`Live project model for ${selectedProject.name}`}
                />
              </section>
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
                          {renderEvidenceReferences(evidenceForRecord(store, record.id) as HubEvidence[])}
                          <p><button className="button secondary" type="button" disabled={evidenceBusy} onClick={() => closeRecord(record)}>Mark complete</button></p>
                        </article>
                      ))}
                    </div>
                  ) : (
                    <div className="empty">No open follow-up items. Add a saved record and mark it open when action is needed.</div>
                  )}
                </section>

                <section className="card" id="activity-form">
                  <h2>{editingActivityId ? "Edit timeline item" : "Add a milestone or follow-up"}</h2>
                  <form className="form" onSubmit={saveActivity}>
                    <label>
                      Type
                      <select value={activityKind} onChange={(event) => setActivityKind(event.target.value as HubActivity["kind"])}>
                        <option value="action">Follow-up action</option>
                        <option value="milestone">Milestone</option>
                      </select>
                    </label>
                    <label>
                      Title
                      <input required maxLength={200} value={activityTitle} onChange={(event) => setActivityTitle(event.target.value)} placeholder="e.g. Confirm culvert delivery" />
                    </label>
                    <div className="form-row">
                      <label>
                        Due date
                        <DateField label="Due date" value={activityDueDate} onChange={setActivityDueDate} />
                      </label>
                      <label>
                        Owner (optional)
                        <input value={activityOwner} onChange={(event) => setActivityOwner(event.target.value)} placeholder="Person or team" />
                      </label>
                    </div>
                    <label>
                      Link to saved record (optional)
                      <select value={activityRecordId} onChange={(event) => setActivityRecordId(event.target.value)}>
                        <option value="">No linked record</option>
                        {projectRecords.map((record) => (
                          <option key={record.id} value={record.id}>{recordLabels[record.type]}: {record.title}</option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Notes (optional)
                      <textarea value={activityNotes} onChange={(event) => setActivityNotes(event.target.value)} placeholder="Context or next step" />
                    </label>
                    <div className="workflow-actions">
                      <button className="button" type="submit" disabled={!hydrated || evidenceBusy}>{editingActivityId ? "Save changes" : "Add to timeline"}</button>
                      {editingActivityId && <button className="button secondary" type="button" disabled={evidenceBusy} onClick={resetActivityForm}>Cancel edit</button>}
                    </div>
                  </form>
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
                        <option value="method-statement">Method statement</option>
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
                    <button className="button" type="submit" disabled={!hydrated || evidenceBusy}>Save to project history</button>
                  </form>
                </section>
              </div>
              </div>
              )}

              {activeTab === "estimates" && (
              <div className="tab-panel" id="panel-estimates" role="tabpanel" aria-labelledby="tab-estimates">
              <section className="card estimate-section" id="estimate-builder">
                <div className="timeline-heading">
                  <div>
                    <h2>Project estimates</h2>
                    <p className="muted">Build and review an estimate draft for this project. Nothing is sent or approved.</p>
                  </div>
                  {!estimateItems.length && (
                    <button className="button" type="button" disabled={!hydrated || evidenceBusy} onClick={startEstimate}>Create estimate</button>
                  )}
                </div>

                {estimateItems.length > 0 && (
                  <form className="form" onSubmit={reviewEstimateDraft}>
                    <h3>{editingEstimateId ? "Edit estimate draft" : "New estimate draft"}</h3>
                    <ol className="estimate-steps" aria-label="Estimate steps">
                      <li aria-current={estimateReview ? undefined : "step"}>1. Describe work</li>
                      <li aria-current={estimateReview ? "step" : undefined}>2. Review and save draft</li>
                    </ol>
                    {!estimateReview ? (
                      <>
                        <div className="form-row">
                          <label>
                            Estimate title
                            <input required maxLength={200} value={estimateTitle} onChange={(event) => setEstimateTitle(event.target.value)} />
                          </label>
                          <label>
                            Currency
                            <select value={estimateCurrency} onChange={(event) => setEstimateCurrency(event.target.value)}>
                              {ESTIMATE_CURRENCIES.map((currency) => <option key={currency} value={currency}>{currency}</option>)}
                            </select>
                          </label>
                        </div>
                        <p className="muted estimate-guidance">
                          Enter only quantities, units, and rates you supply. No prices, taxes, markup, overhead, or other charges are added automatically. Add any additional amount as its own clearly named line.
                        </p>
                        <div className="estimate-lines">
                          {estimateItems.map((item, index) => (
                            <fieldset className="estimate-line" key={item.id}>
                              <legend>Line item {index + 1}</legend>
                              <label>
                                Work description
                                <input
                                  required
                                  maxLength={500}
                                  value={item.description}
                                  onChange={(event) => setEstimateItems((items) => items.map((line) => line.id === item.id ? { ...line, description: event.target.value } : line))}
                                  placeholder="e.g. Excavate and dispose trench material"
                                />
                              </label>
                              <div className="form-row estimate-line-values">
                                <label>
                                  Quantity
                                  <input
                                    required
                                    inputMode="decimal"
                                    value={item.quantity}
                                    onChange={(event) => setEstimateItems((items) => items.map((line) => line.id === item.id ? { ...line, quantity: event.target.value } : line))}
                                    placeholder="e.g. 25"
                                  />
                                </label>
                                <label>
                                  Unit
                                  <input
                                    required
                                    maxLength={30}
                                    value={item.unit}
                                    onChange={(event) => setEstimateItems((items) => items.map((line) => line.id === item.id ? { ...line, unit: event.target.value } : line))}
                                    placeholder="m, m², m³, each"
                                  />
                                </label>
                                <label>
                                  Unit rate ({estimateCurrency})
                                  <input
                                    required
                                    inputMode="decimal"
                                    value={item.unitRate}
                                    onChange={(event) => setEstimateItems((items) => items.map((line) => line.id === item.id ? { ...line, unitRate: event.target.value } : line))}
                                    placeholder="Enter your rate"
                                  />
                                </label>
                              </div>
                              {estimateItems.length > 1 && (
                                <button
                                  className="button secondary"
                                  type="button"
                                  onClick={() => setEstimateItems((items) => items.filter((line) => line.id !== item.id))}
                                >
                                  Remove line {index + 1}
                                </button>
                              )}
                            </fieldset>
                          ))}
                        </div>
                        <button className="button secondary" type="button" disabled={estimateItems.length >= 100} onClick={() => setEstimateItems((items) => [...items, createEstimateLine()])}>Add line item</button>
                        <label>
                          Scope of work (your wording)
                          <textarea maxLength={10_000} value={estimateScope} onChange={(event) => setEstimateScope(event.target.value)} placeholder="Describe only the work you intend to include." />
                        </label>
                        <label>
                          Exclusions (your wording)
                          <textarea maxLength={10_000} value={estimateExclusions} onChange={(event) => setEstimateExclusions(event.target.value)} placeholder="List work or costs you want to exclude, if applicable." />
                        </label>
                        <label>
                          Assumptions (your wording)
                          <textarea maxLength={10_000} value={estimateAssumptions} onChange={(event) => setEstimateAssumptions(event.target.value)} placeholder="Record assumptions you have checked, if applicable." />
                        </label>
                        <button className="button" type="submit" disabled={!hydrated || evidenceBusy}>Continue to review</button>
                      </>
                    ) : (
                      <>
                        <h3>{estimateTitle}</h3>
                        <p className="muted">{selectedProject.name} · Draft · {estimateCurrency}</p>
                        {estimatePreview ? (
                          <div className="estimate-review-table">
                            <table>
                              <thead>
                                <tr><th>Description</th><th>Quantity</th><th>Unit</th><th>Unit rate</th><th>Amount</th></tr>
                              </thead>
                              <tbody>
                                {estimatePreview.items.map((item: EstimateLine & { amountMinor: bigint }) => (
                                  <tr key={item.id}>
                                    <td>{item.description}</td>
                                    <td>{item.quantity}</td>
                                    <td>{item.unit}</td>
                                    <td>{item.unitRate} {estimateCurrency}</td>
                                    <td>{formatEstimateCurrency(item.amountMinor, estimateCurrency)}</td>
                                  </tr>
                                ))}
                              </tbody>
                              <tfoot><tr><th colSpan={4}>Total of listed items</th><th>{formatEstimateCurrency(estimatePreview.totalMinor, estimateCurrency)}</th></tr></tfoot>
                            </table>
                          </div>
                        ) : <p className="notice error">Estimate details need to be checked before saving.</p>}
                        <div className="estimate-notes">
                          <h4>Scope</h4><p>{estimateScope || "Not provided."}</p>
                          <h4>Exclusions</h4><p>{estimateExclusions || "Not provided."}</p>
                          <h4>Assumptions</h4><p>{estimateAssumptions || "Not provided."}</p>
                        </div>
                        <p className="notice estimate-warning" role="note">
                          Verify quantities, rates, tax treatment, scope, and contractual terms with authorised staff. This draft is not a substitute for accounting or legal advice.
                        </p>
                        <div className="workflow-actions">
                          <button className="button secondary" type="button" onClick={() => setEstimateReview(false)}>Back to edit</button>
                          <button className="button" type="button" disabled={!hydrated || evidenceBusy || !estimatePreview} onClick={saveEstimateDraft}>Save as draft in project</button>
                          <button className="button secondary" type="button" onClick={resetEstimateForm}>Cancel</button>
                        </div>
                      </>
                    )}
                  </form>
                )}

                {projectEstimates.length ? (
                  <div className="record-list estimate-list">
                    {projectEstimates.map((estimate) => (
                      <article className="card estimate-card" key={estimate.id}>
                        <div className="record-head">
                          <strong>{estimate.title}</strong>
                          <span className="badge open">Draft</span>
                        </div>
                        <p>{formatEstimateCurrency(BigInt(estimate.totalMinor), estimate.currency)} · {estimate.items.length} listed line item{estimate.items.length === 1 ? "" : "s"}</p>
                        <small className="muted">Updated {formatDate(estimate.updatedAt)}</small>
                        <div className="workflow-actions">
                          <button className="button secondary" type="button" disabled={evidenceBusy} onClick={() => editEstimate(estimate)}>Edit draft</button>
                          <button className="button secondary" type="button" onClick={() => exportEstimate(estimate)}>Download Markdown</button>
                          <button className="button secondary" type="button" onClick={() => setPrintingEstimate(estimate)}>Print / save PDF</button>
                        </div>
                      </article>
                    ))}
                  </div>
                ) : (
                  !estimateItems.length && <div className="empty">No estimate drafts for this project yet.</div>
                )}
              </section>
              </div>
              )}

              {activeTab === "materials" && (
              <div className="tab-panel" id="panel-materials" role="tabpanel" aria-labelledby="tab-materials">
              <section className="card materials-section" id="materials-requests">
                <div className="timeline-heading">
                  <div>
                    <h2>Materials requests</h2>
                    <p className="muted">Track what the site needs and what has arrived. This is a request log, not an order or inventory system.</p>
                  </div>
                  {!showMaterialRequestForm && (
                    <button className="button" type="button" disabled={!hydrated || evidenceBusy} onClick={startMaterialRequest}>Add materials request</button>
                  )}
                </div>

                {showMaterialRequestForm && (
                  <form className="form materials-form" onSubmit={saveMaterialRequest}>
                    <h3>{editingMaterialRequestId ? "Correct materials request" : "New materials request"}</h3>
                    <div className="form-row">
                      <label>
                        Material or item
                        <input required maxLength={200} value={materialItem} onChange={(event) => setMaterialItem(event.target.value)} placeholder="e.g. 32 mm aggregate" />
                      </label>
                      <div className="form-row material-quantity">
                        <label>
                          Quantity
                          <input required inputMode="decimal" value={materialQuantity} onChange={(event) => setMaterialQuantity(event.target.value)} placeholder="e.g. 4" />
                        </label>
                        <label>
                          Unit
                          <input required maxLength={30} value={materialUnit} onChange={(event) => setMaterialUnit(event.target.value)} placeholder="bags, m³, each" />
                        </label>
                      </div>
                    </div>
                    <div className="form-row">
                      <label>
                        Needed by (optional)
                        <DateField label="Needed by" value={materialNeededBy} onChange={setMaterialNeededBy} />
                      </label>
                      <label>
                        Status
                        <select
                          value={materialStatus}
                          disabled={!editingMaterialRequestId}
                          onChange={(event) => {
                            const nextStatus = event.target.value as MaterialRequestStatus;
                            setMaterialStatus(nextStatus);
                            if (nextStatus === "received") setMaterialReceivedQuantity(materialQuantity);
                            else if (nextStatus === "requested" || nextStatus === "ordered") setMaterialReceivedQuantity("0");
                          }}
                        >
                          {MATERIAL_REQUEST_STATUSES.map((status) => (
                            <option key={status} value={status}>{materialStatusLabels[status as MaterialRequestStatus]}</option>
                          ))}
                        </select>
                        {!editingMaterialRequestId && <small className="muted">A new request starts as Requested.</small>}
                      </label>
                    </div>
                    {(materialStatus === "partially-received" || materialStatus === "received" || materialStatus === "cancelled") && (
                      <label>
                        Quantity received
                        <input required inputMode="decimal" value={materialReceivedQuantity} onChange={(event) => setMaterialReceivedQuantity(event.target.value)} placeholder="Enter quantity received" />
                      </label>
                    )}
                    {editingMaterialRequestId && (
                      <label>
                        Status date
                        <DateField required label="Status date" value={materialStatusDate} onChange={setMaterialStatusDate} />
                      </label>
                    )}
                    {editingMaterialRequestId && (
                      <label>
                        Status note (optional)
                        <input maxLength={500} value={materialStatusNote} onChange={(event) => setMaterialStatusNote(event.target.value)} placeholder="Reason for an update or correction" />
                      </label>
                    )}
                    <label>
                      Purpose or site notes (optional)
                      <textarea maxLength={1000} value={materialPurpose} onChange={(event) => setMaterialPurpose(event.target.value)} placeholder="What work is this for? Add any clear site instructions." />
                    </label>
                    <div className="form-row">
                      <label>
                        Supplier (optional)
                        <input maxLength={200} value={materialSupplier} onChange={(event) => setMaterialSupplier(event.target.value)} placeholder="Only if already known" />
                      </label>
                      <label>
                        Reference (optional)
                        <input maxLength={200} value={materialReference} onChange={(event) => setMaterialReference(event.target.value)} placeholder="Your local reference" />
                      </label>
                    </div>
                    <label>
                      Link to an estimate line (optional)
                      <select value={materialEstimateLink} onChange={(event) => setMaterialEstimateLink(event.target.value)}>
                        <option value="">Not linked to an estimate</option>
                        {projectEstimates.map((estimate) => (
                          <optgroup key={estimate.id} label={`${estimate.title} · ${estimate.currency}`}>
                            <option value={`${estimate.id}|`}>Estimate only — no line link</option>
                            {estimate.items.map((line) => (
                              <option key={line.id} value={`${estimate.id}|${line.id}`}>{line.description} · {line.unit}</option>
                            ))}
                          </optgroup>
                        ))}
                        {editingMaterialRequestId && (() => {
                          const oldRequest = projectMaterialRequests.find((request) => request.id === editingMaterialRequestId);
                          const oldEstimate = projectEstimates.find((estimate) => estimate.id === oldRequest?.estimateId);
                          const oldLine = oldEstimate?.items.find((line) => line.id === oldRequest?.estimateLineId);
                          return oldRequest?.estimateLineId && !oldLine ? (
                            <option value={`${oldRequest.estimateId}|${oldRequest.estimateLineId}`}>
                              Previously linked line: {oldRequest.estimateLineDescription}
                            </option>
                          ) : null;
                        })()}
                      </select>
                    </label>
                    <label>
                      Link to an actual cost (optional)
                      <select value={materialCostId} onChange={(event) => setMaterialCostId(event.target.value)}>
                        <option value="">No linked actual cost</option>
                        {projectCosts.map((cost) => (
                          <option key={cost.id} value={cost.id}>{cost.description} · {formatEstimateCurrency(BigInt(cost.amountMinor), cost.currency)}</option>
                        ))}
                      </select>
                    </label>
                    <p className="muted materials-guidance">Evidence can be linked explicitly in Project evidence below. Conya does not create purchase orders, contact suppliers, or add costs.</p>
                    <div className="workflow-actions">
                      <button className="button" type="submit" disabled={!hydrated || evidenceBusy}>{editingMaterialRequestId ? "Save correction" : "Save request"}</button>
                      <button className="button secondary" type="button" disabled={evidenceBusy} onClick={resetMaterialRequestForm}>Cancel</button>
                    </div>
                  </form>
                )}

                {projectMaterialRequests.length ? (
                  <div className="record-list material-list">
                    {projectMaterialRequests.map((request) => {
                      const estimate = projectEstimates.find((item) => item.id === request.estimateId);
                      const line = estimate?.items.find((item) => item.id === request.estimateLineId);
                      const linkedCost = projectCosts.find((cost) => cost.id === request.costId);
                      return (
                        <article className="card material-request" key={request.id}>
                          <div className="record-head">
                            <strong>{request.item}</strong>
                            <span className={`badge material-status material-status-${request.status}`}>{materialStatusLabels[request.status]}</span>
                          </div>
                          <p><strong>{request.quantity} {request.unit}</strong>{request.receivedQuantity !== "0" ? ` · ${request.receivedQuantity} received` : ""}</p>
                          <small className="muted">
                            Requested {formatDueDate(request.statusHistory[0]?.date)}
                            {request.neededBy ? ` · Needed by ${formatDueDate(request.neededBy)}` : ""}
                            {request.supplier ? ` · Supplier: ${request.supplier}` : ""}
                            {request.reference ? ` · Ref: ${request.reference}` : ""}
                          </small>
                          {request.purpose && <p>{request.purpose}</p>}
                          {(request.estimateId || request.costId) && (
                            <p className="source-link">
                              {request.estimateId
                                ? `Estimate: ${line?.description || request.estimateLineDescription || estimate?.title || "Saved estimate"}`
                                : ""}
                              {request.estimateId && request.costId ? " · " : ""}
                              {request.costId ? `Actual cost: ${linkedCost?.description ?? "Saved cost"}` : ""}
                            </p>
                          )}
                          {renderEvidenceReferences(evidenceForMaterialRequest(store, request.id) as HubEvidence[])}
                          <details className="material-history">
                            <summary className="detail-summary">Status history ({request.statusHistory.length})</summary>
                            <ol>
                              {request.statusHistory.map((entry, index) => (
                                <li key={`${request.id}-history-${index}`}>
                                  <strong>{materialStatusLabels[entry.status]}</strong> · {formatDueDate(entry.date)}
                                  {entry.receivedQuantity !== "0" ? ` · ${entry.receivedQuantity} received` : ""}
                                  {entry.note ? ` · ${entry.note}` : ""}
                                </li>
                              ))}
                            </ol>
                          </details>
                          <div className="workflow-actions">
                            <button className="button secondary" type="button" disabled={evidenceBusy} onClick={() => editMaterialRequest(request)}>Edit / update status</button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                ) : (
                  <div className="empty">No materials requests yet. Add only items and quantities confirmed by the site team.</div>
                )}
              </section>
              </div>
              )}

              {activeTab === "costs" && (
              <div className="tab-panel" id="panel-costs" role="tabpanel" aria-labelledby="tab-costs">
              <section className="card cost-section" id="project-costs">
                <div className="timeline-heading">
                  <div>
                    <h2>Project costs</h2>
                    <p className="muted">Record amounts actually paid or incurred. Each entry is separate from an estimate and can be corrected or archived.</p>
                  </div>
                  {!showCostForm && (
                    <button className="button" type="button" disabled={!hydrated || evidenceBusy} onClick={startCostEntry}>Record actual cost</button>
                  )}
                </div>
                <p className="notice estimate-warning" role="note">
                  Totals include active records only and stay separate by currency. Estimate comparisons appear only for a cost explicitly linked to an unchanged estimate line in the same currency. No costs are allocated, converted, or calculated from other values. These are project records, not accounting advice or verified financial statements.
                </p>

                {projectCostSummary.length ? (
                  <div className="cost-summary" aria-label="Active actual cost totals">
                    {projectCostSummary.map(({ currency, totalMinor }: { currency: string; totalMinor: bigint }) => (
                      <article className="card" key={currency}>
                        <small className="muted">Recorded actuals · {currency}</small>
                        <p><strong>{formatEstimateCurrency(totalMinor, currency)}</strong></p>
                      </article>
                    ))}
                  </div>
                ) : (
                  <div className="empty">No active actual cost entries yet.</div>
                )}

                {showCostForm && (
                  <form className="form cost-form" onSubmit={saveCostEntry}>
                    <h3>{editingCostId ? "Correct actual cost record" : "Record an actual cost"}</h3>
                    <p className="muted">Enter a real recorded amount. Nothing is added automatically. Use the receipt or site record to check the date, currency, and amount.</p>
                    <div className="form-row">
                      <label>
                        Date
                        <DateField required label="Date" value={costDate} onChange={setCostDate} />
                      </label>
                      <label>
                        Category
                        <select value={costCategory} onChange={(event) => setCostCategory(event.target.value)}>
                          {COST_CATEGORIES.map((category: string) => <option key={category} value={category}>{category}</option>)}
                        </select>
                      </label>
                    </div>
                    <label>
                      What was the cost for?
                      <input required maxLength={500} value={costDescription} onChange={(event) => setCostDescription(event.target.value)} placeholder="e.g. Cement delivered for the foundation" />
                    </label>
                    <div className="form-row">
                      <label>
                        Amount actually recorded
                        <input required inputMode="decimal" value={costAmount} onChange={(event) => setCostAmount(event.target.value)} placeholder="Enter the amount from your record" />
                      </label>
                      <label>
                        Currency
                        <select value={costCurrency} onChange={(event) => setCostCurrency(event.target.value)}>
                          {ESTIMATE_CURRENCIES.map((currency) => <option key={currency} value={currency}>{currency}</option>)}
                        </select>
                      </label>
                    </div>
                    <div className="form-row">
                      <label>
                        Vendor / supplier (optional)
                        <input maxLength={200} value={costVendor} onChange={(event) => setCostVendor(event.target.value)} placeholder="Name on receipt or record" />
                      </label>
                      <label>
                        Receipt / reference (optional)
                        <input maxLength={200} value={costReference} onChange={(event) => setCostReference(event.target.value)} placeholder="Receipt number or local reference" />
                      </label>
                    </div>
                    <label>
                      Link to an estimate (optional)
                      <select value={costEstimateLink} onChange={(event) => setCostEstimateLink(event.target.value)}>
                        <option value="">Not linked to an estimate</option>
                        {projectEstimates.map((estimate) => (
                          <optgroup key={estimate.id} label={`${estimate.title} · ${estimate.currency}`}>
                            <option value={`${estimate.id}|`}>Estimate only — no line comparison</option>
                            {estimate.items.map((line) => (
                              <option key={line.id} value={`${estimate.id}|${line.id}`}>{line.description} · {line.unit}</option>
                            ))}
                          </optgroup>
                        ))}
                        {editingCostId && (() => {
                          const oldCost = projectCosts.find((cost) => cost.id === editingCostId);
                          const oldEstimate = projectEstimates.find((estimate) => estimate.id === oldCost?.estimateId);
                          const oldLine = oldEstimate?.items.find((line) => line.id === oldCost?.estimateLineId);
                          return oldCost?.estimateLineId && !oldLine ? (
                            <option value={`${oldCost.estimateId}|${oldCost.estimateLineId}`}>
                              Previously linked line no longer in estimate: {oldCost.estimateLineDescription}
                            </option>
                          ) : null;
                        })()}
                      </select>
                    </label>
                    <p className="muted">For a variance, select the exact estimate line this record belongs to. Other costs remain unmatched; Conya will not guess their allocation.</p>
                    <div className="workflow-actions">
                      <button className="button" type="submit" disabled={!hydrated || evidenceBusy}>{editingCostId ? "Save correction" : "Save actual cost"}</button>
                      <button className="button secondary" type="button" disabled={evidenceBusy} onClick={resetCostForm}>Cancel</button>
                    </div>
                  </form>
                )}

                <div className="cost-comparisons">
                  <h3>Estimate and actual comparison</h3>
                  <p className="muted">Only explicitly linked estimate lines are compared. Unmatched, changed-scope, and different-currency records are listed without a variance.</p>
                  {estimateCostComparisons.length ? (
                    <div className="record-list">
                      {estimateCostComparisons.map((comparison: {
                        estimateId: string;
                        estimateTitle: string;
                        estimateLineId: string;
                        description: string;
                        estimateCurrency: string;
                        estimateMinor: bigint | null;
                        actualCurrency: string;
                        actualMinor: bigint | null;
                        varianceMinor: bigint | null;
                        status: string;
                      }, index: number) => (
                        <article className="card cost-comparison" key={`${comparison.estimateId}-${comparison.estimateLineId}-${comparison.actualCurrency}-${index}`}>
                          <strong>{comparison.description}</strong>
                          <small className="muted">{comparison.estimateTitle}</small>
                          {comparison.status === "no-actual" ? (
                            <p>{formatEstimateCurrency(comparison.estimateMinor!, comparison.estimateCurrency)} estimated · No actual cost linked yet.</p>
                          ) : comparison.status === "estimate-line-missing" ? (
                            <p>{formatEstimateCurrency(comparison.actualMinor!, comparison.actualCurrency)} actual · Linked estimate line no longer exists; no variance shown.</p>
                          ) : comparison.status === "scope-changed" ? (
                            <p>{formatEstimateCurrency(comparison.actualMinor!, comparison.actualCurrency)} actual · Estimate line description changed since this cost was linked; no variance shown.</p>
                          ) : comparison.status === "currency-mismatch" ? (
                            <p>{formatEstimateCurrency(comparison.actualMinor!, comparison.actualCurrency)} actual · {formatEstimateCurrency(comparison.estimateMinor!, comparison.estimateCurrency)} estimated · Different currencies; no variance shown.</p>
                          ) : (
                            <>
                              <p>{formatEstimateCurrency(comparison.actualMinor!, comparison.actualCurrency)} actual · {formatEstimateCurrency(comparison.estimateMinor!, comparison.estimateCurrency)} estimated</p>
                              <p><strong>
                                {comparison.varianceMinor === BigInt(0) ? "Matches estimate" : comparison.varianceMinor! < BigInt(0) ? "Below estimate" : "Above estimate"}: {formatEstimateCurrency(comparison.varianceMinor!, comparison.estimateCurrency)}
                              </strong></p>
                            </>
                          )}
                        </article>
                      ))}
                    </div>
                  ) : (
                    <div className="empty">Create a saved estimate to see line items here. Actual costs will not be compared unless you link them to an estimate line.</div>
                  )}
                </div>

                <div className="record-list cost-list">
                  {projectCosts.map((cost) => {
                    const estimate = projectEstimates.find((item) => item.id === cost.estimateId);
                    const line = estimate?.items.find((item) => item.id === cost.estimateLineId);
                    return (
                      <article className={`card cost-entry ${cost.archived ? "cost-archived" : ""}`} key={cost.id}>
                        <div className="record-head">
                          <strong>{cost.description}</strong>
                          <span className={`badge ${cost.archived ? "" : "open"}`}>{cost.archived ? "Archived actual" : "Recorded actual"}</span>
                        </div>
                        <p><strong>{formatEstimateCurrency(BigInt(cost.amountMinor), cost.currency)}</strong></p>
                        <small className="muted">{cost.date} · {cost.category}{cost.vendor ? ` · ${cost.vendor}` : ""}{cost.reference ? ` · Ref: ${cost.reference}` : ""}</small>
                        <p className="muted">
                          {line ? `Linked to estimate line: ${line.description}` : cost.estimateLineId ? `No current estimate line match: ${cost.estimateLineDescription}` : cost.estimateId ? `Linked to estimate only: ${estimate?.title ?? "Saved estimate"}; no line comparison.` : "Not linked to an estimate line; no variance shown."}
                        </p>
                        {renderEvidenceReferences(evidenceForCost(store, cost.id) as HubEvidence[])}
                        <div className="workflow-actions">
                          <button className="button secondary" type="button" disabled={evidenceBusy} onClick={() => editCostEntry(cost)}>Edit / correct</button>
                          <button className="button secondary" type="button" disabled={evidenceBusy} onClick={() => changeCostArchive(cost)}>{cost.archived ? "Restore actual" : "Archive actual"}</button>
                        </div>
                      </article>
                    );
                  })}
                  {!projectCosts.length && <div className="empty">Cost records you add will appear here with their project history and evidence links.</div>}
                </div>
              </section>
              </div>
              )}

              {activeTab === "timeline" && (
              <div className="tab-panel" id="panel-timeline" role="tabpanel" aria-labelledby="tab-timeline">
              <section className="card">
                <div className="timeline-heading">
                  <div>
                    <h2>Project timeline</h2>
                    <p className="muted">{projectActivities.length} milestones and follow-ups · {projectMaterialRequests.length} materials requests · {projectEstimates.length} estimate drafts · {projectCosts.length} actual cost entries · records are shown in date order</p>
                  </div>
                  <label className="filter-label">
                    Show
                    <select value={timelineFilter} onChange={(event) => setTimelineFilter(event.target.value as TimelineFilter)}>
                      <option value="all">All activity</option>
                      <option value="open">Open items</option>
                      <option value="overdue">Overdue actions</option>
                      <option value="complete">Completed</option>
                    </select>
                  </label>
                </div>
                {visibleTimeline.length ? (
                  <ol className="timeline">
                    {visibleTimeline.map((entry) => {
                      if (entry.kind === "record") {
                        const record = entry.record;
                        return (
                          <li className="timeline-item" key={`record-${record.id}`}>
                            <span className="timeline-dot record-dot" aria-hidden="true" />
                            <article className="timeline-card">
                              <div className="record-head">
                                <strong>{record.title}</strong>
                                <span className={`badge ${record.open ? "open" : ""}`}>{record.open ? "Open follow-up" : "Record"}</span>
                              </div>
                              <p className="muted">{recordLabels[record.type]} · {formatDate(record.createdAt)}</p>
                              <p>{record.summary}</p>
                              {renderEvidenceReferences(evidenceForRecord(store, record.id) as HubEvidence[])}
                            </article>
                          </li>
                        );
                      }
                      if (entry.kind === "estimate") {
                        const estimate = entry.estimate;
                        return (
                          <li className="timeline-item" key={`estimate-${estimate.id}`}>
                            <span className="timeline-dot estimate-dot" aria-hidden="true" />
                            <article className="timeline-card">
                              <div className="record-head">
                                <strong>{estimate.title}</strong>
                                <span className="badge open">Estimate draft</span>
                              </div>
                              <p className="muted">{formatDate(estimate.updatedAt)} · {estimate.items.length} listed line item{estimate.items.length === 1 ? "" : "s"}</p>
                              <p><strong>{formatEstimateCurrency(BigInt(estimate.totalMinor), estimate.currency)}</strong></p>
                              <div className="workflow-actions">
                                <button className="button secondary" type="button" disabled={evidenceBusy} onClick={() => editEstimate(estimate)}>Edit draft</button>
                                <button className="button secondary" type="button" onClick={() => exportEstimate(estimate)}>Download Markdown</button>
                                <button className="button secondary" type="button" onClick={() => setPrintingEstimate(estimate)}>Print / save PDF</button>
                              </div>
                            </article>
                          </li>
                        );
                      }
                      if (entry.kind === "cost") {
                        const cost = entry.cost;
                        const estimate = projectEstimates.find((item) => item.id === cost.estimateId);
                        const line = estimate?.items.find((item) => item.id === cost.estimateLineId);
                        return (
                          <li className="timeline-item" key={`cost-${cost.id}`}>
                            <span className="timeline-dot cost-dot" aria-hidden="true" />
                            <article className="timeline-card">
                              <div className="record-head">
                                <strong>{cost.description}</strong>
                                <span className={`badge ${cost.archived ? "" : "open"}`}>{cost.archived ? "Archived actual" : "Recorded actual"}</span>
                              </div>
                              <p className="muted">{cost.date} · {cost.category}{cost.vendor ? ` · ${cost.vendor}` : ""}{cost.reference ? ` · Ref: ${cost.reference}` : ""}</p>
                              <p><strong>{formatEstimateCurrency(BigInt(cost.amountMinor), cost.currency)}</strong></p>
                              <p className="source-link">{line ? `Linked to estimate line: ${line.description}` : cost.estimateLineId ? "Linked estimate line is no longer available; no variance shown." : cost.estimateId ? "Linked to estimate only; no line comparison." : "Not linked to an estimate line; no variance shown."}</p>
                              {renderEvidenceReferences(evidenceForCost(store, cost.id) as HubEvidence[])}
                              <div className="workflow-actions">
                                <button className="button secondary" type="button" disabled={evidenceBusy} onClick={() => editCostEntry(cost)}>Edit / correct</button>
                                <button className="button secondary" type="button" disabled={evidenceBusy} onClick={() => changeCostArchive(cost)}>{cost.archived ? "Restore actual" : "Archive actual"}</button>
                              </div>
                            </article>
                          </li>
                        );
                      }
                      if (entry.kind === "material-request") {
                        const request = entry.materialRequest;
                        return (
                          <li className="timeline-item" key={`materials-${request.id}`}>
                            <span className="timeline-dot material-dot" aria-hidden="true" />
                            <article className="timeline-card">
                              <div className="record-head">
                                <strong>{request.item}</strong>
                                <span className={`badge material-status material-status-${request.status}`}>{materialStatusLabels[request.status]}</span>
                              </div>
                              <p className="muted">{formatDueDate(request.statusHistory.at(-1)?.date)} · {request.quantity} {request.unit}{request.receivedQuantity !== "0" ? ` · ${request.receivedQuantity} received` : ""}</p>
                              {request.purpose && <p>{request.purpose}</p>}
                              {renderEvidenceReferences(evidenceForMaterialRequest(store, request.id) as HubEvidence[])}
                              <div className="workflow-actions">
                                <button className="button secondary" type="button" disabled={evidenceBusy} onClick={() => editMaterialRequest(request)}>Edit / update status</button>
                              </div>
                            </article>
                          </li>
                        );
                      }
                      const activity = entry.activity;
                      const overdue = isActivityOverdue(activity);
                      const source = projectRecords.find((record) => record.id === activity.recordId);
                      return (
                        <li className={`timeline-item ${overdue ? "overdue" : ""}`} key={`activity-${activity.id}`}>
                          <span className="timeline-dot activity-dot" aria-hidden="true" />
                          <article className="timeline-card">
                            <div className="record-head">
                              <strong>{activity.title}</strong>
                              <span className={`badge ${activity.status === "open" ? (overdue ? "overdue-badge" : "open") : "complete-badge"}`}>
                                {activity.status === "complete" ? "Complete" : overdue ? "Overdue" : "Open"}
                              </span>
                            </div>
                            <p className="muted">
                              {activity.kind === "milestone" ? "Milestone" : "Follow-up"} · Due {formatDueDate(activity.dueDate)}
                              {activity.owner ? ` · Owner: ${activity.owner}` : ""}
                            </p>
                            {activity.notes && <p>{activity.notes}</p>}
                            {renderEvidenceReferences(evidenceForActivity(store, activity.id) as HubEvidence[])}
                            {source && (
                              <p className="source-link">Linked record: <strong>{source.title}</strong> ({recordLabels[source.type]})</p>
                            )}
                            <div className="workflow-actions">
                              <button className="button secondary" type="button" disabled={evidenceBusy} onClick={() => editActivity(activity)}>Edit</button>
                              {activity.status === "open"
                                ? <button className="button secondary" type="button" disabled={evidenceBusy} onClick={() => changeActivityStatus(activity, "complete")}>Mark complete</button>
                                : <button className="button secondary" type="button" disabled={evidenceBusy} onClick={() => changeActivityStatus(activity, "open")}>Reopen</button>}
                            </div>
                          </article>
                        </li>
                      );
                    })}
                  </ol>
                ) : (
                  <div className="empty">{projectTimeline.length ? "No timeline items match this filter." : "No timeline activity yet. Add milestones or follow-ups, or save reviewed workflow records."}</div>
                )}
              </section>
              </div>
              )}

              {activeTab === "evidence" && (
              <div className="tab-panel" id="panel-evidence" role="tabpanel" aria-labelledby="tab-evidence">
              <section className="card">
                <h2>Project evidence</h2>
                <p className="muted">
                  Keep selected site photos, receipts, and source files beside this project. Files are stored in this browser&apos;s IndexedDB, not uploaded or synced.
                </p>
                <form className="form evidence-upload" onSubmit={(event) => event.preventDefault()}>
                  <label>
                    Link this evidence to (optional)
                    <select value={evidenceLinkTarget} onChange={(event) => setEvidenceLinkTarget(event.target.value)} disabled={evidenceBusy}>
                      <option value="">No linked record, follow-up, or cost</option>
                      {projectRecords.map((record) => (
                        <option key={`record-${record.id}`} value={`record:${record.id}`}>
                          {recordLabels[record.type]}: {record.title}
                        </option>
                      ))}
                      {projectActivities.map((activity) => (
                        <option key={`activity-${activity.id}`} value={`activity:${activity.id}`}>
                          {activity.kind === "milestone" ? "Milestone" : "Follow-up"}: {activity.title}
                        </option>
                      ))}
                      {projectCosts.map((cost) => (
                        <option key={`cost-${cost.id}`} value={`cost:${cost.id}`}>
                          Actual cost: {cost.description}
                        </option>
                      ))}
                      {projectMaterialRequests.map((request) => (
                        <option key={`materials-${request.id}`} value={`materials:${request.id}`}>
                          Materials request: {request.item}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    {evidenceBusy ? "Saving evidence…" : "Add photos, PDFs, or text files"}
                    <input
                      type="file"
                      accept={EVIDENCE_ACCEPT}
                      multiple
                      disabled={!hydrated || evidenceBusy}
                      onChange={uploadEvidence}
                      aria-label="Add evidence files to this project"
                    />
                  </label>
                  <p className="muted evidence-limits">
                    JPEG, PNG, WebP, PDF, or UTF-8 text · {formatByteCount(MAX_EVIDENCE_FILE_BYTES)} max per file · {MAX_EVIDENCE_FILES} files · {formatByteCount(MAX_LIBRARY_BYTES)} total across the browser library.
                    This project uses {formatByteCount(projectEvidenceBytes)} of the library.
                    {storageUsage ? ` ${storageUsage}` : ""}
                  </p>
                </form>
                {projectEvidence.length ? (
                  <div className="record-list">
                    {projectEvidence.map((entry) => (
                      <article className="evidence-file" key={entry.id}>
                        <div>
                          <strong>{entry.fileName}</strong>
                          <p className="muted">{formatByteCount(entry.size)} · {entry.mimeType} · Added {formatDate(entry.createdAt)}</p>
                        </div>
                        <label className="evidence-link-picker">
                          Linked to
                          <select
                            aria-label={`Link ${entry.fileName} to a project record, follow-up, or cost`}
                            value={evidenceLinkValue(entry)}
                            onChange={(event) => changeEvidenceLink(entry, event.target.value)}
                            disabled={evidenceBusy}
                          >
                            <option value="">{evidenceLinkLabel(entry) === "Not linked" ? "Not linked" : "No linked record, follow-up, or cost"}</option>
                            {projectRecords.map((record) => (
                              <option key={`evidence-record-${record.id}`} value={`record:${record.id}`}>
                                Record: {record.title}
                              </option>
                            ))}
                            {projectActivities.map((activity) => (
                              <option key={`evidence-activity-${activity.id}`} value={`activity:${activity.id}`}>
                                {activity.kind === "milestone" ? "Milestone" : "Follow-up"}: {activity.title}
                              </option>
                            ))}
                            {projectCosts.map((cost) => (
                              <option key={`evidence-cost-${cost.id}`} value={`cost:${cost.id}`}>
                                Actual cost: {cost.description}
                              </option>
                            ))}
                            {projectMaterialRequests.map((request) => (
                              <option key={`evidence-materials-${request.id}`} value={`materials:${request.id}`}>
                                Materials request: {request.item}
                              </option>
                            ))}
                          </select>
                        </label>
                        <div className="workflow-actions">
                          <button className="button secondary" type="button" onClick={() => downloadEvidence(entry)}>Download</button>
                          <button className="button danger" type="button" onClick={() => removeEvidenceFile(entry)}>Remove</button>
                        </div>
                      </article>
                    ))}
                  </div>
                ) : (
                  <div className="empty">No evidence files yet. Add selected source files here to keep them available with this project.</div>
                )}
              </section>
              </div>
              )}

              {activeTab === "overview" && (
              <div className="tab-panel" role="tabpanel" aria-labelledby="tab-overview">
              <section className="card">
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
                        {renderEvidenceReferences(evidenceForRecord(store, record.id) as HubEvidence[])}
                        <span className={`badge ${record.open ? "open" : ""}`}>{record.open ? "Open" : "Closed"}</span>
                        {record.open
                          ? <button className="button secondary" type="button" disabled={evidenceBusy} onClick={() => closeRecord(record)}>Mark complete</button>
                          : <button className="button secondary" type="button" disabled={evidenceBusy} onClick={() => reopenRecord(record)}>Reopen</button>}
                      </details>
                    ))}
                  </div>
                ) : (
                  <div className="empty">No records yet. Open a workflow, review the result, then save a concise record here.</div>
                )}
              </section>
              </div>
              )}
            </>
          ) : (
            <div className="welcome">
              {notice && <div className="notice" role="status">{notice}</div>}
              {error && <div className="notice error" role="alert">{error}</div>}
              <section className="welcome-hero">
                <div className="welcome-copy">
                  <h1>Site evidence in.<br /><span className="highlight">Paperwork you can sign out.</span></h1>
                  <p className="welcome-lead">Conya turns site photos, rough notes, and PDF instructions into daily reports, inspection checklists, RFIs, and variations. You review every line before it becomes a project record.</p>
                  <div className="welcome-actions">
                    <button className="button big" type="button" disabled={!hydrated || evidenceBusy} onClick={loadSampleProject}>Explore the sample project <span aria-hidden="true">→</span></button>
                    <a className="button secondary big" href="#create-project">Create a project</a>
                  </div>
                  <ol className="welcome-steps">
                    <li><span>01</span><div><strong>Capture</strong><p>Photos and rough notes become a daily report.</p></div></li>
                    <li><span>02</span><div><strong>Check</strong><p>A site walkthrough becomes a checklist record.</p></div></li>
                    <li><span>03</span><div><strong>Document</strong><p>A PDF becomes an RFI or variation draft.</p></div></li>
                  </ol>
                </div>
                <div className="welcome-art">
                  <div className="hero-model">
                    <div className="hero-model-head">
                      <div>
                        <span className="hero-model-kicker">Live site model</span>
                        <strong>{MODEL_META[modelKind].label}</strong>
                      </div>
                      <span className="hero-model-tag">Runs in your browser</span>
                    </div>
                    <InfrastructureModel
                      key={modelKind}
                      kind={modelKind}
                      markers={MODEL_META[modelKind].markers}
                      badge={false}
                      legend={false}
                    />
                    <div className="hero-model-foot">
                      <span className="doc-chip doc-chip-ok">Ready for review</span>
                      <span className="doc-chip">Checked against notes</span>
                      <span className="doc-chip">Saved to project</span>
                    </div>
                  </div>
                </div>
              </section>
              <section className="site-model-section" aria-label="Infrastructure models">
                <div className="model-copy">
                  <p className="eyebrow">Built for the work you supervise</p>
                  <h2>One model. Four kinds of site record.</h2>
                  <p className="model-lead">Choose a site type. The model, the checkpoints, and the record examples change with your choice.</p>
                  <div className="sector-grid" role="group" aria-label="Choose an infrastructure model">
                    {(Object.keys(MODEL_META) as ModelKind[]).map((kind) => (
                      <button
                        key={kind}
                        type="button"
                        className={`sector-card${modelKind === kind ? " is-active" : ""}`}
                        aria-pressed={modelKind === kind}
                        onClick={() => {
                          setModelKind(kind);
                          setNotice(`${MODEL_META[kind].label} selected. ${MODEL_META[kind].toolLabel} is ready below.`);
                          window.setTimeout(() => document.querySelector(".model-detail")?.scrollIntoView({ behavior: "smooth", block: "nearest" }), 0);
                        }}
                      >
                        <span className="sector-icon" aria-hidden="true"><ModelIcon kind={kind} /></span>
                        <strong>{MODEL_META[kind].label}</strong>
                        <span className="sector-short">{MODEL_META[kind].short}</span>
                      </button>
                    ))}
                  </div>
                  <div className="model-detail" aria-live="polite">
                    <p>{MODEL_META[modelKind].summary}</p>
                    <div className="model-tags">
                      {MODEL_META[modelKind].records.map((record) => <span key={record}>{record}</span>)}
                    </div>
                    <Link className="button" href={`/${MODEL_META[modelKind].tool}`}>
                      {MODEL_META[modelKind].toolLabel} <span aria-hidden="true">→</span>
                    </Link>
                  </div>
                </div>
                <div className="model-stage-wrap">
                  <div className="model-stage-head">
                    <div>
                      <span className="model-live"><i aria-hidden="true" />Live preview</span>
                      <strong>{MODEL_META[modelKind].label}</strong>
                    </div>
                    <span className="model-stage-note">Isometric view · updates as you choose</span>
                  </div>
                  <InfrastructureModel
                    key={modelKind}
                    kind={modelKind}
                    markers={MODEL_META[modelKind].markers}
                    label={`Rendered infrastructure model for ${MODEL_META[modelKind].label}`}
                  />
                </div>
              </section>
              <section className="card sketch-section" aria-label="Sketch to model">
                <div className="welcome-create-copy">
                  <h2>Sketch to model</h2>
                  <p className="muted">Upload a hand sketch or site photo. Choose the structure type. Conya renders a review-ready model in this browser. Nothing is sent.</p>
                  <label className="sketch-upload">
                    <span>Upload sketch or photo</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        event.target.value = "";
                        if (!file) return;
                        if (sketchUrl) URL.revokeObjectURL(sketchUrl);
                        setSketchUrl(URL.createObjectURL(file));
                      }}
                    />
                  </label>
                  {sketchUrl && (
                    <div className="sketch-preview">
                      <img src={sketchUrl} alt="Uploaded sketch or site photo" />
                    </div>
                  )}
                </div>
                <div className="model-stage-wrap">
                  <div className="model-stage-head">
                    <div>
                      <span className="model-live"><i aria-hidden="true" />Live preview</span>
                      <strong>{MODEL_META[modelKind].label}</strong>
                    </div>
                    <span className="model-stage-note">Updates as you choose the type</span>
                  </div>
                  <InfrastructureModel
                    key={modelKind}
                    kind={modelKind}
                    markers={MODEL_META[modelKind].markers}
                    label={`Rendered infrastructure model for ${MODEL_META[modelKind].label}`}
                  />
                </div>
              </section>
              <section className="card welcome-create" id="create-project">
                <div className="welcome-create-copy">
                  <h2>Start your project</h2>
                  <p className="muted">Create a project for a real site. Everything stays in this browser until you export a backup.</p>
                  <ul className="welcome-notes">
                    <li>Free · no account or API key needed</li>
                    <li>Local by default · AI mode is opt-in</li>
                    <li>Draft records for qualified review</li>
                  </ul>
                </div>
                <div className="welcome-create-fields">
                  {store.projects.length > 0 && (
                    <div className="welcome-saved-projects">
                      <p className="muted">Open a saved project:</p>
                      <div className="project-list">
                        {store.projects.map((project) => (
                          <button
                            key={project.id}
                            type="button"
                            disabled={!hydrated || evidenceBusy}
                            className="project-button project-open-button"
                            onClick={() => openProject(project)}
                          >
                            <span className="project-open-name">{project.name}</span>
                            <small>
                              {project.location || "Location not set"} · {project.status} · {store.records.filter((record) => record.projectId === project.id).length} records
                            </small>
                            <span className="project-open-cta">Open project <span aria-hidden="true">→</span></span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  {renderCreateProjectForm()}
                </div>
              </section>
            </div>
          )}

        </section>
      </div>
      )}
      <SiteFooter />
    </main>
  );
}
