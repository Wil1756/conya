"use client";

import { ChangeEvent, useEffect, useMemo, useState } from "react";

type DraftKind = "rfi" | "variation";
type SourcePage = { page: number; text: string };
type SourceDocument = { name: string; pages: SourcePage[]; totalPages: number };
type Draft = {
  kind: DraftKind;
  sourceName: string;
  subject: string;
  issue: string;
  questions: string;
  responsePoints: string;
  wording: string;
  references: SourcePage[];
};
type ApiDraft = {
  schemaVersion: 1;
  kind: DraftKind;
  subject: string;
  issue: string;
  questions: string;
  responsePoints: string;
  wording: string;
  references: { page: number; quote: string }[];
};
type ProviderInfo = { id: string; label: string; model: string };

const MAX_FILE_BYTES = 15 * 1024 * 1024;
const MAX_PAGES = 30;
const MAX_TEXT_CHARS = 80_000;
const MAX_CONTEXT_CHARS = 2_000;
const MAX_AI_PAGES = 5;
const MAX_AI_PAGE_CHARS = 6_000;
const RFI_TERMS = /\b(rfi|request for information|confirm|clarif(?:y|ication)|detail|dimension|drawing|specif(?:y|ication)|discrepanc|conflict|coordinate|level|datum)\b/i;
const VARIATION_TERMS = /\b(variation|change|instruction|claim|delay|extension of time|cost|rate|scope|notice|valuation|entitlement)\b/i;

function excerpt(text: string, limit = 520) {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length > limit ? `${clean.slice(0, limit).trimEnd()}…` : clean;
}

function scorePage(page: SourcePage, kind: DraftKind) {
  const terms = kind === "rfi" ? RFI_TERMS : VARIATION_TERMS;
  const matches = page.text.match(new RegExp(terms.source, "gi"));
  return matches?.length ?? 0;
}

function getRelevantPages(document: SourceDocument, kind: DraftKind) {
  const ranked = document.pages
    .map((page) => ({ page, score: scorePage(page, kind) }))
    .sort((a, b) => b.score - a.score || a.page.page - b.page.page);
  const matching = ranked.filter((item) => item.score > 0).slice(0, 5);
  return (matching.length ? matching : ranked.slice(0, Math.min(3, ranked.length)))
    .map(({ page }) => page.page);
}

async function extractDocument(file: File): Promise<SourceDocument> {
  if (file.size === 0) throw new Error("The selected file is empty.");
  if (file.size > MAX_FILE_BYTES) throw new Error("Choose a PDF or text file no larger than 15 MB.");

  const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
  const isText = file.type === "text/plain" || file.name.toLowerCase().endsWith(".txt");
  if (!isPdf && !isText) throw new Error("Use a PDF or a plain-text (.txt) document.");

  if (isText) {
    const text = (await file.text()).replace(/\u0000/g, "").trim();
    if (text.length < 40) throw new Error("This text file has too little readable content to draft from.");
    if (text.length > MAX_TEXT_CHARS) throw new Error("Text files are limited to 80,000 characters.");
    return { name: file.name, pages: [{ page: 1, text }], totalPages: 1 };
  }

  let pdf;
  try {
    const pdfjs = await import("pdfjs-dist");
    pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
    pdf = await pdfjs.getDocument({
      data: await file.arrayBuffer(),
      isEvalSupported: false,
      useWorkerFetch: false,
    }).promise;
  } catch {
    throw new Error("The PDF could not be opened. It may be damaged, encrypted, or password-protected.");
  }

  try {
    if (pdf.numPages > MAX_PAGES) throw new Error(`This PDF has ${pdf.numPages} pages. The demo limit is ${MAX_PAGES} pages.`);
    const pages: SourcePage[] = [];
    let totalChars = 0;
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      const page = await pdf.getPage(pageNumber);
      const content = await page.getTextContent();
      const text = content.items
        .flatMap((item) => ("str" in item && item.str.trim() ? [item.str.trim()] : []))
        .join(" ")
        .replace(/\s+/g, " ")
        .trim();
      totalChars += text.length;
      if (totalChars > MAX_TEXT_CHARS) throw new Error("Extracted text exceeds the 80,000 character demo limit.");
      pages.push({ page: pageNumber, text });
    }
    if (totalChars < 40) {
      throw new Error("No usable text was found. This may be a scanned or image-only PDF; OCR is not included in this demo.");
    }
    return { name: file.name, pages: pages.filter((page) => page.text.length > 0), totalPages: pdf.numPages };
  } finally {
    await pdf.destroy();
  }
}

