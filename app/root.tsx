import interLatin from "@fontsource-variable/inter/files/inter-latin-wght-normal.woff2?url";
import { isRouteErrorResponse, Link, Links, Meta, Outlet, Scripts, ScrollRestoration } from "react-router";

import type { Route } from "./+types/root";
import "./app.css";
import { SITE_NAME } from "./lib/site";

export const links: Route.LinksFunction = () => [
  // The font every page needs, fetched before the stylesheet asks for it.
  { rel: "preload", href: interLatin, as: "font", type: "font/woff2", crossOrigin: "anonymous" },
];

const linkStyle = "underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink";

export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <Meta />
        <Links />
      </head>
      <body className="flex min-h-dvh flex-col bg-paper font-sans text-ink antialiased">
        <header className="page-grid py-6">
          <Link to="/" className={`col-span-2 justify-self-start font-medium lg:col-span-3 ${linkStyle}`}>
            {SITE_NAME}
          </Link>
          <nav aria-label="Main" className="col-span-2 lg:col-span-6">
            <Link to="/" className={linkStyle}>
              Templates
            </Link>
          </nav>
          <p className="col-span-3 hidden text-muted lg:block">Free. No sign-up.</p>
        </header>
        <div className="flex-1">{children}</div>
        <footer className="page-grid py-10 text-muted">
          <p className="col-span-4 lg:col-span-3">{SITE_NAME}</p>
          <p className="col-span-4 lg:col-span-6">
            Mockups are rendered in your browser. Your images are never uploaded.
          </p>
        </footer>
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export default function App() {
  return <Outlet />;
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  let heading = "Something went wrong";
  let details = "An unexpected error occurred. Reload the page to try again.";
  let stack: string | undefined;

  if (isRouteErrorResponse(error)) {
    if (error.status === 404) {
      heading = "Page not found";
      details = "There is nothing at this address.";
    } else {
      details = error.statusText || details;
    }
  } else if (import.meta.env.DEV && error instanceof Error) {
    details = error.message;
    stack = error.stack;
  }

  return (
    <main className="page-grid py-16">
      {/* The pages' own titles are not rendered when an error takes their place. */}
      <title>{`${heading} | ${SITE_NAME}`}</title>
      <div className="col-span-4 lg:col-span-6 lg:col-start-4">
        <h1 className="font-medium">{heading}</h1>
        <p>{details}</p>
        <p className="mt-6">
          <Link to="/" className="underline underline-offset-4">
            Browse templates
          </Link>
        </p>
        {stack && (
          <pre className="mt-8 w-full overflow-x-auto text-muted">
            <code>{stack}</code>
          </pre>
        )}
      </div>
    </main>
  );
}
