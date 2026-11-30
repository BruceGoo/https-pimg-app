// The terms of use: the approved copy's sections in their approved order —
// use, rights, warranty, liability, ending, law — and the terms FAQ.
import type { PageContent } from "../../lib/content";
import type { Route, SiteConfig } from "../../lib/site-config";
import { CtaLinks, FaqBlock, PageHero, PageSectionBlock, SiteFooter, SiteHeader, SkipLink } from "./SiteChrome";

type Props = { route: Route; content: PageContent; config: SiteConfig };

export default function TermsPage({ content, config }: Props) {
  return (
    <>
      <SkipLink />
      <SiteHeader config={config} />
      <main id="main">
        <div className="container">
          <PageHero content={content}>
            <CtaLinks content={content} />
          </PageHero>
          {content.sections.map((section) => (
            <article key={section.id}>
              <PageSectionBlock section={section} />
            </article>
          ))}
          <FaqBlock faq={content.faq} />
        </div>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