function createDraft(
  kind: DraftKind,
  document: SourceDocument,
  subject: string,
  issue: string,
  questions: string,
  responsePoints: string,
  references: SourcePage[],
): Draft {
  const sourceList = references.map((source) => `“${excerpt(source.text, 220)}” (${document.name}, p. ${source.page})`).join("; ");
  const referenceNote = sourceList ? ` The source material identified for review is: ${sourceList}.` : "";
  const wording = kind === "rfi"
    ? `Please review the issue described below and respond to this query:\n\n${questions.trim()}${referenceNote}\n\n${issue.trim() ? `Site context supplied: ${issue.trim()}` : "Site context: to be completed by the project team."}\n\nPlease identify any further information required to resolve this query.`
    : `This draft concerns the variation or claim described below. Confirm receipt and status before issue. It records response points for review and does not determine contractual entitlement, valuation, or time impact.${referenceNote}\n\n${issue.trim() ? `Matter submitted: ${issue.trim()}` : "Matter submitted: to be completed by the project team."}\n\n${responsePoints.trim() ? `Response points supplied: ${responsePoints.trim()}` : "Response position: to be completed and verified by an authorised project representative."}\n\nBefore issuing a response, confirm the applicable contract provisions, notices, records, valuation, and approval requirements.`;
  return { kind, sourceName: document.name, subject, issue, questions, responsePoints, wording, references };
}

