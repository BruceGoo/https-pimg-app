// The site deploys under a subdirectory of the owner's domain when
// NEXT_PUBLIC_SITE_URL carries one (the owner asked for a deploy under
// /image-combiner/ on their own domain). At build time that URL is in the
// environment, so the base path falls out of it: a production build with a
// URL that carries /image-combiner gives BASE_PATH="/image-combiner"; a
// preview build (no path in the URL) gives "". Everything that emits a plain
// href, a fetch URL or the manifest path goes through withBasePath, and
// worker.mjs strips the same prefix off requests before it serves assets or
// routes /api (keep the two in step).
function basePathFromSiteUrl(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (!configured) return "";
  try {
    const path = new URL(configured).pathname.replace(/\/+$/, "");
    return path.startsWith("/") ? path : "";
  } catch {
    return "";
  }
}

export const BASE_PATH = basePathFromSiteUrl();

// Prefix a site-relative path with the base path. Absolute URLs, hash links,
// protocol-relative links and "mailto:"/"tel:" pass through untouched; a path
// that already carries the prefix is not prefixed twice.
export function withBasePath(path: string): string {
  if (!BASE_PATH) return path;
  if (!path.startsWith("/")) return path;
  if (path === BASE_PATH || path.startsWith(`${BASE_PATH}/`)) return path;
  return `${BASE_PATH}${path}`;
}

// The inverse, for code that reads a URL back (the Worker, tests).
export function stripBasePath(path: string): string {
  if (!BASE_PATH) return path;
  if (path === BASE_PATH) return "/";
  if (path.startsWith(`${BASE_PATH}/`)) return path.slice(BASE_PATH.length);
  return path;
}
