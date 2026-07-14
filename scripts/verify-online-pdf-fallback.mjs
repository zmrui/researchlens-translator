import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const extensionPath = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const userDataDir = mkdtempSync(join(tmpdir(), "researchlens-fallback-"));
const executablePath = process.env.PLAYWRIGHT_BROWSER_PATH
  || [
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe"
  ].find(existsSync);
const sourceUrl = "https://pubs.acs.org/doi/pdf/10.1021/acsenergylett.6c00731?ref=article_openPDF";
const articleUrl = "https://pubs.acs.org/doi/10.1021/acsenergylett.6c00731";
const context = await chromium.launchPersistentContext(userDataDir, {
  executablePath,
  headless: true,
  viewport: { width: 1280, height: 800 },
  args: [`--disable-extensions-except=${extensionPath}`, `--load-extension=${extensionPath}`]
});
try {
  let [worker] = context.serviceWorkers();
  worker ||= await context.waitForEvent("serviceworker");
  const extensionId = new URL(worker.url()).host;
  const page = await context.newPage();
  await page.addInitScript(({ article }) => {
    const original = chrome.runtime.sendMessage.bind(chrome.runtime);
    const replacement = message => message?.type === "FETCH_PDF"
      ? Promise.resolve({ ok: false, code: "PUBLISHER_CHALLENGE", articleUrl: article, error: "ACS 要求先在正常论文页面完成人机验证或机构登录" })
      : original(message);
    chrome.runtime.sendMessage = replacement;
  }, { article: articleUrl });
  await page.goto(`chrome-extension://${extensionId}/pdf-viewer.html?url=${encodeURIComponent(sourceUrl)}`);
  await page.waitForFunction(() => !document.querySelector("#pdf-fallback")?.hidden, null, { timeout: 10000 });
  const result = await page.evaluate(() => ({
    message: document.querySelector("#fallback-message")?.textContent,
    verificationButtonVisible: !document.querySelector("#open-publisher-page")?.hidden,
    retryButtonVisible: !document.querySelector("#retry-remote")?.hidden,
    localButtonVisible: !document.querySelector("#choose-local")?.hidden
  }));
  console.log(JSON.stringify(result, null, 2));
  if (!result.verificationButtonVisible || !result.retryButtonVisible || !result.localButtonVisible || !result.message.includes("人机验证")) process.exitCode = 2;
} finally {
  await context.close();
  rmSync(userDataDir, { recursive: true, force: true });
}
