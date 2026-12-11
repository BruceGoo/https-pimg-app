"use client";

import { useEffect, useRef, useState } from "react";
import { formatMessage, formatNumber, uiStringsFor, type UiStrings } from "../../lib/ui-strings";
import { trackFunnelEvent } from "../../lib/funnel-events";
import { withBasePath } from "../../lib/base-path";

// The combiner tool: the working surface of the home route. Everything runs in
// the visitor's browser — no byte of an image is uploaded during the free-first
// launch. The tool surface and its Combine images action carry the site's
// png-export capability contract; the status line exposes the canonical
// idle/processing/success/error states to visitors and automation.
type Layout = "side-by-side" | "vertical" | "grid";
type Phase = "empty" | "selected" | "processing" | "success" | "validation_error" | "runtime_error" | "reset";
type SourceImage = { id: string; name: string; url: string; width: number; height: number };
type CombinedResult = { url: string; width: number; height: number };

const ACCEPTED_MIME_TYPES = ["image/png", "image/jpeg", "image/webp"];
const MAX_IMAGES = 4;

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("image-decode-failed"));
    image.src = url;
  });
}

function saveDataUrl(dataUrl: string, filename: string) {
  const link = document.createElement("a");
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
}

// One paywall moment per page load (the site measures in aggregate privacy
// mode: nothing persists in the browser, so a session is one page load). The
// card's render and its paywall_shown event share this mark, so neither
// happens twice.
const paywallShown = new Set<string>();
const paywallCtaSent = new Set<string>();

