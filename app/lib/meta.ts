import { SITE_NAME, SITE_URL } from "./site";

interface PageMeta {
  title: string;
  description: string;
  /** The page's path, starting with a slash. */
  path: string;
  /** The picture shown when the page is shared. */
  image: { src: string; width: number; height: number; alt: string };
}

/** The head tags of an indexable page: title, description, canonical link and share preview. */
export function pageMeta({ title, description, path, image }: PageMeta) {
  const url = SITE_URL + path;
  return [
    { title },
    { name: "description", content: description },
    { tagName: "link", rel: "canonical", href: url },
    { property: "og:site_name", content: SITE_NAME },
    { property: "og:type", content: "website" },
    { property: "og:url", content: url },
    { property: "og:title", content: title },
    { property: "og:description", content: description },
    { property: "og:image", content: SITE_URL + image.src },
    { property: "og:image:width", content: String(image.width) },
    { property: "og:image:height", content: String(image.height) },
    { property: "og:image:alt", content: image.alt },
    { name: "twitter:card", content: "summary_large_image" },
  ];
}
