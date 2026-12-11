import { brand } from "../../brand.config";

/** A share card is a picture made in the browser from a few lines of text; nothing is uploaded. */
export const CARD_W = 1200;
export const CARD_H = 630;

export interface ShareCardInput {
  /** Small line above the headline, for example "Story Journey". */
  kicker: string;
  headline: string;
  /** The learner's name, only when they chose to show it. */
  name?: string;
  /** Short lines of detail (what was done). */
  details: readonly string[];
  /** Completion day, YYYY-MM-DD. */
  day: string;
}

export interface ShareCardSpec {
  brand: string;
  kicker: string;
  headline: string;
  name: string | null;
  details: string[];
  date: string;
}

const MAX_NAME = 60;
const MAX_LINE = 90;

function clean(text: string, max: number): string {
  const t = text.replace(/\s+/g, " ").trim();
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;
}

/** The exact words that go on the card. Pure, so it can be tested without a canvas. */
export function shareCardSpec(input: ShareCardInput): ShareCardSpec {
  const name = input.name ? clean(input.name, MAX_NAME) : "";
  const d = /^\d{4}-\d{2}-\d{2}$/.test(input.day) ? new Date(`${input.day}T12:00:00`) : null;
  return {
    brand: brand.name,
    kicker: clean(input.kicker, MAX_LINE),
    headline: clean(input.headline, 120),
    name: name || null,
    details: input.details.map((l) => clean(l, MAX_LINE)).filter(Boolean).slice(0, 3),
    date: d && !Number.isNaN(d.getTime()) ? d.toLocaleDateString("en", { year: "numeric", month: "long", day: "numeric" }) : "",
  };
}

/** Breaks text into lines no wider than maxWidth, using the given width measure. A single long word gets its own line. */
export function wrapLines(text: string, maxWidth: number, measure: (s: string) => number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(" ").filter(Boolean)) {
    const next = line ? `${line} ${word}` : word;
    if (line && measure(next) > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

/** Draws the card onto a canvas of CARD_W x CARD_H. Fixed colours, so it looks the same in light and dark theme. */
export function drawShareCard(ctx: CanvasRenderingContext2D, spec: ShareCardSpec): void {
  const bg = ctx.createLinearGradient(0, 0, CARD_W, CARD_H);
  bg.addColorStop(0, "#1c2a8f");
  bg.addColorStop(1, "#0b0f17");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, CARD_W, CARD_H);

  ctx.strokeStyle = "rgba(255,255,255,0.35)";
  ctx.lineWidth = 4;
  ctx.strokeRect(28, 28, CARD_W - 56, CARD_H - 56);

  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  const cx = CARD_W / 2;

  ctx.fillStyle = "#c9d0ff";
  ctx.font = `700 30px ${FONT}`;
  ctx.fillText(spec.brand.toUpperCase(), cx, 96);

  ctx.fillStyle = "#96a3ff";
  ctx.font = `600 26px ${FONT}`;
  ctx.fillText(spec.kicker, cx, 150);

  ctx.fillStyle = "#ffffff";
  ctx.font = `800 56px ${FONT}`;
  let y = 235;
  for (const l of wrapLines(spec.headline, CARD_W - 200, (s) => ctx.measureText(s).width).slice(0, 2)) {
    ctx.fillText(l, cx, y);
    y += 66;
  }

  if (spec.name) {
    ctx.fillStyle = "#ffe08a";
    ctx.font = `700 38px ${FONT}`;
    ctx.fillText(spec.name, cx, y + 10);
    y += 52;
  }

  ctx.fillStyle = "#e6e9ff";
  ctx.font = `500 28px ${FONT}`;
  y += 24;
  for (const l of spec.details) {
    if (y > CARD_H - 96) break;
    ctx.fillText(l, cx, y);
    y += 40;
  }

  ctx.fillStyle = "#aab3e8";
  ctx.font = `500 24px ${FONT}`;
  ctx.fillText(spec.date, cx, CARD_H - 56);
}