export function ImageCombiner({ strings }: { strings?: UiStrings } = {}) {
  const t = strings ?? uiStringsFor("en");
  const [images, setImages] = useState<SourceImage[]>([]);
  const [layout, setLayout] = useState<Layout>("side-by-side");
  const [spacing, setSpacing] = useState(12);
  const [frame, setFrame] = useState(0);
  const [background, setBackground] = useState("#ffffff");
  const [phase, setPhase] = useState<Phase>("empty");
  const [note, setNote] = useState("");
  const [result, setResult] = useState<CombinedResult | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [exporting, setExporting] = useState<"" | "pdf">("");
  const inputRef = useRef<HTMLInputElement>(null);
  const objectUrls = useRef<string[]>([]);
  const batchRef = useRef(0);
  const [limitPaywallOpen, setLimitPaywallOpen] = useState(false);
  const [resultPaywallOpen, setResultPaywallOpen] = useState(false);
  const [results7d, setResults7d] = useState<number | null>(null);
  const toolState = phase === "processing"
    ? "processing"
    : phase === "success"
      ? "success"
      : phase === "validation_error" || phase === "runtime_error"
        ? "error"
        : "idle";

  useEffect(() => {
    const urls = objectUrls;
    return () => {
      urls.current.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  // The funnel's first step (owner ask: 记下「来访」): the tool surface is the
  // home route, so its first mount is the visit.
  useEffect(() => {
    trackFunnelEvent("page_view", { entrance: true }, { dedupKey: "page_view" });
  }, []);

  // Beside the offer: this week's real result count, straight from the
  // events store. Nothing is invented — until the answer arrives the line
  // simply does not render.
  useEffect(() => {
    if (results7d !== null || (!limitPaywallOpen && !resultPaywallOpen)) return;
    fetch(withBasePath("/api/_site/events"))
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { results7d?: number } | null) => {
        if (data && typeof data.results7d === "number") setResults7d(data.results7d);
      })
      .catch(() => {
        // A missed count never blocks the free path.
      });
  }, [limitPaywallOpen, resultPaywallOpen, results7d]);

  function openPaywall(moment: "limit" | "result") {
    if (paywallShown.has(moment)) return;
    paywallShown.add(moment);
    trackFunnelEvent("paywall_shown", { moment, offer_id: "pro" });
    if (moment === "limit") setLimitPaywallOpen(true);
    else setResultPaywallOpen(true);
  }

  function paywallCta(moment: "limit" | "result") {
    if (paywallCtaSent.has(moment)) return;
    paywallCtaSent.add(moment);
    trackFunnelEvent("cta_click", { moment, offer_id: "pro" });
  }

  async function addFiles(list: FileList) {
    const files = Array.from(list);
    const accepted = files.filter((file) => ACCEPTED_MIME_TYPES.includes(file.type));
    if (!accepted.length) {
      setPhase("validation_error");
      setNote("Only JPG, PNG and WebP images can be combined. Re-save the files and try again.");
      return;
    }
    const room = MAX_IMAGES - images.length;
    if (room <= 0) {
      setPhase("validation_error");
      setNote(`A free job takes up to ${MAX_IMAGES} images. Remove one to add another.`);
      openPaywall("limit");
      return;
    }
    const loaded: SourceImage[] = [];
    let failures = 0;
    for (const file of accepted.slice(0, room)) {
      const url = URL.createObjectURL(file);
      objectUrls.current.push(url);
      try {
        const image = await loadImage(url);
        const stamp = batchRef.current++;
        loaded.push({
          id: `${file.name}-${image.naturalWidth}x${image.naturalHeight}-${stamp}`,
          name: file.name,
          url,
          width: image.naturalWidth,
          height: image.naturalHeight,
        });
      } catch {
        URL.revokeObjectURL(url);
        objectUrls.current = objectUrls.current.filter((held) => held !== url);
        failures += 1;
      }
    }
    if (loaded.length) {
      if (!images.length) trackFunnelEvent("tool_start", undefined, { dedupKey: "tool_start" });
      setImages((prev) => [...prev, ...loaded].slice(0, MAX_IMAGES));
      setPhase("selected");
      setNote(failures ? `${failures} file${failures === 1 ? " was" : "s were"} not readable as an image and were skipped.` : "");
    } else {
      setPhase("validation_error");
      setNote("None of those files could be read as an image.");
    }
  }

  function removeImage(id: string) {
    const target = images.find((image) => image.id === id);
    if (target) {
      URL.revokeObjectURL(target.url);
      objectUrls.current = objectUrls.current.filter((held) => held !== target.url);
    }
    const next = images.filter((image) => image.id !== id);
    setImages(next);
    setResult(null);
    setPhase(next.length ? "selected" : "empty");
    setNote("");
  }

  async function combine() {
    if (!images.length) {
      setPhase("validation_error");
      setNote("Add an image to combine — drop it in above, then press Combine.");
      return;
    }
    setPhase("processing");
    setNote("Combining your images…");
    try {
      const decoded = await Promise.all(images.map((source) => loadImage(source.url)));
      const gap = spacing;
      const pad = frame;
      let cols = decoded.length;
      let rows = 1;
      if (layout === "vertical") {
        cols = 1;
        rows = decoded.length;
      } else if (layout === "grid") {
        cols = Math.ceil(Math.sqrt(decoded.length));
        rows = Math.ceil(decoded.length / cols);
      }
      let innerWidth = 0;
      let innerHeight = 0;
      if (layout === "side-by-side") {
        const height = Math.min(...decoded.map((image) => image.naturalHeight));
        innerWidth = decoded.reduce((sum, image) => sum + Math.round(image.naturalWidth * (height / image.naturalHeight)), 0) + gap * (decoded.length - 1);
        innerHeight = height;
      } else if (layout === "vertical") {
        const width = Math.min(...decoded.map((image) => image.naturalWidth));
        innerHeight = decoded.reduce((sum, image) => sum + Math.round(image.naturalHeight * (width / image.naturalWidth)), 0) + gap * (decoded.length - 1);
        innerWidth = width;
      } else {
        const cellWidth = Math.min(...decoded.map((image) => image.naturalWidth));
        const cellHeight = Math.min(...decoded.map((image) => image.naturalHeight));
        innerWidth = cols * cellWidth + gap * (cols - 1);
        innerHeight = rows * cellHeight + gap * (rows - 1);
      }
      const canvas = document.createElement("canvas");
      canvas.width = innerWidth + pad * 2;
      canvas.height = innerHeight + pad * 2;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("canvas-unavailable");
      context.fillStyle = background;
      context.fillRect(0, 0, canvas.width, canvas.height);
      if (layout === "side-by-side") {
        let x = pad;
        decoded.forEach((image) => {
          const width = Math.round(image.naturalWidth * (innerHeight / image.naturalHeight));
          context.drawImage(image, x, pad, width, innerHeight);
          x += width + gap;
        });
      } else if (layout === "vertical") {
        let y = pad;
        decoded.forEach((image) => {
          const height = Math.round(image.naturalHeight * (innerWidth / image.naturalWidth));
          context.drawImage(image, pad, y, innerWidth, height);
          y += height + gap;
        });
      } else {
        const cellWidth = Math.floor((innerWidth - gap * (cols - 1)) / cols);
        const cellHeight = Math.floor((innerHeight - gap * (rows - 1)) / rows);
        decoded.forEach((image, index) => {
          const scale = Math.min(cellWidth / image.naturalWidth, cellHeight / image.naturalHeight);
          const width = Math.round(image.naturalWidth * scale);
          const height = Math.round(image.naturalHeight * scale);
          const x = pad + (index % cols) * (cellWidth + gap) + Math.floor((cellWidth - width) / 2);
          const y = pad + Math.floor(index / cols) * (cellHeight + gap) + Math.floor((cellHeight - height) / 2);
          context.drawImage(image, x, y, width, height);
        });
      }
      const url = canvas.toDataURL("image/png");
      setResult({ url, width: canvas.width, height: canvas.height });
      setPhase("success");
      trackFunnelEvent("result", { layout, images: images.length });
      openPaywall("result");
      const layoutPhrase = layout === "side-by-side" ? "side by side" : layout === "vertical" ? "stacked vertically" : "as a grid";
      setNote(`Combined ${images.length} image${images.length === 1 ? "" : "s"} ${layoutPhrase} — download it below.`);
    } catch {
      setPhase("runtime_error");
      setNote("This job could not finish on this device, usually because the images are too large for its memory. Try fewer or smaller images.");
    }
  }

  function download() {
    if (!result) return;
    saveDataUrl(result.url, "combined-image.png");
  }

  async function downloadJpg() {
    if (!result) return;
    try {
      const image = await loadImage(result.url);
      const canvas = document.createElement("canvas");
      canvas.width = result.width;
      canvas.height = result.height;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("canvas-unavailable");
      ctx.fillStyle = background;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(image, 0, 0);
      saveDataUrl(canvas.toDataURL("image/jpeg", 0.92), "combined-image.jpg");
    } catch {
      setNote("The JPG could not be made on this device — download the PNG instead.");
    }
  }

  async function downloadPdf() {
    if (!result) return;
    setExporting("pdf");
    try {
      const { jsPDF } = await import("jspdf");
      // A PDF page tops out at 14400 units; keep long combined images inside it.
      const scale = Math.min(1, 14000 / Math.max(result.width, result.height));
      const pdf = new jsPDF({
        unit: "px",
        format: [result.width * scale, result.height * scale],
        orientation: result.width >= result.height ? "landscape" : "portrait",
        compress: true,
      });
      pdf.addImage(result.url, "PNG", 0, 0, result.width * scale, result.height * scale);
      pdf.save("combined-image.pdf");
      setNote("PDF saved.");
    } catch {
      setNote("The PDF could not be made on this device — download the PNG instead.");
    } finally {
      setExporting("");
    }
  }

  function reset() {
    objectUrls.current.forEach((url) => URL.revokeObjectURL(url));
    objectUrls.current = [];
    setImages([]);
    setResult(null);
    setPhase("reset");
    setNote("Cleared. Add images to start another job.");
  }

  return (
    <section
      className="card tool-card"
      aria-label="Combine images"
      data-capability="png-export"
      data-operation="file-transform"
      data-tool-state={toolState}
      data-state={toolState}
    >
      <div
        className={`dropzone${dragOver ? " is-over" : ""}`}
        role="button"
        tabIndex={0}
        aria-label="Add images to combine"
        onClick={() => inputRef.current?.click()}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={(event) => {
          event.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragOver(false);
          void addFiles(event.dataTransfer.files);
        }}
      >
        <p><strong>Add your images</strong></p>
        <p>Drag and drop JPG, PNG or WebP files here, or click to choose them. Two images are enough to start; a free job takes up to {MAX_IMAGES}.</p>
      </div>
      {limitPaywallOpen ? <PaywallCard moment="limit" t={t} results7d={results7d} onCta={paywallCta} /> : null}
      <input
        ref={inputRef}
        type="file"
        data-tool-input="images"
        accept={ACCEPTED_MIME_TYPES.join(",")}
        multiple
        hidden
        onChange={(event) => {
          if (event.target.files?.length) void addFiles(event.target.files);
          event.target.value = "";
        }}
      />
      {images.length ? (
        <ul className="tool-thumbs">
          {images.map((image) => (
            <li key={image.id}>
              <img src={image.url} alt={`Selected image ${image.name}`} width={72} height={72} />
              <button type="button" className="button-secondary" onClick={() => removeImage(image.id)} aria-label={`Remove ${image.name}`}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="tool-controls">
        <label>
          Layout
          <select className="field" data-tool-input="layout" value={layout} onChange={(event) => setLayout(event.target.value as Layout)}>
            <option value="side-by-side">Side by side</option>
            <option value="vertical">Stacked vertically</option>
            <option value="grid">Grid</option>
          </select>
        </label>
        <label>
          Spacing
          <input type="range" min={0} max={64} value={spacing} onChange={(event) => setSpacing(Number(event.target.value))} />
        </label>
        <label>
          Border
          <input type="range" min={0} max={64} value={frame} onChange={(event) => setFrame(Number(event.target.value))} />
        </label>
        <label>
          Background
          <input type="color" value={background} onChange={(event) => setBackground(event.target.value)} />
        </label>
      </div>
      <div className="tool-actions">
        <button
          type="button"
          className="button-primary"
          onClick={() => void combine()}
          disabled={phase === "processing"}
          data-jtbd-action="png-export"
          data-tool-primary
        >
          Combine images
        </button>
        <button type="button" className="button-secondary" onClick={reset}>
          Start over
        </button>
      </div>
      <p
        className="status-line"
        role="status"
        aria-live="polite"
        data-tool-output
        data-tool-state={toolState}
        data-state={toolState}
      >
        {note}
      </p>
      {result ? (
        <figure className="figure-frame result-appear">
          <img src={result.url} alt="The combined image, ready to download" width={result.width} height={result.height} />
        </figure>
      ) : null}
      {resultPaywallOpen && result ? <PaywallCard moment="result" t={t} results7d={results7d} onCta={paywallCta} /> : null}
      <div className="tool-actions">
        <button
          type="button"
          className="button-secondary"
          onClick={download}
          disabled={!result}
        >
          Download PNG
        </button>
        <button type="button" className="button-secondary" onClick={() => void downloadJpg()} disabled={!result}>
          Download JPG
        </button>
        <button type="button" className="button-secondary" onClick={() => void downloadPdf()} disabled={!result}>
          {exporting === "pdf" ? "Making PDF…" : "Download PDF"}
        </button>
      </div>
    </section>
  );
}

// The selling moment's card: one offer, the site's own button styles, and
// the refund and real-results lines the owner asked to sit beside the offer.
// It never blocks the free path — the download buttons around it stay live,
// and it shows once per moment per page load.
function PaywallCard({ moment, t, results7d, onCta }: {
  moment: "limit" | "result";
  t: UiStrings;
  results7d: number | null;
  onCta: (moment: "limit" | "result") => void;
}) {
  const bullets = moment === "limit"
    ? [t.paywallBulletBatch, t.paywallBulletExport]
    : [t.paywallBulletBatch, t.paywallBulletExport, t.paywallBulletEverythingFree];
  return (
    <aside
      className="card paywall-card"
      data-shipsite-paywall={moment}
      data-shipsite-moment={moment}
      data-shipsite-offer="pro"
      aria-label={t.paywallCta}
    >
      <h3>{moment === "limit" ? t.paywallLimitTitle : t.paywallResultTitle}</h3>
      <ul className="paywall-bullets">
        {bullets.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <a
        className="button-primary paywall-cta"
        href={withBasePath("/api/pay/checkout?plan=pro")}
        data-shipsite-cta="buy"
        data-shipsite-moment={moment}
        data-shipsite-offer="pro"
        onClick={() => onCta(moment)}
      >
        {t.paywallCta}
      </a>
      <p className="paywall-terms">{t.paywallTerms}</p>
      {moment === "limit" ? <p className="paywall-workaround">{t.paywallLimitWorkaround}</p> : null}
      <p className="paywall-fineprint">{t.paywallRefundCancel}</p>
      {results7d !== null ? (
        <p className="paywall-fineprint">
          {formatMessage(t.paywallResults, { count: formatNumber(results7d, "en") })}
        </p>
      ) : null}
    </aside>
  );
}
