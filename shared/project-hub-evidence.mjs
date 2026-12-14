export const MAX_EVIDENCE_FILE_BYTES = 10 * 1024 * 1024;
export const MAX_LIBRARY_BYTES = 50 * 1024 * 1024;
export const MAX_EVIDENCE_FILES = 200;
export const MAX_BACKUP_BYTES = 75 * 1024 * 1024;

const DATABASE_NAME = "conya-project-hub-evidence";
const DATABASE_VERSION = 1;
const OBJECT_STORE = "files";
const MIME_BY_EXTENSION = new Map([
  [".jpg", "image/jpeg"],
  [".jpeg", "image/jpeg"],
  [".png", "image/png"],
  [".webp", "image/webp"],
  [".pdf", "application/pdf"],
  [".txt", "text/plain"],
]);

function getExtension(name) {
  const dot = name.lastIndexOf(".");
  return dot >= 0 ? name.slice(dot).toLowerCase() : "";
}

export function evidenceMimeType(name, declaredType) {
  const expectedType = MIME_BY_EXTENSION.get(getExtension(name));
  if (!expectedType) throw new Error("Use a JPEG, PNG, WebP, PDF, or plain-text (.txt) file.");
  if (declaredType && declaredType !== "application/octet-stream" && declaredType !== expectedType) {
    throw new Error("The selected file type does not match its filename.");
  }
  return expectedType;
}

function assertFileHeader(bytes, mimeType) {
  if (mimeType === "image/jpeg" && !(bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff)) {
    throw new Error("The selected file is not a valid JPEG image.");
  }
  if (
    mimeType === "image/png" &&
    !(bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 && bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a)
  ) {
    throw new Error("The selected file is not a valid PNG image.");
  }
  if (
    mimeType === "image/webp" &&
    !(String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP")
  ) {
    throw new Error("The selected file is not a valid WebP image.");
  }
  if (mimeType === "application/pdf" && new TextDecoder().decode(bytes.slice(0, 5)) !== "%PDF-") {
    throw new Error("The selected file is not a readable PDF.");
  }
  if (mimeType === "text/plain") {
    if (bytes.includes(0)) throw new Error("Plain-text files cannot contain binary data.");
    try {
      new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    } catch {
      throw new Error("Plain-text files must use UTF-8 encoding.");
    }
  }
}

export async function validateEvidenceFile(file) {
  if (!file || typeof file.name !== "string" || !file.name.trim() || /[/\\\u0000-\u001f]/.test(file.name)) {
    throw new Error("Evidence file name is invalid.");
  }
  if (!Number.isSafeInteger(file.size) || file.size < 1) throw new Error("The selected file is empty or invalid.");
  if (file.size > MAX_EVIDENCE_FILE_BYTES) throw new Error("Each evidence file must be 10 MB or smaller.");
  const mimeType = evidenceMimeType(file.name, file.type);
  const bytes = new Uint8Array(await file.arrayBuffer());
  assertFileHeader(bytes, mimeType);
  return { fileName: file.name.trim(), mimeType, size: file.size };
}

function quotaError(error) {
  if (error?.name === "QuotaExceededError") {
    return new Error("Browser storage is full. Remove files or free browser storage space, then try again.");
  }
  if (error instanceof Error) return error;
  if (typeof error?.message === "string" && error.message) {
    return new Error(`${typeof error.name === "string" && error.name ? `${error.name}: ` : ""}${error.message}`);
  }
  return new Error("Browser file storage failed.");
}

function openDatabase() {
  if (!globalThis.indexedDB) {
    return Promise.reject(new Error("IndexedDB is unavailable. Enable browser storage to use the evidence library."));
  }
  return new Promise((resolve, reject) => {
    const request = globalThis.indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(OBJECT_STORE)) {
        request.result.createObjectStore(OBJECT_STORE, { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(quotaError(request.error));
    request.onblocked = () => reject(new Error("Browser file storage is blocked by another open Conya tab."));
  });
}

async function runTransaction(mode, callback) {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    let result;
    let failure = null;
    let settled = false;
    let transaction;
    try {
      transaction = database.transaction(OBJECT_STORE, mode);
      const store = transaction.objectStore(OBJECT_STORE);
      result = callback(store);
      const requests = Array.isArray(result) ? result : result ? [result] : [];
      for (const request of requests) {
        request.onerror = () => { failure = request.error; };
      }
    } catch (error) {
      database.close();
      reject(quotaError(error));
      return;
    }
    transaction.oncomplete = () => {
      database.close();
      settled = true;
      resolve(result);
    };
    transaction.onerror = () => {
      if (settled) return;
      database.close();
      settled = true;
      reject(quotaError(failure ?? transaction.error));
    };
    transaction.onabort = () => {
      if (settled) return;
      database.close();
      settled = true;
      reject(quotaError(failure ?? transaction.error));
    };
  });
}

export async function saveEvidenceBlob(id, file, metadata) {
  const data = await file.arrayBuffer();
  await runTransaction("readwrite", (store) => store.put({
    id,
    fileName: metadata.fileName,
    mimeType: metadata.mimeType,
    size: metadata.size,
    data,
  }));
}

export async function getEvidenceBlob(id) {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    let transaction;
    let request;
    try {
      transaction = database.transaction(OBJECT_STORE, "readonly");
      request = transaction.objectStore(OBJECT_STORE).get(id);
    } catch (error) {
      database.close();
      reject(quotaError(error));
      return;
    }
    request.onsuccess = () => {
      const saved = request.result;
      resolve(saved ? { ...saved, blob: new Blob([saved.data], { type: saved.mimeType }) } : null);
    };
    request.onerror = () => reject(quotaError(request.error));
    transaction.oncomplete = () => database.close();
    transaction.onabort = () => {
      database.close();
      reject(quotaError(transaction.error));
    };
  });
}

export async function deleteEvidenceBlob(id) {
  await runTransaction("readwrite", (store) => store.delete(id));
}

export async function replaceEvidenceBlobs(files) {
  const entries = await Promise.all(files.map(async (file) => ({
    id: file.id,
    fileName: file.fileName,
    mimeType: file.mimeType,
    size: file.size,
    data: await file.blob.arrayBuffer(),
  })));
  await runTransaction("readwrite", (store) => {
    const requests = [store.clear()];
    for (const entry of entries) {
      requests.push(store.put(entry));
    }
    return requests;
  });
}

export async function blobToBase64(blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = "";
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }
  return btoa(binary);
}

export async function decodeBackupEvidenceFile(file) {
  if (!file || typeof file.data !== "string") throw new Error("Backup evidence data is missing.");
  const mimeType = evidenceMimeType(file.fileName, file.mimeType);
  let binary;
  try {
    binary = atob(file.data);
  } catch {
    throw new Error("Backup contains invalid evidence data.");
  }
  if (binary.length !== file.size || binary.length > MAX_EVIDENCE_FILE_BYTES) {
    throw new Error("Backup evidence file size does not match its index.");
  }
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  assertFileHeader(bytes, mimeType);
  return {
    id: file.id,
    fileName: file.fileName,
    mimeType,
    size: bytes.byteLength,
    blob: new Blob([bytes], { type: mimeType }),
  };
}

export function formatByteCount(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
