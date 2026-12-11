import type { ExecutionStep } from "@algovision/trace-schema";
import { GRID_CELL, layoutGrid } from "@/lib/grid-layout";
import { layoutGraph, GRAPH_SIZE } from "@/lib/graph-layout";
import { layoutTree, R as TREE_R } from "@/lib/tree-layout";
import { layoutTrie } from "@/lib/trie-layout";
import type { ChainActor, GraphStory, GraphTrace, GridStory, GridTrace, TreeStory, TreeTrace, TrieStory, TrieTrace } from "@/lib/stories/types";
import { TONE_COLOR } from "./generic-scenes";
import type { Actor3D, Prop3D, Scene3D } from "./types";

const BRANCH = 0x92400e;
const ROAD = 0x64748b;
const ROAD_ON = 0xf5b301;
const GRASS = 0x7fb069;
const GRASS_LIGHT = 0xa7d18b;
const LEAF = [0x4f9d4f, 0x5aa85a, 0x3f8f4a] as const;
const r2 = (n: number) => Math.round(n * 100) / 100;

/** A patch of grass under a scene. */
const lawn = (id: string, x: number, z: number, radius: number, color = GRASS, y = 0.012): Prop3D => ({ id, kind: "lawn", x, z, thick: radius, color, y });
/** A leafy ball; a few behind the fruit make a tree look like a tree. */
const bush = (id: string, x: number, y: number, z: number, radius: number, shade = 0): Prop3D => ({ id, kind: "bush", x, y, z, thick: radius, color: LEAF[shade % LEAF.length] });

/** Characters hover above the thing they stand at; several on one spot share it side by side. */
function mascots(actors: readonly ChainActor[], where: (node: string) => { x: number; y: number; z: number } | null): Actor3D[] {
  const out: Actor3D[] = [];
  const count = new Map<string, number>();
  for (const a of actors) count.set(a.node, (count.get(a.node) ?? 0) + 1);
  const seen = new Map<string, number>();
  for (const a of actors) {
    const at = where(a.node);
    if (!at) continue;
    const k = seen.get(a.node) ?? 0;
    seen.set(a.node, k + 1);
    const m = count.get(a.node) ?? 1;
    out.push({ id: `m-${a.id}`, kind: "sprite", emoji: a.emoji, name: a.name, x: at.x + (k - (m - 1) / 2) * 0.55, y: at.y, z: at.z, color: 0xffffff });
  }
  return out;
}

/**
 * A binary tree as a real tree: nodes are round fruit hanging on wooden branches, in the same places as the normal tree view,
 * so inserting or removing makes the real fruit slide to their new places.
 */
export function describeTree(story: TreeStory, step: ExecutionStep<"tree">, trace: TreeTrace): Scene3D {
  const frame = story.frame(step, trace);
  const lay = layoutTree(step.state);
  const k = 0.4 / TREE_R;
  const top = Math.max(0, ...lay.nodes.map((n) => n.y));
  const pos = (x: number, y: number) => ({ x: (x - lay.width / 2) * k, y: (top - y) * k + 1.0 });
  const actors: Actor3D[] = [];
  const props: Prop3D[] = [];
  const at = new Map<string, { x: number; y: number; z: number }>();
  for (const n of lay.nodes) {
    const p = pos(n.x, n.y);
    at.set(n.id, { x: p.x, y: p.y + 0.9, z: 0.2 });
    actors.push({ id: `t${n.id}`, kind: "orb", x: p.x, y: p.y, z: 0, from: { x: p.x, y: p.y + 2, z: 0 }, color: TONE_COLOR[frame.tones[n.id] ?? "plain"], label: String(n.value) });
  }
  for (const e of lay.edges) {
    const a = pos(e.x1, e.y1);
    const b = pos(e.x2, e.y2);
    props.push({ id: `b${r2(a.x)},${r2(a.y)},${r2(b.x)},${r2(b.y)}`, kind: "beam", x: a.x, y: a.y, z: -0.05, to: { x: b.x, y: b.y, z: -0.05 }, color: BRANCH, thick: 0.12 });
  }
  // leaves behind the fruit, so the picture reads as a tree and not a pole with balls
  lay.nodes.forEach((n, i) => {
    const p = pos(n.x, n.y);
    props.push(bush(`lf${r2(p.x)},${r2(p.y)}`, p.x, p.y + 0.05, -0.55, 0.78, i));
  });
  const rootNode = lay.nodes.reduce<(typeof lay.nodes)[number] | null>((best, n) => (best === null || n.y < best.y ? n : best), null);
  if (rootNode) {
    const rp = pos(rootNode.x, rootNode.y);
    props.push({ id: "trunk", kind: "beam", x: rp.x, y: 0, z: -0.15, to: { x: rp.x, y: rp.y - 0.35, z: -0.15 }, color: 0x78350f, thick: 0.34 });
    props.push({ id: "trunk-foot", kind: "beam", x: rp.x, y: 0.05, z: -0.15, to: { x: rp.x, y: 0.5, z: -0.15 }, color: 0x6b2f0e, thick: 0.5 });
  }
  actors.push(...mascots(frame.actors, (id) => at.get(id) ?? null));
  const half = Math.max(2.4, (lay.width * k) / 2 + 0.8);
  props.push(lawn("lawn", 0, -0.1, half * 1.05));
  return { minX: -half, maxX: half, maxY: top * k + 2.7, actors, props };
}

