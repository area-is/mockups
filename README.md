# mockups

A free product mockup service. Pick a template photo (a phone, a laptop, a poster…), drop in your own image, and download the finished mockup as a PNG. Everything is rendered in the browser, so user images are never uploaded.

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

1. **Define it** in [`templates/templates.config.ts`](templates/templates.config.ts): a slug, a title, a scene description, an output size and a key colour.
2. **Generate the photo** with `npm run templates:generate`. This asks the OpenAI Image API (`gpt-image-2.6-sunburst`, `quality: low` by default) for the scene with the mockup surface painted a flat chroma-key colour, and saves it losslessly in `templates/source/` with a JSON record of the prompt and settings. It needs `OPENAI_API_KEY` and skips templates that already have a source photo.
3. **Build the assets** with `npm run templates:build`. For each source photo this:
   - finds the key-coloured surface and its four corners,
   - estimates the surface's true aspect ratio from its perspective,
   - writes `scene.webp` (the photo with the key colour removed), `matte.png` (how strongly the design shows at each pixel, which carries both soft edges and shading), a placeholder design and a gallery thumbnail to `public/templates/<slug>/`,
   - writes the manifest the app reads, `app/data/templates.json`.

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

Use the `magenta` key colour for scenes that naturally contain green, such as plants or trees.

## Layout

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
