import { CopyProse } from "./Copy";
import { SiteEvents } from "./SiteEvents";
import type { SiteConfig } from "../../lib/site-config";

// The site's own chrome: skip link, header navigation and footer. It ships no
// sign-in, checkout, analytics or ads — the site launches free first, so
// nothing here sells anything and nothing here carries a buy control.
type FooterGroup = { title: string; links: Array<{ label: string; href: string }> };

export function SiteNav({ config }: { config: SiteConfig }) {
  return (
    <>
      <a className="skip-link" href="#main">Skip to content</a>
      <SiteEvents />
      <header className="site-header">
        <div className="container site-header-row">
          <a className="brand" href="/">{config.brandName}</a>
          <nav aria-label="Site">
            <ul className="site-nav-list">
              {(config.nav ?? []).filter((item) => item.href !== "/").map((item) => (
                <li key={item.href}>
                  <a href={item.href}>{item.label}</a>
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
                      <a href={link.href}>{link.label}</a>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        ) : null}
        {config.footerNote ? <CopyProse text={config.footerNote} /> : null}
      </div>
    </footer>
  );
}
