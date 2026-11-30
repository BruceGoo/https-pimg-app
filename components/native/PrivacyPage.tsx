import { CopyProse } from "./Copy";
import { SiteFooter, SiteNav } from "./SiteChrome";
import type { NativeRouteProps } from "./registry";

type PolicySection = { id?: string; title?: string; body?: string };

// The composed /privacy/ route (routeCompositions["/privacy/"]): the approved
// legal copy, sections in order, as one semantic article. No interactive
// surface, no checkout, nothing to buy.
export function PrivacyPage({ content, config }: NativeRouteProps) {
  const sections = (content.sections ?? []) as PolicySection[];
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
          </article>
        </div>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