function downloadMarkdown(draft: Draft) {
  const label = draft.kind === "rfi" ? "Request for Information" : "Variation / Claim Response";
  const lines = [
    `# ${label} — ${draft.subject || "Draft"}`,
    "",
    "> DRAFT FOR HUMAN REVIEW — not legal advice, a final claim position, or an instruction to proceed. Verify facts, contract terms, references, and authority before issue.",
    "",
    `- **Source document:** ${draft.sourceName}`,
    `- **Type:** ${label}`,
    "",
    "## Matter",
    draft.issue || "To be completed by the project team.",
    "",
    "## Questions / response points",
    draft.kind === "rfi" ? draft.questions || "To be completed." : draft.responsePoints || "To be completed.",
    "",
    "## Suggested wording",
    draft.wording,
    "",
    "## Source excerpts",
    ...(draft.references.length
      ? draft.references.map((source) => `> ${excerpt(source.text, 1000)}\n>\n> — ${draft.sourceName}, p. ${source.page}`)
      : ["> No source pages selected."]),
    "",
  ];
  const blob = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = window.document.createElement("a");
  link.href = url;
  link.download = `conya-${draft.kind}-draft.md`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function Home() {
  const [kind, setKind] = useState<DraftKind>("rfi");
  const [document, setDocument] = useState<SourceDocument | null>(null);
  const [selectedPages, setSelectedPages] = useState<number[]>([]);
  const [subject, setSubject] = useState("");
  const [issue, setIssue] = useState("");
  const [questions, setQuestions] = useState("");
  const [responsePoints, setResponsePoints] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [projectName, setProjectName] = useState("");
  const [providers, setProviders] = useState<ProviderInfo[]>([]);
  const [providerId, setProviderId] = useState("");
  const [consent, setConsent] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [draftMode, setDraftMode] = useState("LOCAL TEMPLATE");

  useEffect(() => {
    setProjectName(new URLSearchParams(window.location.search).get("project") ?? "");
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/draft")
      .then((response) => (response.ok ? response.json() : { providers: [] }))
      .then((result: { providers?: ProviderInfo[]; defaultProvider?: string | null }) => {
        if (!active || !Array.isArray(result.providers)) return;
        setProviders(result.providers);
        setProviderId(result.defaultProvider ?? result.providers[0]?.id ?? "");
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const selectedReferences = useMemo(
    () => document?.pages.filter((page) => selectedPages.includes(page.page)) ?? [],
    [document, selectedPages],
  );

  const activeProvider = useMemo(
    () => providers.find((provider) => provider.id === providerId) ?? providers[0],
    [providers, providerId],
  );

  // What AI mode would send: selected pages, each cut at the route limit.
  const sentChars = useMemo(
    () => selectedReferences.reduce((total, page) => total + Math.min(page.text.length, MAX_AI_PAGE_CHARS), 0),
    [selectedReferences],
  );

  async function onFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setError("");
    setDraft(null);
    setBusy(true);
    try {
      const extracted = await extractDocument(file);
      setDocument(extracted);
      setSelectedPages(getRelevantPages(extracted, kind));
      setSubject(file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").slice(0, 100));
    } catch (cause) {
      setDocument(null);
      setSelectedPages([]);
      setError(cause instanceof Error ? cause.message : "The document could not be read.");
    } finally {
      setBusy(false);
    }
  }

  function changeKind(nextKind: DraftKind) {
    setKind(nextKind);
    setDraft(null);
    if (document) setSelectedPages(getRelevantPages(document, nextKind));
  }

  function togglePage(pageNumber: number) {
    setSelectedPages((current) => current.includes(pageNumber)
      ? current.filter((page) => page !== pageNumber)
      : [...current, pageNumber].sort((a, b) => a - b));
    setDraft(null);
  }

  function generate() {
    setError("");
    if (!document) {
      setError("Upload a PDF or text document first.");
      return;
    }
    if (!subject.trim()) {
      setError("Add a short subject for the draft.");
      return;
    }
    if (kind === "rfi" && !questions.trim()) {
      setError("Write the design or site question that needs an answer.");
      return;
    }
    if (!selectedReferences.length) {
      setError("Select at least one source page so the draft can show where its references came from.");
      return;
    }
    setDraft(createDraft(kind, document, subject.trim(), issue.trim(), questions.trim(), responsePoints.trim(), selectedReferences));
    setDraftMode("LOCAL TEMPLATE");
  }

  async function generateWithAi() {
    setError("");
    if (!document || !activeProvider) {
      setError("AI mode is not available on this server. Use local mode.");
      return;
    }
    if (!subject.trim()) {
      setError("Add a short subject for the draft.");
      return;
    }
    if (kind === "rfi" && !questions.trim()) {
      setError("Write the design or site question that needs an answer.");
      return;
    }
    if (!selectedReferences.length) {
      setError("Select at least one source page so the draft can show where its references came from.");
      return;
    }
    if (selectedReferences.length > MAX_AI_PAGES) {
      setError(`An AI draft can use no more than ${MAX_AI_PAGES} pages. Untick the pages you do not need.`);
      return;
    }
    setAiBusy(true);
    try {
      const response = await fetch("/api/draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: activeProvider.id,
          kind,
          sourceName: document.name,
          subject: subject.trim(),
          issue: issue.trim(),
          questions: kind === "rfi" ? questions.trim() : "",
          responsePoints: kind === "variation" ? responsePoints.trim() : "",
          pages: selectedReferences,
        }),
      });
      const result = (await response.json()) as {
        draft?: ApiDraft;
        meta?: { provider: string; model: string };
        error?: string;
      };
      if (!response.ok || !result.draft) {
        throw new Error(result.error || "The AI draft failed. Try again or use local mode.");
      }
      setDraft({
        kind: result.draft.kind,
        sourceName: document.name,
        subject: result.draft.subject,
        issue: result.draft.issue,
        questions: result.draft.questions,
        responsePoints: result.draft.responsePoints,
        wording: result.draft.wording,
        references: result.draft.references.map((reference) => ({ page: reference.page, text: reference.quote })),
      });
      setDraftMode(`AI · ${activeProvider.label.toUpperCase()} · ${result.meta?.model ?? activeProvider.model}`);
      setConsent(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The AI draft failed. Try again or use local mode.");
    } finally {
      setAiBusy(false);
    }
  }

  return (
    <main className="shell">
      <header className="topbar">
        <a className="brand" href="#" aria-label="Conya home">conya<b>.</b></a>
        <span className="private">Phase 2 · Local-first document demo</span>
      </header>

      {projectName && (
        <div role="status" style={{ background: "#edf7f2", borderBottom: "1px solid #b9d9c9", color: "#15533d", padding: "9px 24px", fontWeight: 700 }}>
          Project context: {projectName}
        </div>
      )}

      <section className="hero">
        <div className="eyebrow">SITE PAPERWORK / PHASE 02</div>
        <h1>Turn a drawing into<br /><em>a clearer next question.</em></h1>
        <p>Bring a project document and the issue from site together. Conya extracts readable PDF text, points to source pages, and prepares an editable RFI or variation-response draft for your team.</p>
      </section>

      <div className="workspace">
        <section className="panel" aria-labelledby="source-heading">
          <div className="panel-heading"><h2 id="source-heading"><span className="step">01</span>Source &amp; context</h2></div>
          <div className="segmented" role="group" aria-label="Draft type">
            <button type="button" aria-pressed={kind === "rfi"} onClick={() => changeKind("rfi")}>RFI draft</button>
            <button type="button" aria-pressed={kind === "variation"} onClick={() => changeKind("variation")}>Variation response</button>
          </div>
          <label className="upload">
            <strong>{busy ? "Reading document…" : "Choose a project document"}</strong>
            <span>PDF or plain-text instruction / contract excerpt · up to 15 MB · 30 PDF pages</span>
            <input type="file" accept="application/pdf,.pdf,text/plain,.txt" onChange={onFileChange} disabled={busy} aria-label="Upload a PDF or plain-text project document" />
          </label>
          {document && <p className="file-meta">Loaded locally: <strong>{document.name}</strong> · {document.pages.length} of {document.totalPages} page{document.totalPages === 1 ? "" : "s"} with readable text</p>}
          {document && document.pages.length < document.totalPages && (
            <p className="warning" role="status">{document.totalPages - document.pages.length} page{document.totalPages - document.pages.length === 1 ? "" : "s"} contain no extractable text and will not be cited. Scanned pages are not OCR&apos;d; check the original document.</p>
          )}
          {document && (
            <>
              <label className="field">
                <span>Draft subject</span>
                <input value={subject} onChange={(event) => setSubject(event.target.value)} maxLength={100} placeholder="Short, descriptive subject" />
              </label>
              <label className="field">
                <span>{kind === "rfi" ? "What is happening on site?" : "What was submitted or instructed?"}</span>
                <textarea value={issue} onChange={(event) => setIssue(event.target.value)} maxLength={MAX_CONTEXT_CHARS} rows={3} placeholder="Enter only known project facts; the draft will not verify them." />
              </label>
              {kind === "rfi" ? (
                <label className="field">
                  <span>Question that needs an answer</span>
                  <textarea value={questions} onChange={(event) => setQuestions(event.target.value)} maxLength={1000} rows={3} placeholder="e.g. Please confirm the specified cover at the wall-to-base junction." />
                </label>
              ) : (
                <label className="field">
                  <span>Response points to include <small>Optional; no entitlement or valuation is inferred</small></span>
                  <textarea value={responsePoints} onChange={(event) => setResponsePoints(event.target.value)} maxLength={MAX_CONTEXT_CHARS} rows={3} placeholder="Enter the authorised response points for the reviewer to check." />
                </label>
              )}
              <div className="field">
                <span className="label">Source pages <small>Relevant pages are suggested; confirm or change the selection.</small></span>
                <div className="page-list">
                  {document.pages.map((page) => (
                    <div className="page-item" key={page.page}>
                      <label><input type="checkbox" checked={selectedPages.includes(page.page)} onChange={() => togglePage(page.page)} />Page {page.page}</label>
                      <p>{excerpt(page.text)}</p>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
          {error && <p className="error" role="alert">{error}</p>}
          <button type="button" className="button full" onClick={generate} disabled={busy || !document}>Prepare draft</button>
          {activeProvider && (
            <div className="ai-card">
              <div className="ai-head">
                <strong>Optional: AI draft</strong>
                {providers.length > 1 ? (
                  <select value={providerId} onChange={(event) => setProviderId(event.target.value)} aria-label="AI provider">
                    {providers.map((provider) => (
                      <option key={provider.id} value={provider.id}>{provider.label} · {provider.model}</option>
                    ))}
                  </select>
                ) : (
                  <span>{activeProvider.label} · {activeProvider.model}</span>
                )}
              </div>
              <p className="hint">
                Sends only the ticked pages and your notes, once, when you press AI draft. Selected text: {sentChars.toLocaleString()} of 24,000 characters.
                {selectedReferences.length > MAX_AI_PAGES && ` Untick pages to leave ${MAX_AI_PAGES} or fewer.`}
              </p>
              <label className="consent">
                <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} />
                <span>I agree to send these pages and notes to {activeProvider.label} ({activeProvider.model}) for this draft.</span>
              </label>
              <button type="button" className="button secondary full" onClick={generateWithAi} disabled={busy || aiBusy || !document || !consent}>
                {aiBusy ? "Writing AI draft…" : "AI draft"}
              </button>
            </div>
          )}
          <p className="hint">Files and extracted text stay in this browser session. Local mode sends nothing. In AI mode, only the ticked pages leave this browser, once, after you tick the consent box.</p>
        </section>

        <section className="panel" aria-labelledby="draft-heading" aria-live="polite">
          {!draft ? (
            <div className="empty">
              <div><strong>Your working draft appears here.</strong>Choose RFI or variation response, load a readable document, select the supporting pages, and add the project facts to review.</div>
            </div>
          ) : (
            <>
              <div className="editor-header">
                <div><span className="eyebrow">02 / REVIEW &amp; EDIT</span><h2 id="draft-heading">{draft.kind === "rfi" ? "RFI draft" : "Variation response draft"}</h2></div>
                <div className="editor-actions">
                  <button type="button" className="button secondary" onClick={() => downloadMarkdown(draft)}>Export .md</button>
                </div>
              </div>
              <span className="draft-label">WORKING DRAFT · {draftMode} · HUMAN REVIEW REQUIRED</span>
              <p className="notice"><strong>Not legal advice or a final claim position.</strong> Verify all facts and source pages. Check the executed contract, notices, approvals, and applicable review process with an authorised person before issue.</p>
              <label className="field">
                <span>Subject</span>
                <input value={draft.subject} onChange={(event) => setDraft({ ...draft, subject: event.target.value })} maxLength={100} />
              </label>
              <label className="field">
                <span>{draft.kind === "rfi" ? "Site context" : "Submitted matter"}</span>
                <textarea value={draft.issue} onChange={(event) => setDraft({ ...draft, issue: event.target.value })} maxLength={MAX_CONTEXT_CHARS} rows={3} />
              </label>
              {draft.kind === "rfi" ? (
                <label className="field"><span>Question</span><textarea value={draft.questions} onChange={(event) => setDraft({ ...draft, questions: event.target.value })} maxLength={1000} rows={3} /></label>
              ) : (
                <label className="field"><span>Response points</span><textarea value={draft.responsePoints} onChange={(event) => setDraft({ ...draft, responsePoints: event.target.value })} maxLength={MAX_CONTEXT_CHARS} rows={3} /></label>
              )}
              <label className="field">
                <span>Suggested wording <small>Edit before use</small></span>
                <textarea value={draft.wording} onChange={(event) => setDraft({ ...draft, wording: event.target.value })} rows={10} />
              </label>
              <div className="references">
                <h3>Source excerpts</h3>
                <p className="hint">Exact extracted text snippets are quoted with their PDF page number. No clause references are inferred.</p>
                {draft.references.map((source) => (
                  <article className="reference" key={source.page}>
                    <strong>{draft.sourceName} · page {source.page}</strong>
                    <p>{excerpt(source.text, 1000)}</p>
                  </article>
                ))}
              </div>
            </>
          )}
        </section>
      </div>
      <footer className="footer"><span>CONYA · CIVIL SITE WORKFLOW DEMO</span><span>CHECK THE SOURCE. REVIEW BEFORE ISSUE.</span></footer>
    </main>
  );
}
