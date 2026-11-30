import type { ExecutionStep } from "@algovision/trace-schema";
import { chainIds, type ArrayTrace, type ChainStory, type LinkedListTrace, type PileStory, type PileTrace, type Story, type StoryFrame, type Tone } from "@/lib/stories/types";
import { trackIds } from "./identity";
import { LOOKS } from "./looks";
import type { Actor3D, Prop3D, Scene3D } from "./types";

/** One colour language for every 3D story, matching the classic scenes: blue is plain, amber is being looked at, orange is compared, green is done, grey is set aside. */
export const TONE_COLOR: Record<Tone, number> = { plain: 0x60a5fa, dim: 0x9ca3af, hit: 0xf5b301, warn: 0xf97316, good: 0x22c55e };


/**
 * A row of cells as a line of people. Every cell is a person with their number floating above; a person's height follows the cell's bar
 * (heights, sizes); colours follow the cell's tone. The story's characters (the tortoise, the shopkeeper...) float above the cell they stand at.
 * A cell that moves to another place (a swap) is the same person walking there.
 */
export function describeRow(story: Story, step: ExecutionStep<"array">, trace: ArrayTrace): Scene3D {
  const look = story.look ?? LOOKS[story.id] ?? "person";
  const frames = trace.steps.filter((s) => s.index <= step.index).map((s) => story.frame(s, trace));
  if (story.id === "n-queens-count") return describeBoard(frames[frames.length - 1]!);
  const ids = trackIds(frames.map((f) => f.cells.map((c) => c.main)));
  const frame = frames[frames.length - 1]!;
  const mine = ids[ids.length - 1]!;
  const n = frame.cells.length;
  const widest = Math.max(1, ...trace.steps.map((s) => story.frame(s, trace).cells.length));
  const gap = look === "car" ? 1.25 : look === "book" || look === "pencil" ? 0.85 : look === "locker" ? 1.0 : widest > 9 ? 0.82 : widest > 6 ? 0.95 : 1.1;
  const sized = frame.cells.every((c) => c.bar !== undefined);
  // sorting stories line kids up by height: a kid's height follows the number when the story gives no bar of its own
  const first = trace.steps[0] ? story.frame(trace.steps[0], trace).cells.map((c) => Number(c.main)) : [];
  const top = Math.max(0, ...first.filter((v) => Number.isFinite(v)));
  const byValue = !sized && /sort/.test(story.id) && first.length > 0 && first.every((v) => Number.isFinite(v) && v >= 0) && top > 0;
  const actors: Actor3D[] = [];
  let tallest = look === "person" ? 2.4 : 1.3;
  if (look === "person") {
    frame.cells.forEach((c, i) => {
      const size = sized ? 0.55 + 0.6 * Math.max(0, Math.min(1, c.bar!)) : byValue && Number.isFinite(Number(c.main)) ? 0.55 + 0.6 * Math.min(1, Number(c.main) / top) : 0.9;
      actors.push({ id: `r${mine[i]}`, kind: "person", x: i * gap, z: 0, from: { x: i * gap, z: 2.6 }, face: 0, size, color: TONE_COLOR[c.tone], label: c.main });
    });
  } else {
    // everyday objects: height follows the biggest number the story ever shows, so nothing outgrows the picture
    let peak = 0;
    let low = 0;
    for (const s2 of trace.steps) {
      for (const c of story.frame(s2, trace).cells) {
        const m = Number(c.main);
        if (Number.isFinite(m)) {
          peak = Math.max(peak, m + (c.extra ?? 0));
          low = Math.min(low, m);
        }
      }
    }
    // with negative numbers the smallest one is the shortest object; otherwise zero is
    const norm = (x: number) => (peak - low > 0 ? Math.max(0, Math.min(1, (x - low) / (peak - low))) : 0.5);
    frame.cells.forEach((c, i) => {
      const v = Number(c.main);
      const num = Number.isFinite(v);
      const h = look === "book" ? 0.5 + 1.3 * (num ? norm(v) : 0.4) : look === "building" ? 0.35 + 2.6 * (num ? norm(v) : 0) : look === "coin" ? 0.14 + 1.2 * (num ? norm(v) : 0) : look === "jar" ? 0.06 + 1.4 * (num ? norm(v) : 0) : look === "lamp" ? 1.1 : look === "pencil" ? 0.5 + 2.0 * (num ? norm(v) : 0.3) : look === "step" ? 0.25 + 1.4 * (num ? norm(v) : 0.2) : look === "chair" ? 0.9 : look === "locker" ? 1.3 : look === "cup" ? 0.6 : 0.8;
      actors.push({ id: `r${mine[i]}`, kind: "item", item: look, x: i * gap, z: 0, from: { x: i * gap, z: 2.6 }, size: h, lit: num && v > 0 && c.tone !== "dim", color: TONE_COLOR[c.tone], label: c.main });
      tallest = Math.max(tallest, h + 0.6);
      if (look === "building" && c.extra && c.extra > 0) {
        const wh = 2.6 * norm(c.extra + low);
        actors.push({ id: `w${mine[i]}`, kind: "item", item: "water", x: i * gap, z: 0, y: h, from: { x: i * gap, z: 0, y: h }, size: wh, color: 0x38bdf8 });
        tallest = Math.max(tallest, h + wh + 0.6);
      }
    });
  }
  const props: Prop3D[] = [];
  for (let i = 0; i < Math.max(n, 1); i++) props.push({ id: `spot${i}`, kind: "spot", x: i * gap, z: 0 });
  const shared = new Map<number, number>();
  for (const a of frame.actors) shared.set(a.at, (shared.get(a.at) ?? 0) + 1);
  const seen = new Map<number, number>();
  const hover = look === "person" ? Math.max(3.2, tallest + 0.5) : tallest + 0.5;
  for (const a of frame.actors) {
    const k = seen.get(a.at) ?? 0;
    seen.set(a.at, k + 1);
    const m = shared.get(a.at) ?? 1;
    const at = Math.max(0, Math.min(Math.max(n - 1, 0), a.at));
    actors.push({ id: `m-${a.id}`, kind: "sprite", emoji: a.emoji, name: a.name, x: at * gap + (k - (m - 1) / 2) * 0.5, y: a.row === "bottom" ? 0.2 : look === "person" ? 3.5 : hover, z: a.row === "bottom" ? 1.0 : 0.2, color: 0xffffff });
  }
  const wide = Math.max(n, 1);
  return { minX: -0.7, maxX: (wide - 1) * gap + 0.7, maxY: frame.actors.length ? (look === "person" ? 4.2 : hover + 0.9) : look === "person" ? 2.9 : tallest + 0.3, actors, props };
}

