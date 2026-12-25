/** Longest edge an SVG is drawn at: more than any template's mockup area. */
const SVG_EDGE = 2048;

/**
 * Turns a chosen file into something the render worker can decode. Workers
 * cannot decode SVG, so SVG files are drawn to a bitmap here first; an SVG
 * inside an `<img>` runs no scripts and loads nothing from the network.
 */
export async function prepareDesign(file: File): Promise<Blob> {
  if (file.type !== "image/svg+xml") return file;
  try {
    return await rasterizeSvg(file);
  } catch {
    throw new Error("That SVG could not be read. Try exporting it as a PNG.");
  }
}

async function rasterizeSvg(file: File): Promise<Blob> {
  const svg = new DOMParser().parseFromString(await file.text(), "image/svg+xml");
  const root = svg.documentElement;
  const hasLength = (name: string) => {
    const value = root.getAttribute(name)?.trim() ?? "";
    return !value.endsWith("%") && Number.parseFloat(value) > 0;
  };
  let source: Blob = file;
  // Without a width and height an SVG has no size of its own; take it from the view box.
  if (!hasLength("width") || !hasLength("height")) {
    const [, , width, height] = (root.getAttribute("viewBox") ?? "").trim().split(/[\s,]+/).map(Number);
    if (width > 0 && height > 0) {
      root.setAttribute("width", String(width));
      root.setAttribute("height", String(height));
      source = new Blob([new XMLSerializer().serializeToString(svg)], { type: "image/svg+xml" });
    }
  }

  const url = URL.createObjectURL(source);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const scale = SVG_EDGE / Math.max(image.naturalWidth, image.naturalHeight);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    canvas.getContext("2d")?.drawImage(image, 0, 0, canvas.width, canvas.height);
    return await new Promise((resolve, reject) =>
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("The canvas is empty."))), "image/png"),
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}
