import { isRouteErrorResponse, Link, Links, Meta, Outlet, Scripts, ScrollRestoration } from "react-router";

import type { Route } from "./+types/root";
import "./app.css";
import { SITE_NAME } from "./lib/site";

export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <Meta />
        <Links />
      </head>
      <body className="flex min-h-dvh flex-col bg-zinc-50 font-sans text-zinc-700 antialiased dark:bg-zinc-950 dark:text-zinc-300">
        <header className="border-b border-zinc-950/10 dark:border-white/10">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
            <Link to="/" className="text-lg font-semibold tracking-tight text-zinc-950 dark:text-white">
              {SITE_NAME}
            </Link>
            <nav aria-label="Main">
              <Link to="/" className="text-sm font-medium text-zinc-600 hover:text-zinc-950 dark:text-zinc-300 dark:hover:text-white">
                Templates
              </Link>
            </nav>
          </div>
        </header>
        <div className="flex-1">{children}</div>
        <footer className="border-t border-zinc-950/10 dark:border-white/10">
          <p className="mx-auto max-w-6xl px-5 py-6 text-sm text-zinc-500 dark:text-zinc-400">
            Free to use. Mockups are rendered in your browser, so your images are never uploaded.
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
    <main className="mx-auto max-w-6xl px-5 py-16">
      <h1 className="text-3xl font-semibold tracking-tight text-zinc-950 dark:text-white">{heading}</h1>
      <p className="mt-3">{details}</p>
      <p className="mt-6">
        <Link to="/" className="font-medium text-indigo-600 hover:underline dark:text-indigo-400">
          Browse templates
        </Link>
      </p>
      {stack && (
        <pre className="mt-8 w-full overflow-x-auto rounded-lg bg-zinc-950/5 p-4 text-sm dark:bg-white/5">
          <code>{stack}</code>
        </pre>
      )}
    </main>
  );
}
