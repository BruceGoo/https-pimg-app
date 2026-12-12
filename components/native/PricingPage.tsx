import { CopyProse } from "./Copy";
import { SiteFooter, SiteNav } from "./SiteChrome";
import type { NativeRouteProps } from "./registry";
import { withBasePath } from "../../lib/base-path";
import { WeeklyResults } from "./WeeklyResults";

type PricingSection = {
  id?: string;
  title?: string;
  body?: string;
  note?: string;
  items?: Array<{ title?: string; body?: string }>;
  table?: {
    caption?: string;
    columns?: string[];
    rows?: Array<{ cells?: string[]; observedAt?: string }>;
  };
};
type CopyCta = { label?: string; href?: string; primary?: boolean; action?: string };

// The composed /pricing/ route (routeCompositions["/pricing/"]). Free-first
// launch: the frozen copy still carries checkout CTAs, but nothing is for
// sale, so they are never rendered — Pro appears as "Coming soon" with no buy
// control and no checkout marker anywhere on the page. Every copy
// section renders in order through the shared copy renderer.
export function PricingPage({ content, config }: NativeRouteProps) {
  const sections = (content.sections ?? []) as PricingSection[];
  const plans = sections.find((section) => section.id === "plans");
  const compare = sections.find((section) => section.id === "compare");
  const trust = sections.find((section) => section.id === "trust");
  // Free-first: only a plain link CTA may render. The Pro entries are declared
  // "coming_soon" (nothing is for sale), never picked here, and never rendered
  // as a buy control anywhere on the page.
  const freeCta = ((content as { ctas?: CopyCta[] }).ctas ?? []).find(
    (cta): cta is CopyCta & { href: string } =>
      (cta.action === undefined || cta.action === "link") && Boolean(cta.href),
  );
  const columns = compare?.table?.columns ?? [];
  const rows = compare?.table?.rows ?? [];
  const faq = content.faq ?? [];
  return (
    <>
      <SiteNav config={config} />
      <main id="main">
        <div className="container">
          <header className="page-intro">
            <h1>{content.h1}</h1>
            <CopyProse text={content.heroText ?? ""} />
            {freeCta ? (
              <p>
                <a className="button-secondary" href={withBasePath(freeCta.href)}>{freeCta.label}</a>
              </p>
            ) : null}
          </header>
          {plans ? (
            <section id={plans.id ?? "plans"} className="page-intro" aria-labelledby="pricing-plans">
              <h2 id="pricing-plans">{plans.title}</h2>
              <CopyProse text={plans.body ?? ""} />
              <div className="plan-grid">
                {(plans.items ?? []).map((item, index) => {
                  const isPro = (item.title ?? "").toLowerCase().includes("pro");
                  return (
                    <div key={index} className="card plan-card">
                      <h3>{item.title}</h3>
                      <CopyProse text={item.body ?? ""} />
                      {isPro ? (
                        <p className="coming-soon">Coming soon</p>
                      ) : freeCta ? (
                        <a className="button-secondary" href={withBasePath(freeCta.href)}>{freeCta.label}</a>
                      ) : null}
                    </div>
                  );
                })}
              </div>
              {/* Refund and cancellation beside the offer, and the real
                  results this week beside it — both from the owner's ask. */}
              {plans.note ? <div className="plan-note"><CopyProse text={plans.note} /></div> : null}
              <WeeklyResults />
            </section>
          ) : null}
          {compare ? (
            <section id={compare.id ?? "compare"} className="page-intro" aria-labelledby="pricing-compare">
              <h2 id="pricing-compare">{compare.title}</h2>
              <CopyProse text={compare.body ?? ""} />
              <div style={{ overflowX: "auto" }}>
                <table className="data-table">
                  {compare.table?.caption ? <caption>{compare.table.caption}</caption> : null}
                  <thead>
                    <tr>
                      <th scope="col">
                        <span className="visually-hidden">Plan</span>
                      </th>
                      {columns.map((column) => (
                        <th key={column} scope="col">{column}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row, index) => {
                      const cells = row.cells ?? [];
                      const values = cells.slice(1);
                      while (values.length < columns.length) {
                        values.push(columns[values.length] === "Pro" ? "Coming soon" : "—");
                      }
                      return (
                        <tr key={index}>
                          <th scope="row">{cells[0]}</th>
                          {values.map((value, cellIndex) => (
                            <td key={cellIndex}>{value}</td>
                          ))}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          ) : null}
          {trust ? (
            <section id={trust.id ?? "trust"} className="page-intro" aria-labelledby="pricing-trust">
              <h2 id="pricing-trust">{trust.title}</h2>
              <div className="split split-7-5">
                <CopyProse text={trust.body ?? ""} />
                <figure className="figure-frame">
                  <img
                    src={withBasePath("/images/photos-and-laptop-desk.png")}
                    alt="Printed photos and an open laptop on a work desk"
                    loading="lazy"
                    decoding="async"
                  />
                </figure>
              </div>
            </section>
          ) : null}
          {faq.length ? (
            <section className="page-intro" aria-labelledby="pricing-faq">
              <h2 id="pricing-faq">Frequently asked questions</h2>
              <div className="faq-list">
                {faq.map((entry, index) => (
                  <section key={index}>
                    <h3>{entry.question}</h3>
                    <CopyProse text={entry.answer} />
                  </section>
                ))}
              </div>
            </section>
          ) : null}
        </div>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
