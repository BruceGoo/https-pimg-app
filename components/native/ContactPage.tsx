import { CopyProse } from "./Copy";
import { SiteFooter, SiteNav } from "./SiteChrome";
import { ContactForm } from "./ContactForm";
import type { NativeRouteProps } from "./registry";

type CopySection = {
  id?: string;
  title?: string;
  body?: string;
  items?: Array<{ title?: string; body?: string }>;
};

// The composed /contact/ route (routeCompositions["/contact/"]): the form
// beside the what-to-write prose, then the limits prose. Copy renders through
// the shared renderer; the form carries the site's contact entry-point
// markers and no checkout of any kind.
export function ContactPage({ content, config }: NativeRouteProps) {
  const sections = (content.sections ?? []) as CopySection[];
  const whatToWrite = sections.find((section) => section.id === "what-to-write");
  const limits = sections.find((section) => section.id === "limits");
  return (
    <>
      <SiteNav config={config} />
      <main id="main">
        <div className="container">
          <header className="page-intro">
            <h1>{content.h1}</h1>
            <CopyProse text={content.heroText ?? ""} />
          </header>
          <div className="split">
            <ContactForm />
            {whatToWrite ? (
              <section aria-labelledby="what-to-write">
                <h2 id="what-to-write">{whatToWrite.title}</h2>
                <CopyProse text={whatToWrite.body ?? ""} />
                <div className="prose-list">
                  {(whatToWrite.items ?? []).map((item, index) => (
                    <section key={index}>
                      <h3>{item.title}</h3>
                      <CopyProse text={item.body ?? ""} />
                    </section>
                  ))}
                </div>
                <figure className="figure-frame">
                  <img
                    src="/images/writing-note-desk.png"
                    alt="A hand writing a note at a desk"
                    loading="lazy"
                    decoding="async"
                  />
                </figure>
              </section>
            ) : null}
          </div>
          {limits ? (
            <section id={limits.id ?? "limits"} className="page-intro" aria-labelledby="contact-limits">
              <h2 id="contact-limits">{limits.title}</h2>
              <CopyProse text={limits.body ?? ""} />
            </section>
          ) : null}
        </div>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
