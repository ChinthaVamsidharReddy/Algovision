import {
  AmbientLight,
  TorusGeometry,
  type BufferGeometry,
  BoxGeometry,
  CanvasTexture,
  CapsuleGeometry,
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  MeshStandardMaterial,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  Fog,
  SRGBColorSpace,
  WebGLRenderer,
  Vector3,
  type Object3D,
} from "three";
import type { Actor3D, Prop3D, Scene3D } from "@/lib/scene3d/types";
import { isLowEnd, slow } from "./low-end";

const SKIN = [0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524, 0xffdbac];
/** Emoji that are people (a judge, a queen, a worker): these become small 3D helpers, everything else stays a badge. */
const isHuman = (e?: string) => {
  const cp = e?.codePointAt(0) ?? 0;
  return (cp >= 0x1f466 && cp <= 0x1f478) || (cp >= 0x1f9d1 && cp <= 0x1f9dd) || (cp >= 0x1f481 && cp <= 0x1f487) || cp === 0x1f575 || cp === 0x1f9b8 || cp === 0x1f9b9;
};
const isProp = (e?: string) => ["🏆", "🔍", "🔎", "🚩", "🏁", "📍", "💡", "🔑", "🏷", "🪙", "🐢", "🐇", "🐸", "🛒", "🚚", "🚃", "🚪", "📚"].includes((e ?? "").replace(/\uFE0F/g, ""));
const hashOf = (t: string) => [...t].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const SPEED = 2.6; // world units per second
const TURN = 10; // how quickly a figure turns, per second

