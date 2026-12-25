# mockups

A free product mockup service. Pick a template (a phone, a book cover, a T-shirt, a shop sign…), drop in your own image, and download the finished mockup as a PNG. Everything is rendered in the browser, so user images are never uploaded.

There are two kinds of template: **scenes**, which are photos with plain backgrounds, and **cutouts**, which are devices on a transparent background that stays transparent in the download.

Built with React Router v8 on Cloudflare Workers. Every page is prerendered at build time and served as a static asset.

## Commands

```bash
npm install
```

```bash
npm run dev          # local development server
npm run build        # production build, including prerendered pages
npm run preview      # build, then serve the result in the Workers runtime
npm run deploy       # build, then deploy to Cloudflare
npm run typecheck    # generate types and run TypeScript
npm test             # compositor unit tests
```

Node 22.22 or later is required (React Router 8 needs it, and the scripts and tests are TypeScript run directly by Node).

## How a template is made

1. **Define it** in [`templates/templates.config.ts`](templates/templates.config.ts): a slug, a title, a scene description, an output size and a key colour. Set `transparent: true` for a cutout.
2. **Generate the photo** with `npm run templates:generate`. This asks the OpenAI Image API (`gpt-image-2.6-sunburst`, `quality: low` by default) for the scene with the mockup surface painted a flat chroma-key colour, and saves it losslessly in `templates/source/` with a JSON record of the prompt and settings. Cutouts are requested with `background: "transparent"`. It needs `OPENAI_API_KEY` and skips templates that already have a source photo.
3. **Build the assets** with `npm run templates:build`. For each source photo this:
   - finds the key-coloured surface and its four corners,
   - estimates the surface's true aspect ratio from its perspective,
   - for a cutout, cleans up the alpha channel and crops the image to its subject,
   - writes `scene.webp` (the photo with the key colour removed), `matte.png` (how strongly the design shows at each pixel, which carries both soft edges and shading), a placeholder design and a gallery thumbnail to `public/templates/<slug>/`. The placeholder is a gradient in the greens of the [3D Mockups](https://3d-mockups.area.is) logo with the mockup area's size written on it in JetBrains Mono, drawn as outlines so the result does not depend on the fonts installed,
   - writes the manifest the app reads, `app/data/templates.json`, including the template's size and the size of its mockup area in pixels.

The scene prompts ask for plain backgrounds with nothing else in the frame; keep new ones that way.

Useful options:

```bash
npm run templates:generate -- --only phone-in-hand,framed-poster
```

```bash
npm run templates:generate -- --force --quality high
```

```bash
npm run templates:build -- --debug out/
```

`--debug` writes the detected corners drawn over each source photo, so a new template can be checked by eye. If the corners come out in the wrong order for a surface that is not upright in the photo, set `rotate` on the definition; if the estimated aspect ratio is off, set `aspect`.

Set `surfaceColor` on a definition to the colour of the bare material, such as a T-shirt's fabric. It shows behind transparent designs and beside designs that do not fill the mockup area. Without it, screens are black and everything else is white.

Use the `magenta` key colour for scenes that naturally contain green, such as plants or trees.

## Design

- All text is Inter (self-hosted through `@fontsource-variable/inter`) at one size, 16px, with tightened letter spacing. Hierarchy comes from weight, colour and position, so avoid adding font-size utilities.
- Every block sits on the 12-column `page-grid` utility defined in [`app/app.css`](app/app.css) (4 columns below 1024px). Labels take columns 1–3 and content takes 4–12.
- The template preview, and on large screens the download button, stay in view while the editor's controls scroll.
- No cards, borders or tinted panels. The one exception is the checkerboard behind cutouts, in the gallery and the editor, which shows where they are transparent.

## Site address

`SITE_URL` in [`app/lib/site.ts`](app/lib/site.ts) is the production address. Canonical links, share previews, `robots.txt` and `sitemap.xml` are built from it, so change it when the site moves to its own domain.

## Project layout

| Path | What it holds |
| --- | --- |
| `app/lib/compositor/` | The compositor: plain functions over pixel arrays, with no DOM, canvas or Node APIs. The browser, the build script and (later) the REST API all run this same code. |
| `app/lib/editor/` | The Web Worker that decodes images and runs the compositor, and its client wrapper. |
| `app/components/`, `app/routes/` | The gallery and the editor page. |
| `app/data/templates.json` | Generated template manifest. |
| `templates/` | Template definitions and source photos. |
| `scripts/` | Template generation, chroma keying and asset build. |
| `public/templates/` | Generated template assets. |

## Not here yet

There is no database, authentication or REST API. Templates are a JSON manifest plus static files; when the catalogue grows, the assets can move to R2 and the manifest to D1 without changing the manifest's shape.
