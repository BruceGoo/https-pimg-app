import type { ComponentType } from "react";
import type { Route, SiteConfig } from "../../lib/site-config";
import type { PageContent } from "../../lib/content";
import HomePage from "./HomePage";
import ContactPage from "./ContactPage";
import PricingPage from "./PricingPage";
import PrivacyPage from "./PrivacyPage";
import TermsPage from "./TermsPage";

// The native authoring agent's route mount point — the one platform file that
// ships with the site and is authored by its engineer. Each composed route
// mounts its own component from the approved copy in content/; PageRenderer
// throws native_route_missing for a route this map does not carry. Keys are
// normalized paths (no trailing slash); both spellings are registered so the
// map answers whatever the renderer asks.
export type NativeRouteProps = {
  route: Route;
  content: PageContent;
  config: SiteConfig;
};

export const nativeRoutes: Record<string, ComponentType<NativeRouteProps>> = {
  "/": HomePage,
  "/contact": ContactPage,
  "/contact/": ContactPage,
  "/privacy": PrivacyPage,
  "/privacy/": PrivacyPage,
  "/terms": TermsPage,
  "/terms/": TermsPage,
  "/pricing": PricingPage,
  "/pricing/": PricingPage,
};
