import { CopyProse } from "./Copy";
import { SiteFooter, SiteNav } from "./SiteChrome";
import { resolveHref } from "../../lib/content";
import { withBasePath } from "../../lib/base-path";
import type { PageSection } from "../../lib/content";
import type { NativeRouteProps } from "./registry";

// Shared interior for the site's guide and use-case pages (/about/,
// /how-to-combine-images/, /image-combiner-to-pdf/, /combine-images-vertically/,
// /combine-images-side-by-side/): sections in copy order (steps, item lists,
// tables), the FAQ, and one short closing block whose action leads back to the
// home tool. Every claim these pages make is backed by the tool on the home
// route: JPG/PNG/WebP in, up to 4 images on the free core, side-by-side /
// stacked / grid layouts, PNG, JPG and PDF exports, nothing uploaded.
function LayoutGuideFigure() {
  const layouts = [
    { name: "Side by side", className: "layout-mini-side", cells: ["Image 1", "Image 2"] },
    { name: "Stacked vertically", className: "layout-mini-stacked", cells: ["Image 1", "Image 2"] },
    { name: "Grid", className: "layout-mini-grid", cells: ["Image 1", "Image 2", "Image 3", "Image 4"] },
  ];

  return (
    <figure className="layout-figure" aria-label="Layout examples">
      <div className="layout-figure-grid">
        {layouts.map((layout) => (
          <div className="layout-demo" key={layout.name}>
            <div
              className={`layout-mini ${layout.className}`}
              role="img"
              aria-label={`${layout.name} layout`}
            >
              {layout.cells.map((label, index) => (
                <span key={index} aria-hidden="true">{label}</span>
              ))}
            </div>
            <span className="layout-demo-label">{layout.name}</span>
          </div>
        ))}
      </div>
    </figure>
  );
}

function StitchGuideFigure() {
  return (
    <figure className="order-figure">
      <div
        className="stitch-diagram"
        role="img"
        aria-label="Diagram of side-by-side combining: photos shot from the front, the side and the back joined left to right into one wide image"
      >
        <div className="stitch-shots" aria-hidden="true">
          <span className="stitch-shot">Front</span>
          <span className="stitch-shot">Side</span>
          <span className="stitch-shot">Back</span>
        </div>
        <span className="stitch-arrow" aria-hidden="true">↓</span>
        <span className="stitch-result" aria-hidden="true">One wide image</span>
      </div>
      <figcaption>Each shot keeps its own height, and the sections join into one straight, continuous image.</figcaption>
    </figure>
  );
}

function OrderGuideFigure() {
  const rows = [
    { badge: "1", cell: "First image you add", pos: "Top of the stack" },
    { badge: "2", cell: "Second image", pos: "Middle" },
    { badge: "3", cell: "Last image you add", pos: "Bottom of the stack" },
  ];
  return (
    <figure className="order-figure">
      <div
        className="order-stack"
        role="img"
        aria-label="Diagram of the stacking order: the first image added sits at the top of the combined picture, the last at the bottom"
      >
        {rows.map((row) => (
          <div className="order-row" key={row.badge}>
            <span className="order-badge" aria-hidden="true">{row.badge}</span>
            <span className="order-cell">{row.cell}</span>
            <span className="order-pos">{row.pos}</span>
          </div>
        ))}
      </div>
      <figcaption>The same first-to-last rule holds whether you combine two, three or four images.</figcaption>
    </figure>
  );
}

function WidthsGuideFigure() {
  return (
    <figure className="layout-figure">
      <div className="layout-figure-grid-2">
        <div className="layout-demo">
          <div
            className="widths-stack"
            role="img"
            aria-label="Three stacked images of the same width, giving a straight edge on both sides"
          >
            <span className="widths-bar widths-bar-a">100%</span>
            <span className="widths-bar widths-bar-b">100%</span>
            <span className="widths-bar widths-bar-c">100%</span>
          </div>
          <span className="layout-demo-label">Matched widths — a straight stack</span>
        </div>
        <div className="layout-demo">
          <div
            className="widths-stack"
            role="img"
            aria-label="Three stacked images of different widths, giving an uneven edge"
          >
            <span className="widths-bar widths-bar-a">100%</span>
            <span className="widths-bar widths-bar-d">64%</span>
            <span className="widths-bar widths-bar-e">82%</span>
          </div>
          <span className="layout-demo-label">Mixed widths — an uneven edge</span>
        </div>
      </div>
      <figcaption>Crop to one width for a straight edge, or add a gap so each image reads on its own.</figcaption>
    </figure>
  );
}

