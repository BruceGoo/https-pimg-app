// The site's own chrome and shared building blocks: header, footer, skip
// link, inline markdown renderer, section and table renderers. Every native
// route component composes its page from these, in the order the approved
// copy names. Free-first launch: the chrome carries no sign-in and no
// checkout control — nothing here links into /api/auth or /api/pay.
import Link from "next/link";
import type { ReactNode } from "react";
import type { PageContent, PageSection, PageTable } from "../../lib/content";
import type { SiteConfig } from "../../lib/site-config";

export function SkipLink() {
  return (
    <a className="skip-link" href="#main">
      Skip to main content
    </a>
  );
}

export function SiteHeader({ config }: { config: SiteConfig }) {
  const brand = config.nav[0];
  const links = config.nav.slice(1);
  return (
    <header className="site-header">
      <div className="container header-row">
        <Link className="brand" href={brand?.href ?? "/"}>
          {brand?.label ?? config.brandName}
        </Link>
        <nav aria-label="Site" className="header-nav">
          {links.map((link) => (
            <Link key={link.href} href={link.href}>
              {link.label}
            </Link>
          ))}
          <Link href="/contact/">Contact</Link>
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter({ config }: { config: SiteConfig }) {
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-grid">
          {(config.footerGroups ?? []).map((group) => (
            <div key={group.title}>
              <h3>{group.title}</h3>
              <ul>
                {group.links.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href}>{link.label}</Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        {config.footerNote ? <p className="footer-note">{config.footerNote}</p> : null}
      </div>
    </footer>
  );
}

// Copy bodies carry markdown links and inline code; render exactly those and
// nothing else, so an approved sentence keeps its approved words.
const INLINE_PATTERN = /(\[[^\]]+\]\([^)\s]+\)|`[^`]+`)/g;

export function Inline({ text }: { text: string }) {
  const parts = String(text ?? "").split(INLINE_PATTERN);
  return (
    <>
      {parts.map((part, index) => {
        if (!part) return null;
        const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(part);
        if (link) {
          const [, label, href] = link;
          if (/^https?:\/\//.test(href)) {
            return (
              <a key={index} href={href} target="_blank" rel="noopener noreferrer">
                {label}
              </a>
            );
          }
          return (
            <Link key={index} href={href}>
              {label}
            </Link>
          );
        }
        if (part.length > 2 && part.startsWith("`") && part.endsWith("`")) {
          return <code key={index}>{part.slice(1, -1)}</code>;
        }
        return part;
      })}
    </>
  );
}

export function Prose({ text, className }: { text: string; className?: string }) {
  return (
    <p className={className}>
      <Inline text={text} />
    </p>
  );
}

// A comparison table whose rows carry a leading label cell renders a leading
// header cell so every row has exactly as many columns as the header.
function TableBlock({ table }: { table: PageTable }) {
  const labelFirst = table.rows.every((row) => row.cells.length === table.columns.length + 1);
  const header = labelFirst ? ["Feature", ...table.columns] : table.columns;
  return (
    <div className="table-wrap">
      <table className="data-table">
        {table.caption ? <caption>{table.caption}</caption> : null}
        <thead>
          <tr>
            {header.map((column) => (
              <th key={column} scope="col">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row, rowIndex) => (
            <tr key={rowIndex}>
              {row.cells.map((cell, cellIndex) =>
                labelFirst && cellIndex === 0 ? (
                  <th key={cellIndex} scope="row">
                    {cell}
                  </th>
                ) : (
                  <td key={cellIndex}>{cell}</td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function SectionBody({ section }: { section: PageSection }) {
  return (
    <>
      {section.body ? <Prose text={section.body} /> : null}
      {section.steps ? (
        <ol className="steps">
          {section.steps.map((step) => (
            <li key={step.title}>
              <div>
                <h3>{step.title}</h3>
                <Prose text={step.body} />
              </div>
            </li>
          ))}
        </ol>
      ) : null}
      {section.items ? (
        <div className="item-grid">
          {section.items.map((item) => (
            <div key={item.title} className="item-card">
              <h3>{item.title}</h3>
              <Prose text={item.body} />
            </div>
          ))}
        </div>
      ) : null}
      {section.table ? <TableBlock table={section.table} /> : null}
    </>
  );
}

export function PageSectionBlock({ section }: { section: PageSection }) {
  return (
    <section id={section.id} className="page-section reading">
      <h2>{section.title}</h2>
      <SectionBody section={section} />
    </section>
  );
}

export function FaqBlock({ faq, id = "faq" }: { faq: PageContent["faq"]; id?: string }) {
  if (!faq || faq.length === 0) return null;
  return (
    <section id={id} className="page-section reading">
      <h2>Frequently asked questions</h2>
      <div className="faq-list">
        {faq.map((entry) => (
          <details key={entry.question} className="faq-item">
            <summary>{entry.question}</summary>
            <p className="faq-body">
              <Inline text={entry.answer} />
            </p>
          </details>
        ))}
      </div>
    </section>
  );
}

// The page's own calls to action, rendered as links. A checkout CTA is not
// rendered at all: the site launches free first, so there is nothing to buy.
export function CtaLinks({ content, className }: { content: PageContent; className?: string }) {
  const ctas = (content.ctas ?? []).filter((cta) => cta.action !== "checkout");
  if (ctas.length === 0) return null;
  const [primary, ...rest] = ctas;
  return (
    <div className={className ?? "cta-row"}>
      {primary ? (
        <Link className="button-primary" href={primary.href}>
          {primary.label}
        </Link>
      ) : null}
      {rest.map((cta) => (
        <Link key={cta.href + cta.label} className="button-secondary" href={cta.href}>
          {cta.label}
        </Link>
      ))}
    </div>
  );
}

// One page's hero: h1, the lede, and the page's links — shared by every
// composed route so heading and lede spacing stay identical across pages.
export function PageHero({ content, children }: { content: PageContent; children?: ReactNode }) {
  return (
    <div className="page-hero reading">
      <h1>{content.h1}</h1>
      {content.heroText ? <p className="lede">{content.heroText}</p> : null}
      {children}
    </div>
  );
}
