import { buildTextBlocks, isFigureCaptionText, isTableCaptionText } from "./pdf-layout.mjs";

// PDF.js extracts text even from clipped portions of a reused chart. The outer
// form bounds describe what was actually painted, including a separate legend.
function chartForms(operators, viewport, { OPS, Util }) {
  const forms = [], stack = [], pageFonts = new Set();
  let matrix = viewport.transform, depth = 0, current;
  for (let i = 0; i < operators.fnArray.length; i++) {
    const op = operators.fnArray[i], args = operators.argsArray[i];
    if (op === OPS.setFont) {
      (depth ? current?.fonts : pageFonts)?.add(args[0]);
    } else if (op === OPS.paintFormXObjectEnd) {
      depth--;
    } else if (op === OPS.paintFormXObjectBegin) {
      if (depth++ > 0) continue;
      current = null;
      const [local, box] = args;
      if (!box) continue;
      const bounds = [Infinity, Infinity, -Infinity, -Infinity];
      Util.axialAlignedBoundingBox(box, local ? Util.transform(matrix, local) : matrix, bounds);
      const [x, y, right, bottom] = bounds;
      if (x < 0 || y < 0 || right > viewport.width || bottom > viewport.height) continue;
      current = { x, y, right, bottom, width: right - x, height: bottom - y, fonts: new Set() };
      forms.push(current);
    } else if (!depth) {
      if (op === OPS.save) stack.push(matrix);
      if (op === OPS.restore && stack.length) matrix = stack.pop();
      if (op === OPS.transform) matrix = Util.transform(matrix, args);
    }
  }
  for (const form of forms) for (const font of pageFonts) form.fonts.delete(font);
  return forms;
}

export async function buildPageBlocks(page, viewport, pdfjs) {
  const { items } = await page.getTextContent();
  const labels = items.filter(item => isFigureCaptionText(item.str) && !isTableCaptionText(item.str));
  if (!labels.length) return buildTextBlocks(items, viewport);
  const operators = await page.getOperatorList().catch(() => null);
  if (!operators) return buildTextBlocks(items, viewport);
  const forms = chartForms(operators, viewport, pdfjs);
  const sideCaptions = [];
  for (const label of labels) {
    const [, , a, b, x, baseline] = pdfjs.Util.transform(viewport.transform, label.transform);
    const size = Math.hypot(a, b);
    const chart = forms.find(form => form.width >= viewport.width * .12 && form.height >= size * 4
      && x >= form.right - 1 && x - form.right < size * 2
      && baseline > form.y && baseline < form.bottom);
    if (!chart) continue;
    const parts = [chart, ...forms.filter(form => form.x >= chart.right && form.x - x < size * 5
      && form.y >= chart.y - size && form.bottom <= baseline - size && form.width >= size * 3)];
    const right = Math.max(...parts.map(part => part.right));
    const y = Math.min(...parts.map(part => part.y));
    const region = { x: chart.x, y, width: right - chart.x, height: chart.bottom - y, parts };
    sideCaptions.push({ x, baseline, region });
  }
  if (!sideCaptions.length) return buildTextBlocks(items, viewport);
  // A second chart may reuse the same fonts. Only suppress labels near the
  // matched drawing, and retain all text if the caption cannot be recovered.
  const visibleItems = items.filter(item => !sideCaptions.some(({ region }) => {
    if (!region.parts.some(part => part.fonts.has(item.fontName))) return false;
    const [, , , , x, y] = pdfjs.Util.transform(viewport.transform, item.transform);
    return x >= region.x - 1 && x <= region.x + region.width + 1
      && y >= region.y - 1 && y <= region.y + region.height + 1;
  }));
  const blocks = buildTextBlocks(visibleItems, viewport);
  for (const { x, baseline, region } of sideCaptions) {
    const caption = blocks.find(block => block.role === "figure-caption"
      && Math.abs(block.x - x) < 2 && Math.abs(block.lines[0].baseline - baseline) < 2);
    if (!caption) return buildTextBlocks(items, viewport);
    caption.sideFigure = region;
  }
  return blocks;
}

function horizontalOverlap(left, right, block) {
  return Math.max(0, Math.min(right, block.right) - Math.max(left, block.x));
}

function verticalOverlap(top, bottom, block) {
  return Math.max(0, Math.min(bottom, block.bottom) - Math.max(top, block.y));
}

function looksLikeNarrativeBlock(block) {
  const text = String(block?.text || "");
  // A vertical stack of short table cells can have as many words as a paragraph.
  if (block.lines?.length >= 3 && text.length / block.lines.length < 20) return false;
  const letters = (text.match(/[A-Za-z]/g) || []).length;
  const digits = (text.match(/\d/g) || []).length;
  const words = (text.match(/[A-Za-z]{2,}/g) || []).length;
  return text.length >= 72 && words >= 9 && letters >= Math.max(24, digits * 1.8);
}