function renderSection(section: PageSection, config: NativeRouteProps["config"]) {
  return (
    <section key={section.id} id={section.id} aria-labelledby={`${section.id}-title`}>
      <h2 id={`${section.id}-title`}>{section.title}</h2>
      <CopyProse text={section.body ?? ""} />
      {section.table ? (
        <table className="format-table">
          {section.table.caption ? <caption>{section.table.caption}</caption> : null}
          <thead>
            <tr>{section.table.columns.map((column) => <th key={column} scope="col">{column}</th>)}</tr>
          </thead>
          <tbody>
            {section.table.rows.map((row, rowIndex) => (
              <tr key={`${section.id}-row-${rowIndex}`}>
                {row.cells.map((cell, cellIndex) => cellIndex === 0
                  ? <th key={`${cell}-${cellIndex}`} scope="row">{cell}</th>
                  : <td key={`${cell}-${cellIndex}`}>{cell}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
      {section.steps?.length ? (
        <ol className="steps">
          {section.steps.map((step, index) => (
            <li className="step-card" key={step.title}>
              <span className="step-number" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
              <h3>{step.title}</h3>
              <CopyProse text={step.body ?? ""} />
            </li>
          ))}
        </ol>
      ) : null}
      {section.items?.length ? (
        <div className="prose-list">
          {section.items.map((item) => (
            <section key={item.title}>
              <h3>{item.title}</h3>
              <CopyProse text={item.body ?? ""} />
            </section>
          ))}
        </div>
      ) : null}
      {section.id === "add-images" ? <OrderGuideFigure /> : null}
      {section.id === "choosing-a-layout" ? <LayoutGuideFigure /> : null}
      {section.id === "photo-stitching-scenes" ? <StitchGuideFigure /> : null}
      {section.id === "image-order" ? <OrderGuideFigure /> : null}
      {section.id === "widths-and-orientation" ? <WidthsGuideFigure /> : null}
      {section.image ? (
        <figure className="figure-frame">
          <img src={section.image.src} alt={section.image.alt} loading="lazy" decoding="async" />
        </figure>
      ) : null}
      {section.ctas?.length ? (
        <p className="cta-row">
          {section.ctas.map((cta) => (
            <a
              key={cta.label}
              className={cta.primary ? "button-primary" : "button-secondary"}
              href={withBasePath(resolveHref(cta.href, config.routes))}
            >
              {cta.label}
            </a>
          ))}
        </p>
      ) : null}
    </section>
  );
}

export function GuidePage({ content, config }: NativeRouteProps) {
  const primaryCtas = (content.ctas ?? []).filter((cta) => cta.primary);
  return (
    <>
      <SiteNav config={config} />
      <main id="main" className="guide-main">
        <div className="container">
          <header className="page-intro">
            <h1>{content.h1}</h1>
            <CopyProse text={content.heroText ?? ""} />
          </header>
          {primaryCtas.length ? (
            <p className="cta-row">
              {primaryCtas.map((cta) => (
                <a key={cta.label} className="button-primary" href={withBasePath(resolveHref(cta.href, config.routes))}>
                  {cta.label}
                </a>
              ))}
            </p>
          ) : null}
          {(content.sections ?? []).map((section) => renderSection(section, config))}
          {content.faq?.length ? (
            <section id="faq" aria-labelledby="faq-title">
              <h2 id="faq-title">Frequently asked questions</h2>
              <div className="faq-list">
                {content.faq.map((item) => (
                  <section key={item.question}>
                    <h3>{item.question}</h3>
                    <CopyProse text={item.answer} />
                  </section>
                ))}
              </div>
            </section>
          ) : null}
          <section className="page-intro" id="start" aria-labelledby="start-title">
            <h2 id="start-title">Combine your images now</h2>
            <p>
              Open Image Combiner, drop in two or more pictures, set the layout and download the finished
              file — free, and never a byte leaves your browser.
            </p>
            <p className="cta-row">
              <a className="button-primary" href={withBasePath("/")}>Open Image Combiner</a>
            </p>
          </section>
        </div>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
