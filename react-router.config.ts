import { readFileSync } from "node:fs";

import type { Config } from "@react-router/dev/config";

const manifest = JSON.parse(readFileSync(new URL("./app/data/templates.json", import.meta.url), "utf8")) as {
  templates: { slug: string }[];
};

export default {
  ssr: true,
  // Every page is static, so render them all at build time. They are then
  // served as static assets without invoking the Worker.
  async prerender({ getStaticPaths }) {
    return [...getStaticPaths(), ...manifest.templates.map((template) => `/templates/${template.slug}`)];
  },
} satisfies Config;