function isPeripheralBlock(block) {
  return ["metadata", "caption", "artifact"].includes(block?.role);
}

function columnBounds(caption, blocks, viewport, top, bottom) {
  const middle = viewport.width / 2;
  const leftColumn = caption.right <= middle;
  if (!leftColumn && caption.x < middle) return [0, viewport.width];
  const occupied = blocks.some(block => block !== caption
    && (leftColumn ? block.x >= middle : block.right <= middle)
    && block.y < bottom && block.bottom > top
    && (block.role === "figure-caption" || (block.role === "body" && looksLikeNarrativeBlock(block))));
  if (!occupied) return [0, viewport.width];
  return leftColumn ? [0, middle] : [middle, viewport.width];
}

function markRegionContent(blocks, region) {
  for (const block of blocks) {
    if (block === region.caption || block.role === "figure-caption") continue;
    const centerX = (block.x + block.right) / 2;
    const centerY = (block.y + block.bottom) / 2;
    const centerInside = centerX >= region.x && centerX <= region.x + region.width
      && centerY >= region.y && centerY <= region.y + region.height;
    const overlapX = horizontalOverlap(region.x, region.x + region.width, block);
    const overlapY = verticalOverlap(region.y, region.y + region.height, block);
    const substantialIntersection = overlapX >= Math.min(region.width, block.width) * .42
      && overlapY >= Math.min(region.height, block.height) * .42
      && overlapX * overlapY >= Math.max(1, block.width * block.height) * .24;
    if (centerInside || substantialIntersection) {
      block.role = "figure-content";
    }
  }
}

export function availableOverlayHeight(block, blocks, regions = []) {
  const original = Math.max(block.height + Math.max(3, block.lineHeight * .2), block.lineHeight * 1.05);
  let nextBoundary = Infinity;
  for (const other of blocks) {
    if (other === block || other.y <= block.y) continue;
    const overlap = horizontalOverlap(block.x, block.right, other);
    if (overlap < Math.min(block.width, other.width) * .25) continue;
    // Consecutive overlays start one pixel above their source boxes. Meet
    // the next overlay exactly so descenders do not show through a gap.
    let gap = other.role === "figure-content" || other.role === "artifact" ? 2 : 0;
    // Keep the original pause before a heading instead of stretching the
    // previous paragraph's line spacing into it.
    if (block.role === "body" && other.role === "heading") {
      gap = Math.max(0, Math.min(block.lineHeight * .5, other.y - block.bottom - 4));
    }
    nextBoundary = Math.min(nextBoundary, other.y - gap);
  }
  for (const region of regions) {
    if (region.y <= block.y + 2) continue;
    const overlap = horizontalOverlap(region.x, region.x + region.width, block);
    if (overlap < Math.min(region.width, block.width) * .2) continue;
    nextBoundary = Math.min(nextBoundary, region.y - 2);
  }
  if (!Number.isFinite(nextBoundary)) return original;
  return Math.max(5, Math.min(nextBoundary - block.y, Math.max(original, block.height * 3.2)));
}

function detectTableRegion(caption, blocks, viewport, bodySize) {
  const padding = bodySize * 1.05;
  let left = Math.max(viewport.width * .035, caption.x - padding);
  let right = Math.min(viewport.width * .965, caption.right + padding);
  const below = blocks.filter(block => block !== caption && block.role !== "figure-caption" && block.y >= caption.bottom - bodySize * .2);
  const overlapsColumn = block => horizontalOverlap(left, right, block) >= Math.min(right - left, block.width) * .2;
  const nextNarrative = below.filter(block => overlapsColumn(block)
    && (block.lines?.[0]?.sectionLevel || (block.role === "body" && looksLikeNarrativeBlock(block))))
    .sort((a, b) => a.y - b.y)[0];
  const pageBottom = viewport.height * .95;
  let lowerLimit = Math.min(pageBottom, nextNarrative ? nextNarrative.y - bodySize * .55 : pageBottom);
  const [minX, maxX] = columnBounds(caption, blocks, viewport, caption.y, lowerLimit + bodySize);
  const tableBlocks = below.filter(block => block.y < lowerLimit && block.x < maxX && block.right > minX
    && !isPeripheralBlock(block) && !looksLikeNarrativeBlock(block));
  if (tableBlocks.length) {
    left = Math.max(viewport.width * .025, Math.min(left, ...tableBlocks.map(block => block.x - padding * .45)));
    right = Math.min(viewport.width * .975, Math.max(right, ...tableBlocks.map(block => block.right + padding * .45)));
  }
  const top = Math.max(caption.bottom + bodySize * .15, caption.y + bodySize);
  const tableSpan = tableBlocks.length
    ? Math.max(...tableBlocks.map(block => block.right)) - Math.min(...tableBlocks.map(block => block.x))
    : 0;
  const likelyFullWidth = tableSpan >= viewport.width * .58
    || (maxX - minX === viewport.width && (caption.width >= viewport.width * .4 || caption.text.length >= 48));
  if (likelyFullWidth) {
    left = Math.min(left, viewport.width * .025);
    right = Math.max(right, viewport.width * .975);
  }
  if (!nextNarrative && tableBlocks.length >= 3) {
    const contentBottom = Math.max(...tableBlocks.map(block => block.bottom));
    if (contentBottom < pageBottom - bodySize * 3) {
      lowerLimit = Math.min(pageBottom, contentBottom + padding * 1.4);
    }
  }
  // Numeric-only PDF table rows are often omitted from the text block list. Cropping
  // through the next narrative block preserves the complete rendered table.
  const bottom = lowerLimit;
  left = Math.max(minX, left);
  right = Math.min(maxX, right);
  const region = { kind: "table", x: left, y: top, width: right - left, height: bottom - top, caption, dataUrl: "" };
  return region.width >= viewport.width * .18 && region.height >= bodySize * 2.2 ? region : null;
}

