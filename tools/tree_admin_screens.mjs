// The admin view of the redesigned sector tree (owner 2026-12-12 22:45, point 5), pictured on this runner only:
//   node tools/tree_admin_screens.mjs <built site dir> <outdir>
// It serves the built site from 127.0.0.1 and answers /api/taxonomy/* with the real handler over an in-memory copy of the staging schema
// (schema/*.sql + schema-taxonomy/*.sql, the same files the tests use). The admin session is made in that in-memory copy with the
// platform's own sign-in (the code e-mail is caught in memory, nothing is sent). Nothing touches the staging or live database.
import { createServer } from "node:http";
import { readFileSync, readdirSync, existsSync, statSync, mkdirSync } from "node:fs";
import { join, normalize, extname } from "node:path";
import { chromium, devices } from "playwright";
import { D1, ORIGIN } from "../functions/_tests/pay-helpers.mjs";
import { handleMasterTaxonomy } from "../functions/_lib/master-taxonomy.js";
import { handleAuth } from "../functions/_lib/auth.js";

const [site, out = "screens"] = process.argv.slice(2);
if (!site || !existsSync(join(site, "master-taxonomy.html"))) { console.error("built site directory needed"); process.exit(1); }
mkdirSync(out, { recursive: true });
const SD = new URL("../schema-taxonomy/", import.meta.url);
const db = new D1(); db.db.exec(readdirSync(SD).filter(f => f.endsWith(".sql")).sort().map(f => readFileSync(new URL(f, SD), "utf8")).join("\n"));
const env = { DB: db, STAGING: "1", AUTH_SECRET: "local-render-secret-not-real-0123456789", RESEND_API_KEY: "re_local_dummy" };
const ADMIN = "info@madeinuaegate.ae";
async function adminToken() {
  const mail = [], real = globalThis.fetch;
  globalThis.fetch = async (u, init = {}) => { mail.push(JSON.parse(init.body)); return new Response(JSON.stringify({ id: "re_local" }), { status: 200 }); };
  try {
    const H = { "CF-Connecting-IP": "203.0.113.9", "Content-Type": "application/json" };
    await handleAuth(new Request(ORIGIN + "/api/auth/request", { method: "POST", headers: H, body: JSON.stringify({ email: ADMIN, lang: "ar" }) }), env);
    const code = (/\b(\d{6})\b/.exec(mail[mail.length - 1].text) || [])[1];
    return (await (await handleAuth(new Request(ORIGIN + "/api/auth/verify", { method: "POST", headers: H, body: JSON.stringify({ email: ADMIN, code }) }), env)).json()).token;
  } finally { globalThis.fetch = real; }
}
const tok = await adminToken();
if (!tok) { console.error("no local admin session"); process.exit(1); }
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".woff2": "font/woff2", ".json": "application/json" };
const srv = createServer(async (req, res) => {
  try {
    const u = new URL(req.url, "http://127.0.0.1");
    if (u.pathname.startsWith("/api/taxonomy")) {
      const chunks = []; for await (const c of req) chunks.push(c);
      const r = await handleMasterTaxonomy(new Request(ORIGIN + u.pathname + u.search, { method: req.method, headers: { ...Object.fromEntries(Object.entries(req.headers).filter(([k]) => !/^(content-length|connection|transfer-encoding|keep-alive)$/i.test(k))), host: new URL(ORIGIN).host, ...(req.headers.origin ? { origin: ORIGIN } : {}) }, body: req.method === "POST" ? Buffer.concat(chunks) : undefined }), env);
      res.writeHead(r.status, { "Content-Type": "application/json" }); res.end(await r.text()); return;
    }
    if (u.pathname.startsWith("/api/")) { res.writeHead(404); res.end("{}"); return; }
    const f = normalize(join(site, decodeURIComponent(u.pathname === "/" ? "/index.html" : u.pathname)));
    if (!f.startsWith(normalize(site)) || !existsSync(f) || !statSync(f).isFile()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { "Content-Type": TYPES[extname(f)] || "application/octet-stream" }); res.end(readFileSync(f));
  } catch (e) { res.writeHead(500); res.end(); }
});
await new Promise(r => srv.listen(0, "127.0.0.1", r));
const base = "http://127.0.0.1:" + srv.address().port;
const browser = await chromium.launch();
for (const [name, opts] of [["desktop", { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 }, locale: "ar" }], ["iphone", { ...devices["iPhone 13"], locale: "ar" }]]) {
  const ctx = await browser.newContext(opts);
  await ctx.addInitScript(t => { try { localStorage.setItem("mig-tok", t); } catch (e) { /* no storage */ } }, tok);
  const page = await ctx.newPage();
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  await page.goto(base + "/master-taxonomy.html", { waitUntil: "load" });
  await page.waitForSelector('#ttTree [role="treeitem"]', { timeout: 20000 });
  for (const id of ["G01", "S023"]) { await page.locator(`[data-ttt="${id}"]`).click(); await page.waitForSelector(`#ttTree [data-tt="${id}"][aria-expanded="true"]`); }
  await page.locator('#ttTree [data-tt="S023"] .tt-nm').click();
  await page.waitForSelector(".tt-adm", { timeout: 15000 });
  const f = page.locator('.tt-form:has(form[data-ttform="EDIT_NAMES"])'); await f.locator("summary").click();
  await f.locator('textarea[name="reason"]').fill("مثال للعرض فقط: توحيد صياغة الاسم الإنجليزي");
  await f.locator('button[type="submit"]').click(); await page.waitForTimeout(500);
  await page.evaluate(() => { for (const el of document.querySelectorAll("body *")) { if (el.closest("#txBox")) continue; const p = getComputedStyle(el).position; if (p === "fixed" || p === "sticky") el.style.setProperty("visibility", "hidden", "important"); }
    document.querySelector(".tt-adm h3").scrollIntoView({ block: "start" }); });
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/tree-admin-${name}.png` });
  console.log(name, "admin request answer:", await f.locator(".tt-fm").textContent());
  await ctx.close();
}
const after = db.rows("SELECT COUNT(*) AS n FROM tax_nodes")[0].n, req = db.rows("SELECT COUNT(*) AS n FROM tax_change_requests WHERE status = 'PENDING_APPROVAL'")[0].n;
console.log("local copy: nodes", after, "(unchanged), change requests pending", req);
await browser.close(); srv.close();
