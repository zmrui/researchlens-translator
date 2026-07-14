import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { buildTextBlocks } from "../pdf-layout.mjs";
import { detectVisualRegions } from "../pdf-visual-regions.mjs";

const require = createRequire(import.meta.url);
const { DOMMatrix, ImageData, Path2D } = require("@napi-rs/canvas");
Object.assign(globalThis, { DOMMatrix, ImageData, Path2D });

const [pdfPath, requestedPage = "1"] = process.argv.slice(2);
if (!pdfPath) {
  console.error("Usage: node scripts/diagnose-pdf-page.mjs <pdf-path> [page-number]");
  process.exitCode = 1;
} else {
  const pdfjs = await import("../vendor/pdf.min.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("../vendor/pdf.worker.min.mjs", import.meta.url).href;
  const document = await pdfjs.getDocument({
    data: new Uint8Array(readFileSync(pdfPath)),
    cMapUrl: new URL("../vendor/cmaps/", import.meta.url).href,
    cMapPacked: true,
    standardFontDataUrl: new URL("../vendor/standard_fonts/", import.meta.url).href
  }).promise;
  const pageNumber = Math.max(1, Math.min(document.numPages, Number(requestedPage) || 1));
  const page = await document.getPage(pageNumber);
  const base = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale: Math.min(1.55, 980 / base.width) });
  const content = await page.getTextContent();
  const blocks = buildTextBlocks(content.items, viewport);
  const bodySizes = blocks.filter(block => block.role === "body").map(block => block.fontSize).sort((a, b) => a - b);
  const bodySize = bodySizes.length ? bodySizes[Math.floor(bodySizes.length / 2)] : 10;
  const regions = detectVisualRegions(blocks, viewport, bodySize);
  const compactBlock = block => ({
    role: block.role,
    x: Number(block.x.toFixed(1)),
    y: Number(block.y.toFixed(1)),
    width: Number(block.width.toFixed(1)),
    height: Number(block.height.toFixed(1)),
    bottom: Number(block.bottom.toFixed(1)),
    fontSize: Number(block.fontSize.toFixed(2)),
    lineHeight: Number(block.lineHeight.toFixed(2)),
    headingLevel: block.headingLevel || 0,
    lines: block.lines.map(line => ({
      y: Number(line.y.toFixed(1)),
      bottom: Number(line.bottom.toFixed(1)),
      fontSize: Number(line.fontSize.toFixed(2)),
      text: line.text
    })),
    text: block.text
  });
  console.log(JSON.stringify({
    page: pageNumber,
    pageCount: document.numPages,
    viewport: { width: viewport.width, height: viewport.height },
    bodySize,
    regions: regions.map(region => ({
      kind: region.kind,
      x: Number(region.x.toFixed(1)),
      y: Number(region.y.toFixed(1)),
      width: Number(region.width.toFixed(1)),
      height: Number(region.height.toFixed(1)),
      caption: region.caption.text
    })),
    blocks: blocks.map(compactBlock)
  }, null, 2));
}
