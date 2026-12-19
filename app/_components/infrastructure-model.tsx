"use client";

import { useEffect, useRef } from "react";

export type ModelKind = "road" | "building" | "water" | "safety" | "bridge" | "dam" | "remodel";
export type ModelMarker = { label: string; tone?: "danger" | "accent" };

export const MODEL_META: Record<
  ModelKind,
  {
    label: string;
    short: string;
    summary: string;
    records: string[];
    tool: "photo-report" | "checklist" | "rfi-drafter";
    toolLabel: string;
    markers: ModelMarker[];
  }
> = {
  road: {
    label: "Roads & drainage",
    short: "Earthworks, culverts, retaining walls, and trench records.",
    summary:
      "Use this view to picture the work area before you record a pour, a trench inspection, or a cover issue.",
    records: ["Daily photo report", "Trench & pour checklist", "Culvert RFI"],
    tool: "photo-report",
    toolLabel: "Open Photo Report",
    markers: [
      { label: "Retaining wall pour" },
      { label: "Culvert headwall", tone: "accent" },
      { label: "Drainage channel", tone: "accent" },
    ],
  },
  building: {
    label: "Buildings",
    short: "Footings, frames, pours, finishes, and handover checks.",
    summary:
      "Use this view to walk the frame, check the pour sequence, and keep open items visible against the structure.",
    records: ["Pour checklist", "Column & slab follow-ups", "RFI on details"],
    tool: "checklist",
    toolLabel: "Open Civil Checklist",
    markers: [
      { label: "Roof slab edge" },
      { label: "First floor slab", tone: "accent" },
      { label: "Scaffold access", tone: "accent" },
    ],
  },
  water: {
    label: "Water & sanitation",
    short: "Pipes, chambers, testing, and reinstatement evidence.",
    summary:
      "Use this view to link chamber checks, tank inspections, and pipe testing to one clear project record.",
    records: ["Pipe test report", "Chamber inspection", "Variation for ground conditions"],
    tool: "rfi-drafter",
    toolLabel: "Open RFI & Variation Drafter",
    markers: [
      { label: "Elevated tank" },
      { label: "Inspection chamber", tone: "accent" },
      { label: "Pump house", tone: "accent" },
    ],
  },
  safety: {
    label: "Site safety",
    short: "Walkthrough checks, open actions, and review-ready records.",
    summary:
      "Use this view to run a safety walkthrough, mark access points, and turn observations into follow-up actions.",
    records: ["Safety walkthrough", "Open actions", "Close-out photos"],
    tool: "checklist",
    toolLabel: "Open Civil Checklist",
    markers: [
      { label: "Scaffold access" },
      { label: "Site gate" , tone: "accent" },
      { label: "Safety sign", tone: "accent" },
    ],
  },
  bridge: {
    label: "Bridges",
    short: "Decks, piers, bearings, and joint records.",
    summary:
      "Use this view to picture the deck, piers, and bearings before you record an inspection or a variation.",
    records: ["Deck inspection", "Bearing check", "Joint RFI"],
    tool: "checklist",
    toolLabel: "Open Civil Checklist",
    markers: [
      { label: "Mid-span deck" },
      { label: "Pier 2 bearing", tone: "accent" },
      { label: "Expansion joint", tone: "accent" },
    ],
  },
  dam: {
    label: "Dams & water works",
    short: "Walls, spillways, seepage, and monitoring records.",
    summary:
      "Use this view to track the wall, spillway, and monitoring points before you record a reading or an issue.",
    records: ["Seepage reading", "Spillway check", "Monitoring RFI"],
    tool: "photo-report",
    toolLabel: "Open Photo Report",
    markers: [
      { label: "Crest wall" },
      { label: "Spillway gate", tone: "accent" },
      { label: "Seepage drain", tone: "accent" },
    ],
  },
  remodel: {
    label: "Remodels & fit-out",
    short: "Existing fabric, new work, and handover checks.",
    summary:
      "Use this view to separate existing fabric from new work before you record a change or a close-out.",
    records: ["As-built note", "Change record", "Handover checklist"],
    tool: "rfi-drafter",
    toolLabel: "Open RFI & Variation Drafter",
    markers: [
      { label: "Existing wall" },
      { label: "New opening", tone: "accent" },
      { label: "Finish sample", tone: "accent" },
    ],
  },
};

type Palette = {
  isDark: boolean;
  ink: string;
  muted: string;
  line: string;
  paper: string;
  panel: string;
  soft: string;
  accent: string;
  onAccent: string;
  accentBorder: string;
  red: string;
  redBg: string;
  dangerText: string;
};

type Point = { x: number; y: number };

const COS30 = Math.cos(Math.PI / 6);

// Isometric projection in model units. x runs to the lower right, y to the lower left, z up.
function iso(x: number, y: number, z = 0): Point {
  return { x: (x - y) * COS30, y: (x + y) * 0.5 - z };
}

