// Screenshots of the end-to-end test report (owner 2026-12-12 22:07), one picture per stage, iPhone-sized and desktop, plus the time the
// report page took to show. Staging only:  node tools/e2e_screens.mjs https://<project>-staging.pages.dev <outdir> [run]
// The per-deploy key is read from the environment (E2E_KEY) and passed after # in the address, so it never reaches a server log.
import { chromium, devices } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
const [base, out = "screens", run = ""] = process.argv.slice(2), key = process.env.E2E_KEY || "";
if (!/^https:\/\/[a-z0-9-]+-staging\.pages\.dev$/.test(base || "")) { console.error("staging address only"); process.exit(1); }
if (!key) { console.error("no E2E_KEY"); process.exit(1); }
mkdirSync(out, { recursive: true });
const browser = await chromium.launch(), timing = {};
const clear = page => page.evaluate(() => { for (const el of document.querySelectorAll("body *")) { const p = getComputedStyle(el).position; if (p === "fixed" || p === "sticky") el.style.setProperty("visibility", "hidden", "important"); } });
const views = [["iphone", { ...devices["iPhone 13"], locale: "ar" }], ["desktop", { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 }, locale: "ar" }]];
for (const [name, ctxOpts] of views) {
  const ctx = await browser.newContext(ctxOpts), page = await ctx.newPage(), t0 = Date.now();
  await page.goto(base + "/e2e.html#k=" + encodeURIComponent(key) + (run ? "&run=" + encodeURIComponent(run) : ""), { waitUntil: "domcontentloaded" });
  await page.waitForSelector("html[data-e2e=ready]", { timeout: 30000 });
  const nav = await page.evaluate(() => { const n = performance.getEntriesByType("navigation")[0] || {}; return { ttfb_ms: Math.round(n.responseStart || 0), dom_ms: Math.round(n.domContentLoadedEventEnd || 0) }; });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  timing[name] = { report_shown_ms: Date.now() - t0, ...nav, page_wider_than_screen: overflow, width: ctxOpts.viewport && ctxOpts.viewport.width };
  await page.waitForTimeout(500); await clear(page);
  for (const id of ["st-0", "st-2", "st-3", "st-4", "st-5", "st-6", "st-7", "st-8"]) {
    const el = page.locator("#" + id);
    if (await el.count()) { await el.scrollIntoViewIfNeeded(); await el.screenshot({ path: `${out}/e2e-${name}-${id}.png` }); }
  }
  await ctx.close();
}
await browser.close();
writeFileSync(`${out}/e2e-timing.json`, JSON.stringify(timing, null, 1));
console.log("e2e screens written to " + out, JSON.stringify(timing));
