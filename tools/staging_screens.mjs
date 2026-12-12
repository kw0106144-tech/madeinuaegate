// Screenshots of the staging copy for the owner's review (QA, owner 2026-12-12): iPhone-sized and desktop, each tab of
// master-taxonomy.html. Runs in the staging workflow only:  node tools/staging_screens.mjs https://<project>.pages.dev <outdir>
import { chromium, devices } from "playwright";
import { mkdirSync } from "node:fs";
const [base, out = "screens"] = process.argv.slice(2);
if (!/^https:\/\/[a-z0-9-]+-staging\.pages\.dev$/.test(base || "")) { console.error("staging address only"); process.exit(1); }
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
// pictures only: the site's fixed header, assistant bubble and chat buttons sit over the content, so they are hidden in the picture
// (the page itself is not changed)
const clear = page => page.evaluate(() => { for (const el of document.querySelectorAll("body *")) { const p = getComputedStyle(el).position; if (p === "fixed" || p === "sticky") el.style.setProperty("visibility", "hidden", "important"); } });
const views = [["iphone", { ...devices["iPhone 13"], locale: "ar" }], ["desktop", { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 }, locale: "ar" }]];
for (const [name, ctxOpts] of views) {
  const ctx = await browser.newContext(ctxOpts), page = await ctx.newPage();
  await page.goto(base + "/master-taxonomy.html", { waitUntil: "networkidle" });
  await page.waitForTimeout(1500);
  for (const tab of ["tree", "review", "legacy", "rules"]) {
    const b = page.locator('[data-tab="' + tab + '"]');
    if (await b.count()) { await b.first().click(); await page.waitForTimeout(1800); }
    await clear(page);
    await page.screenshot({ path: `${out}/${name}-${tab}.png`, fullPage: tab !== "legacy" });
    if (tab === "legacy") await page.screenshot({ path: `${out}/${name}-legacy-full.png`, fullPage: true });
  }
  const r = page.locator('[data-id="S023"]');
  await page.locator('[data-tab="review"]').first().click(); await page.waitForTimeout(1500);
  const rec = page.locator('[data-rfq="013781"], [data-rfq-row="013781"]').filter({ visible: true });
  await clear(page);
  if (await rec.count()) { await rec.first().scrollIntoViewIfNeeded(); await page.waitForTimeout(300); await rec.first().screenshot({ path: `${out}/${name}-013781.png` }); }
  // the review tab's search and filters (owner 2026-12-12 22:07): they hide rows only; the pictures show the counter
  const q = page.locator("#txRq");
  if (await q.count()) {
    await q.fill("013781"); await page.waitForTimeout(700); await clear(page);
    await page.locator(".tx-filt").first().scrollIntoViewIfNeeded(); await page.screenshot({ path: `${out}/${name}-filter-search.png` });
    await page.locator("#txFr").click(); await page.selectOption("#txFc", "LOW"); await page.waitForTimeout(500); await clear(page);
    await page.screenshot({ path: `${out}/${name}-filter-low.png`, fullPage: name === "desktop" });
    await page.locator("#txFr").click(); await page.waitForTimeout(300);
    const key = page.locator("details.tx-key").first();
    if (await key.count()) { await key.locator("summary").click(); await page.waitForTimeout(300); await clear(page); await key.screenshot({ path: `${out}/${name}-criteria.png` }); }
  }
  await ctx.close();
}
await browser.close();
console.log("screens written to " + out);
