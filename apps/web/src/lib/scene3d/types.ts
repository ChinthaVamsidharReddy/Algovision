/**
 * A description of a real-world scene, produced by a story as a pure function of the trace.
 * The renderer (three.js, loaded only when needed) turns it into moving 3D figures, so a story can never disagree with the algorithm.
 */
export type ActorKind = "person" | "clerk" | "plate" | "crate" | "sprite" | "orb" | "tile" | "house" | "item";
/** Everyday objects a row story can use instead of people: books on a shelf, cars in a row, buildings with rain water, lamps, coin stacks, jars. */
export type ItemKind = "chair" | "cup" | "pencil" | "locker" | "step" | "crate" | "book" | "car" | "building" | "lamp" | "coin" | "jar" | "water" | "queen";

export interface Actor3D {
  /** Stable across steps, so the same person is the same figure and walks between places. */
  id: string;
  kind: ActorKind;
  /** Where the figure stands (x along the line, z toward the viewer). */
  x: number;
  z: number;
  /** Height above the floor (plates in a stack, a lifted crate, a floating mascot). */
  y?: number;
  /** Body size of a person (1 is an adult; smaller is a shorter kid). */
  size?: number;
  /** Which everyday object an "item" is. For books, buildings, coins and water, `size` is its height in world units; for a jar, the height of the liquid. */
  item?: ItemKind;
  /** A lamp that is switched on. */
  lit?: boolean;
  /** A mascot (kind "sprite"): the picture and the name written under it. */
  emoji?: string;
  name?: string;
  /** Where a brand-new figure first appears; ignored once it exists. */
  from?: { x: number; z: number; y?: number };
  /** The way the figure faces when standing still, in radians (0 faces the viewer, -PI/2 faces left). */
  face?: number;
  color: number;
  /** A number floating above the head. */
  label?: string;
  holds?: "ticket";
  pose?: "idle" | "serve";
  /** Leaving the scene: finishes its walk to (x, z) and then disappears, even if later descriptions no longer list it. */
  exit?: boolean;
}

export interface Prop3D {
  id: string;
  kind: "counter" | "spot" | "rack" | "link" | "beam" | "text" | "lawn" | "bush";
  x: number;
  z: number;
  sign?: string;
  /** Height of a prop that floats (a beam end, a caption). */
  y?: number;
  /** A beam runs from (x, y, z) to this point: a branch, a road, a rope. */
  to?: { x: number; y: number; z: number };
  /** Beam thickness; for a "lawn" the radius of the grass disc, for a "bush" the radius of the leafy ball. */
  thick?: number;
  color?: number;
  /** A beam with an arrowhead near its far end (a one-way road). */
  arrow?: boolean;
  /** The words of a "text" prop. */
  text?: string;
}

export interface Scene3D {
  /** Left and right edges the camera must keep in view. */
  minX: number;
  maxX: number;
  /** How high the camera must see (default 2.7, enough for a person with a number above the head). */
  maxY?: number;
  /** How far above the ground the camera looks down (radians). Left out, the camera looks across the scene; maps and tables use a steeper view. */
  tilt?: number;
  /** How far the scene reaches toward and away from the camera (for a view from above). */
  depth?: number;
  actors: Actor3D[];
  props: Prop3D[];
}