/** N-Queens as a real chessboard: one square per cell, a queen standing in the column each row has chosen, the judge beside the row being checked. */
function describeBoard(frame: StoryFrame): Scene3D {
  const n = Math.max(1, frame.cells.length);
  const actors: Actor3D[] = [];
  for (let r = 0; r < n; r++) {
    const warn = frame.cells[r]?.tone === "warn";
    for (let c = 0; c < n; c++) actors.push({ id: `sq${r}-${c}`, kind: "tile", x: c, z: r - (n - 1) / 2, color: warn ? 0xf59e0b : (r + c) % 2 === 0 ? 0xf1e4c3 : 0x7c5a3a });
  }
  frame.cells.forEach((cell, r) => {
    const col = Number(String(cell.main).replace(/\D/g, ""));
    if (!Number.isFinite(col) || col < 1 || col > n) return;
    actors.push({ id: `queen${r}`, kind: "item", item: "queen", x: col - 1, z: r - (n - 1) / 2, y: 0.16, from: { x: col - 1, z: r - (n - 1) / 2, y: 1.8 }, size: 1.2, color: TONE_COLOR[cell.tone === "plain" ? "plain" : cell.tone], label: undefined });
  });
  for (const a of frame.actors) {
    const r = Math.max(0, Math.min(n - 1, a.at));
    actors.push({ id: `m-${a.id}`, kind: "sprite", emoji: a.emoji, name: a.name, x: -1.1, y: 0.2, z: r - (n - 1) / 2, color: 0xffffff });
  }
  return { minX: -1.6, maxX: n - 1 + 0.6, maxY: 2.6, tilt: 0.95, depth: n + 1, actors, props: [] };
}

