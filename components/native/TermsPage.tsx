import { CopyProse } from "./Copy";
import { SiteFooter, SiteNav } from "./SiteChrome";
import type { NativeRouteProps } from "./registry";

type PolicySection = { id?: string; title?: string; body?: string };

// The composed /terms/ route (routeCompositions["/terms/"]): the approved
// legal copy, sections in order, as one semantic article, plus the copy's own
// FAQ. No interactive surface, no checkout, nothing to buy.
export function TermsPage({ content, config }: NativeRouteProps) {
  const sections = (content.sections ?? []) as PolicySection[];
  const faq = content.faq ?? [];
  return (
    <>
      <SiteNav config={config} />
      <main id="main">
        <div className="container">
          <article className="reading">
            <header className="page-intro">
              <h1>{content.h1}</h1>
              <CopyProse text={content.heroText ?? ""} />
            </header>
            {sections.map((section, index) => (
              <section key={section.id ?? index} id={section.id} className="page-intro">
                <h2>{section.title}</h2>
                <CopyProse text={section.body ?? ""} />
              </section>
            ))}
            {faq.length ? (
              <section className="page-intro" aria-labelledby="terms-faq">
                <h2 id="terms-faq">Frequently asked questions</h2>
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
          </article>
        </div>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