/** Draws a rounded badge with a number or short word on it, as a texture. */
function badge(text: string, bg: string, fg: string, w = 128, h = 128): CanvasTexture {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d")!;
  g.fillStyle = bg;
  g.beginPath();
  g.roundRect(6, 6, w - 12, h - 12, 24);
  g.fill();
  g.fillStyle = fg;
  g.font = `bold ${Math.round(h * (text.length > 3 ? 0.34 : text.length > 2 ? 0.42 : 0.52))}px system-ui, sans-serif`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(text, w / 2, h / 2 + 4);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

/** A mascot: the story's character (an emoji) with its name on a small tag underneath. */
function mascot(emoji: string, name: string): CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 160;
  const g = c.getContext("2d")!;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = "88px 'Apple Color Emoji','Segoe UI Emoji','Noto Color Emoji',sans-serif";
  g.fillText(emoji, 128, 62);
  if (name) {
    g.font = "bold 28px system-ui, sans-serif";
    const w = Math.min(244, g.measureText(name).width + 28);
    g.fillStyle = "rgba(255,255,255,0.92)";
    g.beginPath();
    g.roundRect(128 - w / 2, 114, w, 38, 14);
    g.fill();
    g.fillStyle = "#111827";
    g.fillText(name, 128, 134, 232);
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

const isObject = (k: Actor3D["kind"]) => k === "plate" || k === "crate" || k === "sprite" || k === "orb" || k === "tile" || k === "house" || k === "item";

interface Figure {
  group: Group;
  legL: Group;
  legR: Group;
  armL: Group;
  armR: Group;
  body: Group;
  ticket: Mesh;
  label: Sprite | null;
  labelText: string;
  labelY: number;
  labelK: number;
  sc: Group | null;
  csize: number;
  tsize: number;
  bulb: Mesh | null;
  lit: boolean;
  item: string;
  phase: number;
  yaw: number;
  target: { x: number; z: number };
  kind: Actor3D["kind"];
  y: number;
  ty: number;
  face: number;
  exiting: boolean;
  pose: "idle" | "serve";
  listed: boolean;
}

export interface Stage {
  update(scene: Scene3D, instant: boolean): void;
  setSize(w: number, h: number): void;
  setVisible(v: boolean): void;
  dispose(): void;
}

/** A small stage: floor, light, a camera that frames the scene, and procedural figures that walk to wherever the description puts them. */
export function createStage(canvas: HTMLCanvasElement, width: number, height: number): Stage {
  const lowEnd = isLowEnd();
  const renderer = new WebGLRenderer({ canvas, antialias: !lowEnd, powerPreference: "low-power" });
  renderer.setPixelRatio(lowEnd ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(width, height, false);
  renderer.shadowMap.enabled = !lowEnd;
  renderer.shadowMap.type = PCFShadowMap;
  let contextLost = false;
  const onLost = (e: Event) => {
    e.preventDefault(); // lets the browser give the context back
    contextLost = true;
  };
  const onRestored = () => {
    contextLost = false;
    wake();
    if (target) render();
  };
  canvas.addEventListener("webglcontextlost", onLost);
  canvas.addEventListener("webglcontextrestored", onRestored);
  const frameTimes: number[] = [];
  let lowered = lowEnd;

  const scene = new Scene();
  const camera = new PerspectiveCamera(32, width / height, 0.1, 100);
  scene.add(new HemisphereLight(0xffffff, 0x8899aa, 1.15));
  scene.add(new AmbientLight(0xffffff, 0.35));
  const sun = new DirectionalLight(0xffffff, 1.6);
  sun.position.set(-4, 9, 7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(512, 512);
  sun.shadow.camera.left = -14;
  sun.shadow.camera.right = 14;
  sun.shadow.camera.top = 10;
  sun.shadow.camera.bottom = -10;
  scene.add(sun);

  const rootStyle = () => getComputedStyle(document.documentElement);
  const floorColor = () => {
    const v = rootStyle().getPropertyValue("--surface-2").trim();
    try {
      return new Color(v || "#e8ebf5");
    } catch {
      return new Color(0xe8ebf5);
    }
  };
  const bgColor = () => {
    const v = rootStyle().getPropertyValue("--bg").trim();
    try {
      return new Color(v || "#f6f7fb");
    } catch {
      return new Color(0xf6f7fb);
    }
  };
  scene.background = bgColor();
  scene.fog = new Fog(bgColor(), 16, 38);
  const floor = new Mesh(new PlaneGeometry(90, 60), new MeshStandardMaterial({ color: floorColor(), roughness: 0.95 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // shared geometry
  const geo = {
    torso: new CapsuleGeometry(0.25, 0.42, 6, 12),
    head: new SphereGeometry(0.22, 20, 16),
    limbLeg: new BoxGeometry(0.15, 0.56, 0.17).translate(0, -0.28, 0),
    limbArm: new BoxGeometry(0.12, 0.5, 0.13).translate(0, -0.25, 0),
    ticket: new BoxGeometry(0.26, 0.16, 0.02),
    spot: new CircleGeometry(0.42, 28),
    lawn: new CircleGeometry(1, 48),
    bush: new SphereGeometry(1, 16, 12),
    counter: new BoxGeometry(0.7, 1.0, 2.1),
    top: new BoxGeometry(0.95, 0.08, 2.3),
    post: new CylinderGeometry(0.04, 0.04, 1.3, 8),
    cup: new CylinderGeometry(0.3, 0.22, 0.6, 20),
    cupRim: new CylinderGeometry(0.31, 0.31, 0.03, 20),
    pencil: new CylinderGeometry(0.13, 0.13, 1, 6),
    pencilTip: new CylinderGeometry(0.02, 0.13, 0.08, 6),
    coin: new CylinderGeometry(0.34, 0.34, 1, 24),
    coinTop: new CylinderGeometry(0.28, 0.28, 0.02, 24),
    jarLiquid: new CylinderGeometry(0.3, 0.3, 1, 20),
    jarGlass: new CylinderGeometry(0.36, 0.36, 1.6, 20, 1, true),
    lampBase: new CylinderGeometry(0.2, 0.28, 0.6, 16),
    bulb: new SphereGeometry(0.3, 20, 16),
    carBody: new BoxGeometry(0.9, 0.3, 0.52),
    carCab: new BoxGeometry(0.5, 0.26, 0.44),
    wheel: new CylinderGeometry(0.13, 0.13, 0.08, 14),
    orb: new SphereGeometry(0.4, 28, 20),
    tile: new BoxGeometry(0.94, 0.16, 0.94),
    house: new BoxGeometry(0.8, 0.6, 0.8),
    roof: new ConeGeometry(0.66, 0.4, 4),
    arrow: new ConeGeometry(0.16, 0.34, 10),
    unit: new BoxGeometry(1, 1, 1),
    link: new BoxGeometry(0.5, 0.09, 0.09),
    eye: new SphereGeometry(0.035, 8, 8),
    smile: new BoxGeometry(0.1, 0.025, 0.02),
    plate: new CylinderGeometry(0.62, 0.55, 0.26, 36),
    crate: new BoxGeometry(0.7, 0.68, 0.7),
    rackBase: new BoxGeometry(1.7, 0.12, 1.7),
    
  };
  const mats = new Map<number, MeshStandardMaterial>();
  const mat = (c: number, rough = 0.7) => {
    const key = c * 10 + Math.round(rough * 5);
    let m = mats.get(key);
    if (!m) {
      m = new MeshStandardMaterial({ color: c, roughness: rough });
      mats.set(key, m);
    }
    return m;
  };
  const textures: CanvasTexture[] = [];
  const figures = new Map<string, Figure>();
  const propObjs = new Map<string, Object3D>();
  let visible = true;
  let raf = 0;
  let last = 0;
  let disposed = false;
  let target: Scene3D | null = null;
  let instantNext = false;
  let aim = { x: 0, dist: 11, cy: 1.0, tilt: 0 };

  const glass = new MeshStandardMaterial({ color: 0xbfdbfe, transparent: true, opacity: 0.3, roughness: 0.1 });
  const water = new MeshStandardMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.55, roughness: 0.2 });
  const bulbOn = new MeshStandardMaterial({ color: 0xfde047, emissive: 0xfacc15, emissiveIntensity: 1.1, roughness: 0.3 });
  const bulbOff = new MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4, transparent: true, opacity: 0.85 });
  const shown = (m: Mesh) => {
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  };

  /** Builds an everyday object. Height-based ones are unit-tall meshes inside `sc`, which is stretched to the wanted height. */
  function buildItem(a: Actor3D): { node: Group; sc: Group; bulb: Mesh | null } {
    const node = new Group();
    const sc = new Group();
    let bulb: Mesh | null = null;
    const kind = a.item ?? "book";
    if (kind === "book") {
      const cover = shown(new Mesh(geo.unit, mat(a.color, 0.55)));
      cover.scale.set(0.5, 1, 0.72);
      cover.position.y = 0.5;
      sc.add(cover);
      const pages = new Mesh(geo.unit, mat(0xfef3c7, 0.8));
      pages.scale.set(0.42, 0.94, 0.04);
      pages.position.set(0, 0.5, 0.37);
      sc.add(pages);
      const band = new Mesh(geo.unit, mat(0xfacc15, 0.4));
      band.scale.set(0.52, 0.06, 0.74);
      band.position.y = 0.78;
      sc.add(band);
    } else if (kind === "chair") {
      const wood = mat(a.color, 0.7);
      const seat = shown(new Mesh(geo.unit, wood));
      seat.scale.set(0.62, 0.08, 0.62);
      seat.position.y = 0.42;
      node.add(seat);
      const back = shown(new Mesh(geo.unit, wood));
      back.scale.set(0.62, 0.5, 0.07);
      back.position.set(0, 0.7, -0.27);
      node.add(back);
      for (const [lx, lz] of [[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]] as const) {
        const leg = new Mesh(geo.unit, mat(0x78350f, 0.8));
        leg.scale.set(0.06, 0.4, 0.06);
        leg.position.set(lx, 0.2, lz);
        node.add(leg);
      }
    } else if (kind === "cup") {
      const cup = shown(new Mesh(geo.cup, mat(a.color, 0.35)));
      cup.position.y = 0.3;
      node.add(cup);
      const rim = new Mesh(geo.cupRim, mat(0xf8fafc, 0.4));
      rim.position.y = 0.6;
      node.add(rim);
      const handle = shown(new Mesh(geo.unit, mat(a.color, 0.35)));
      handle.scale.set(0.16, 0.26, 0.06);
      handle.position.set(0.36, 0.34, 0);
      node.add(handle);
    } else if (kind === "pencil") {
      const body = shown(new Mesh(geo.pencil, mat(a.color, 0.4)));
      body.position.y = 0.5;
      sc.add(body);
      const tip = shown(new Mesh(geo.pencilTip, mat(0xf5deb3, 0.7)));
      tip.position.y = 1.0;
      sc.add(tip);
    } else if (kind === "locker") {
      const box = shown(new Mesh(geo.unit, mat(a.color, 0.5)));
      box.scale.set(0.72, 1.3, 0.5);
      box.position.y = 0.65;
      node.add(box);
      const door = new Mesh(geo.unit, mat(0x334155, 0.6));
      door.scale.set(0.6, 1.1, 0.03);
      door.position.set(0, 0.65, 0.26);
      node.add(door);
      const knob = new Mesh(geo.eye, mat(0xfacc15, 0.3));
      knob.scale.setScalar(1.8);
      knob.position.set(0.2, 0.65, 0.29);
      node.add(knob);
    } else if (kind === "step") {
      const blk = shown(new Mesh(geo.unit, mat(a.color, 0.7)));
      blk.scale.set(0.92, 1, 0.92);
      blk.position.y = 0.5;
      sc.add(blk);
    } else if (kind === "crate") {
      const box = shown(new Mesh(geo.unit, mat(a.color, 0.7)));
      box.scale.set(0.8, 1, 0.8);
      box.position.y = 0.5;
      sc.add(box);
      for (const ry of [0.2, 0.8]) {
        const plank = new Mesh(geo.unit, mat(0x78350f, 0.8));
        plank.scale.set(0.84, 0.12, 0.84);
        plank.position.y = ry;
        sc.add(plank);
      }
    } else if (kind === "building") {
      const tower = shown(new Mesh(geo.unit, mat(a.color, 0.6)));
      tower.scale.set(0.8, 1, 0.8);
      tower.position.y = 0.5;
      sc.add(tower);
    } else if (kind === "water") {
      const w = new Mesh(geo.unit, water);
      w.scale.set(0.92, 1, 0.92);
      w.position.y = 0.5;
      sc.add(w);
    } else if (kind === "coin") {
      const c = shown(new Mesh(geo.coin, mat(0xfacc15, 0.3)));
      c.position.y = 0.5;
      sc.add(c);
      const edge = new Mesh(geo.coinTop, mat(a.color, 0.4));
      edge.position.y = 1.0;
      sc.add(edge);
      const face = new Mesh(geo.coinTop, mat(0xfde68a, 0.25));
      face.scale.set(0.62, 1.4, 0.62);
      face.position.y = 1.02;
      sc.add(face);
    } else if (kind === "jar") {
      const liquid = new Mesh(geo.jarLiquid, mat(a.color, 0.3));
      liquid.position.y = 0.5;
      sc.add(liquid);
      const g = new Mesh(geo.jarGlass, glass);
      g.position.y = 0.8;
      node.add(g);
    } else if (kind === "lamp") {
      const base = shown(new Mesh(geo.lampBase, mat(0x92400e, 0.6)));
      base.position.y = 0.3;
      node.add(base);
      bulb = shown(new Mesh(geo.bulb, a.lit ? bulbOn : bulbOff));
      bulb.position.y = 0.9;
      node.add(bulb);
    } else if (kind === "queen") {
      const robe = mat(a.color, 0.35);
      const foot = shown(new Mesh(geo.lampBase, robe));
      foot.scale.set(1, 0.8, 1);
      foot.position.y = 0.24;
      node.add(foot);
      const stem = shown(new Mesh(geo.pencil, robe));
      stem.scale.set(1.5, 0.55, 1.5);
      stem.position.y = 0.72;
      node.add(stem);
      const crown = shown(new Mesh(geo.bulb, mat(0xfacc15, 0.25)));
      crown.scale.set(0.8, 0.75, 0.8);
      crown.position.y = 1.12;
      node.add(crown);
      for (const [cx, cz] of [[0, 0.2], [0, -0.2], [0.2, 0], [-0.2, 0]] as const) {
        const spike = new Mesh(geo.arrow, mat(0xfacc15, 0.25));
        spike.scale.setScalar(0.6);
        spike.position.set(cx, 1.42, cz);
        node.add(spike);
      }
    } else {
      const paint = mat(a.color, 0.25);
      const body = shown(new Mesh(geo.carBody, paint));
      body.position.y = 0.3;
      node.add(body);
      const hood = shown(new Mesh(geo.unit, paint));
      hood.scale.set(0.3, 0.14, 0.5);
      hood.position.set(0.32, 0.5, 0);
      node.add(hood);
      const cab = shown(new Mesh(geo.carCab, paint));
      cab.position.set(-0.12, 0.6, 0);
      cab.scale.set(0.9, 1, 1);
      node.add(cab);
      const glassM = mat(0x93c5fd, 0.1);
      for (const gz of [-0.225, 0.225]) {
        const w = new Mesh(geo.unit, glassM);
        w.scale.set(0.38, 0.17, 0.01);
        w.position.set(-0.12, 0.62, gz);
        node.add(w);
      }
      const front = new Mesh(geo.unit, glassM);
      front.scale.set(0.01, 0.17, 0.36);
      front.position.set(0.1, 0.62, 0);
      node.add(front);
      for (const hz of [-0.18, 0.18]) {
        const lamp = new Mesh(geo.eye, bulbOn);
        lamp.scale.setScalar(1.8);
        lamp.position.set(0.46, 0.34, hz);
        node.add(lamp);
        const tail = new Mesh(geo.eye, mat(0xdc2626, 0.4));
        tail.scale.setScalar(1.6);
        tail.position.set(-0.46, 0.34, hz);
        node.add(tail);
      }
      for (const bx of [0.47, -0.47]) {
        const bump = new Mesh(geo.unit, mat(0x334155, 0.5));
        bump.scale.set(0.05, 0.07, 0.54);
        bump.position.set(bx, 0.2, 0);
        node.add(bump);
      }
      for (const [wx, wz] of [[-0.28, 0.27], [0.28, 0.27], [-0.28, -0.27], [0.28, -0.27]] as const) {
        const wheel = new Mesh(geo.wheel, mat(0x1f2937, 0.8));
        wheel.rotation.x = Math.PI / 2;
        wheel.position.set(wx, 0.14, wz);
        node.add(wheel);
        const hub = new Mesh(geo.wheel, mat(0xcbd5e1, 0.3));
        hub.scale.set(0.5, 1.1, 0.5);
        hub.rotation.x = Math.PI / 2;
        hub.position.set(wx, 0.14, wz);
        node.add(hub);
      }
    }
    node.add(sc);
    return { node, sc, bulb };
  }

  /** A small 3D stand-in for the most common object emoji (trophy, magnifier, flags, key, bulb, tag, pin, coin); null for the rest. */
  function mascotProp(emoji: string | undefined): Group | null {
    const e = (emoji ?? "").replace(/\uFE0F/g, "");
    const g = new Group();
    const add = (geom: BufferGeometry, color: number, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1, rough = 0.4) => {
      const m = shown(new Mesh(geom, mat(color, rough)));
      m.position.set(x, y, z);
      m.scale.set(sx, sy, sz);
      g.add(m);
      return m;
    };
    if (e === "🏆") {
      add(geo.lampBase, 0xfacc15, 0, 0.12, 0, 0.8, 0.3, 0.8, 0.25);
      add(geo.pencil, 0xfacc15, 0, 0.4, 0, 1.2, 0.35, 1.2, 0.25);
      add(geo.cup, 0xfacc15, 0, 0.82, 0, 1.1, 0.9, 1.1, 0.25);
    } else if (e === "🔍" || e === "🔎") {
      const ring = shown(new Mesh(new TorusGeometry(0.26, 0.05, 10, 24), mat(0x475569, 0.4)));
      ring.position.set(0, 0.62, 0);
      g.add(ring);
      add(geo.unit, 0xbfdbfe, 0, 0.62, 0, 0.5, 0.5, 0.02, 0.1);
      const h = add(geo.unit, 0x92400e, 0.22, 0.28, 0, 0.07, 0.4, 0.07, 0.7);
      h.rotation.z = 0.7;
    } else if (e === "🚩" || e === "🏁") {
      add(geo.unit, 0x94a3b8, 0, 0.5, 0, 0.05, 1.0, 0.05, 0.5);
      add(geo.unit, e === "🏁" ? 0xf8fafc : 0xdc2626, 0.22, 0.85, 0, 0.42, 0.3, 0.02, 0.6);
      if (e === "🏁") for (const [x, y] of [[0.12, 0.92], [0.32, 0.92], [0.22, 0.78]] as const) add(geo.unit, 0x111827, x, y, 0.012, 0.1, 0.1, 0.02, 0.6);
    } else if (e === "📍") {
      add(geo.arrow, 0xdc2626, 0, 0.3, 0, 1.2, 1.4, 1.2).rotation.z = Math.PI;
      add(geo.bulb, 0xdc2626, 0, 0.72, 0, 0.8, 0.8, 0.8);
    } else if (e === "💡") {
      add(geo.bulb, 0xfde047, 0, 0.7, 0, 0.9, 0.9, 0.9, 0.3);
      add(geo.lampBase, 0x64748b, 0, 0.36, 0, 0.5, 0.35, 0.5);
    } else if (e === "🔑") {
      const ring = shown(new Mesh(new TorusGeometry(0.16, 0.05, 10, 20), mat(0xfacc15, 0.3)));
      ring.position.set(0, 0.8, 0);
      g.add(ring);
      add(geo.unit, 0xfacc15, 0, 0.4, 0, 0.07, 0.6, 0.07, 0.3);
      add(geo.unit, 0xfacc15, 0.08, 0.24, 0, 0.14, 0.06, 0.06, 0.3);
    } else if (e === "🏷") {
      add(geo.unit, 0xfbbf24, 0, 0.6, 0, 0.5, 0.34, 0.04, 0.5);
      add(geo.eye, 0x111827, -0.18, 0.6, 0.03, 1.6, 1.6, 1.6);
    } else if (e === "🪙") {
      add(geo.coin, 0xfacc15, 0, 0.6, 0, 1.2, 1.2, 1.2, 0.25).rotation.x = Math.PI / 2;
    } else if (e === "🐢") {
      add(geo.bulb, 0x16a34a, 0, 0.36, 0, 1.3, 0.75, 1.0, 0.6);
      add(geo.bulb, 0x15803d, 0, 0.5, 0, 0.8, 0.35, 0.65, 0.6);
      add(geo.bulb, 0x86a34a, 0.46, 0.34, 0, 0.5, 0.5, 0.5, 0.6);
      add(geo.eye, 0x111827, 0.58, 0.42, 0.07, 1.2, 1.2, 1.2);
      for (const [lx, lz] of [[0.2, 0.22], [-0.2, 0.22], [0.2, -0.22], [-0.2, -0.22]] as const) add(geo.unit, 0x86a34a, lx, 0.1, lz, 0.14, 0.2, 0.12, 0.6);
    } else if (e === "🐇") {
      add(geo.bulb, 0xf1f5f9, 0, 0.42, 0, 1.0, 0.85, 0.7, 0.8);
      add(geo.bulb, 0xf1f5f9, 0.3, 0.66, 0, 0.6, 0.6, 0.55, 0.8);
      add(geo.unit, 0xf1f5f9, 0.28, 1.0, 0.06, 0.07, 0.38, 0.05, 0.8);
      add(geo.unit, 0xf1f5f9, 0.28, 1.0, -0.06, 0.07, 0.38, 0.05, 0.8);
      add(geo.unit, 0xfbcfe8, 0.28, 1.0, 0.06, 0.04, 0.26, 0.06, 0.8);
      add(geo.bulb, 0xffffff, -0.32, 0.42, 0, 0.35, 0.35, 0.35, 0.9);
      add(geo.eye, 0x111827, 0.45, 0.72, 0.08, 1.3, 1.3, 1.3);
    } else if (e === "🐸") {
      add(geo.bulb, 0x22c55e, 0, 0.3, 0, 1.2, 0.8, 1.0, 0.5);
      for (const ez of [-0.12, 0.12]) {
        add(geo.bulb, 0x22c55e, 0.2, 0.62, ez, 0.4, 0.4, 0.4, 0.5);
        add(geo.eye, 0x111827, 0.3, 0.66, ez, 1.6, 1.6, 1.6);
      }
      add(geo.unit, 0xdc2626, 0.34, 0.3, 0, 0.02, 0.03, 0.3, 0.5);
      for (const lz of [-0.28, 0.28]) add(geo.unit, 0x16a34a, -0.1, 0.1, lz, 0.3, 0.16, 0.12, 0.5);
    } else if (e === "🛒") {
      add(geo.unit, 0x94a3b8, 0, 0.55, 0, 0.8, 0.45, 0.5, 0.35);
      add(geo.unit, 0xe2e8f0, 0, 0.58, 0, 0.7, 0.4, 0.42, 0.6);
      add(geo.unit, 0x64748b, -0.45, 0.8, 0, 0.05, 0.05, 0.5, 0.4);
      for (const [wx, wz] of [[-0.28, 0.22], [0.28, 0.22], [-0.28, -0.22], [0.28, -0.22]] as const) {
        const w = add(geo.wheel, 0x1f2937, wx, 0.15, wz, 0.9, 0.9, 0.9, 0.8);
        w.rotation.x = Math.PI / 2;
      }
    } else if (e === "🚚" || e === "🚃") {
      add(geo.unit, e === "🚚" ? 0xf8fafc : 0x2563eb, -0.12, 0.5, 0, 0.75, 0.55, 0.5, 0.5);
      add(geo.unit, e === "🚚" ? 0xea580c : 0x1d4ed8, 0.4, 0.4, 0, 0.3, 0.38, 0.5, 0.5);
      add(geo.unit, 0xbfdbfe, 0.55, 0.5, 0, 0.02, 0.18, 0.4, 0.2);
      for (const [wx, wz] of [[-0.35, 0.26], [0.35, 0.26], [-0.35, -0.26], [0.35, -0.26]] as const) {
        const w = add(geo.wheel, 0x1f2937, wx, 0.14, wz, 1.1, 1.1, 1.1, 0.8);
        w.rotation.x = Math.PI / 2;
      }
    } else if (e === "🚪") {
      add(geo.unit, 0x92400e, 0, 0.7, 0, 0.55, 1.4, 0.07, 0.7);
      add(geo.unit, 0x78350f, 0, 0.7, 0.04, 0.4, 1.2, 0.03, 0.8);
      add(geo.eye, 0xfacc15, 0.18, 0.7, 0.08, 2.2, 2.2, 2.2, 0.3);
    } else if (e === "📚") {
      add(geo.unit, 0xdc2626, 0, 0.1, 0, 0.8, 0.2, 0.55, 0.6);
      add(geo.unit, 0x2563eb, 0.04, 0.3, 0, 0.7, 0.2, 0.5, 0.6);
      add(geo.unit, 0x16a34a, -0.03, 0.5, 0, 0.75, 0.2, 0.52, 0.6);
    } else return null;
    return g;
  }

  function makeObject(a: Actor3D): Figure {
    const group = new Group();
    const body = new Group();
    group.add(body);
    const none = new Group();
    let labelY = 0.6;
    let itemInfo: ReturnType<typeof buildItem> | null = null;
    if (a.kind === "plate") {
      const m = new Mesh(geo.plate, mat(a.color, 0.45));
      m.position.y = 0.15;
      m.castShadow = true;
      m.receiveShadow = true;
      body.add(m);
      labelY = 0.13;
    } else if (a.kind === "item") {
      const built = buildItem(a);
      body.add(built.node);
      itemInfo = built;
      labelY = (a.size ?? 1) + 0.3;
    } else if (a.kind === "orb") {
      const m = new Mesh(geo.orb, mat(a.color, 0.35));
      m.position.y = 0.4;
      m.castShadow = true;
      body.add(m);
      labelY = 0.4;
    } else if (a.kind === "tile") {
      const m = new Mesh(geo.tile, mat(a.color, 0.6));
      m.position.y = 0.08;
      m.castShadow = true;
      m.receiveShadow = true;
      body.add(m);
      labelY = 0.45;
    } else if (a.kind === "house") {
      const m = new Mesh(geo.house, mat(a.color, 0.6));
      m.position.y = 0.3;
      m.castShadow = true;
      m.receiveShadow = true;
      body.add(m);
      const roof = new Mesh(geo.roof, mat(0xb45309, 0.7));
      roof.position.y = 0.8;
      roof.rotation.y = Math.PI / 4;
      roof.castShadow = true;
      body.add(roof);
      const door = new Mesh(geo.unit, mat(0x78350f, 0.7));
      door.scale.set(0.2, 0.34, 0.02);
      door.position.set(0, 0.17, 0.41);
      body.add(door);
      for (const wx of [-0.24, 0.24]) {
        const win = new Mesh(geo.unit, mat(0xbae6fd, 0.15));
        win.scale.set(0.17, 0.17, 0.02);
        win.position.set(wx, 0.38, 0.41);
        body.add(win);
      }
      const chim = new Mesh(geo.unit, mat(0x7f1d1d, 0.8));
      chim.scale.set(0.12, 0.3, 0.12);
      chim.position.set(0.22, 0.95, -0.1);
      body.add(chim);
      labelY = 1.35;
    } else if (a.kind === "crate") {
      const m = new Mesh(geo.crate, mat(a.color, 0.55));
      m.position.y = 0.34;
      m.castShadow = true;
      m.receiveShadow = true;
      body.add(m);
      labelY = 0.95;
    } else if (a.kind === "sprite" && mascotProp(a.emoji)) {
      body.add(mascotProp(a.emoji)!);
      labelY = 1.6;
    } else {
      const tex = mascot(a.emoji ?? "🙂", a.name ?? "");
      textures.push(tex);
      const sp = new Sprite(new SpriteMaterial({ map: tex, transparent: true }));
      sp.scale.set(1.5, 1.5 * (160 / 256), 1);
      sp.renderOrder = 9;
      body.add(sp);
    }
    scene.add(group);
    const from = a.from ?? { x: a.x, z: a.z, y: a.y ?? 0 };
    group.position.set(from.x, from.y ?? a.y ?? 0, from.z);
    const fig: Figure = { group, legL: none, legR: none, armL: none, armR: none, body, ticket: new Mesh(), label: null, labelText: "", labelY, labelK: 0, sc: null, csize: 0, tsize: 0, bulb: null, lit: false, item: "", phase: 0, yaw: 0, target: { x: a.x, z: a.z }, kind: a.kind, y: from.y ?? a.y ?? 0, ty: a.y ?? 0, face: 0, exiting: false, pose: "idle", listed: true };
    if (itemInfo) {
      fig.sc = itemInfo.sc;
      fig.bulb = itemInfo.bulb;
      fig.csize = fig.tsize = a.size ?? 1;
      fig.item = a.item ?? "";
      itemInfo.sc.scale.y = Math.max(0.02, fig.csize);
    }
    return fig;
  }

  function makeFigure(a: Actor3D): Figure {
    if (a.kind === "sprite" && isHuman(a.emoji)) {
      const hue = [0x7c3aed, 0x0ea5e9, 0xe11d48, 0x16a34a, 0xea580c, 0xdb2777][hashOf(a.name ?? a.emoji ?? "") % 6]!;
      const from0 = (q: Actor3D) => q.from?.y ?? q.y ?? 0;
      const f = makeFigure({ ...a, kind: "clerk", color: hue, size: 0.8, id: a.id });
      f.kind = "sprite";
      f.labelY = 2.5;
      f.ty = a.y ?? 0;
      f.y = from0(a);
      f.group.position.y = f.y;
      return f;
    }
    if (isObject(a.kind)) return makeObject(a);
    const group = new Group();
    const body = new Group();
    group.add(body);
    const shirt = mat(a.color);
    const skin = mat(SKIN[Math.abs(a.id.length * 7 + a.id.charCodeAt(a.id.length - 1)) % SKIN.length]!, 0.6);
    const pants = mat(a.kind === "clerk" ? 0x1e293b : 0x475569);
    const torso = new Mesh(geo.torso, shirt);
    torso.position.y = 1.05;
    torso.castShadow = true;
    body.add(torso);
    const head = new Mesh(geo.head, skin);
    head.position.y = 1.74;
    head.castShadow = true;
    body.add(head);
    for (const ex of [-0.08, 0.08]) {
      const eye = new Mesh(geo.eye, mat(0x111827, 0.4));
      eye.position.set(ex, 1.78, 0.19);
      body.add(eye);
    }
    const smile = new Mesh(geo.smile, mat(0x7f1d1d, 0.5));
    smile.position.set(0, 1.68, 0.2);
    body.add(smile);
    if (a.kind === "clerk") {
      const cap = new Mesh(new BoxGeometry(0.46, 0.1, 0.46), mat(0xdc2626));
      cap.position.y = 1.94;
      body.add(cap);
    }
    const leg = (x: number) => {
      const g = new Group();
      g.position.set(x, 0.58, 0);
      const m = new Mesh(geo.limbLeg, pants);
      m.castShadow = true;
      g.add(m);
      group.add(g);
      return g;
    };
    const arm = (x: number) => {
      const g = new Group();
      g.position.set(x, 1.42, 0);
      const m = new Mesh(geo.limbArm, skin);
      m.castShadow = true;
      g.add(m);
      body.add(g);
      return g;
    };
    const legL = leg(-0.1);
    const legR = leg(0.1);
    const armL = arm(-0.34);
    const armR = arm(0.34);
    const ticket = new Mesh(geo.ticket, mat(0xfacc15, 0.5));
    ticket.position.set(0, -0.52, 0.1);
    ticket.visible = false;
    armR.add(ticket);
    scene.add(group);
    const from = a.from ?? { x: a.x, z: a.z };
    group.position.set(from.x, 0, from.z);
    group.scale.setScalar(a.size ?? 1);
    return { group, legL, legR, armL, armR, body, ticket, label: null, labelText: "", labelY: 2.38, labelK: 0, sc: null, csize: 0, tsize: 0, bulb: null, lit: false, item: "", kind: a.kind, y: 0, ty: 0, phase: 0, yaw: a.face ?? 0, target: { x: a.x, z: a.z }, face: a.face ?? 0, exiting: false, pose: "idle", listed: true };
  }

  function setLabel(f: Figure, text: string | undefined) {
    const t = text ?? "";
    if (f.labelText === t) return;
    f.labelText = t;
    if (f.label) {
      f.group.remove(f.label);
      f.label.material.map?.dispose();
      f.label.material.dispose();
      f.label = null;
    }
    if (!t) return;
    const tex = badge(t, "#ffffff", "#111827");
    textures.push(tex);
    const onPlate = f.kind === "plate" || f.kind === "orb";
    const s = new Sprite(new SpriteMaterial({ map: tex, transparent: true, depthTest: onPlate }));
    const k = f.kind === "plate" ? 0.3 : f.kind === "orb" ? 0.44 : f.kind === "crate" || f.kind === "tile" || f.kind === "house" || f.kind === "item" ? 0.5 : 0.62;
    f.labelK = k;
    s.scale.set(k / f.group.scale.x, k / f.group.scale.x, 1);
    s.position.set(0, f.labelY, f.kind === "plate" ? 0.62 : f.kind === "orb" ? 0.42 : 0);
    s.renderOrder = 10;
    f.label = s;
    f.group.add(s);
  }

  function makeProp(p: Prop3D): Object3D {
    const g = new Group();
    if (p.kind === "counter") {
      const base = new Mesh(geo.counter, mat(0x92400e, 0.8));
      base.position.set(0, 0.5, 0);
      base.castShadow = true;
      base.receiveShadow = true;
      g.add(base);
      const top = new Mesh(geo.top, mat(0xd6a15c, 0.6));
      top.position.set(0, 1.04, 0);
      top.castShadow = true;
      g.add(top);
      if (p.sign) {
        const post = new Mesh(geo.post, mat(0x475569));
        post.position.set(0.05, 1.65, 0);
        g.add(post);
        const tex = badge(p.sign, "#2563eb", "#ffffff", 320, 110);
        textures.push(tex);
        const sign = new Mesh(new PlaneGeometry(1.7, 0.6), new MeshStandardMaterial({ map: tex, roughness: 0.6 }));
        sign.position.set(0.05, 2.15, 0.02);
        g.add(sign);
      }
    } else if (p.kind === "beam" && p.to) {
      const a = new Vector3(p.x, p.y ?? 0, p.z);
      const b = new Vector3(p.to.x, p.to.y, p.to.z);
      const len = a.distanceTo(b);
      const t = p.thick ?? 0.09;
      const bar = new Mesh(geo.unit, mat(p.color ?? 0x92400e, 0.8));
      bar.scale.set(t, t, len);
      bar.position.copy(b.clone().sub(a).multiplyScalar(0.5));
      bar.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), b.clone().sub(a).normalize());
      bar.castShadow = true;
      bar.receiveShadow = true;
      g.add(bar);
      if (p.arrow) {
        const tip = new Mesh(geo.arrow, mat(p.color ?? 0x334155, 0.6));
        const dir = b.clone().sub(a).normalize();
        tip.position.copy(dir.clone().multiplyScalar(Math.max(0, len - 0.55)).add(new Vector3(0, t, 0)));
        tip.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), dir);
        g.add(tip);
      }
    } else if (p.kind === "text" && p.text) {
      const tex = badge(p.text, "#fef3c7", "#111827", p.text.length > 3 ? 190 : 128, 96);
      textures.push(tex);
      const sp = new Sprite(new SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
      sp.scale.set(p.text.length > 3 ? 1.1 : 0.72, p.text.length > 3 ? 0.55 : 0.54, 1);
      sp.renderOrder = 11;
      sp.position.y = p.y ?? 0.2;
      g.add(sp);
    } else if (p.kind === "lawn") {
      const r = p.thick ?? 2;
      const grass = new Mesh(geo.lawn, mat(p.color ?? 0x86b96b, 1));
      grass.rotation.x = -Math.PI / 2;
      grass.scale.set(r, r, 1);
      grass.position.y = p.y ?? 0.012;
      grass.receiveShadow = true;
      g.add(grass);
    } else if (p.kind === "bush") {
      const r = p.thick ?? 0.5;
      const leaves = new Mesh(geo.bush, mat(p.color ?? 0x4f9d4f, 0.9));
      leaves.scale.set(r, r * 0.82, r);
      leaves.castShadow = true;
      g.add(leaves);
    } else if (p.kind === "link") {
      const bar = new Mesh(geo.link, mat(0x334155, 0.5));
      bar.position.y = 0.36;
      bar.castShadow = true;
      g.add(bar);
    } else if (p.kind === "rack") {
      const base = new Mesh(geo.rackBase, mat(0x92400e, 0.8));
      base.position.y = -0.06;
      base.receiveShadow = true;
      g.add(base);
    } else {
      const spot = new Mesh(geo.spot, new MeshStandardMaterial({ color: 0x94a3b8, roughness: 1, transparent: true, opacity: 0.55 }));
      spot.rotation.x = -Math.PI / 2;
      spot.position.y = 0.01;
      spot.receiveShadow = true;
      g.add(spot);
    }
    g.position.set(p.x, p.kind === "beam" || p.kind === "bush" ? (p.y ?? 0) : 0, p.z);
    scene.add(g);
    return g;
  }

  function frameCamera(s: Scene3D) {
    const span = s.maxX - s.minX + 2.2;
    const fov = (camera.fov * Math.PI) / 180;
    const maxY = s.maxY ?? 2.7;
    const tall = maxY > 2.7;
    const dist = Math.max(6.2, span / (2 * Math.tan(fov / 2) * camera.aspect) + 0.8, tall ? (maxY + 0.5) / (2 * Math.tan(fov / 2)) + 0.6 : 0);
    const tilt = s.tilt;
    const distTilt = tilt ? Math.max(dist, ((s.depth ?? 4) * Math.sin(tilt) + 2.2) / (2 * Math.tan(fov / 2)) + 1.2) : dist;
    aim = { x: (s.minX + s.maxX) / 2, dist: distTilt, cy: tall ? (maxY + 0.2) / 2 : 1.0, tilt: tilt ?? 0 };
  }

  function applyCamera() {
    if (aim.tilt) {
      camera.position.set(aim.x, aim.dist * Math.sin(aim.tilt), aim.dist * Math.cos(aim.tilt));
      camera.lookAt(aim.x, 0.2, 0);
      return;
    }
    camera.position.set(aim.x, aim.cy + 1.4 + aim.dist * 0.2, aim.dist * 0.97);
    camera.lookAt(aim.x, aim.cy, 0);
  }

  function step(dt: number): boolean {
    let moving = false;
    for (const [id, f] of figures) {
      const dx = f.target.x - f.group.position.x;
      const dz = f.target.z - f.group.position.z;
      const dist = Math.hypot(dx, dz);
      const walking = dist > 0.02;
      if (f.sc) {
        const ds = f.tsize - f.csize;
        if (Math.abs(ds) > 0.003) {
          f.csize += Math.sign(ds) * Math.min(Math.abs(ds), 5 * dt);
          f.sc.scale.y = Math.max(0.02, f.csize);
          if (f.label) f.label.position.y = f.item === "jar" ? 1.95 : f.csize + 0.3;
          moving = true;
        }
      }
      const dyv = f.ty - f.y;
      let rising = false;
      if (Math.abs(dyv) > 0.005) {
        f.y += Math.sign(dyv) * Math.min(Math.abs(dyv), 3.2 * dt);
        f.group.position.y = f.y;
        rising = true;
        moving = true;
      }
      if (isObject(f.kind)) {
        if (walking) {
          const adv = Math.min(dist, SPEED * 1.4 * dt);
          f.group.position.x += (dx / dist) * adv;
          f.group.position.z += (dz / dist) * adv;
          moving = true;
        } else if (f.exiting && !rising) {
          scene.remove(f.group);
          figures.delete(id);
        }
        continue;
      }
      if (walking) {
        const adv = Math.min(dist, SPEED * dt);
        f.group.position.x += (dx / dist) * adv;
        f.group.position.z += (dz / dist) * adv;
        moving = true;
      } else if (f.exiting) {
        scene.remove(f.group);
        figures.delete(id);
        continue;
      }
      const wantYaw = walking ? Math.atan2(dx, dz) : f.face;
      let dy = wantYaw - f.yaw;
      while (dy > Math.PI) dy -= Math.PI * 2;
      while (dy < -Math.PI) dy += Math.PI * 2;
      f.yaw += dy * Math.min(1, TURN * dt);
      if (Math.abs(dy) > 0.02) moving = true;
      f.group.rotation.y = f.yaw;
      if (walking) f.phase += dt * 10;
      else f.phase *= Math.max(0, 1 - dt * 12);
      const sw = Math.sin(f.phase) * (walking ? 0.75 : Math.abs(f.phase) < 0.05 ? 0 : 0.2);
      f.legL.rotation.x = sw;
      f.legR.rotation.x = -sw;
      f.armL.rotation.x = -sw * 0.8;
      f.armR.rotation.x = f.pose === "serve" ? -1.15 : sw * 0.8;
      f.body.position.y = walking ? Math.abs(Math.sin(f.phase)) * 0.05 : 0;
      if (Math.abs(f.phase) > 0.05) moving = true;
    }
    return moving;
  }

  function render() {
    if (contextLost) return;
    applyCamera();
    renderer.render(scene, camera);
  }

  function loop(now: number) {
    raf = 0;
    if (disposed) return;
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
    if (last && !lowered) {
      frameTimes.push(now - last);
      if (frameTimes.length > 40) frameTimes.shift();
      if (slow(frameTimes)) {
        // a slow device: drop shadows and the extra pixels so the walking stays smooth
        lowered = true;
        renderer.setPixelRatio(1);
        renderer.setSize(width, height, false);
        renderer.shadowMap.enabled = false;
        for (const m of mats.values()) m.needsUpdate = true;
      }
    }
    last = now;
    const moving = step(dt);
    render();
    if (moving && visible) raf = requestAnimationFrame(loop);
    else last = 0;
  }
  const wake = () => {
    if (!raf && !disposed && visible) raf = requestAnimationFrame(loop);
  };

  function settle() {
    // jump every figure to its place (used for reduced motion, the first picture and when a scene is not visible)
    for (const [id, f] of figures) {
      if (f.exiting) {
        scene.remove(f.group);
        figures.delete(id);
        continue;
      }
      f.y = f.ty;
      if (f.sc) {
        f.csize = f.tsize;
        f.sc.scale.y = Math.max(0.02, f.csize);
        if (f.label) f.label.position.y = f.item === "jar" ? 1.95 : f.csize + 0.3;
      }
      f.group.position.set(f.target.x, f.ty, f.target.z);
      f.yaw = f.face;
      f.group.rotation.y = f.yaw;
      f.phase = 0;
      f.legL.rotation.x = f.legR.rotation.x = f.armL.rotation.x = 0;
      f.armR.rotation.x = f.pose === "serve" ? -1.15 : 0;
    }
  }

  return {
    update(s, instant) {
      target = s;
      instantNext = instant;
      frameCamera(s);
      for (const f of figures.values()) f.listed = false;
      for (const a of s.actors) {
        let f = figures.get(a.id);
        if (!f) {
          f = makeFigure(a);
          figures.set(a.id, f);
        }
        f.listed = true;
        f.exiting = a.exit === true;
        f.target = { x: a.x, z: a.z };
        f.ty = a.y ?? 0;
        if (f.kind === "item") {
          f.tsize = a.size ?? 1;
          f.labelY = f.item === "jar" ? 1.95 : f.tsize + 0.3;
          if (f.label) f.label.position.y = f.labelY;
          if (f.bulb) f.bulb.material = a.lit ? bulbOn : bulbOff;
        }
        if (a.size && f.kind !== "plate" && isObject(f.kind) === false) f.group.scale.setScalar(a.size);
        f.face = a.face ?? f.face;
        f.pose = a.pose ?? "idle";
        f.ticket.visible = a.holds === "ticket";
        setLabel(f, a.label ?? (a.kind === "sprite" && (isHuman(a.emoji) || isProp(a.emoji)) ? a.name : undefined));
        if (f.label) f.label.scale.set(f.labelK / f.group.scale.x, f.labelK / f.group.scale.x, 1);
      }
      // figures no longer listed that are already walking out finish their walk; anything else disappears
      for (const [id, f] of [...figures]) {
        if (!f.listed && !f.exiting) {
          scene.remove(f.group);
          figures.delete(id);
        }
      }
      const wanted = new Set(s.props.map((p) => p.id));
      for (const [id, o] of [...propObjs]) {
        if (!wanted.has(id)) {
          scene.remove(o);
          propObjs.delete(id);
        }
      }
      for (const p of s.props) if (!propObjs.has(p.id)) propObjs.set(p.id, makeProp(p));
      floor.position.x = (s.minX + s.maxX) / 2;
      (floor.material as MeshStandardMaterial).color.copy(floorColor());
      scene.background = bgColor();
      (scene.fog as Fog).color.copy(bgColor());
      if (instantNext || !visible) {
        settle();
        render();
      } else wake();
    },
    setSize(w, h) {
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      if (target) frameCamera(target);
      render();
    },
    setVisible(v) {
      visible = v;
      if (v) {
        if (target) (floor.material as MeshStandardMaterial).color.copy(floorColor());
        wake();
      }
    },
    dispose() {
      disposed = true;
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestored);
      if (raf) cancelAnimationFrame(raf);
      for (const t of textures) t.dispose();
      for (const g of Object.values(geo)) g.dispose();
      for (const m of mats.values()) m.dispose();
      floor.geometry.dispose();
      (floor.material as MeshStandardMaterial).dispose();
      renderer.dispose();
    },
  };
}
