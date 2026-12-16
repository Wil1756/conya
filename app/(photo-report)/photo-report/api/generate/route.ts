import { NextResponse } from "next/server";
import {
  LIMITS,
  allowedImageTypes,
  normalizeReport,
  parseReportText,
  type PhotoInput,
  type ReportInput,
} from "./schema";
import { ProviderError, defaultProviderId, listProviders, resolveProvider } from "./providers";

export const runtime = "nodejs";

function stringValue(value: unknown, limit: number) {
  return typeof value === "string" ? value.trim().slice(0, limit) : "";
}

function validateInput(value: unknown): ReportInput {
  if (!value || typeof value !== "object") throw new Error("Request must contain report details.");
  const data = value as Record<string, unknown>;
  const date = stringValue(data.date, 32);
  const location = stringValue(data.location, 120);
  const weather = stringValue(data.weather, 120);
  const preparedBy = stringValue(data.preparedBy, 120);
  const notes = stringValue(data.notes, 10000);
  if (!Array.isArray(data.photos) || data.photos.length > LIMITS.maxPhotos) {
    throw new Error(`Choose no more than ${LIMITS.maxPhotos} photos.`);
  }

  const photos: PhotoInput[] = [];
  let totalImageBytes = 0;
  for (const raw of data.photos) {
    if (!raw || typeof raw !== "object") throw new Error("A selected photo has invalid data.");
    const photo = raw as Record<string, unknown>;
    const name = stringValue(photo.name, 255);
    if (!name) throw new Error("A selected photo is missing its filename.");
    const mimeType = stringValue(photo.mimeType, 100);
    const base64 = typeof photo.base64 === "string" ? photo.base64 : "";
    if (!allowedImageTypes.has(mimeType)) throw new Error(`${name} uses an unsupported image type.`);
    if (!base64 || !/^[A-Za-z0-9+/]+={0,2}$/.test(base64)) throw new Error(`${name} could not be prepared as an image.`);
    const bytes = Math.floor((base64.length * 3) / 4);
    if (bytes > LIMITS.maxImageBytes) throw new Error(`${name} is larger than 5 MB.`);
    totalImageBytes += bytes;
    photos.push({ name, mimeType, base64 });
  }
  if (totalImageBytes > LIMITS.maxTotalBytes) throw new Error("Selected photos must total 12 MB or less.");
  if (!notes && !photos.length) throw new Error("Add at least one site note or photo to create a report.");
  return { date, location, weather, preparedBy, notes, photos };
}

export async function GET() {
  return NextResponse.json(
    { providers: listProviders(), defaultProvider: defaultProviderId() },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: Request) {
  let input: ReportInput;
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
    const report = normalizeReport(parseReportText(result.text), input);
    return NextResponse.json({
      report,
      meta: { provider: provider.id, model: result.model, durationMs: Date.now() - started },
    });
  } catch (error) {
    if (error instanceof ProviderError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json(
      { error: "The model returned an unreadable report. Try again or use local mode." },
      { status: 502 },
    );
  }
}
