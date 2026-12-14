import { NextResponse } from "next/server";
import {
  LIMITS,
  normalizeDraft,
  parseDraftText,
  type DraftInput,
  type DraftKind,
  type DraftPage,
} from "./schema";
import { ProviderError, defaultProviderId, listProviders, resolveProvider } from "./providers";

export const runtime = "nodejs";

function stringValue(value: unknown, limit: number) {
  return typeof value === "string" ? value.trim().slice(0, limit) : "";
}

function validateInput(value: unknown): DraftInput {
  if (!value || typeof value !== "object") throw new Error("Request must contain draft details.");
  const data = value as Record<string, unknown>;

  const kind = data.kind === "rfi" || data.kind === "variation" ? (data.kind as DraftKind) : null;
  if (!kind) throw new Error('Choose a draft type: "rfi" or "variation".');

  const sourceName = stringValue(data.sourceName, 255);
  if (!sourceName) throw new Error("The source document needs a name.");

  const subject = stringValue(data.subject, LIMITS.maxSubject);
  if (!subject) throw new Error("Add a short subject for the draft.");

  const issue = stringValue(data.issue, LIMITS.maxIssue);
  const questions = stringValue(data.questions, LIMITS.maxQuestions);
  const responsePoints = stringValue(data.responsePoints, LIMITS.maxResponsePoints);
  if (kind === "rfi" && !questions) throw new Error("Write the question that needs an answer.");

  if (!Array.isArray(data.pages) || data.pages.length === 0) {
    throw new Error("Select at least one source page.");
  }
  if (data.pages.length > LIMITS.maxPages) {
    throw new Error(`An AI draft can use no more than ${LIMITS.maxPages} pages.`);
  }

  const pages: DraftPage[] = [];
  let totalChars = 0;
  for (const raw of data.pages) {
    if (!raw || typeof raw !== "object") throw new Error("A selected page has invalid data.");
    const page = raw as Record<string, unknown>;
    const pageNumber = typeof page.page === "number" && Number.isFinite(page.page) ? Math.trunc(page.page) : 0;
    if (pageNumber < 1) throw new Error("A selected page has an invalid page number.");
    if (pages.some((item) => item.page === pageNumber)) continue;
    const text = stringValue(page.text, LIMITS.maxPageChars);
    if (!text) continue;
    totalChars += text.length;
    pages.push({ page: pageNumber, text });
  }
  if (!pages.length) throw new Error("The selected pages have no readable text to send.");
  if (totalChars > LIMITS.maxTotalChars) {
    throw new Error(`The selected pages are too large to send. Keep them under ${LIMITS.maxTotalChars.toLocaleString()} characters.`);
  }

  return { kind, sourceName, subject, issue, questions, responsePoints, pages };
}

export async function GET() {
  return NextResponse.json(
    { providers: listProviders(), defaultProvider: defaultProviderId() },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: Request) {
  let input: DraftInput;
  let requested = "";
  try {
    const body = (await request.json()) as Record<string, unknown> | null;
    requested = stringValue(body?.provider, 40);
    input = validateInput(body);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Request data is invalid." },
      { status: 400 },
    );
  }

  const started = Date.now();
  try {
    const provider = resolveProvider(requested);
    const result = await provider.generate(input, request.signal);
    const draft = normalizeDraft(parseDraftText(result.text), input);
    return NextResponse.json({
      draft,
      meta: { provider: provider.id, model: result.model, durationMs: Date.now() - started },
    });
  } catch (error) {
    if (error instanceof ProviderError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json(
      { error: "The model returned an unreadable draft. Try again or use local mode." },
      { status: 502 },
    );
  }
}
