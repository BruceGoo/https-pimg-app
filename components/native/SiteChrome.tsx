import { CopyProse } from "./Copy";
import { SiteEvents } from "../SiteEvents";
import { KitRouteFix } from "./KitRouteFix";
import { withBasePath } from "../../lib/base-path";
import type { SiteConfig } from "../../lib/site-config";

// The site's own chrome: skip link, header navigation and footer. It ships no
// sign-in, checkout or ads — the site launches free first, so nothing here
// sells anything and nothing here carries a buy control. It does carry the
// measurement kit's page_view (SiteEvents, the platform watcher) so a visit is
// recorded, and KitRouteFix beside it so the kit's /api posts follow the
// subdirectory deploy prefix (see KitRouteFix).
type FooterGroup = { title: string; links: Array<{ label: string; href: string }> };

export function SiteNav({ config }: { config: SiteConfig }) {
  return (
    <>
      {/* First child of every page's chrome: patches fetch()/sendBeacon for
          the subdirectory deploy before the kit posts anything. */}
      <KitRouteFix />
      <a className="skip-link" href={withBasePath("#main")}>Skip to content</a>
      <header className="site-header">
        <div className="container site-header-row">
          <a className="brand" href={withBasePath("/")}>{config.brandName}</a>
          <nav aria-label="Site">
            <ul className="site-nav-list">
              {(config.nav ?? []).filter((item) => item.href !== "/").map((item) => (
                <li key={item.href}>
                  <a href={withBasePath(item.href)}>{item.label}</a>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </header>
    </>
  );
}

export function SiteFooter({ config }: { config: SiteConfig }) {
  const footerGroups = ((config as { footerGroups?: FooterGroup[] }).footerGroups ?? []);
  return (
    <footer className="site-footer">
      <div className="container">
        {footerGroups.length ? (
          <div className="footer-grid">
            {footerGroups.map((group) => (
              <section key={group.title}>
                <h2>{group.title}</h2>
                <ul className="footer-list">
                  {group.links.map((link) => (
                    <li key={link.href}>
                      <a href={withBasePath(link.href)}>{link.label}</a>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        ) : null}
        {config.footerNote ? <CopyProse text={config.footerNote} /> : null}
      </div>
      {/* The measurement kit's watcher: page_view (a recorded visit) on every
          native page. Mounts once per page, after KitRouteFix has run. */}
      <SiteEvents />
    </footer>
  );
}