function detectFigureRegion(caption, blocks, viewport, bodySize) {
  if (caption.sideFigure) return { kind: "figure", ...caption.sideFigure, caption, dataUrl: "" };
  const spanning = caption.width > viewport.width * .55;
  const padding = bodySize * (spanning ? 1.2 : .8);
  let left = Math.max(0, spanning ? Math.min(caption.x - padding, viewport.width * .045) : caption.x - padding);
  let right = Math.min(viewport.width, spanning ? Math.max(caption.right + padding, viewport.width * .955) : caption.right + padding);
  const narrative = blocks.filter(block => {
    if (block === caption || block.y >= caption.y || block.role === "caption") return false;
    const overlap = horizontalOverlap(left, right, block);
    if (overlap < Math.min(right - left, block.width) * .22) return false;
    return block.lines?.[0]?.sectionLevel || block.role === "figure-caption" || (block.role === "body" && looksLikeNarrativeBlock(block));
  }).sort((a, b) => b.bottom - a.bottom);
  const previous = narrative[0];
  const pageTopMargin = Math.max(8, Math.min(viewport.height * .04, bodySize * 5));
  // Full-page figures often have no narrative block above them. Starting from a
  // page margin preserves tall figures; deriving the top from the caption clipped
  // every such figure to the same fixed fraction of the page.
  let top = previous ? previous.bottom + bodySize * .9 : pageTopMargin;
  top = Math.max(8, Math.min(top, caption.y - bodySize * 3));
  const [minX, maxX] = columnBounds(caption, blocks, viewport, top, caption.bottom);
  const visualBlocks = blocks.filter(block => block !== caption
    && block.x < maxX && block.right > minX
    && block.y < caption.y
    && block.bottom > top
    && block.role !== "figure-caption"
    && !isPeripheralBlock(block)
    && !looksLikeNarrativeBlock(block));
  const visualSpan = visualBlocks.length
    ? Math.max(...visualBlocks.map(block => block.right)) - Math.min(...visualBlocks.map(block => block.x))
    : 0;
  const likelyFullWidth = spanning
    || visualSpan >= viewport.width * .58
    || (maxX - minX === viewport.width && (caption.width >= viewport.width * .34 || caption.text.length >= 48));
  if (likelyFullWidth) {
    left = Math.min(left, viewport.width * .045);
    right = Math.max(right, viewport.width * .955);
  } else if (visualBlocks.length) {
    left = Math.max(0, Math.min(left, ...visualBlocks.map(block => block.x - padding * .4)));
    right = Math.min(viewport.width, Math.max(right, ...visualBlocks.map(block => block.right + padding * .4)));
  }
  left = Math.max(minX, left);
  right = Math.min(maxX, right);
  const region = { kind: "figure", x: left, y: top, width: right - left, height: caption.y - top - bodySize * .35, caption, dataUrl: "" };
  return region.width >= viewport.width * .2 && region.height >= bodySize * 4 ? region : null;
}

export function detectVisualRegions(blocks, viewport, bodySize) {
  const captions = blocks.filter(block => block.role === "figure-caption").sort((a, b) => a.y - b.y || a.x - b.x);
  const regions = [];
  for (const caption of captions) {
    const region = isTableCaptionText(caption.text)
      ? detectTableRegion(caption, blocks, viewport, bodySize)
      : detectFigureRegion(caption, blocks, viewport, bodySize);
    if (!region) continue;
    regions.push(region);
  }
  for (const region of regions) {
    for (const part of region.parts || [region]) markRegionContent(blocks, part);
  }
  return regions;
}
