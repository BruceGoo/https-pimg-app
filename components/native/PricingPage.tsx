// The pricing page: the approved copy's plan cards, comparison table, trust
// note and FAQ. The site launches free first — Pro is shown with a "Coming
// soon" flag and carries no buy control, no checkout CTA and no /api/pay link.
import Link from "next/link";
import type { PageContent, PageSection } from "../../lib/content";
import type { Route, SiteConfig } from "../../lib/site-config";
import { CtaLinks, FaqBlock, PageHero, PageSectionBlock, Prose, SiteFooter, SiteHeader, SkipLink } from "./SiteChrome";

type Props = { route: Route; content: PageContent; config: SiteConfig };

const PRO_MARKERS = /\bpro\b/i;

function PlanCard({ item }: { item: { title: string; body: string } }) {
  const isPro = PRO_MARKERS.test(item.title) && !/\$0\b/.test(item.title);
  return (
    <div className={isPro ? "plan-card is-featured" : "plan-card"}>
      <h3>{item.title}</h3>
      <Prose text={item.body} />
      {isPro ? (
        <>
          <span className="plan-flag">Coming soon</span>
          <p className="plan-note">Pro is not purchasable yet — today every core job is free, no account needed.</p>
        </>
      ) : (
        <Link className="button-primary plan-cta" href="/">
          Combine images free
        </Link>
      )}
    </div>
  );
}

function PlansSection({ section }: { section: PageSection }) {
  return (
    <section id={section.id} className="page-section reading">
      <h2>{section.title}</h2>
      <Prose text={section.body} />
      <div className="plan-grid">
        {section.items?.map((item) => (
          <PlanCard key={item.title} item={item} />
        ))}
      </div>
    </section>
  );
}

function SectionWithTable({ section }: { section: PageSection }) {
  if (section.table) {
    return <PageSectionBlock section={section} />;
  }
  return (
    <section id={section.id} className="page-section reading">
      <h2>{section.title}</h2>
      <Prose text={section.body} />
    </section>
  );
}

export default function PricingPage({ content, config }: Props) {
  const planSection = content.sections.find((section) => section.id === "plans");
  const otherSections = content.sections.filter((section) => section.id !== "plans");

  return (
    <>
      <SkipLink />
      <SiteHeader config={config} />
      <main id="main">
        <div className="container">
          <PageHero content={content}>
            <CtaLinks content={content} />
          </PageHero>
          {planSection ? <PlansSection section={planSection} /> : null}
          {otherSections.map((section) => (
            <SectionWithTable key={section.id} section={section} />
          ))}
          <FaqBlock faq={content.faq} />
        </div>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
