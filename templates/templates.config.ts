/**
 * Template definitions: the single source of truth for what gets generated.
 *
 * `npm run templates:generate` turns each definition into a source photo with
 * a chroma-key surface, and `npm run templates:build` turns those photos into
 * the assets and manifest the app reads.
 */

export type KeyColor = "green" | "magenta";

export type TemplateCategory = "phone" | "laptop" | "tablet" | "print" | "outdoor";

export interface TemplateDefinition {
  /** URL slug and asset folder name. */
  slug: string;
  title: string;
  description: string;
  category: TemplateCategory;
  /** Output size, `WIDTHxHEIGHT`. Both edges must be multiples of 16. */
  size: `${number}x${number}`;
  /**
   * Chroma-key colour painted on the mockup surface. Use magenta for scenes
   * that naturally contain green (plants, grass, trees).
   */
  key: KeyColor;
  /** What carries the key colour, as it should read in the prompt. */
  surface: string;
  /** Scene description. The key-colour instructions are appended automatically. */
  prompt: string;
  /**
   * Generate the subject cut out on a transparent background, so the finished
   * mockup can be placed on anything. Exports keep the transparency.
   */
  transparent?: boolean;
  /** Override the estimated aspect ratio (width / height) of the surface. */
  aspect?: number;
  /**
   * Rotate the corner assignment clockwise in 90° steps, for surfaces that
   * are not upright in the photo (for example a phone lying on its side).
   */
  rotate?: 0 | 1 | 2 | 3;
}

export const KEY_COLORS: Record<KeyColor, { name: string; hex: string }> = {
  green: { name: "chroma-key green", hex: "#00FF00" },
  magenta: { name: "chroma-key magenta", hex: "#FF00FF" },
};

/** The full prompt sent to the image model for a definition. */
export function buildPrompt(def: TemplateDefinition): string {
  const { name, hex } = KEY_COLORS[def.key];
  const plain = def.key === "green" ? "green" : "magenta or pink";
  return [
    def.prompt.trim(),
    `The ${def.surface} shows ONLY a perfectly flat, uniform, solid, fully opaque ${name} (${hex}) fill covering its entire area edge to edge, like a green screen prepared for compositing.`,
    `There is no content, interface, text, icon, pattern, gradient, reflection, glare or shadow on the ${def.surface}.`,
    `The whole ${def.surface} is unobstructed and entirely inside the frame, with all four of its corners visible.`,
    `Nothing else in the image is ${plain}.`,
    def.transparent
      ? "An isolated product cutout on a fully transparent background: no backdrop, no surface, no floor and no cast shadow. Photorealistic, with soft even studio light."
      : "A clean, minimal, uncluttered composition with plenty of empty space. Photorealistic product photography with soft, even light.",
    "No logos, no brand names and no text anywhere in the image.",
  ].join(" ");
}

export const templates: TemplateDefinition[] = [
  {
    slug: "phone-front",
    title: "Phone, front view",
    description: "A smartphone seen straight on, cut out on a transparent background.",
    category: "phone",
    size: "1024x1536",
    key: "green",
    transparent: true,
    surface: "phone screen",
    prompt:
      "A single modern generic smartphone standing upright, seen exactly straight on from the front, centred with a margin around it. The phone has thin black bezels, a dark metal frame and rounded screen corners.",
  },
  {
    slug: "laptop-on-desk",
    title: "Laptop on a desk",
    description: "An open laptop on a plain white desk against an empty wall.",
    category: "laptop",
    size: "1536x1024",
    key: "green",
    surface: "laptop screen",
    prompt:
      "An open generic silver laptop on a plain white desk in front of a plain, empty, light grey wall, seen from the front at a slight three-quarter angle. Nothing else is on the desk or in the frame. The laptop has thin black bezels around its screen.",
  },
  {
    slug: "phone-in-hand-cutout",
    title: "Phone in hand, cutout",
    description: "A hand holding a smartphone, cut out on a transparent background.",
    category: "phone",
    size: "1024x1536",
    key: "green",
    transparent: true,
    surface: "phone screen",
    prompt:
      "A hand holding a single modern generic smartphone upright, facing the camera straight on, with the wrist and forearm running down to the bottom edge of the frame. The phone has thin black bezels and rounded screen corners. The fingers grip the sides and back of the phone and do not cover any part of the screen.",
  },
  {
    slug: "laptop-front",
    title: "Laptop, front view",
    description: "An open laptop seen from the front, cut out on a transparent background.",
    category: "laptop",
    size: "1536x1024",
    key: "green",
    transparent: true,
    surface: "laptop screen",
    prompt:
      "A single open generic silver laptop seen straight on from the front and very slightly from above, centred with a margin around it. The laptop has thin black bezels around its screen and a black keyboard.",
  },
  {
    slug: "phone-in-hand",
    title: "Phone in hand",
    description: "A hand holding a smartphone against a plain studio backdrop.",
    category: "phone",
    size: "1024x1536",
    key: "green",
    surface: "phone screen",
    prompt:
      "A hand holding a modern generic smartphone upright, facing the camera almost straight on, against a plain, seamless, light warm-grey studio backdrop. Nothing else is in the frame. The phone has thin black bezels and rounded screen corners. The fingers grip the sides and back of the phone and do not cover any part of the screen.",
  },
  {
    slug: "tablet-on-table",
    title: "Tablet on a table",
    description: "A tablet lying on a plain, pale concrete surface.",
    category: "tablet",
    size: "1536x1024",
    key: "green",
    surface: "tablet screen",
    prompt:
      "A generic tablet lying flat in landscape orientation on a plain, smooth, pale grey concrete surface, photographed from directly above and rotated a few degrees, casting a soft shadow. Nothing else is in the frame. The tablet has even black bezels and rounded screen corners.",
  },
  {
    slug: "phone-tilted",
    title: "Phone, tilted",
    description: "A smartphone turned at an angle, cut out on a transparent background.",
    category: "phone",
    size: "1024x1536",
    key: "green",
    transparent: true,
    surface: "phone screen",
    prompt:
      "A single modern generic smartphone floating upright and turned about thirty degrees to the left in three-quarter perspective, so its right edge is nearer the camera, centred with a margin around it. The phone has thin black bezels, a dark metal frame and rounded screen corners.",
  },
  {
    slug: "street-billboard",
    title: "Street billboard",
    description: "A large billboard on a single pole against a clear sky.",
    category: "outdoor",
    size: "1536x1024",
    key: "magenta",
    surface: "billboard face",
    prompt:
      "A large landscape billboard on a single steel pole against a clear, empty, pale blue sky, seen from below at a slight angle. Nothing else is in the frame: no buildings, no trees and no wires. The billboard has a thin dark metal frame.",
  },
  {
    slug: "phone-on-desk",
    title: "Phone on a desk",
    description: "A smartphone lying on a plain, light oak desk.",
    category: "phone",
    size: "1024x1536",
    key: "green",
    surface: "phone screen",
    prompt:
      "A modern generic smartphone lying flat on a plain, light oak desk with fine, even grain, seen from above at a slight angle and casting a soft shadow. Nothing else is on the desk or in the frame. The phone has thin black bezels and rounded screen corners.",
  },
  {
    slug: "framed-poster",
    title: "Framed poster",
    description: "A framed poster on a plain, empty wall.",
    category: "print",
    size: "1024x1536",
    key: "green",
    surface: "poster inside the frame",
    prompt:
      "A large portrait poster in a thin black frame hanging on a plain, empty, off-white wall, seen straight on in soft, even daylight. Nothing else is in the frame. The frame has no glass.",
  },
];
