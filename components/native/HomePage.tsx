"use client";

// The home page: the working combiner tool first, then the approved copy's
// sections in order. The tool runs entirely in the browser — images are
// decoded and re-encoded with the canvas API on the visitor's device, no byte
// leaves the page. Free tier: up to 4 images per job, exports capped at a
// 4096 px long edge.
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { PageContent } from "../../lib/content";
import { capabilityById, capabilityRunners } from "../../lib/capabilities";
import type { Route, SiteConfig } from "../../lib/site-config";
import { FaqBlock, PageSectionBlock, Prose, SiteFooter, SiteHeader, SkipLink } from "./SiteChrome";

type Props = { route: Route; content: PageContent; config: SiteConfig };

type Pic = { id: string; file: File; url: string; width: number; height: number };
type Status = { kind: "idle" | "working" | "success" | "error"; text: string };
type LayoutId = "side-by-side" | "vertical" | "grid";

const FREE_MAX_IMAGES = 4;
const EXPORT_MAX_EDGE = 4096;
const LAYOUT_LABEL: Record<LayoutId, string> = {
  "side-by-side": "side-by-side",
  vertical: "vertical",
  grid: "grid",
};

function scaledSize(width: number, height: number, scale: number) {
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

function triggerDownload(url: string, name: string) {
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}

function CombinerTool({ content }: { content: PageContent }) {
  const [pics, setPics] = useState<Pic[]>([]);
  const [layout, setLayout] = useState<LayoutId>("side-by-side");
  const [spacing, setSpacing] = useState(16);
  const [border, setBorder] = useState(0);
  const [background, setBackground] = useState("#ffffff");
  const [dragOver, setDragOver] = useState(false);
  const [status, setStatus] = useState<Status>({
    kind: "idle",
    text: "Your combined picture will appear here.",
  });
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ width: number; height: number; count: number; layout: LayoutId } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const primaryCta = (content.ctas ?? []).find((cta) => cta.primary && cta.action !== "checkout");

  useEffect(() => {
    return () => {
      pics.forEach((pic) => URL.revokeObjectURL(pic.url));
    };
    // Object URLs are revoked on unmount; the list itself is stable here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const addFiles = useCallback((files: FileList | File[]) => {
    const incoming = Array.from(files).filter((file) => file.type.startsWith("image/"));
    if (incoming.length === 0) {
      setStatus({ kind: "error", text: "Those files are not images. Choose JPG, PNG or WebP files." });
      return;
    }
    setPics((current) => {
      const room = FREE_MAX_IMAGES - current.length;
      if (room <= 0) {
        setStatus({ kind: "error", text: `A free job takes up to ${FREE_MAX_IMAGES} images. Remove one to add another.` });
        return current;
      }
      const accepted = incoming.slice(0, room);
      if (incoming.length > room) {
        setStatus({ kind: "error", text: `A free job takes up to ${FREE_MAX_IMAGES} images — the extra files were not added.` });
      } else {
        setStatus({ kind: "idle", text: `${current.length + accepted.length} images ready — press Combine my images.` });
      }
      const added = accepted.map((file) => ({
        id: `${file.name}-${file.size}-${file.lastModified}-${Math.random().toString(36).slice(2, 8)}`,
        file,
        url: URL.createObjectURL(file),
        width: 0,
        height: 0,
      }));
      // Read each image's natural size so thumbnails and the count stay honest
      // before the visitor presses the button.
      for (const pic of added) {
        const image = new Image();
        image.onload = () => {
          setPics((latest) =>
            latest.map((entry) => (entry.id === pic.id ? { ...entry, width: image.naturalWidth, height: image.naturalHeight } : entry)),
          );
        };
        image.src = pic.url;
      }
      return [...current, ...added];
    });
  }, []);

  const removePic = useCallback((id: string) => {
    setPics((current) => {
      const target = current.find((pic) => pic.id === id);
      if (target) URL.revokeObjectURL(target.url);
      return current.filter((pic) => pic.id !== id);
    });
  }, []);

  const combine = useCallback(async () => {
    if (busy) return;
    if (pics.length < 2) {
      setResult(null);
      setStatus({ kind: "error", text: `Add at least 2 images — drop them above, then combine.` });
      return;
    }
    if (pics.length > FREE_MAX_IMAGES) {
      setResult(null);
      setStatus({ kind: "error", text: `A free job takes up to ${FREE_MAX_IMAGES} images — remove some to continue.` });
      return;
    }
    setBusy(true);
    setStatus({ kind: "working", text: `Combining ${pics.length} images in a ${LAYOUT_LABEL[layout]} layout…` });
    try {
      const bitmaps = await Promise.all(pics.map((pic) => createImageBitmap(pic.file)));
      const widths = bitmaps.map((bitmap) => bitmap.width);
      const heights = bitmaps.map((bitmap) => bitmap.height);
      const gap = Math.max(0, spacing);
      const frame = Math.max(0, border);

      let scale = 1;
      let totalWidth = 0;
      let totalHeight = 0;
      const placed: { x: number; y: number; width: number; height: number; bitmap: ImageBitmap }[] = [];

      if (layout === "side-by-side") {
        const rowHeight = Math.min(...heights);
        const eachWidth = bitmaps.map((bitmap, index) => Math.round(bitmap.width * (rowHeight / bitmap.height)));
        totalWidth = eachWidth.reduce((sum, width) => sum + width + frame * 2, 0) + gap * (bitmaps.length - 1);
        totalHeight = rowHeight + frame * 2;
        let cursor = frame;
        bitmaps.forEach((bitmap, index) => {
          placed.push({ x: cursor, y: frame, width: eachWidth[index], height: rowHeight, bitmap });
          cursor += eachWidth[index] + frame * 2 + gap;
        });
      } else if (layout === "vertical") {
        const columnWidth = Math.min(...widths);
        const eachHeight = bitmaps.map((bitmap, index) => Math.round(bitmap.height * (columnWidth / bitmap.width)));
        totalWidth = columnWidth + frame * 2;
        totalHeight = eachHeight.reduce((sum, height) => sum + height + frame * 2, 0) + gap * (bitmaps.length - 1);
        let cursor = frame;
        bitmaps.forEach((bitmap, index) => {
          placed.push({ x: frame, y: cursor, width: columnWidth, height: eachHeight[index], bitmap });
          cursor += eachHeight[index] + frame * 2 + gap;
        });
      } else {
        const columns = Math.ceil(Math.sqrt(bitmaps.length));
        const rows = Math.ceil(bitmaps.length / columns);
        const tileWidth = Math.min(...widths);
        const tileHeight = Math.min(...heights);
        totalWidth = columns * (tileWidth + frame * 2) + gap * (columns - 1);
        totalHeight = rows * (tileHeight + frame * 2) + gap * (rows - 1);
        bitmaps.forEach((bitmap, index) => {
          const column = index % columns;
          const row = Math.floor(index / columns);
          const fit = Math.min(tileWidth / bitmap.width, tileHeight / bitmap.height);
          const size = scaledSize(bitmap.width, bitmap.height, fit);
          placed.push({
            x: column * (tileWidth + frame * 2 + gap) + frame + Math.round((tileWidth - size.width) / 2),
            y: row * (tileHeight + frame * 2 + gap) + frame + Math.round((tileHeight - size.height) / 2),
            width: size.width,
            height: size.height,
            bitmap,
          });
        });
      }

      if (Math.max(totalWidth, totalHeight) > EXPORT_MAX_EDGE) {
        scale = EXPORT_MAX_EDGE / Math.max(totalWidth, totalHeight);
        totalWidth = Math.round(totalWidth * scale);
        totalHeight = Math.round(totalHeight * scale);
      }

      const canvas = canvasRef.current;
      if (!canvas) throw new Error("canvas_unavailable");
      canvas.width = totalWidth;
      canvas.height = totalHeight;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("canvas_unavailable");
      context.fillStyle = background;
      context.fillRect(0, 0, totalWidth, totalHeight);
      if (frame > 0) {
        context.strokeStyle = "#1d1814";
        context.lineWidth = frame * scale;
        for (const tile of placed) {
          context.strokeRect(
            tile.x * scale - (frame * scale) / 2,
            tile.y * scale - (frame * scale) / 2,
            tile.width * scale + frame * scale,
            tile.height * scale + frame * scale,
          );
        }
      }
      for (const tile of placed) {
        context.drawImage(tile.bitmap, tile.x * scale, tile.y * scale, tile.width * scale, tile.height * scale);
      }
      bitmaps.forEach((bitmap) => typeof bitmap.close === "function" && bitmap.close());

      const capNote = scale < 1 ? ` — scaled to the ${EXPORT_MAX_EDGE} px free export cap` : "";
      setStatus({
        kind: "success",
        text: `${bitmaps.length} images combined in a ${LAYOUT_LABEL[layout]} layout — ${totalWidth} × ${totalHeight} px${capNote}.`,
      });
      setResult({ width: totalWidth, height: totalHeight, count: bitmaps.length, layout });
    } catch (error) {
      setResult(null);
      setStatus({
        kind: "error",
        text:
          error instanceof Error && error.message === "canvas_unavailable"
            ? "This browser could not open a canvas to draw on."
            : "One of those files could not be read as an image — try re-saving it as JPG.",
      });
    } finally {
      setBusy(false);
    }
  }, [background, border, busy, layout, pics, spacing]);

  const downloadPng = useCallback(async () => {
    const canvas = canvasRef.current;
    if (!canvas || !result) return;
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!blob) {
      setStatus({ kind: "error", text: "The PNG export failed in this browser." });
      return;
    }
    const contract = capabilityById("png-export");
    if (contract) {
      const file = new File([blob], "combined.png", { type: "image/png" });
      const outcome = await capabilityRunners["png-export"]({ "combined-canvas": file }, { params: contract.params });
      if (outcome.status === "success" && outcome.file) {
        triggerDownload(outcome.file.url, outcome.file.name);
        return;
      }
      setStatus({ kind: "error", text: outcome.message ?? "The PNG export failed." });
      return;
    }
    const url = URL.createObjectURL(blob);
    triggerDownload(url, "combined.png");
    URL.revokeObjectURL(url);
  }, [result]);

  const downloadJpg = useCallback(async () => {
    const canvas = canvasRef.current;
    if (!canvas || !result) return;
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
    if (!blob) {
      setStatus({ kind: "error", text: "The JPG export failed in this browser." });
      return;
    }
    const url = URL.createObjectURL(blob);
    triggerDownload(url, "combined.jpg");
    URL.revokeObjectURL(url);
  }, [result]);

  const downloadPdf = useCallback(async () => {
    const canvas = canvasRef.current;
    if (!canvas || !result) return;
    try {
      const { jsPDF } = await import("jspdf");
      const pdf = new jsPDF({
        unit: "px",
        format: [canvas.width, canvas.height],
        orientation: canvas.width > canvas.height ? "landscape" : "portrait",
      });
      pdf.addImage(canvas.toDataURL("image/jpeg", 0.92), "JPEG", 0, 0, canvas.width, canvas.height);
      pdf.save("combined.pdf");
    } catch {
      setStatus({ kind: "error", text: "The PDF export failed in this browser." });
    }
  }, [result]);

  const statusClass =
    status.kind === "error" ? "status-line is-error" : status.kind === "success" ? "status-line is-success" : "status-line";

  return (
    <div className="tool-card card" data-capability="png-export" data-operation="export">
      <label className={dragOver ? "dropzone is-over" : "dropzone"}>
        <input
          ref={inputRef}
          className="file-input"
          type="file"
          multiple
          accept="image/png,image/jpeg,image/webp"
          data-tool-input="images"
          aria-label="Choose images to combine"
          onChange={(event) => {
            if (event.target.files) addFiles(event.target.files);
            event.target.value = "";
          }}
        />
        <span className="dropzone-title">Drop images here</span>
        <span className="dropzone-sub">or choose files — JPG, PNG or WebP, up to {FREE_MAX_IMAGES} per job</span>
      </label>
      {pics.length > 0 ? (
        <div className="thumb-row">
          {pics.map((pic) => (
            <div key={pic.id} className="thumb">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={pic.url} alt={`Selected: ${pic.file.name}`} />
              <button type="button" className="thumb-remove" onClick={() => removePic(pic.id)} aria-label={`Remove ${pic.file.name}`}>
                Remove
              </button>
            </div>
          ))}
        </div>
      ) : null}
      <div className="tool-field-row">
        <label className="tool-label" htmlFor="combine-layout">
          Layout
        </label>
        <select
          id="combine-layout"
          className="field"
          data-tool-input="layout"
          value={layout}
          onChange={(event) => setLayout(event.target.value as LayoutId)}
        >
          <option value="side-by-side">Side by side</option>
          <option value="vertical">Stacked vertically</option>
          <option value="grid">Even grid</option>
        </select>
      </div>
      <details className="advanced">
        <summary>Fine-tune spacing, borders and background</summary>
        <div className="advanced-body">
          <label htmlFor="combine-spacing">
            Spacing (px)
            <input
              id="combine-spacing"
              className="field field-num"
              type="number"
              min={0}
              max={120}
              value={spacing}
              onChange={(event) => setSpacing(Math.max(0, Math.min(120, Number(event.target.value) || 0)))}
            />
          </label>
          <label htmlFor="combine-border">
            Border (px)
            <input
              id="combine-border"
              className="field field-num"
              type="number"
              min={0}
              max={24}
              value={border}
              onChange={(event) => setBorder(Math.max(0, Math.min(24, Number(event.target.value) || 0)))}
            />
          </label>
          <label htmlFor="combine-background">
            Background
            <input
              id="combine-background"
              className="field field-color"
              type="color"
              value={background}
              onChange={(event) => setBackground(event.target.value)}
            />
          </label>
        </div>
      </details>
      <button
        type="button"
        className="button-primary tool-primary"
        data-tool-action="combine"
        data-tool-primary="true"
        onClick={combine}
        aria-busy={busy}
      >
        {primaryCta?.label ?? "Combine my images"}
      </button>
      <div className="tool-result" data-tool-output>
        <p className={statusClass} aria-live="polite">
          {status.text}
        </p>
        {result ? (
          <div className="result-appear result-body">
            <canvas
              ref={canvasRef}
              className="result-canvas"
              aria-label={`Combined picture: ${result.count} images in a ${LAYOUT_LABEL[result.layout]} layout`}
            />
            <p className="meta-line">
              {result.count} images · {LAYOUT_LABEL[result.layout]} · {result.width} × {result.height} px
            </p>
            <div className="download-row">
              <button
                type="button"
                className="button-secondary"
                data-capability="png-export"
                data-operation="export"
                onClick={downloadPng}
                disabled={!result}
              >
                Download PNG
              </button>
              <button type="button" className="button-secondary" onClick={downloadJpg} disabled={!result}>
                Download JPG
              </button>
              <button type="button" className="button-secondary" onClick={downloadPdf} disabled={!result}>
                Download PDF
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

export default function HomePage({ content, config }: Props) {
  const toolSection = content.sections.find((section) => section.id === "tool");
  const aboutSection = content.sections.find((section) => section.id === "about-the-tool");
  const restSections = content.sections.filter((section) => section.id !== "tool" && section.id !== "about-the-tool");
  const plansCta = (content.ctas ?? []).find((cta) => !cta.primary && cta.action !== "checkout");

  return (
    <>
      <SkipLink />
      <SiteHeader config={config} />
      <main id="main">
        <div className="container">
          <section className="hero-tool" aria-label="Combine images">
            <div className="hero-copy">
              <h1>{content.h1}</h1>
              <p className="lede">{content.heroText}</p>
              {plansCta ? (
                <Link className="quiet hero-quiet-link" href={plansCta.href}>
                  {plansCta.label}
                </Link>
              ) : null}
            </div>
            <CombinerTool content={content} />
          </section>
          {toolSection ? (
            <section id={toolSection.id} className="page-section reading">
              <h2>{toolSection.title}</h2>
              <Prose text={toolSection.body} />
              <ol className="steps">
                {toolSection.steps?.map((step) => (
                  <li key={step.title}>
                    <div>
                      <h3>{step.title}</h3>
                      <Prose text={step.body} />
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          ) : null}
          {aboutSection ? (
            <section id={aboutSection.id} className="page-section reading">
              <h2>{aboutSection.title}</h2>
              <Prose text={aboutSection.body} />
              <div className="item-grid">
                {aboutSection.items?.map((item) => (
                  <div key={item.title} className="item-card">
                    <h3>{item.title}</h3>
                    <Prose text={item.body} />
                  </div>
                ))}
              </div>
            </section>
          ) : null}
          {restSections.map((section) => (
            <PageSectionBlock key={section.id} section={section} />
          ))}
          <FaqBlock faq={content.faq} />
        </div>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
