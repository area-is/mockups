import { listTemplates } from "~/data/templates.server";
import { SITE_URL } from "~/lib/site";

/** `/sitemap.xml`, prerendered with the pages it lists. */
export function loader() {
  const paths = ["/", ...listTemplates().map((template) => `/templates/${template.slug}`)];
  const urls = paths.map((path) => `  <url><loc>${SITE_URL}${path}</loc></url>`).join("\n");
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`;
  return new Response(xml, { headers: { "Content-Type": "application/xml; charset=utf-8" } });
}
