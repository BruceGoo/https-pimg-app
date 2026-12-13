import { CopyProse } from "./Copy";
import { SiteFooter, SiteNav } from "./SiteChrome";
import { ImageCombiner } from "./ImageCombiner";
import { withBasePath } from "../../lib/base-path";
import type { NativeRouteProps } from "./registry";

type CopySection = {
  id?: string;
  title?: string;
  body?: string;
  items?: Array<{ title?: string; body?: string }>;
  steps?: Array<{ title?: string; body?: string }>;
};

// The composed home route (routeCompositions["/"]): the hero intro (h1 and
// the lede's first sentence, side by side on desktop) leads so the first
// screen explains the tool above it without pushing it off 1440x900, then the
// working tool itself, then the rest of the lede and the updated note below
// the tool beside the hero figure as an interlude (hidden on mobile per the
// design contract), the tool steps, the about-the-tool prose beside its
// two-column gallery, and the FAQ. Every word comes from the approved copy
// in content/home.json and renders through the shared copy renderer — never a
// bare expression.
export function HomePage({ content, config }: NativeRouteProps) {
  const sections = (content.sections ?? []) as CopySection[];
  // The approved hero lede splits at its first sentence: the sentence that
  // names the job leads beside the h1 above the tool on desktop (the first
  // screen explains the tool without pushing it off 1440x900), and the rest
  // — the limits-and-privacy sentence — joins the updated note below the
  // tool. On mobile the whole lede and note stay above the tool, as before.
  const heroText = content.heroText ?? "";
  const leadEnd = heroText.indexOf(". ");
  const heroLead = leadEnd === -1 ? heroText : heroText.slice(0, leadEnd + 1);
  const heroRest = leadEnd === -1 ? "" : heroText.slice(leadEnd + 1).trim();
  // The approved copy calls this section "tool"; the DOM id stays with the
  // combiner itself (ImageCombiner's section), so the page's closing action
  // (href="#tool") lands on the tool the visitor came for.
  const toolSection = sections.find((section) => section.id === "tool");
  const about = sections.find((section) => section.id === "about-the-tool");
  const faq = content.faq ?? [];
  const homeRoute = config.routes.find((route) => route.path === "/");
  return (
    <>
      <SiteNav config={config} />
      <main id="main">
        <div className="container home-flow">
          <div className="page-intro hero-intro">
            <h1>{content.h1}</h1>
            <CopyProse text={heroLead} className="hero-lead" />
            {heroRest ? <CopyProse text={heroRest} className="hero-rest" /> : null}
            {homeRoute?.lastModified ? (
              <p className="updated-note">Last updated: {homeRoute.lastModified}</p>
            ) : null}
          </div>
          <ImageCombiner />
          {heroRest ? (
            <div className="hero-outro">
              <CopyProse text={heroRest} />
              {homeRoute?.lastModified ? (
                <p className="updated-note">Last updated: {homeRoute.lastModified}</p>
              ) : null}
            </div>
          ) : null}
          <figure className="figure-frame hero-figure">
            <img
              src={withBasePath("/images/prints-on-the-bench.png")}
              alt="Printed photographs laid out edge to edge on a dark table"
              loading="lazy"
              decoding="async"
            />
          </figure>
          {toolSection ? (
            <section id="how-it-works" className="page-intro" aria-labelledby="home-steps">
              <h2 id="home-steps">{toolSection.title}</h2>
              <CopyProse text={toolSection.body ?? ""} />
              <ol className="steps">
                {(toolSection.steps ?? []).map((step, index) => (
                  <li key={index}>
                    <h3>{step.title}</h3>
                    <CopyProse text={step.body ?? ""} />
                  </li>
                ))}
              </ol>
            </section>
          ) : null}
          {about ? (
            <div className="split split-7-5 page-intro">
              <section aria-labelledby="about-the-tool">
                <h2 id="about-the-tool">{about.title}</h2>
                <CopyProse text={about.body ?? ""} />
                <div className="prose-list">
                  {(about.items ?? []).map((item, index) => (
                    <section key={index}>
                      <h3>{item.title}</h3>
                      <CopyProse text={item.body ?? ""} />
                    </section>
                  ))}
                </div>
              </section>
              <div className="gallery">
                <figure className="figure-frame">
                  <img
                    src={withBasePath("/images/sorting-photo-prints.png")}
                    alt="Hands sorting printed photographs on a desk"
                    loading="lazy"
                    decoding="async"
                  />
                </figure>
                <figure className="figure-frame">
                  <img
                    src={withBasePath("/images/photo-prints-stack.png")}
                    alt="A small stack of printed photo prints"
                    loading="lazy"
                    decoding="async"
                  />
                </figure>
                <figure className="figure-frame">
                  <img
                    src={withBasePath("/images/pinned-photo-wall.png")}
                    alt="Photo prints pinned to a wall in a grid"
                    loading="lazy"
                    decoding="async"
                  />
                </figure>
              </div>
            </div>
          ) : null}
          {faq.length ? (
            <section className="page-intro" aria-labelledby="home-faq">
              <h2 id="home-faq">Frequently asked questions</h2>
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
          <section className="page-intro" id="start" aria-labelledby="home-start-title">
            <h2 id="home-start-title">Combine your images now</h2>
            <p>
              Drop two or more pictures into Image Combiner, choose a layout and download the finished
              file — free, and nothing leaves your browser.
            </p>
            <p className="cta-row">
              <a className="button-primary" href="#tool">Combine images</a>
            </p>
          </section>
        </div>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