/** A trie as a tree of letters: every node is a fruit with its letter, word ends wear a star, and the letters still to walk wait as crates in front. */
export function describeTrie(story: TrieStory, step: ExecutionStep<"trie">, trace: TrieTrace): Scene3D {
  const frame = story.frame(step, trace);
  const lay = layoutTrie(step.state);
  const k = 0.026;
  const top = Math.max(0, ...lay.nodes.map((n) => n.y));
  const pos = (x: number, y: number) => ({ x: (x - lay.width / 2) * k, y: (top - y) * 0.02 + 1.0 });
  const actors: Actor3D[] = [];
  const props: Prop3D[] = [];
  const at = new Map<string, { x: number; y: number; z: number }>();
  for (const n of lay.nodes) {
    const p = pos(n.x, n.y);
    at.set(n.id, { x: p.x, y: p.y + 0.9, z: 0.2 });
    actors.push({ id: `t${n.id}`, kind: "orb", x: p.x, y: p.y, z: 0, from: { x: p.x, y: p.y + 2, z: 0 }, color: TONE_COLOR[frame.tones[n.id] ?? "plain"], label: n.depth === 0 ? "root" : n.label });
    if (n.end) props.push({ id: `end${n.id}${r2(p.x)},${r2(p.y)}`, kind: "text", x: p.x + 0.5, y: p.y + 0.5, z: 0.3, text: "★" });
    const badge = frame.badges?.[n.id];
    if (badge) props.push({ id: `bd${n.id}${badge}${r2(p.x)},${r2(p.y)}`, kind: "text", x: p.x, y: p.y - 0.65, z: 0.3, text: badge });
  }
  for (const e of lay.edges) {
    const a = lay.nodes.find((n) => n.id === e.from);
    const b = lay.nodes.find((n) => n.id === e.to);
    if (!a || !b) continue;
    const pa = pos(a.x, a.y);
    const pb = pos(b.x, b.y);
    props.push({ id: `b${r2(pa.x)},${r2(pa.y)},${r2(pb.x)},${r2(pb.y)}`, kind: "beam", x: pa.x, y: pa.y, z: -0.05, to: { x: pb.x, y: pb.y, z: -0.05 }, color: BRANCH, thick: 0.12 });
  }
  lay.nodes.forEach((n, i) => {
    const p = pos(n.x, n.y);
    props.push(bush(`lf${r2(p.x)},${r2(p.y)}`, p.x, p.y + 0.05, -0.55, 0.7, i));
  });
  const strip = frame.strip;
  if (strip) {
    const x0 = -((strip.items.length - 1) * 0.95) / 2;
    strip.items.forEach((it, i) => actors.push({ id: `c${i}`, kind: "crate", x: x0 + i * 0.95, z: 1.1, color: TONE_COLOR[it.tone], label: it.text, y: strip.at === i ? 0.3 : 0 }));
  }
  actors.push(...mascots(frame.actors, (id) => at.get(id) ?? null));
  const half = Math.max(2.6, (lay.width * k) / 2 + 0.9, strip ? (strip.items.length * 0.95) / 2 + 0.8 : 0);
  props.push(lawn("lawn", 0, 0.2, half * 1.05));
  return { minX: -half, maxX: half, maxY: top * 0.02 + 3.4, actors, props };
}

