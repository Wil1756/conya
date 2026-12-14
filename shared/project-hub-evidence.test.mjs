import test from "node:test";
import assert from "node:assert/strict";
import { addEvidence, addProject, createStore, validateEvidenceBackup } from "./project-hub-store.mjs";
import {
  blobToBase64,
  decodeBackupEvidenceFile,
  MAX_EVIDENCE_FILE_BYTES,
  validateEvidenceFile,
} from "./project-hub-evidence.mjs";

function makeFile(name, type, bytes) {
  return Object.assign(new Blob([Uint8Array.from(bytes)], { type }), { name });
}

test("evidence validation accepts supported image, PDF and UTF-8 text files", async () => {
  const cases = [
    ["site.jpg", "image/jpeg", [0xff, 0xd8, 0xff, 0x00]],
    ["site.png", "image/png", [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]],
    ["site.webp", "image/webp", [...Buffer.from("RIFF"), 0, 0, 0, 0, ...Buffer.from("WEBP")]],
    ["drawing.pdf", "application/pdf", [...Buffer.from("%PDF-1.7")]],
    ["notes.txt", "text/plain", [...Buffer.from("UTF-8 site notes")]],
  ];
  for (const [name, type, bytes] of cases) {
    assert.deepEqual(await validateEvidenceFile(makeFile(name, type, bytes)), {
      fileName: name,
      mimeType: type,
      size: bytes.length,
    });
  }
});

test("evidence validation rejects spoofed types, corrupt files, binary text and oversized files", async () => {
  await assert.rejects(validateEvidenceFile(makeFile("site.png", "image/png", Buffer.from("not a png"))), /valid PNG/);
  await assert.rejects(validateEvidenceFile(makeFile("site.png", "application/pdf", Buffer.from("%PDF-"))), /does not match/);
  await assert.rejects(validateEvidenceFile(makeFile("notes.txt", "text/plain", [0x61, 0, 0x62])), /binary data/);
  await assert.rejects(validateEvidenceFile(makeFile("notes.txt", "text/plain", [0xff, 0xfe, 0xfd])), /UTF-8/);
  await assert.rejects(validateEvidenceFile({
    name: "large.pdf",
    type: "application/pdf",
    size: MAX_EVIDENCE_FILE_BYTES + 1,
    arrayBuffer: async () => new ArrayBuffer(0),
  }), /10 MB or smaller/);
  await assert.rejects(validateEvidenceFile(makeFile("../secret.pdf", "application/pdf", Buffer.from("%PDF-"))), /filename|name/i);
});

test("backup evidence encodes and restores the original file bytes and validates the index", async () => {
  const project = addProject(createStore(), { name: "Backup project" });
  const source = makeFile("source.txt", "text/plain", Buffer.from("Original source text"));
  const metadata = await validateEvidenceFile(source);
  const result = addEvidence(project.store, { projectId: project.project.id, ...metadata });
  const evidenceFile = {
    id: result.evidence.id,
    ...metadata,
    data: await blobToBase64(source),
  };
  validateEvidenceBackup(result.store, [evidenceFile]);
  const restored = await decodeBackupEvidenceFile(evidenceFile);
  assert.equal(await restored.blob.text(), "Original source text");
  assert.throws(() => validateEvidenceBackup(result.store, []), /count does not match/);
  await assert.rejects(decodeBackupEvidenceFile({ ...evidenceFile, data: "bm90IHRoZSBzYW1lIGJ5dGVz" }), /size does not match/);
  await assert.rejects(decodeBackupEvidenceFile({ ...evidenceFile, data: "!!!" }), /invalid evidence data/);
});
