import { data, Link } from "react-router";

import { MockupEditor } from "~/components/MockupEditor";
import { CATEGORY_LABELS, TemplateCard } from "~/components/TemplateCard";
import { getTemplate, listTemplates } from "~/data/templates.server";
import { SITE_NAME } from "~/lib/site";

import type { Route } from "./+types/template";

export function loader({ params }: Route.LoaderArgs) {
  const template = getTemplate(params.slug);
  if (!template) throw data("Template not found", { status: 404 });
  const others = listTemplates()
    .filter((other) => other.slug !== template.slug)
    .map(({ slug, title, category, thumb }) => ({ slug, title, category, thumb }));
  return { template, others };
}

export function meta({ loaderData }: Route.MetaArgs) {
  if (!loaderData) return [{ title: `Template not found | ${SITE_NAME}` }];
  const { template } = loaderData;
  const title = `${template.title} mockup, free | ${SITE_NAME}`;
  const description = `${template.description} Add your own image and download the mockup as a PNG, free and without signing up.`;
  return [
    { title },
    { name: "description", content: description },
    { property: "og:title", content: title },
    { property: "og:description", content: description },
    { property: "og:type", content: "website" },
  ];
}

export default function Template({ loaderData }: Route.ComponentProps) {
  const { template, others } = loaderData;
  return (
    <main className="mx-auto max-w-6xl px-5 pb-20">
      <nav aria-label="Breadcrumb" className="pt-6 text-sm">
        <Link to="/" className="text-zinc-500 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white">
          Templates
        </Link>
        <span aria-hidden="true" className="px-2 text-zinc-400">
          /
        </span>
        <span>{CATEGORY_LABELS[template.category] ?? template.category}</span>
      </nav>

      <header className="pt-4 pb-8">
        <h1 className="text-3xl font-semibold tracking-tight text-zinc-950 dark:text-white">{template.title} mockup</h1>
        <p className="mt-2">{template.description}</p>
      </header>

      <MockupEditor template={template} />

      <section aria-labelledby="more-heading" className="pt-20">
        <h2 id="more-heading" className="text-xl font-semibold tracking-tight text-zinc-950 dark:text-white">
          More templates
        </h2>
        <div className="mt-6 grid grid-cols-2 items-start gap-5 md:grid-cols-3 lg:grid-cols-5">
          {others.map((other) => (
            <TemplateCard key={other.slug} template={other} compact />
          ))}
        </div>
      </section>
    </main>
  );
}
