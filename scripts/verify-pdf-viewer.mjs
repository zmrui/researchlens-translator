import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const [pdfPath, outputPath = resolve("pdf-viewer-verification.png"), requestedPage = "3"] = process.argv.slice(2);
if (!pdfPath) {
  console.error("Usage: node scripts/verify-pdf-viewer.mjs <pdf-path> [screenshot-path]");
  process.exitCode = 1;
} else {
  const extensionPath = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  const expectedVersion = JSON.parse(readFileSync(resolve(extensionPath, "manifest.json"), "utf8")).version;
  const userDataDir = mkdtempSync(join(tmpdir(), "researchlens-playwright-"));
  mkdirSync(dirname(resolve(outputPath)), { recursive: true });
  const executablePath = process.env.PLAYWRIGHT_BROWSER_PATH
    || [
      "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
      "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
      "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe"
    ].find(existsSync);
  const context = await chromium.launchPersistentContext(userDataDir, {
    executablePath,
    headless: true,
    viewport: { width: 1440, height: 1000 },
    args: [`--disable-extensions-except=${extensionPath}`, `--load-extension=${extensionPath}`]
  });
  try {
    let [worker] = context.serviceWorkers();
    worker ||= await context.waitForEvent("serviceworker");
    const extensionId = new URL(worker.url()).host;
    const page = await context.newPage();
    await page.goto(`chrome-extension://${extensionId}/pdf-viewer.html`);
    await page.setInputFiles("#file", pdfPath);
    await page.waitForFunction(() => {
      const total = Number(document.querySelector("#page-total")?.textContent) || 0;
      return total > 0
        && document.querySelectorAll(".page-translation").length === total
        && !document.querySelector("#translation-task")?.hidden;
    }, null, { timeout: 30000 });
    if (process.env.MOCK_TRANSLATIONS === "1") {
      const patched = await page.evaluate(() => {
        const original = chrome.runtime.sendMessage.bind(chrome.runtime);
        try {
          const replacement = message => {
            if (message?.type !== "TRANSLATE_BATCH") return original(message);
            const translations = message.texts.map((text, index) => {
              const referenceMarkers = text.match(/(?:^|\s)(?:\[\d{1,3}\]|\(\d{1,3}\)|\d{1,3}[.)])(?=\s+[A-Z])/g) || [];
              if (referenceMarkers.length >= 2) return text;
              if (/^ABSTRACT\b/i.test(text)) return `摘要 ${"这是用于验证摘要正文排版、字号层级和段落连续性的中文测试内容。".repeat(Math.max(5, Math.ceil(text.length / 140)))}`;
              if (/^Introduction$/i.test(text)) return "引言";
              if (/^Electrolyte Design$/i.test(text)) return "电解液设计";
              if (/^Interfacial Dynamics/i.test(text)) return "界面动力学与原位表征";
              if (/^FIGURE\s+2\b/i.test(text)) return "图 2 溶剂化构型及相应的光谱、模拟和配位结构分析。";
              return `测试段落 ${index + 1}：${"这是用于验证正文合并、阅读顺序和普通字号的中文内容。".repeat(Math.max(1, Math.ceil(text.length / 180)))}`;
            });
            return Promise.resolve({ ok: true, translations });
          };
          chrome.runtime.sendMessage = replacement;
          return chrome.runtime.sendMessage === replacement;
        } catch {
          return false;
        }
      });
      if (!patched) throw new Error("Unable to install the local translation mock");
      await page.locator("#translate").click();
      try {
        await page.waitForFunction(() => document.querySelector("#task-percent")?.textContent === "100%", null, { timeout: 30000 });
      } catch (error) {
        const task = await page.evaluate(() => ({
          percent: document.querySelector("#task-percent")?.textContent,
          detail: document.querySelector("#task-detail")?.textContent,
          state: document.querySelector("#task-state")?.textContent,
          button: document.querySelector("#translate")?.textContent
        }));
        console.error(JSON.stringify(task, null, 2));
        throw error;
      }
    }
    await page.locator('[data-mode="reading"]').click();
    await page.waitForFunction(() => document.querySelector("#pages")?.classList.contains("mode-reading"), null, { timeout: 30000 });
    await page.waitForFunction(() => [...document.querySelectorAll(".reading-figure img")].every(image => image.complete), null, { timeout: 30000 });
    const result = await page.evaluate(requested => {
      const figures = [...document.querySelectorAll(".reading-figure img")];
      const pages = [...document.querySelectorAll(".page-translation")];
      const inspected = pages[Math.max(0, Math.min(pages.length - 1, (Number(requested) || 1) - 1))];
      return {
        version: document.querySelector("#app-version")?.textContent,
        pages: pages.length,
        figures: figures.length,
        loadedFigures: figures.filter(image => image.complete && image.naturalWidth > 0 && image.naturalHeight > 0).length,
        figureSizes: figures.map(image => ({ width: image.naturalWidth, height: image.naturalHeight })),
        inspectedPage: inspected ? [...inspected.children].filter(element => element.matches("p,h4,figure,section")).map(element => ({
          tag: element.localName,
          className: element.className,
          fontSize: getComputedStyle(element).fontSize,
          fontWeight: getComputedStyle(element).fontWeight,
          listStart: element.querySelector("ol")?.start || 0,
          listValues: [...element.querySelectorAll("li")].map(item => item.value),
          text: element.textContent.replace(/\s+/g, " ").trim().slice(0, 120)
        })) : []
      };
    }, requestedPage);
    const pageIndex = Math.max(0, Math.min(result.pages - 1, (Number(requestedPage) || 1) - 1));
    const targetPage = page.locator(".page-translation").nth(pageIndex);
    await targetPage.evaluate(element => element.scrollIntoView({ block: "start" }));
    await page.waitForTimeout(250);
    await page.screenshot({ path: resolve(outputPath), fullPage: false });
    console.log(JSON.stringify(result, null, 2));
    if (result.version !== `v${expectedVersion}` || result.pages < 1 || result.loadedFigures !== result.figures) process.exitCode = 2;
  } finally {
    await context.close();
    rmSync(userDataDir, { recursive: true, force: true });
  }
}