/** The stack of plates or a line of people for any stack or queue story, drawn from what its frame already shows. */
export function describePile(story: PileStory, step: ExecutionStep<"stack" | "queue">, trace: PileTrace): Scene3D {
  if (story.scene3d) return story.scene3d(step, trace);
  const frames = trace.steps.filter((s) => s.index <= step.index).map((s) => story.frame(s, trace));
  const ids = trackIds(frames.map((f) => f.pile.map((p) => p.text)));
  const frame = frames[frames.length - 1]!;
  const mine = ids[ids.length - 1]!;
  const slots = Math.max(3, ...trace.steps.map((s) => story.frame(s, trace).pile.length));
  const queue = story.shape === "queue";
  const actors: Actor3D[] = [];
  const props: Prop3D[] = [];
  // the items still to come, as crates along the back
  const strip = frame.strip;
  const crateGap = strip && strip.items.length > 9 ? 0.82 : 1.0;
  const crates = strip?.items.length ?? 0;
  if (queue) {
    const gap = 1.1;
    const pf = frames.length > 1 ? frames[frames.length - 2]! : null;
    const pids = ids.length > 1 ? ids[ids.length - 2]! : [];
    pids.forEach((id, i) => {
      if (!mine.includes(id) && pf) actors.push({ id: `q${id}`, kind: "person", x: -3.2, z: 4.4, face: -Math.PI / 2, color: TONE_COLOR[pf.pile[i]!.tone], label: pf.pile[i]!.text, exit: true });
    });
    frame.pile.forEach((p, i) => actors.push({ id: `q${mine[i]}`, kind: "person", x: i * gap, z: 0, from: { x: slots * gap + 3, z: 0 }, face: 0, color: TONE_COLOR[p.tone], label: p.text }));
    for (let i = 0; i < slots; i++) props.push({ id: `spot${i}`, kind: "spot", x: i * gap, z: 0 });
    if (strip) strip.items.forEach((it, i) => actors.push({ id: `c${i}`, kind: "crate", x: i * crateGap, z: -2, color: TONE_COLOR[it.tone], label: it.text, y: strip.at === i ? 0.25 : 0 }));
    const last = Math.max((slots - 1) * gap, (crates - 1) * crateGap);
    return { minX: -0.8, maxX: last + 0.8, maxY: 2.9, actors, props };
  }
  const H = 0.34;
  const prevIds = ids.length > 1 ? ids[ids.length - 2]! : [];
  const prevFrame = frames.length > 1 ? frames[frames.length - 2]! : null;
  const gone = prevFrame ? prevIds.map((id, i) => ({ id, i })).filter((g) => !mine.includes(g.id)) : [];
  gone.forEach((g) => actors.push({ id: `s${g.id}`, kind: "plate", x: 3.4, z: 0.6, y: slots * H + 0.8, color: TONE_COLOR[prevFrame!.pile[g.i]!.tone], label: prevFrame!.pile[g.i]!.text, exit: true }));
  frame.pile.forEach((p, i) => actors.push({ id: `s${mine[i]}`, kind: "plate", x: 0, z: 0, y: i * H, from: { x: 3.2, z: 0.6, y: slots * H + 0.8 }, color: TONE_COLOR[p.tone], label: p.text }));
  props.push({ id: "rack", kind: "rack", x: 0, z: 0 });
  // the worker stands beside the rack and reaches for it while plates go on and come off
  const busy = frame.pile.length > 0 && /push|pop|put|take|add|remove/i.test(step.source.kind === "anchor" ? step.source.id : "");
  actors.push({ id: "worker", kind: "clerk", x: 1.7, z: 1.1, face: -0.9, color: 0x0ea5e9, pose: busy ? "serve" : "idle" });
  if (strip) {
    const x0 = -((crates - 1) * crateGap) / 2;
    strip.items.forEach((it, i) => actors.push({ id: `c${i}`, kind: "crate", x: x0 + i * crateGap, z: -2.2, color: TONE_COLOR[it.tone], label: it.text, y: strip.at === i ? 0.3 : 0 }));
  }
  const half = Math.max(2.6, ((crates - 1) * crateGap) / 2 + 0.8);
  return { minX: -half, maxX: half, maxY: Math.max(2.8, slots * H + 1.0), actors, props };
}

/**
 * A linked list as a little train: every node is a wagon with its number on top, couplings join each wagon to the next,
 * and a wagon is the same wagon from step to step, so reversing or inserting visibly moves the real wagons. Wagons that are
 * not on the chain right now wait on a side track behind it. The characters hover over the wagon they point at.
 */
export function describeChain(story: ChainStory, step: ExecutionStep<"linkedList">, trace: LinkedListTrace): Scene3D {
  const frame = story.frame(step, trace);
  const gap = 1.25;
  const order = chainIds(step.state);
  const onChain = new Set(order);
  const loose = step.state.nodes.filter((n) => !onChain.has(n.id));
  const widest = Math.max(order.length + loose.length, ...trace.steps.map((s) => s.state.nodes.length), 1);
  const slot = new Map<string, { x: number; z: number }>();
  order.forEach((id, i) => slot.set(id, { x: i * gap, z: 0 }));
  loose.forEach((n, i) => slot.set(n.id, { x: i * gap, z: -2 }));
  const actors: Actor3D[] = [];
  const props: Prop3D[] = [];
  for (const n of step.state.nodes) {
    const at = slot.get(n.id)!;
    const tone = frame.tones[n.id] ?? "plain";
    actors.push({ id: `n${n.id}`, kind: "crate", x: at.x, z: at.z, from: { x: at.x, z: at.z + 2 }, color: TONE_COLOR[tone], label: String(n.value), y: tone === "hit" || tone === "good" ? 0.25 : 0 });
  }
  for (let i = 0; i + 1 < order.length; i++) props.push({ id: `link${i}`, kind: "link", x: i * gap + gap / 2, z: 0 });
  const stood = new Map<string, number>();
  for (const a of frame.actors) stood.set(a.node, (stood.get(a.node) ?? 0) + 1);
  const seen = new Map<string, number>();
  for (const a of frame.actors) {
    const k = seen.get(a.node) ?? 0;
    seen.set(a.node, k + 1);
    const m = stood.get(a.node) ?? 1;
    const at = a.node === "end" ? { x: Math.max(order.length, 1) * gap, z: 0 } : slot.get(a.node);
    if (!at) continue;
    actors.push({ id: `m-${a.id}`, kind: "sprite", emoji: a.emoji, name: a.name, x: at.x + (k - (m - 1) / 2) * 0.5, y: 2.4, z: at.z + 0.2, color: 0xffffff });
  }
  return { minX: -0.8, maxX: Math.max(widest, order.length + 1) * gap - 0.4, maxY: 3.5, actors, props };
}
