import type { TemplateManifest, TemplateRecord } from "~/lib/templates";

import manifest from "./templates.json";

const { templates } = manifest as TemplateManifest;

export function listTemplates(): TemplateRecord[] {
  return templates;
}

export function getTemplate(slug: string): TemplateRecord | undefined {
  return templates.find((template) => template.slug === slug);
}
