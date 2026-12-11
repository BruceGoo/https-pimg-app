// The site is served either from its origin root (preview, workers.dev) or
// from a subdirectory of the owner's own domain in production. Next's basePath
// is derived at build from NEXT_PUBLIC_SITE_URL's path — the same value this
// helper reads — so every absolute path a page or component writes itself goes
// through withBasePath: next/link is prefixed by Next, but plain <a href>,
// fetch() and manifest links are not.
export function siteBasePath(): string {
  const url = process.env.NEXT_PUBLIC_SITE_URL ?? "";
  try {
    const path = new URL(url).pathname.replace(/\/+$/, "");
    return path === "/" ? "" : path;
  } catch {
    return "";
  }
}

/** "/pricing/" -> "/subdir/pricing/" on the subdirectory build. */
export function withBasePath(path: string): string {
  const base = siteBasePath();
  if (!base || path === base || path.startsWith(base + "/")) return path;
  return base + (path.startsWith("/") ? path : `/${path}`);
}