function readPalette(): Palette {
  const styles = getComputedStyle(document.documentElement);
  const value = (name: string, fallback: string) => styles.getPropertyValue(name).trim() || fallback;
  const attr = document.documentElement.dataset.theme;
  const isDark = attr === "dark" || (!attr && window.matchMedia("(prefers-color-scheme: dark)").matches);
  return {
    isDark,
    ink: value("--conya-ink", "#111111"),
    muted: value("--conya-muted", "#5c5c5c"),
    line: value("--conya-line", "#d9d9d9"),
    paper: value("--conya-paper", "#ffffff"),
    panel: value("--conya-panel", "#ffffff"),
    soft: value("--conya-soft", "#f4f4f4"),
    accent: value("--conya-accent", "#fcdc04"),
    onAccent: value("--conya-on-accent", "#111111"),
    accentBorder: value("--conya-accent-border", "#b38f00"),
    red: value("--conya-red", "#c8102e"),
    redBg: value("--conya-red-bg", "#fdecef"),
    dangerText: value("--conya-danger-text", "#ffffff"),
  };
}

type Material = { top: string; left: string; right: string; stroke: string };

function materials(p: Palette) {
  return {
    surface: { top: p.panel, left: p.soft, right: p.line, stroke: p.muted },
    accent: { top: p.accent, left: p.accent, right: p.accentBorder, stroke: p.onAccent },
    danger: { top: p.red, left: p.red, right: p.red, stroke: p.dangerText },
    dark: p.isDark
      ? { top: p.soft, left: p.line, right: p.panel, stroke: p.muted }
      : { top: p.ink, left: p.ink, right: p.ink, stroke: p.ink },
  };
}

function poly(
  ctx: CanvasRenderingContext2D,
  points: Point[],
  fill: string | null,
  stroke: string | null,
  lineWidth = 0.8,
  alpha = 1,
) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.beginPath();
  points.forEach((point, index) => {
    if (index === 0) ctx.moveTo(point.x, point.y);
    else ctx.lineTo(point.x, point.y);
  });
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.lineJoin = "round";
    ctx.stroke();
  }
  ctx.restore();
}

function line(
  ctx: CanvasRenderingContext2D,
  a: Point,
  b: Point,
  stroke: string,
  lineWidth = 1,
  alpha = 1,
  dash: number[] = [],
) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.beginPath();
  ctx.setLineDash(dash);
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = "round";
  ctx.stroke();
  ctx.restore();
}

function box(
  ctx: CanvasRenderingContext2D,
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  z0: number,
  z1: number,
  mat: Material,
  lineWidth = 0.75,
) {
  // Left/front face (y = y1).
  poly(
    ctx,
    [iso(x0, y1, z0), iso(x1, y1, z0), iso(x1, y1, z1), iso(x0, y1, z1)],
    mat.left,
    mat.stroke,
    lineWidth,
  );
  // Right/front face (x = x1).
  poly(
    ctx,
    [iso(x1, y0, z0), iso(x1, y1, z0), iso(x1, y1, z1), iso(x1, y0, z1)],
    mat.right,
    mat.stroke,
    lineWidth,
  );
  // Top face (z = z1).
  poly(
    ctx,
    [iso(x0, y0, z1), iso(x1, y0, z1), iso(x1, y1, z1), iso(x0, y1, z1)],
    mat.top,
    mat.stroke,
    lineWidth,
  );
}

function faceY(
  ctx: CanvasRenderingContext2D,
  y: number,
  x0: number,
  x1: number,
  z0: number,
  z1: number,
  fill: string,
  stroke: string | null = null,
  lineWidth = 0.6,
) {
  poly(
    ctx,
    [iso(x0, y, z0), iso(x1, y, z0), iso(x1, y, z1), iso(x0, y, z1)],
    fill,
    stroke,
    lineWidth,
  );
}

function faceX(
  ctx: CanvasRenderingContext2D,
  x: number,
  y0: number,
  y1: number,
  z0: number,
  z1: number,
  fill: string,
  stroke: string | null = null,
  lineWidth = 0.6,
) {
  poly(
    ctx,
    [iso(x, y0, z0), iso(x, y1, z0), iso(x, y1, z1), iso(x, y0, z1)],
    fill,
    stroke,
    lineWidth,
  );
}

function flat(
  ctx: CanvasRenderingContext2D,
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  z: number,
  fill: string,
  stroke: string | null = null,
  lineWidth = 0.5,
) {
  poly(ctx, [iso(x0, y0, z), iso(x1, y0, z), iso(x1, y1, z), iso(x0, y1, z)], fill, stroke, lineWidth);
}

function thickLine(
  ctx: CanvasRenderingContext2D,
  a: Point,
  b: Point,
  width: number,
  fill: string,
  outline: string,
) {
  ctx.save();
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.strokeStyle = outline;
  ctx.lineWidth = width + 1.6;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.strokeStyle = fill;
  ctx.lineWidth = width;
  ctx.stroke();
  ctx.restore();
}

