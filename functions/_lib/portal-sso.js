/* Team portal sign-in (owner 2026-12-15: the portal's «صنع في الإمارات» button opened the old PHP panel, which this site no longer has;
   «2» = sign the team in to this site's /admin from the portal): POST /api/auth/portal (form field t), sent by the owner's team portal
   (panel.gcctendersgate.org) from its own page. Ported from Made in Egypt Gate's worker/src/portal-sso.js.

   Token: <b64url(JSON claims)>.<b64url(Ed25519 signature over the first part)>. Only the PUBLIC key is here: the private key never leaves
   the portal server, so there is no shared secret to store or leak. Claims: site "mi_ae", u (e-mail), n (name), p ({section: "r"|"w"}),
   iat, exp (≤ 120 s after iat), jti (32 hex, single use: table portal_jti), own = 1 for the portal's owner.

   · own = 1 → a normal session of the owner's admin mailbox (auth.js adminEmails): the token's address when it is one of them, else the
     first one that has an account here. Never a new account for the owner.
   · staff → an 8-hour session for the member row of that address (created as «فريق المنصة», plan visitor, when there is none: no plan,
     no client rights) plus a portal_sessions row with his sections. auth.js authMember accepts it only while that row lives; /admin
     (admin.js) opens only the tabs and writes of those sections (TABS_OF / COLL_OF below) — never plans, invoices, settings, the
     audit log, the intelligence review or the source registry.
   · a paused member (member_admin.paused) is refused; every sign-in is in admin_audit (portal_signin); 30 tries / 10 min per network. */
import { line, now, iso, sha256, ipHash, rateOk } from "./db.js";
import { isEmail, secretOf, adminEmails, findMember, issuePortalSession, isPaused } from "./auth.js";
import { audit } from "./admin.js";

export const PORTAL_PUBLIC_KEY = "7Nkk1IfJNv4g2yH2D7Bafwy77FHbjayMz086VZzgULM"; // Ed25519, raw 32 bytes, base64url (public; the portal's key)
export const PORTAL_SITE = "mi_ae";
const HOURS = 8, MAX_TTL = 120, SKEW = 30, TEAM_COMPANY = "فريق المنصة";

/* the portal's sections (panel lib.php SECTIONS, kind "mi") → what they open in /admin */
export const SECTIONS = Object.freeze(["users", "members", "plans", "tenders", "rfqs", "products", "awards", "projects", "procurement", "events",
  "banners", "news", "videos", "messages", "notices", "media", "publish", "seo"]);
/* a section → the /admin tabs it shows (read) */
const TABS_BY = { users: ["members", "companies"], members: ["members", "companies"], rfqs: ["requests", "orders", "directory", "content"],
  messages: ["requests"], tenders: ["content"], products: ["content"], news: ["content"] };
/* a section with "w" → the site-edit kinds (content.js COLLS) it may draft, publish and take back */
const COLL_BY = { members: ["company"], tenders: ["tender"], rfqs: ["rfq"], products: ["product"], news: ["news"] };

export function cleanSections(p) {
  const out = {};
  if (!p || typeof p !== "object" || Array.isArray(p)) return out;
  for (const k of SECTIONS) if (p[k] === "r" || p[k] === "w") out[k] = p[k];
  return out;
}
/* → {tabs: [...], colls: [...], members_w: bool} for a staff member's sections */
export function accessOf(sections) {
  const s = cleanSections(sections), tabs = new Set(), colls = new Set();
  for (const [k, lv] of Object.entries(s)) {
    (TABS_BY[k] || []).forEach(t => tabs.add(t));
    if (lv === "w") (COLL_BY[k] || []).forEach(c => colls.add(c));
  }
  if (tabs.size) tabs.add("overview");
  if (!colls.size) tabs.delete("content");
  return { tabs: [...tabs], colls: [...colls], members_w: s.members === "w" || s.users === "w" };
}

const unb64url = s => { s = String(s).replace(/-/g, "+").replace(/_/g, "/"); while (s.length % 4) s += "="; const b = atob(s); return Uint8Array.from(b, c => c.charCodeAt(0)); };
const hex = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => b.toString(16).padStart(2, "0")).join("");
let KEY = null;
async function pubKey(env) {
  const raw = (env && env.PORTAL_PUBLIC_KEY_TEST) || PORTAL_PUBLIC_KEY; // tests only
  if (KEY && KEY.raw === raw) return KEY.k;
  const k = await crypto.subtle.importKey("raw", unb64url(raw), { name: "Ed25519" }, false, ["verify"]);
  KEY = { raw, k }; return k;
}
/* → claims or null (bad format, bad signature, another site, expired, too long-lived) */
export async function verifyPortalToken(env, t, nowSec = Math.floor(Date.now() / 1000)) {
  const m = /^([A-Za-z0-9_-]{20,4000})\.([A-Za-z0-9_-]{86})$/.exec(String(t || ""));
  if (!m) return null;
  let ok = false;
  try { ok = await crypto.subtle.verify({ name: "Ed25519" }, await pubKey(env), unb64url(m[2]), new TextEncoder().encode(m[1])); } catch (e) { return null; }
  if (!ok) return null;
  let c; try { c = JSON.parse(new TextDecoder().decode(unb64url(m[1]))); } catch (e) { return null; }
  if (!c || typeof c !== "object" || c.site !== PORTAL_SITE) return null;
  const iat = +c.iat, exp = +c.exp;
  if (!Number.isFinite(iat) || !Number.isFinite(exp) || exp < nowSec || iat > nowSec + SKEW || exp - iat > MAX_TTL) return null;
  if (typeof c.jti !== "string" || !/^[a-f0-9]{32}$/.test(c.jti)) return null;
  const u = line(c.u, 254).toLowerCase();
  if (!isEmail(u)) return null;
  return { u, n: line(c.n, 80), own: c.own === 1, p: cleanSections(c.p), exp, jti: c.jti };
}

