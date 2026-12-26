/**
 * Template definitions: the single source of truth for what gets generated.
 *
 * `npm run templates:generate` turns each definition into a source photo with
 * a chroma-key surface, and `npm run templates:build` turns those photos into
 * the assets and manifest the app reads.
 */

export type KeyColor = "green" | "magenta";

export type TemplateCategory =
  | "phone"
  | "laptop"
  | "tablet"
  | "print"
  | "stationery"
  | "packaging"
  | "apparel"
  | "home"
  | "signage"
  | "outdoor";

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
  /**
   * Colour of the bare mockup area, as `#rrggbb`. It shows through transparent
   * parts of a design and in the bars beside one that does not fill the area,
   * so match the material around it. Black for screens and white for
   * everything else unless set.
   */
  surfaceColor?: `#${string}`;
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

const SCREENS: ReadonlySet<TemplateCategory> = new Set(["phone", "laptop", "tablet"]);

export const surfaceColorOf = (def: TemplateDefinition): string =>
  def.surfaceColor ?? (SCREENS.has(def.category) ? "#000000" : "#ffffff");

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
  {
    slug: "business-card",
    title: "Business card",
    description: "A business card on a small stack, on a plain grey surface.",
    category: "print",
    size: "1536x1024",
    key: "green",
    surface: "front of the top business card",
    prompt:
      "A single standard business card lying on top of a small, neat stack of plain white business cards on a plain, smooth, light grey surface, photographed from above at a slight angle and rotated a few degrees, casting a soft shadow. Nothing else is in the frame. The cards in the stack below are plain white.",
  },
  {
    slug: "postcard",
    title: "Postcard",
    description: "A postcard lying on a plain linen tablecloth.",
    category: "print",
    size: "1536x1024",
    key: "green",
    surface: "front of the postcard",
    prompt:
      "A single landscape postcard lying flat on a plain, smooth, off-white linen tablecloth, photographed from directly above and rotated a few degrees, casting a soft shadow. Nothing else is in the frame.",
  },
  {
    slug: "flyer-in-hand",
    title: "Flyer in hand",
    description: "A hand holding a flyer against a plain studio backdrop.",
    category: "print",
    size: "1024x1536",
    key: "green",
    surface: "front of the flyer",
    prompt:
      "A hand holding a single stiff A5 flyer upright from behind, gripping its bottom edge with the fingers behind the paper so that the whole front of the flyer is visible, facing the camera almost straight on, against a plain, seamless, light grey studio backdrop. Nothing else is in the frame.",
  },
  {
    slug: "poster-on-wall",
    title: "Poster on a concrete wall",
    description: "A paper poster pasted flat on a plain concrete wall.",
    category: "print",
    size: "1024x1536",
    key: "green",
    surface: "poster",
    prompt:
      "A single large portrait paper poster pasted perfectly flat onto a plain, smooth, light grey concrete wall, seen straight on in soft daylight. Nothing else is on the wall or in the frame.",
  },
  {
    slug: "magazine",
    title: "Magazine on a table",
    description: "A closed magazine lying on a plain white table.",
    category: "print",
    size: "1536x1024",
    key: "green",
    surface: "front cover of the magazine",
    prompt:
      "A single closed portrait magazine lying flat on a plain white table, photographed from above at a slight angle and rotated a few degrees, casting a soft shadow. The magazine's spine and page edges are white. Nothing else is in the frame.",
  },
  {
    slug: "hardcover-book",
    title: "Hardcover book",
    description: "A hardcover book standing upright against a plain wall.",
    category: "print",
    size: "1024x1536",
    key: "green",
    surface: "front cover of the book",
    prompt:
      "A single closed hardcover book standing upright on a plain, light wooden surface against a plain, empty, off-white wall, turned slightly to the left so its front cover faces the camera at a gentle angle and a little of its plain white spine is visible. Nothing else is in the frame.",
  },
  {
    slug: "paperback-in-hand",
    title: "Paperback in hand",
    description: "A hand holding a paperback book against a plain studio backdrop.",
    category: "print",
    size: "1024x1536",
    key: "green",
    surface: "front cover of the book",
    prompt:
      "A hand holding a single closed paperback book upright, with the fingers wrapped around its spine and back cover so that no part of the front cover is covered, facing the camera almost straight on, against a plain, seamless, warm light grey studio backdrop. Nothing else is in the frame.",
  },
  {
    slug: "record-sleeve",
    title: "Record sleeve",
    description: "A square record sleeve leaning against a plain wall.",
    category: "print",
    size: "1024x1024",
    key: "green",
    surface: "front of the record sleeve",
    prompt:
      "A single square vinyl record sleeve standing on a plain, light oak floor and leaning against a plain, empty, white wall, seen from the front at a slight angle. No record is visible. Nothing else is in the frame.",
  },
  {
    slug: "menu-card",
    title: "Menu card",
    description: "A menu card lying on a white marble table.",
    category: "print",
    size: "1024x1536",
    key: "green",
    surface: "menu card",
    prompt:
      "A single tall rectangular menu card lying flat on a plain white marble table with faint grey veins, photographed from above at a slight angle and rotated a few degrees, casting a soft shadow. Nothing else is on the table or in the frame.",
  },
  {
    slug: "instant-photo",
    title: "Instant photo",
    description: "An instant photo print lying on a plain surface.",
    category: "print",
    size: "1024x1024",
    key: "green",
    surface: "square photo area of the instant print, inside its white border",
    prompt:
      "A single instant-film photo print with a plain white border that is wider at the bottom, lying flat on a plain, smooth, pale grey surface, photographed from directly above and rotated a few degrees, casting a soft shadow. Nothing else is in the frame.",
  },
  {
    slug: "greeting-card",
    title: "Greeting card",
    description: "A folded greeting card standing on a plain white table.",
    category: "stationery",
    size: "1536x1024",
    key: "green",
    surface: "front panel of the card",
    prompt:
      "A single folded portrait greeting card standing upright and slightly open on a plain white table in front of a plain, empty, light grey wall, turned so its front panel faces the camera at a gentle angle. The inside edge of the card is white. Nothing else is in the frame.",
  },
  {
    slug: "letter-on-desk",
    title: "Letter on a desk",
    description: "A sheet of A4 paper lying on a plain oak desk.",
    category: "stationery",
    size: "1024x1536",
    key: "green",
    surface: "sheet of paper",
    prompt:
      "A single sheet of A4 paper lying perfectly flat on a plain, light oak desk, photographed from directly above and rotated a few degrees, casting a very soft shadow. Nothing else is on the desk or in the frame.",
  },
  {
    slug: "envelope",
    title: "Envelope",
    description: "The front of an envelope on a plain grey surface.",
    category: "stationery",
    size: "1536x1024",
    key: "green",
    surface: "front of the envelope",
    prompt:
      "A single closed rectangular envelope lying flat, front side up, on a plain, smooth, light grey surface, photographed from directly above and rotated a few degrees, casting a soft shadow. Nothing else is in the frame.",
  },
  {
    slug: "notebook",
    title: "Notebook",
    description: "A closed notebook lying on a plain white desk.",
    category: "stationery",
    size: "1536x1024",
    key: "green",
    surface: "front cover of the notebook",
    prompt:
      "A single closed A5 notebook with a plain, smooth cover and rounded corners lying flat on a plain white desk, photographed from above at a slight angle and rotated a few degrees, casting a soft shadow. There is no elastic band, ribbon or pen. Nothing else is in the frame.",
  },
  {
    slug: "product-box",
    title: "Product box",
    description: "A retail box standing against a plain studio backdrop.",
    category: "packaging",
    size: "1024x1024",
    key: "green",
    surface: "front face of the box",
    prompt:
      "A single tall rectangular retail product box standing on a plain white surface against a plain, seamless, light grey backdrop, turned to show its front face and one side at a three-quarter angle. The side and top of the box are plain white. Nothing else is in the frame.",
  },
  {
    slug: "shipping-box",
    title: "Shipping box",
    description: "A cardboard shipping box on a plain concrete floor.",
    category: "packaging",
    size: "1536x1024",
    key: "green",
    surfaceColor: "#c69870",
    surface: "large front side of the box",
    prompt:
      "A single closed brown corrugated cardboard shipping box standing on a plain, pale concrete floor against a plain, empty, white wall, seen at a three-quarter angle from slightly above. There is no tape, label or printing on the box. Nothing else is in the frame.",
  },
  {
    slug: "pizza-box",
    title: "Pizza box",
    description: "A closed pizza box lying on a plain white table.",
    category: "packaging",
    size: "1024x1024",
    key: "green",
    surfaceColor: "#c69870",
    surface: "top of the pizza box lid",
    prompt:
      "A single closed square cardboard pizza box lying on a plain white table, photographed from above at a slight angle and rotated a few degrees, casting a soft shadow. The sides of the box are plain brown cardboard. Nothing else is in the frame.",
  },
  {
    slug: "shopping-bag",
    title: "Paper shopping bag",
    description: "A paper shopping bag standing against a plain wall.",
    category: "packaging",
    size: "1024x1536",
    key: "green",
    surface: "front face of the bag",
    prompt:
      "A single paper shopping bag with twisted paper handles standing upright on a plain, light concrete floor against a plain, empty, white wall, seen from the front at a slight angle. The handles, sides and folds of the bag are plain white. Nothing else is in the frame.",
  },
  {
    slug: "t-shirt",
    title: "T-shirt, flat lay",
    description: "A white T-shirt laid flat, with a print area on the chest.",
    category: "apparel",
    size: "1024x1536",
    key: "green",
    surfaceColor: "#f0eff3",
    surface: "rectangular print area on the front of the T-shirt",
    prompt:
      "A single plain white crew-neck T-shirt laid perfectly flat and smooth on a plain, light grey surface, photographed from directly above, with a large rectangular print area centred on the chest. Nothing else is in the frame.",
  },
  {
    slug: "tote-bag",
    title: "Tote bag",
    description: "A canvas tote bag hanging on a plain wall.",
    category: "apparel",
    size: "1024x1536",
    key: "green",
    surfaceColor: "#e8e0d2",
    surface: "rectangular print area on the front of the tote bag",
    prompt:
      "A single natural off-white canvas tote bag hanging by its handles from a small black hook on a plain, empty, light grey wall, seen straight on, with a large rectangular print area in the middle of its front. Nothing else is in the frame.",
  },
  {
    slug: "canvas-print",
    title: "Canvas print",
    description: "A canvas print leaning against a plain white wall.",
    category: "home",
    size: "1024x1536",
    key: "green",
    surface: "front of the canvas",
    prompt:
      "A single large portrait gallery-wrapped canvas standing on a plain, light oak floor and leaning against a plain, empty, white wall, seen from the front at a slight angle. The edges of the canvas are plain white. Nothing else is in the frame.",
  },
  {
    slug: "framed-print-landscape",
    title: "Framed print, landscape",
    description: "A landscape print with a white mat in an oak frame on a plain wall.",
    category: "home",
    size: "1536x1024",
    key: "green",
    surface: "artwork inside the white mat",
    prompt:
      "A single landscape framed print with a wide white mat in a thin light oak frame hanging on a plain, empty, warm white wall, seen straight on in soft daylight. The frame has no glass. Nothing else is in the frame.",
  },
  {
    slug: "cushion",
    title: "Cushion",
    description: "A square cushion on a plain grey sofa.",
    category: "home",
    size: "1024x1024",
    key: "green",
    surface: "front of the cushion",
    prompt:
      "A single firm square cushion standing upright on a plain, light grey fabric sofa, seen straight on, its front face flat and smooth with neat seams. Nothing else is in the frame.",
  },
  {
    slug: "rug",
    title: "Rug",
    description: "A rectangular rug on an oak floor, seen from above.",
    category: "home",
    size: "1536x1024",
    key: "green",
    surface: "top of the rug",
    prompt:
      "A single rectangular flat-woven rug with no fringe lying flat on a plain, light oak floor, photographed from directly above and rotated a few degrees. Nothing else is in the frame.",
  },
  {
    slug: "shop-sign",
    title: "Shop sign",
    description: "A sign board above the door of a plain white shopfront.",
    category: "signage",
    size: "1536x1024",
    key: "green",
    surface: "sign board above the door",
    prompt:
      "A plain, white-painted shopfront with a dark grey door and one large window, seen straight on, with a long rectangular sign board mounted flat on the wall above the door and window. There are no plants, people or other signs. Nothing else is in the frame.",
  },
  {
    slug: "sidewalk-sign",
    title: "Sidewalk sign",
    description: "An A-frame sign on a plain stone pavement.",
    category: "signage",
    size: "1024x1536",
    key: "green",
    surface: "front panel of the sign, inside its wooden frame",
    prompt:
      "A single wooden A-frame sidewalk sign standing on a plain, light grey stone pavement in front of a plain, white-painted wall, seen from the front at a slight angle. The frame of the sign is natural light wood. Nothing else is in the frame.",
  },
  {
    slug: "roll-up-banner",
    title: "Roll-up banner",
    description: "A roll-up banner stand in an empty room.",
    category: "signage",
    size: "1024x1536",
    key: "green",
    surface: "banner",
    prompt:
      "A single roll-up banner stand on a plain, light grey floor in an empty room with a plain white wall, seen from the front at a slight angle. The banner is tall and portrait, with a silver base below it and a thin silver rail along its top edge. Nothing else is in the frame.",
  },
  {
    slug: "bus-shelter",
    title: "Bus shelter poster",
    description: "A poster panel in a bus shelter on an empty street.",
    category: "outdoor",
    size: "1536x1024",
    key: "green",
    surface: "poster in the shelter's display panel",
    prompt:
      "A modern glass bus shelter with a large portrait poster display panel at one end, on a clean, empty pavement in front of a plain, light grey building wall, on an overcast day, seen from the front at a slight angle. There are no people, plants, trees, cars or other signs. Nothing else is in the frame.",
  },
  {
    slug: "building-banner",
    title: "Building banner",
    description: "A tall banner on a plain concrete building against the sky.",
    category: "outdoor",
    size: "1024x1536",
    key: "green",
    surface: "banner",
    prompt:
      "A tall vertical fabric banner stretched flat on the plain, light grey concrete facade of a modern building, seen from street level looking slightly up, against a clear, pale blue sky. There are no windows near the banner, no trees, no people and no other signs. Nothing else is in the frame.",
  },
  {
    slug: "box-truck",
    title: "Box truck",
    description: "A white box truck parked on an empty street.",
    category: "outdoor",
    size: "1536x1024",
    key: "green",
    surface: "large flat side panel of the truck's cargo box",
    prompt:
      "A white box truck parked on a clean, empty street in front of a plain, light grey building wall, seen from the side at a slight angle so the large flat side of its cargo box faces the camera. There are no people, plants or other vehicles. Nothing else is in the frame.",
  },
  {
    slug: "hardcover-book-cutout",
    title: "Hardcover book, cutout",
    description: "A hardcover book, cut out on a transparent background.",
    category: "print",
    size: "1024x1536",
    key: "green",
    transparent: true,
    surface: "front cover of the book",
    prompt:
      "A single closed hardcover book standing upright, turned slightly to the left so its front cover faces the camera at a gentle angle and a little of its plain white spine is visible, centred with a margin around it.",
  },
  {
    slug: "magazine-cutout",
    title: "Magazine, cutout",
    description: "A magazine, cut out on a transparent background.",
    category: "print",
    size: "1024x1536",
    key: "green",
    transparent: true,
    surface: "front cover of the magazine",
    prompt:
      "A single closed portrait magazine floating upright and tilted slightly back, seen from the front at a gentle angle, centred with a margin around it. The spine and page edges are white.",
  },
  {
    slug: "business-card-cutout",
    title: "Business card, cutout",
    description: "A business card, cut out on a transparent background.",
    category: "print",
    size: "1536x1024",
    key: "green",
    transparent: true,
    surface: "front of the business card",
    prompt:
      "A single standard business card floating and tilted in gentle perspective, seen from slightly above, centred with a generous margin around it. The card has a little visible thickness with white edges.",
  },
  {
    slug: "record-sleeve-cutout",
    title: "Record sleeve, cutout",
    description: "A square record sleeve, cut out on a transparent background.",
    category: "print",
    size: "1024x1024",
    key: "green",
    transparent: true,
    surface: "front of the record sleeve",
    prompt:
      "A single square vinyl record sleeve standing upright, turned slightly so it is seen at a gentle angle, centred with a margin around it. No record is visible.",
  },
  {
    slug: "greeting-card-cutout",
    title: "Greeting card, cutout",
    description: "A folded greeting card, cut out on a transparent background.",
    category: "stationery",
    size: "1024x1024",
    key: "green",
    transparent: true,
    surface: "front panel of the card",
    prompt:
      "A single folded portrait greeting card standing upright and slightly open, turned so its front panel faces the camera at a gentle angle, centred with a margin around it. The inside edge of the card is white.",
  },
  {
    slug: "product-box-cutout",
    title: "Product box, cutout",
    description: "A retail box, cut out on a transparent background.",
    category: "packaging",
    size: "1024x1024",
    key: "green",
    transparent: true,
    surface: "front face of the box",
    prompt:
      "A single tall rectangular retail product box standing, turned to show its front face and one side at a three-quarter angle, centred with a margin around it. The side and top of the box are plain white.",
  },
  {
    slug: "shopping-bag-cutout",
    title: "Paper shopping bag, cutout",
    description: "A paper shopping bag, cut out on a transparent background.",
    category: "packaging",
    size: "1024x1536",
    key: "green",
    transparent: true,
    surface: "front face of the bag",
    prompt:
      "A single paper shopping bag with twisted paper handles standing upright, seen from the front at a slight angle, centred with a margin around it. The handles, sides and folds of the bag are plain white.",
  },
  {
    slug: "t-shirt-cutout",
    title: "T-shirt, cutout",
    description: "A white T-shirt with a chest print area, cut out on a transparent background.",
    category: "apparel",
    size: "1024x1536",
    key: "green",
    surfaceColor: "#e9e9eb",
    transparent: true,
    surface: "rectangular print area on the front of the T-shirt",
    prompt:
      "A single plain white crew-neck T-shirt laid flat and smooth, seen from directly above, with a large rectangular print area centred on the chest, centred with a margin around it.",
  },
  {
    slug: "tote-bag-cutout",
    title: "Tote bag, cutout",
    description: "A canvas tote bag, cut out on a transparent background.",
    category: "apparel",
    size: "1024x1536",
    key: "green",
    surfaceColor: "#ebe1d4",
    transparent: true,
    surface: "rectangular print area on the front of the tote bag",
    prompt:
      "A single natural off-white canvas tote bag hanging straight with its handles up, seen straight on, with a large rectangular print area in the middle of its front, centred with a margin around it.",
  },
  {
    slug: "roll-up-banner-cutout",
    title: "Roll-up banner, cutout",
    description: "A roll-up banner stand, cut out on a transparent background.",
    category: "signage",
    size: "1024x1536",
    key: "green",
    transparent: true,
    surface: "banner",
    prompt:
      "A single roll-up banner stand seen from the front at a slight angle, centred with a margin around it. The banner is tall and portrait, with a silver base below it and a thin silver rail along its top edge.",
  },
];