/** A graph as a little town: vertices are houses, edges are roads (with their length or toll on a sign), the road being looked at glows. */
export function describeGraph(story: GraphStory, step: ExecutionStep<"graph">, trace: GraphTrace): Scene3D {
  const frame = story.frame(step, trace);
  const lay = layoutGraph(step.state);
  const k = 0.027;
  const c = GRAPH_SIZE / 2;
  const pos = (x: number, y: number) => ({ x: (x - c) * k, z: (y - c) * k });
  const active = step.state.activeEdge;
  const actors: Actor3D[] = [];
  const props: Prop3D[] = [];
  const at = new Map<string, { x: number; y: number; z: number }>();
  for (const n of lay.nodes) {
    const p = pos(n.x, n.y);
    at.set(n.id, { x: p.x, y: 2.3, z: p.z });
    props.push(lawn(`yd${r2(p.x)},${r2(p.z)}`, p.x, p.z, 0.85, GRASS_LIGHT, 0.02));
    props.push(bush(`hb${r2(p.x)},${r2(p.z)}`, p.x + 0.62, 0.17, p.z + 0.5, 0.2, 1));
    props.push(bush(`hc${r2(p.x)},${r2(p.z)}`, p.x - 0.62, 0.15, p.z + 0.55, 0.16, 2));
    actors.push({ id: `h${n.id}`, kind: "house", x: p.x, z: p.z, from: { x: p.x, z: p.z, y: 3 }, color: TONE_COLOR[frame.tones[n.id] ?? "plain"], label: String(n.value) });
    const badge = frame.badges?.[n.id];
    if (badge !== undefined) props.push({ id: `bd${n.id}${badge}${r2(p.x)},${r2(p.z)}`, kind: "text", x: p.x, y: 0.15, z: p.z + 0.85, text: String(badge) });
  }
  for (const e of lay.edges) {
    const a = pos(e.x1, e.y1);
    const b = pos(e.x2, e.y2);
    const on = active !== null && ((active.from === e.from && active.to === e.to) || (!step.state.directed && active.from === e.to && active.to === e.from));
    props.push({ id: `r${r2(a.x)},${r2(a.z)},${r2(b.x)},${r2(b.z)}${on ? "on" : ""}`, kind: "beam", x: a.x, y: 0.03, z: a.z, to: { x: b.x, y: 0.03, z: b.z }, color: on ? ROAD_ON : ROAD, thick: on ? 0.34 : 0.26, arrow: step.state.directed });
    props.push({ id: `l${r2(a.x)},${r2(a.z)},${r2(b.x)},${r2(b.z)}${on ? "on" : ""}`, kind: "beam", x: a.x, y: 0.17, z: a.z, to: { x: b.x, y: 0.17, z: b.z }, color: 0xf8fafc, thick: 0.035 });
    if (e.weight !== null) {
      const m = pos(e.mx, e.my);
      props.push({ id: `w${r2(m.x)},${r2(m.z)}${e.weight}`, kind: "text", x: m.x, y: 0.45, z: m.z, text: String(e.weight) });
    }
  }
  actors.push(...mascots(frame.actors, (id) => at.get(id) ?? null));
  const half = (GRAPH_SIZE / 2) * k + 1.2;
  props.push(lawn("town-lawn", 0, 0, half * 1.02));
  return { minX: -half, maxX: half, maxY: 3.2, tilt: 1.05, depth: half * 1.6, actors, props };
}

/** A table or map as city blocks: every cell is a tile with its value on it, coloured by what the story says about it; characters hover over their cell. */
export function describeGrid(story: GridStory, step: ExecutionStep<"grid">, trace: GridTrace): Scene3D {
  const frame = story.frame(step, trace);
  const lay = layoutGrid(step.state, []);
  const k = 1 / (GRID_CELL + 4);
  const cols = Math.max(1, step.state.cols);
  const rows = Math.max(1, Math.ceil(step.state.cells.length / cols));
  const cx = ((cols - 1) * (GRID_CELL + 4) * k) / 2;
  const cz = ((rows - 1) * (GRID_CELL + 4) * k) / 2;
  const first = lay.cells[0];
  const pos = (cx0: number, cy0: number) => ({ x: (cx0 - (first?.x ?? 0)) * k - cx, z: (cy0 - (first?.y ?? 0)) * k - cz });
  const actors: Actor3D[] = [];
  const props: Prop3D[] = [];
  const at = new Map<string, { x: number; y: number; z: number }>();
  for (const c of lay.cells) {
    const p = pos(c.x, c.y);
    const key = String(c.index);
    const tone = frame.tones[key] ?? "plain";
    const text = frame.cells?.[key]?.text ?? c.text;
    at.set(key, { x: p.x, y: 1.4, z: p.z });
    actors.push({ id: `g${c.index}`, kind: "tile", x: p.x, z: p.z, y: tone === "hit" || tone === "good" || tone === "warn" ? 0.12 : 0, from: { x: p.x, z: p.z, y: 0 }, color: TONE_COLOR[tone], label: text === "" ? undefined : text });
  }
  actors.push(...mascots(frame.actors, (id) => at.get(id) ?? null));
  const halfX = Math.max(2.6, cx + 1.2);
  return { minX: -halfX, maxX: halfX, maxY: 2.6, tilt: 1.0, depth: cz * 2 + 2, actors, props };
}