const HDR = n => ({ "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Referrer-Policy": "no-referrer", "X-Frame-Options": "DENY",
  "X-Content-Type-Options": "nosniff", "X-Robots-Tag": "noindex, nofollow",
  "Content-Security-Policy": `default-src 'none'; script-src 'nonce-${n}'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'` });
const page = (body, script, n) => `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>صنع في الإمارات</title>`
  + `<style>body{font-family:system-ui,Tahoma,sans-serif;background:#f6f7f9;color:#1f2937;display:grid;place-items:center;min-height:100vh;margin:0}div{background:#fff;border:1px solid #e5e7eb;border-radius:14px;padding:28px 32px;max-width:420px;text-align:center}a{color:#00732F;font-weight:700}</style></head>`
  + `<body><div>${body}</div>${script ? `<script nonce="${n}">${script}</script>` : ""}</body></html>`;
function fail(status, msg) {
  const n = hex(12);
  return new Response(page(`<h2>تعذّر الدخول</h2><p>${msg}</p><p><a href="https://panel.gcctendersgate.org/">ارجع لبوابة الفريق</a> وجرّب تاني.</p>`, "", n), { status, headers: HDR(n) });
}

async function memberFor(env, email) {
  const m = await findMember(env, email);
  if (m) return { m, created: false };
  const id = "u" + hex(8);
  await env.DB.prepare("INSERT INTO members (id, email, company, plan, created_at) VALUES (?, ?, ?, 'visitor', ?) ON CONFLICT(email) DO NOTHING").bind(id, email, TEAM_COMPANY, now()).run();
  return { m: await findMember(env, email), created: true };
}

export async function handlePortalSso(req, env) {
  env = env || {};
  if (req.method !== "POST") return fail(405, "الطريقة دي مش مسموحة.");
  if (!env.DB || !secretOf(env)) return fail(503, "الدخول مش متاح دلوقتي.");
  const ih = await ipHash(req, env);
  if (!(await rateOk(env, "portalsso|" + ih, 30, 600))) return fail(429, "محاولات كتير — استنى شوية.");
  let t = "";
  try { const len = +req.headers.get("Content-Length") || 0; if (len > 8192) return fail(413, "الطلب كبير."); const f = await req.formData(); t = String(f.get("t") || ""); } catch (e) { return fail(400, "الطلب ناقص."); }
  const c = await verifyPortalToken(env, t);
  if (!c) return fail(401, "رابط الدخول مش صالح أو خلص (صالح دقيقة واحدة).");
  // single use: the jti is stored once (primary key); a second use fails on the insert
  const ts = Date.now();
  try {
    const r = await env.DB.prepare("INSERT INTO portal_jti (jti_hash, used_at, expires_at) VALUES (?, ?, ?)").bind(await sha256("pj|" + c.jti), iso(ts), iso((c.exp + 600) * 1000)).run();
    if (!r || !r.meta || r.meta.changes !== 1) return fail(401, "رابط الدخول اتستخدم قبل كده.");
  } catch (e) { return fail(401, "رابط الدخول اتستخدم قبل كده."); }

  let m = null, created = false, s;
  try {
    if (c.own) {
      const list = adminEmails(env), want = list.includes(c.u) ? [c.u, ...list.filter(x => x !== c.u)] : list;
      for (const e of want) { m = await findMember(env, e); if (m) break; }
      // no account yet for an admin mailbox (owner 2026-12-15 «اه بسرعه»: the e-mail code could not reach him): the portal's signed owner
      // token is the proof, so the account of the first admin mailbox is created here — an admin mailbox only, never another address
      if (!m && want.length) {
        await env.DB.prepare("INSERT INTO members (id, email, created_at) VALUES (?, ?, ?) ON CONFLICT(email) DO NOTHING").bind("u" + hex(8), want[0], now()).run();
        m = await findMember(env, want[0]); created = true;
      }
      if (!m) return fail(403, "حساب الإدارة مش متسجّل على المنصة — ادخل مرة بكود على الإيميل الأول.");
      s = await issuePortalSession(env, m, HOURS, null);
    } else {
      if (!accessOf(c.p).tabs.length) return fail(403, "مفيش أقسام متاحة لك في الموقع ده.");
      ({ m, created } = await memberFor(env, c.u));
      if (!m) return fail(500, "حصلت مشكلة — جرّب تاني.");
      if (await isPaused(env, m.id)) return fail(403, "الحساب ده موقوف.");
      s = await issuePortalSession(env, m, HOURS, c.p);
    }
  } catch (e) { console.error("portal sso", e && e.name); return fail(503, "الدخول مش متاح دلوقتي."); }
  await audit(env, String(m.email).toLowerCase(), "portal_signin", "session " + s.sid_hash.slice(0, 16), null,
    c.own ? { owner: true, name: c.n } : { sections: c.p, member_created: created, name: c.n }, ih);
  const n = hex(12);
  const js = `try{localStorage.setItem("mig-tok",${JSON.stringify(s.token)});localStorage.removeItem("mig-me");}catch(e){}location.replace("/admin");`;
  return new Response(page("<p>جاري فتح لوحة الإدارة…</p>", js, n), { status: 200, headers: HDR(n) });
}