function drawGround(ctx: CanvasRenderingContext2D, p: Palette) {
  const m = materials(p);
  box(ctx, -112, 112, -100, 100, -9, 0, { ...m.surface, top: p.soft, right: p.line }, 1.1);
  for (let value = -80; value <= 80; value += 40) {
    line(ctx, iso(value, -100, 0.2), iso(value, 100, 0.2), p.line, 0.7, 0.85);
    line(ctx, iso(-100, value, 0.2), iso(100, value, 0.2), p.line, 0.7, 0.85);
  }
  // Yellow survey corner marks.
  const corners: Array<[number, number]> = [
    [-108, -96],
    [108, -96],
    [108, 96],
    [-108, 96],
  ];
  for (const [x, y] of corners) {
    flat(ctx, x - 5, x + 5, y - 1.4, y + 1.4, 0.3, p.accent);
    flat(ctx, x - 1.4, x + 1.4, y - 5, y + 5, 0.3, p.accent);
  }
}

function drawRoad(ctx: CanvasRenderingContext2D, p: Palette) {
  const m = materials(p);

  // Retaining wall at the back of the site.
  for (let index = 0; index < 5; index += 1) {
    const x0 = -100 + index * 20;
    const top = 38 + (index % 2 === 0 ? 3 : 0);
    box(ctx, x0, x0 + 19, -78, -64, 0, top, m.surface, 0.8);
    faceY(ctx, -63.9, x0 + 2, x0 + 17, 29, 34, p.accent, p.onAccent, 0.5);
  }

  // Drainage channel along the back edge.
  box(ctx, -100, 100, 58, 64, 0, 12, m.surface, 0.7);
  box(ctx, -100, 100, 80, 86, 0, 12, m.surface, 0.7);
  box(ctx, -100, 100, 64.4, 79.6, 1.4, 3.6, m.accent, 0.5);

  // Culvert pipe under the carriageway.
  thickLine(ctx, iso(42, -70, 6), iso(42, 54, 6), 12, p.accent, p.ink);
  for (const y of [-62, -34, 20, 48]) {
    const joint = iso(42, y, 6);
    ctx.save();
    ctx.fillStyle = p.accentBorder;
    ctx.strokeStyle = p.ink;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.ellipse(joint.x, joint.y, 3.2, 6.4, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Shoulders, carriageway, and markings.
  box(ctx, -104, 104, 32, 48, 0, 5, m.surface, 0.8);
  box(ctx, -104, 104, -48, -32, 0, 5, m.surface, 0.8);
  box(ctx, -104, 104, -32, 32, 0, 9, m.dark, 0.8);
  for (let x = -98; x < 92; x += 34) {
    flat(ctx, x, x + 17, -1.6, 1.6, 9.25, p.accent);
  }
  flat(ctx, -102, 102, -28.5, -26.8, 9.25, p.accent);
  flat(ctx, -102, 102, 26.8, 28.5, 9.25, p.accent);

  // Culvert headwall with a dark opening.
  box(ctx, 24, 60, 38, 52, 0, 27, m.surface, 0.8);
  faceY(ctx, 52.1, 33, 51, 3, 19, m.dark.top, p.ink, 0.8);
  const opening = iso(42, 52.2, 11);
  ctx.save();
  ctx.strokeStyle = p.accent;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.ellipse(opening.x, opening.y, 8.2, 7.2, -0.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  faceY(ctx, 52.12, 29, 55, 22, 25, p.accent, p.onAccent, 0.5);

  // Compact excavator on the front shoulder.
  box(ctx, -86, -58, 36, 49, 5, 12, m.dark, 0.7);
  box(ctx, -82, -62, 37, 48, 12, 26, m.accent, 0.7);
  box(ctx, -80, -70, 38, 47, 26, 36, m.surface, 0.7);
  faceY(ctx, 47.1, -78.5, -71.5, 28, 33, m.dark.top);
  thickLine(ctx, iso(-62, 43, 24), iso(-44, 43, 40), 4.2, p.accent, p.onAccent);
  thickLine(ctx, iso(-44, 43, 40), iso(-34, 43, 14), 4.2, p.accent, p.onAccent);
  box(ctx, -38, -28, 38, 48, 7, 15, m.dark, 0.7);

  // Red warning barriers at the work front.
  for (const x of [-18, 8]) {
    box(ctx, x, x + 10, 37, 44, 5, 15, m.danger, 0.6);
    box(ctx, x + 2, x + 8, 38, 43, 15, 18, m.accent, 0.5);
  }
}

function drawBuilding(ctx: CanvasRenderingContext2D, p: Palette) {
  const m = materials(p);

  // Tower crane behind the frame.
  for (let z = 0; z < 142; z += 16) {
    box(ctx, -94, -86, -66, -58, z, z + 13, m.accent, 0.55);
    line(ctx, iso(-94, -58, z), iso(-86, -58, z + 13), p.onAccent, 0.8, 0.8);
    line(ctx, iso(-86, -58, z), iso(-94, -58, z + 13), p.onAccent, 0.8, 0.8);
  }
  box(ctx, -98, 22, -65, -59, 132, 139, m.accent, 0.7);
  box(ctx, -112, -94, -66, -58, 132, 140, m.surface, 0.7);
  box(ctx, -12, 4, -65, -59, 121, 132, m.surface, 0.6);
  line(ctx, iso(16, -62, 132), iso(16, -62, 92), p.ink, 1.2, 0.9);
  box(ctx, 12, 20, -66, -58, 82, 92, m.dark, 0.6);
  line(ctx, iso(-90, -62, 142), iso(20, -62, 139), p.muted, 0.9, 0.9);

  // Back block wall.
  box(ctx, -54, -4, -46, -38, 6, 34, m.surface, 0.7);
  for (let z = 12; z < 34; z += 8) {
    line(ctx, iso(-54, -37.9, z), iso(-4, -37.9, z), p.muted, 0.6, 0.75);
  }
  for (let x = -46; x < -4; x += 12) {
    line(ctx, iso(x, -37.9, 6), iso(x, -37.9, 34), p.muted, 0.6, 0.65);
  }

  // Footings and ground-floor columns.
  const columnsX = [-45, 0, 45];
  const columnsY = [-35, 15];
  for (const x of columnsX) {
    for (const y of columnsY) {
      box(ctx, x - 8, x + 8, y - 8, y + 8, 0, 7, m.surface, 0.7);
      box(ctx, x - 4.5, x + 4.5, y - 4.5, y + 4.5, 7, 35, m.surface, 0.75);
    }
  }

  // First floor slab.
  box(ctx, -58, 58, -48, 28, 34, 41, m.surface, 0.9);
  faceY(ctx, 28.1, -58, 58, 34.8, 38, p.accent, p.onAccent, 0.5);

  // Upper columns, core, and roof slab.
  for (const x of columnsX) {
    for (const y of columnsY) {
      box(ctx, x - 4.5, x + 4.5, y - 4.5, y + 4.5, 41, 79, m.surface, 0.75);
    }
  }
  box(ctx, 24, 48, -32, -8, 41, 79, m.surface, 0.8);
  faceY(ctx, -7.9, 30, 42, 48, 70, m.dark.top, p.muted, 0.6);
  box(ctx, -58, 58, -48, 28, 79, 86, m.surface, 0.9);
  faceY(ctx, 28.1, -58, 58, 79.8, 83.4, p.accent, p.onAccent, 0.5);
  // Stair opening on the roof.
  flat(ctx, -22, 2, -30, -6, 86.3, m.dark.top, p.muted, 0.6);

  // Scaffold in front of the frame.
  for (const x of [-55, -27.5, 0, 27.5, 55]) {
    box(ctx, x - 1.1, x + 1.1, 31, 33.2, 0, 96, { ...m.surface, top: p.muted, left: p.muted, right: p.ink }, 0.45);
  }
  for (const z of [28, 55, 82]) {
    box(ctx, -57, 57, 31, 35, z, z + 2.8, m.accent, 0.55);
  }
  for (let index = 0; index < 4; index += 1) {
    const x = -55 + index * 27.5;
    line(ctx, iso(x, 33.4, 4), iso(x + 27.5, 33.4, 30), p.muted, 0.7, 0.4);
    line(ctx, iso(x, 33.4, 30), iso(x + 27.5, 33.4, 56), p.muted, 0.7, 0.4);
  }

  // Material stacks at the front left.
  box(ctx, -96, -76, 24, 42, 0, 18, m.surface, 0.7);
  faceY(ctx, 42.1, -95, -77, 4, 8, p.accent);
  faceY(ctx, 42.1, -95, -77, 11, 15, p.accent);
  for (const y of [36, 44]) {
    thickLine(ctx, iso(-72, y, 4), iso(-62, y, 4), 5, p.accent, p.ink);
  }
}

function drawWater(ctx: CanvasRenderingContext2D, p: Palette) {
  const m = materials(p);
  const cx = -34;
  const cy = -18;
  const radius = 33;
  const rx = radius * 1.2247;
  const ry = radius * 0.7071;

  // Back boundary channel.
  box(ctx, -102, 102, -84, -72, 0, 10, m.surface, 0.7);
  thickLine(ctx, iso(-100, -78, 11), iso(100, -78, 11), 5, p.accent, p.ink);

  // Tank support legs and bracing.
  for (const dx of [-24, 24]) {
    for (const dy of [-24, 24]) {
      box(ctx, cx + dx - 3, cx + dx + 3, cy + dy - 3, cy + dy + 3, 0, 70, m.surface, 0.75);
    }
  }
  thickLine(ctx, iso(cx - 24, cy + 24, 18), iso(cx + 24, cy + 24, 52), 1.8, p.muted, p.panel);
  thickLine(ctx, iso(cx + 24, cy + 24, 18), iso(cx - 24, cy + 24, 52), 1.8, p.muted, p.panel);
  thickLine(ctx, iso(cx - 24, cy + 24, 52), iso(cx + 24, cy + 24, 70), 1.8, p.muted, p.panel);
  box(ctx, cx - 28, cx + 28, cy - 28, cy + 28, 66, 72, m.surface, 0.8);

  // Elevated tank body.
  const bottom = iso(cx, cy, 72);
  const top = iso(cx, cy, 112);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(top.x - rx, top.y);
  ctx.lineTo(bottom.x - rx, bottom.y);
  ctx.ellipse(bottom.x, bottom.y, rx, ry, 0, Math.PI, 0, true);
  ctx.lineTo(top.x + rx, top.y);
  ctx.ellipse(top.x, top.y, rx, ry, 0, 0, Math.PI, false);
  ctx.closePath();
  ctx.fillStyle = p.accent;
  ctx.fill();
  ctx.strokeStyle = p.onAccent;
  ctx.lineWidth = 0.9;
  ctx.stroke();
  // Shaded right side of the tank.
  ctx.beginPath();
  ctx.moveTo(top.x, top.y);
  ctx.lineTo(top.x + rx, top.y);
  ctx.lineTo(bottom.x + rx, bottom.y);
  ctx.ellipse(bottom.x, bottom.y, rx, ry, 0, 0, Math.PI / 2, false);
  ctx.lineTo(top.x, top.y);
  ctx.closePath();
  ctx.globalAlpha = 0.18;
  ctx.fillStyle = p.ink;
  ctx.fill();
  ctx.globalAlpha = 1;
  // Bands and top rim.
  for (const z of [82, 94, 104]) {
    const band = iso(cx, cy, z);
    ctx.beginPath();
    ctx.ellipse(band.x, band.y, rx, ry, 0, 0, Math.PI, false);
    ctx.strokeStyle = p.accentBorder;
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.ellipse(top.x, top.y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = p.soft;
  ctx.fill();
  ctx.strokeStyle = p.onAccent;
  ctx.lineWidth = 0.9;
  ctx.stroke();
  // Conical roof.
  const apex = iso(cx, cy, 134);
  ctx.beginPath();
  ctx.moveTo(top.x - rx, top.y);
  ctx.lineTo(apex.x, apex.y);
  ctx.lineTo(top.x + rx, top.y);
  ctx.ellipse(top.x, top.y, rx, ry, 0, 0, Math.PI, false);
  ctx.closePath();
  ctx.fillStyle = p.panel;
  ctx.fill();
  ctx.strokeStyle = p.ink;
  ctx.lineWidth = 0.9;
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(top.x, top.y, rx, ry, 0, 0, Math.PI, false);
  ctx.strokeStyle = p.accentBorder;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(apex.x, apex.y - 2, 3.2, 1.8, 0, 0, Math.PI * 2);
  ctx.fillStyle = p.accent;
  ctx.fill();
  ctx.restore();
  // Ladder on the front-left of the tank.
  for (const offset of [-5, 5]) {
    const ladder = iso(cx - 20 + offset, cy + 22, 0);
    line(ctx, { x: ladder.x - 0.5, y: iso(cx - 20 + offset, cy + 22, 0).y }, { x: ladder.x - 0.5, y: iso(cx - 20 + offset, cy + 22, 74).y }, p.ink, 1.1, 0.9);
  }
  for (let z = 8; z <= 68; z += 10) {
    line(ctx, iso(cx - 25, cy + 22, z), iso(cx - 15, cy + 22, z), p.ink, 0.9, 0.9);
  }

  // Pump house.
  box(ctx, 16, 62, -34, 4, 0, 30, m.surface, 0.85);
  box(ctx, 14, 64, -36, 6, 30, 35, m.accent, 0.8);
  faceY(ctx, 4.1, 32, 46, 0, 20, m.dark.top, p.muted, 0.7);
  faceY(ctx, 4.1, 49, 59, 13, 24, m.dark.top, p.accentBorder, 0.7);
  faceY(ctx, 4.1, 22, 29, 13, 24, m.dark.top, p.accentBorder, 0.7);

  // Feed pipe from the tank to the pump house, then to the chamber.
  thickLine(ctx, iso(-2, 4, 7), iso(16, 4, 7), 7, p.accent, p.ink);
  thickLine(ctx, iso(40, 4, 7), iso(40, 54, 7), 8, p.accent, p.ink);
  for (const y of [16, 34, 50]) {
    const joint = iso(40, y, 7);
    ctx.save();
    ctx.fillStyle = p.accentBorder;
    ctx.strokeStyle = p.ink;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.ellipse(joint.x, joint.y, 3.4, 5.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Inspection chamber.
  box(ctx, 24, 58, 48, 76, 0, 19, m.surface, 0.85);
  box(ctx, 28, 54, 52, 72, 19, 23, m.dark, 0.75);
  flat(ctx, 33, 49, 56, 68, 23.3, p.accent, p.onAccent, 0.5);
  faceY(ctx, 76.1, 28, 54, 12, 16, p.accent, p.onAccent, 0.4);
}

function drawSafety(ctx: CanvasRenderingContext2D, p: Palette) {
  const m = materials(p);

  // Site office cabin.
  box(ctx, -100, -44, -84, -38, 0, 38, m.surface, 0.9);
  faceY(ctx, -37.9, -100, -44, 33, 38, p.accent, p.onAccent, 0.5);
  faceY(ctx, -37.9, -86, -70, 0, 24, m.dark.top, p.muted, 0.7);
  faceY(ctx, -37.9, -62, -42, 14, 26, m.dark.top, p.accentBorder, 0.7);
  faceY(ctx, -37.9, -100, -44, 27, 29.5, p.accent, p.onAccent, 0.4);

  // First aid point.
  box(ctx, -38, -4, -84, -50, 0, 30, m.surface, 0.85);
  box(ctx, -40, -2, -86, -48, 30, 34, m.accent, 0.75);
  faceY(ctx, -49.9, -25, -17, 8, 24, p.accent, p.onAccent, 0.5);
  faceY(ctx, -49.9, -29, -13, 13, 19, p.accent, p.onAccent, 0.5);

  // Scaffold tower.
  for (const x of [34, 58]) {
    for (const y of [-78, -46]) {
      box(ctx, x - 1.6, x + 1.6, y - 1.6, y + 1.6, 0, 92, { ...m.surface, top: p.muted, left: p.muted, right: p.ink }, 0.5);
    }
  }
  for (const z of [28, 56, 84]) {
    box(ctx, 31, 61, -80, -44, z, z + 4, m.accent, 0.65);
  }
  for (const z of [4, 32, 60]) {
    line(ctx, iso(34, -46, z), iso(58, -46, z + 26), p.muted, 0.8, 0.5);
    line(ctx, iso(58, -46, z), iso(34, -46, z + 26), p.muted, 0.8, 0.5);
  }

  // Materials and pipe stack.
  box(ctx, -100, -74, 24, 46, 0, 18, m.surface, 0.8);
  box(ctx, -68, -28, 40, 52, 0, 8, m.dark, 0.7);
  for (const y of [43, 49]) {
    thickLine(ctx, iso(-82, y, 10), iso(-52, y, 10), 5, p.accent, p.ink);
  }

  // Perimeter fence with a front gate.
  for (let x = -102; x <= 102; x += 25.5) {
    if (Math.abs(x) < 14) continue;
    box(ctx, x - 1.3, x + 1.3, 82, 84.6, 0, 22, { ...m.surface, top: p.muted, left: p.muted, right: p.ink }, 0.45);
  }
  for (const [x0, x1] of [[-104, -15], [15, 104]] as Array<[number, number]>) {
    box(ctx, x0, x1, 82, 84.4, 11, 13.5, m.accent, 0.55);
    box(ctx, x0, x1, 82, 84.4, 17.5, 20, m.accent, 0.55);
  }
  // Gate posts and header sign.
  box(ctx, -17, -11, 80, 86, 0, 36, m.accent, 0.7);
  box(ctx, 11, 17, 80, 86, 0, 36, m.accent, 0.7);
  box(ctx, -20, 20, 80, 85, 33, 44, m.accent, 0.8);
  faceY(ctx, 85.1, -15, 15, 36.5, 41, p.onAccent, null);

  // Freestanding safety sign.
  box(ctx, -64, -61.6, 58, 60.4, 0, 31, { ...m.surface, top: p.muted, left: p.muted, right: p.ink }, 0.5);
  box(ctx, -46.4, -44, 58, 60.4, 0, 31, { ...m.surface, top: p.muted, left: p.muted, right: p.ink }, 0.5);
  box(ctx, -68, -40, 57, 60, 30, 47, m.accent, 0.8);
  faceY(ctx, 60.1, -56, -52, 37, 43, p.onAccent, null);
  faceY(ctx, -60.1, -56, -52, 33, 35, p.onAccent, null);

  // Red traffic cones along the walkway.
  for (const x of [-30, 0, 30]) {
    box(ctx, x - 4, x + 4, 58, 62, 0, 3, m.dark, 0.5);
    flat(ctx, x - 3.2, x - 1, 58.6, 61.4, 3.4, m.danger.top);
    flat(ctx, x + 1, x + 3.2, 58.6, 61.4, 3.4, m.danger.top);
  }
}

function drawBridge(ctx: CanvasRenderingContext2D, p: Palette) {
  const m = materials(p);
  // River banks.
  box(ctx, -110, 110, -18, 18, -6, 0, { ...m.surface, top: p.soft, right: p.line }, 0.8);
  for (const y of [-10, 10]) {
    thickLine(ctx, iso(-110, y, 0.6), iso(110, y, 0.6), 1.6, p.accent, p.ink);
  }
  // Piers.
  for (const x of [-60, -20, 20, 60]) {
    box(ctx, x - 6, x + 6, -12, 12, 0, 34, m.surface, 0.8);
    box(ctx, x - 8, x + 8, -14, 14, 34, 38, m.accent, 0.6);
  }
  // Deck.
  box(ctx, -108, 108, -14, 14, 38, 46, m.dark, 0.8);
  flat(ctx, -108, 108, -14, 14, 46.2, p.accent, p.onAccent, 0.4);
  // Cables.
  for (const x of [-60, -20, 20, 60]) {
    thickLine(ctx, iso(x, -14, 46), iso(x, -14, 78), 1.4, p.muted, p.panel);
    thickLine(ctx, iso(x, 14, 46), iso(x, 14, 78), 1.4, p.muted, p.panel);
    thickLine(ctx, iso(x, -14, 78), iso(0, 0, 92), 1.2, p.muted, p.panel);
  }
  // Top arch.
  for (let x = -90; x <= 90; x += 6) {
    const y = -Math.abs(x) * 0.18 + 92;
    flat(ctx, x - 2, x + 2, -1.5, 1.5, y, p.accent, p.onAccent, 0.5);
  }
}

function drawDam(ctx: CanvasRenderingContext2D, p: Palette) {
  const m = materials(p);
  // Reservoir.
  box(ctx, -108, 108, -86, -40, -8, 0, { ...m.surface, top: p.soft, right: p.line }, 0.8);
  // Dam wall.
  box(ctx, -96, 96, -38, 38, 0, 74, m.surface, 0.9);
  faceY(ctx, 38.1, -96, 96, 0, 74, m.dark.top, p.muted, 0.7);
  // Spillway.
  box(ctx, -40, 40, 40, 70, 0, 18, m.danger, 0.7);
  flat(ctx, -38, 38, 42, 68, 18.3, p.accent, p.onAccent, 0.4);
  // Buttresses.
  for (let x = -80; x <= 80; x += 40) {
    box(ctx, x - 6, x + 6, -30, 30, 0, 58, { ...m.surface, top: p.muted, left: p.muted, right: p.ink }, 0.5);
  }
  // Crest walkway.
  box(ctx, -100, 100, -40, 40, 74, 78, m.accent, 0.7);
  // Monitoring points.
  for (const x of [-70, 0, 70]) {
    box(ctx, x - 2, x + 2, 0, 4, 78, 86, m.dark, 0.6);
  }
}

function drawRemodel(ctx: CanvasRenderingContext2D, p: Palette) {
  const m = materials(p);
  // Existing building.
  box(ctx, -80, 0, -70, 10, 0, 46, m.surface, 0.8);
  faceY(ctx, 10.1, -80, 0, 0, 46, m.dark.top, p.muted, 0.6);
  // New extension.
  box(ctx, 10, 90, -70, 10, 0, 62, m.accent, 0.8);
  faceY(ctx, 10.1, 10, 90, 0, 62, p.accent, p.onAccent, 0.5);
  // Opening.
  box(ctx, 24, 56, 10.2, 11.5, 12, 40, m.dark, 0.6);
  // Roof terrace.
  box(ctx, 10, 90, -70, 10, 62, 66, m.surface, 0.7);
  // Scaffolding.
  for (const x of [14, 44, 74]) {
    box(ctx, x - 1, x + 1, 12, 14, 0, 66, { ...m.surface, top: p.muted, left: p.muted, right: p.ink }, 0.4);
  }
  for (const z of [24, 48]) {
    box(ctx, 12, 76, 12, 14, z, z + 2, m.accent, 0.5);
  }
  // Material stack.
  box(ctx, -96, -70, 24, 48, 0, 18, m.surface, 0.7);
  faceY(ctx, 48.1, -95, -71, 4, 8, p.accent);
}

const ANCHORS: Record<ModelKind, Array<[number, number, number]>> = {
  road: [
    [-60, -64, 46],
    [42, 52, 32],
    [8, 72, 16],
  ],
  building: [
    [20, 8, 92],
    [58, 20, 46],
    [-55, 36, 70],
  ],
  water: [
    [-34, -18, 138],
    [41, 62, 29],
    [40, 30, 14],
  ],
  safety: [
    [48, -56, 98],
    [0, 86, 48],
    [-54, 62, 51],
  ],
  bridge: [
    [-60, -14, 46],
    [0, 0, 92],
    [60, 14, 46],
  ],
  dam: [
    [-70, -30, 74],
    [0, 0, 78],
    [70, 30, 18],
  ],
  remodel: [
    [-40, -30, 46],
    [50, -30, 62],
    [50, -30, 20],
  ],
};

function drawPins(
  ctx: CanvasRenderingContext2D,
  p: Palette,
  kind: ModelKind,
  markers: ModelMarker[],
  view: { ox: number; oy: number; scale: number },
  time: number,
  animate: boolean,
) {
  const anchors = ANCHORS[kind];
  const count = Math.min(markers.length, anchors.length);
  for (let index = 0; index < count; index += 1) {
    const [x, y, z] = anchors[index];
    const projected = iso(x, y, z);
    const px = view.ox + projected.x * view.scale;
    const py = view.oy + projected.y * view.scale;
    const marker = markers[index];
    const danger = (marker.tone ?? (index === 0 ? "danger" : "accent")) === "danger";
    const fill = danger ? p.red : p.accent;
    const text = danger ? p.dangerText : p.onAccent;
    const headY = py - 30;

    ctx.save();
    ctx.lineCap = "round";
    // Pin stem.
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px, headY + 9);
    ctx.strokeStyle = p.panel;
    ctx.lineWidth = 4.5;
    ctx.stroke();
    ctx.strokeStyle = p.ink;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    // Ground point.
    ctx.beginPath();
    ctx.arc(px, py, 3.2, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = p.panel;
    ctx.lineWidth = 1.8;
    ctx.stroke();
    // Pulse ring.
    if (animate) {
      const phase = ((time + index * 520) % 1900) / 1900;
      ctx.beginPath();
      ctx.arc(px, headY, 12 + phase * 17, 0, Math.PI * 2);
      ctx.globalAlpha = (1 - phase) * 0.38;
      ctx.strokeStyle = fill;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    // Pin head.
    ctx.beginPath();
    ctx.arc(px, headY, 11.5, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = p.panel;
    ctx.lineWidth = 2.6;
    ctx.stroke();
    ctx.fillStyle = text;
    ctx.font = '800 11px Inter, "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(index + 1), px, headY + 0.5);
    ctx.restore();
  }
}

type InfrastructureModelProps = {
  kind: ModelKind;
  markers?: ModelMarker[];
  legend?: boolean;
  badge?: boolean;
  compact?: boolean;
  className?: string;
  label?: string;
};

export default function InfrastructureModel({
  kind,
  markers,
  legend = true,
  badge = true,
  compact = false,
  className = "",
  label,
}: InfrastructureModelProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const markerKey = (markers ?? []).map((marker) => `${marker.label}:${marker.tone ?? ""}`).join("|");

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;
    const el = canvas;
    const ctx = context;

    const modelMarkers = markers ?? [];
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const animate = modelMarkers.length > 0 && !reducedMotion;
    let palette = readPalette();
    let width = 0;
    let height = 0;
    let dpr = 1;
    let raf = 0;

    function resize() {
      const rect = el.getBoundingClientRect();
      width = Math.max(1, Math.round(rect.width));
      height = Math.max(1, Math.round(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      el.width = Math.round(width * dpr);
      el.height = Math.round(height * dpr);
    }

    function paint(time = 0) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      const scale = Math.min(width / 430, height / 350);
      const ox = width / 2;
      const oy = height / 2 + 56 * scale;

      // Soft ground glow behind the model.
      const glow = ctx.createRadialGradient(width / 2, height * 0.56, 10, width / 2, height * 0.56, Math.max(width, height) * 0.55);
      glow.addColorStop(0, palette.isDark ? "rgba(252, 220, 4, 0.10)" : "rgba(252, 220, 4, 0.20)");
      glow.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, width, height);

      ctx.save();
      ctx.translate(ox, oy);
      ctx.scale(scale, scale);
      drawGround(ctx, palette);
      if (kind === "road") drawRoad(ctx, palette);
      else if (kind === "building") drawBuilding(ctx, palette);
      else if (kind === "water") drawWater(ctx, palette);
      else if (kind === "safety") drawSafety(ctx, palette);
      else if (kind === "bridge") drawBridge(ctx, palette);
      else if (kind === "dam") drawDam(ctx, palette);
      else drawRemodel(ctx, palette);
      ctx.restore();

      drawPins(ctx, palette, kind, modelMarkers, { ox, oy, scale }, time, animate);
    }

    function frame(time: number) {
      paint(time);
      raf = window.requestAnimationFrame(frame);
    }

    resize();
    if (animate) raf = window.requestAnimationFrame(frame);
    else paint(0);

    const resizeObserver = new ResizeObserver(() => {
      resize();
      if (!animate) paint(0);
    });
    resizeObserver.observe(el);

    const themeObserver = new MutationObserver(() => {
      palette = readPalette();
      if (!animate) paint(0);
    });
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onMedia = () => {
      palette = readPalette();
      if (!animate) paint(0);
    };
    media.addEventListener("change", onMedia);

    return () => {
      window.cancelAnimationFrame(raf);
      resizeObserver.disconnect();
      themeObserver.disconnect();
      media.removeEventListener("change", onMedia);
    };
  }, [kind, markerKey, markers]);

  const shownMarkers = (markers ?? []).slice(0, 3);

  return (
    <figure className={`im-figure${compact ? " is-compact" : ""}${className ? ` ${className}` : ""}`}>
      <div className="im-stage">
        <canvas
          ref={canvasRef}
          className="im-canvas"
          role="img"
          aria-label={label ?? `Rendered isometric model of ${MODEL_META[kind].label.toLowerCase()} work`}
        />
        {badge && (
          <span className="im-badge" aria-hidden="true">
            <i />
            Live model
          </span>
        )}
        <span className="im-scale-note" aria-hidden="true">Schematic · not to scale</span>
      </div>
      {legend && shownMarkers.length > 0 && (
        <figcaption className="im-legend">
          {shownMarkers.map((marker, index) => (
            <span className={`im-chip${(marker.tone ?? (index === 0 ? "danger" : "accent")) === "danger" ? " is-danger" : ""}`} key={`${marker.label}-${index}`}>
              <b>{index + 1}</b>
              {marker.label}
            </span>
          ))}
        </figcaption>
      )}
    </figure>
  );
}
