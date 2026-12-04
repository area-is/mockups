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
    `The ${def.surface} shows ONLY a perfectly flat, uniform, solid ${name} (${hex}) fill covering its entire area edge to edge, like a green screen prepared for compositing.`,
    `There is no content, interface, text, icon, pattern, gradient, reflection, glare or shadow on the ${def.surface}.`,
    `The whole ${def.surface} is unobstructed and entirely inside the frame, with all four of its corners visible.`,
    `Nothing else in the image is ${plain}.`,
    "Photorealistic product photography, soft natural light. No logos, no brand names and no text anywhere in the image.",
  ].join(" ");
}

export const templates: TemplateDefinition[] = [
  {
    slug: "phone-in-hand",
    title: "Phone in hand",
    description: "A hand holding a smartphone upright in a bright café.",
    category: "phone",
    size: "1024x1536",
    key: "green",
    surface: "phone screen",
    prompt:
      "A hand holding a modern generic smartphone upright, facing the camera almost straight on, in front of a softly blurred bright café interior. The phone has thin black bezels and rounded screen corners. The fingers grip the sides and back of the phone and do not cover any part of the screen.",
  },
  {
    slug: "laptop-on-desk",
    title: "Laptop on a desk",
    description: "An open laptop in a bright, minimal home office.",
    category: "laptop",
    size: "1536x1024",
    key: "green",
    surface: "laptop screen",
    prompt:
      "An open generic silver laptop on a white desk in a bright minimalist home office, seen from the front at a slight three-quarter angle, with a mug and a closed notebook beside it. The laptop has thin black bezels around its screen.",
  },
  {
    slug: "phone-on-desk",
    title: "Phone on a desk",
    description: "A smartphone lying on a light oak desk beside a coffee cup.",
    category: "phone",
    size: "1024x1536",
    key: "green",
    surface: "phone screen",
    prompt:
      "A modern generic smartphone lying flat on a light oak desk, seen from above at a slight angle, with a white ceramic cup of coffee and a pen beside it. The phone has thin black bezels and rounded screen corners.",
  },
  {
    slug: "tablet-on-table",
    title: "Tablet on a table",
    description: "A tablet lying on a stone table with a stylus and an espresso.",
    category: "tablet",
    size: "1536x1024",
    key: "green",
    surface: "tablet screen",
    prompt:
      "A generic tablet lying flat in landscape orientation on a grey stone table, photographed from directly above and rotated a few degrees, with a white stylus and a small cup of espresso nearby. The tablet has even black bezels and rounded screen corners.",
  },
  {
    slug: "framed-poster",
    title: "Framed poster",
    description: "A framed poster on a white wall above a wooden sideboard.",
    category: "print",
    size: "1024x1536",
    key: "green",
    surface: "poster inside the frame",
    prompt:
      "A large portrait poster in a thin black frame hanging on a white wall above a wooden sideboard, with a ceramic vase of dried beige pampas grass and a stack of books on the sideboard, seen straight on. The frame has no glass.",
  },
  {
    slug: "street-billboard",
    title: "Street billboard",
    description: "A large billboard beside a city street at golden hour.",
    category: "outdoor",
    size: "1536x1024",
    key: "magenta",
    surface: "billboard face",
    prompt:
      "A large landscape billboard on a steel pole beside a city street at golden hour, seen from the pavement at a slight low angle, with office buildings, trees and a clear sky behind it. The billboard has a thin dark metal frame.",
  },
];
