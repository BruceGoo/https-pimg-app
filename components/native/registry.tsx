import type { ComponentType } from "react";
import type { Route, SiteConfig } from "../../lib/site-config";
import type { PageContent } from "../../lib/content";
import { HomePage } from "./HomePage";
import { ContactPage } from "./ContactPage";
import { PrivacyPage } from "./PrivacyPage";
import { TermsPage } from "./TermsPage";
import { PricingPage } from "./PricingPage";
import { GuidePage } from "./GuidePage";

// The native authoring agent's route mount point — the one platform file that
// ships empty on purpose.
//
// PageRenderer (pinned platform code) statically imports this registry and,
// while rendering a primary-language route, looks up nativeRoutes by the
// route's engine-normalized path (trailing slash: "/", "/pricing/"). On a hit
// it renders the registered component as the whole page body inside the
// document shell (head metadata and SEO/schema). Everything visible and every
// script on the page (skip link, navigation, footer, the contact form, the
// combiner tool) is the registered component's own.
//
// Authoring contract:
// - Each composed route below renders its own component from
//   components/native/ from routeCompositions and the approved copy in
//   content/, sections in order — no placeholder pages.
// - All copy prose renders through the shared renderer in ./Copy so markdown
//   links never print as bare brackets (js_admission raw_copy_prose).
// - No checkout anywhere: the site launches free first; Pro is "Coming soon"
//   on /pricing/ with nothing to buy.
// - This module must always compile with `nativeRoutes` exported: an empty
//   map would render the deterministic composition for every route, and
//   PageRenderer throws native_route_missing when a required route is absent.

export type NativeRouteProps = {
  route: Route;
  content: PageContent;
  config: SiteConfig;
};

export const nativeRoutes: Record<string, ComponentType<NativeRouteProps>> = {
  "/": HomePage,
  "/contact/": ContactPage,
  "/privacy/": PrivacyPage,
  "/terms/": TermsPage,
  "/pricing/": PricingPage,
  "/about/": GuidePage,
  "/how-to-combine-images/": GuidePage,
  "/image-combiner-to-pdf/": GuidePage,
  "/combine-images-vertically/": GuidePage,
  "/combine-images-side-by-side/": GuidePage,
};
