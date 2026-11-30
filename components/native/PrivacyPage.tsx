// The privacy policy: the approved copy's sections in their approved order —
// images, collected, storage, rights, changes.
import type { PageContent } from "../../lib/content";
import type { Route, SiteConfig } from "../../lib/site-config";
import { CtaLinks, PageHero, PageSectionBlock, SiteFooter, SiteHeader, SkipLink } from "./SiteChrome";

type Props = { route: Route; content: PageContent; config: SiteConfig };

export default function PrivacyPage({ content, config }: Props) {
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
        </div>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
