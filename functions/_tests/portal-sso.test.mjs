// node --test functions/_tests/*.test.mjs — the team portal's sign-in (functions/_lib/portal-sso.js, owner 2026-12-15 «2»): an Ed25519-
// signed one-time token from panel.gcctendersgate.org opens /admin; the owner gets his full /admin, a staff member only his sections.
import { test } from "node:test";
import assert from "node:assert/strict";
import { envOf, ORIGIN } from "./pay-helpers.mjs";
import { handleAuth } from "../_lib/auth.js";
import { handleAdmin } from "../_lib/admin.js";
import { verifyPortalToken, accessOf } from "../_lib/portal-sso.js";

const b64u = b => Buffer.from(b).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const KP = await crypto.subtle.generateKey({ name: "Ed25519" }, true, ["sign", "verify"]);
const PUB = b64u(new Uint8Array(await crypto.subtle.exportKey("raw", KP.publicKey)));
const hex = n => [...crypto.getRandomValues(new Uint8Array(n))].map(x => x.toString(16).padStart(2, "0")).join("");
async function tok(claims, key = KP.privateKey) {
  const t = Math.floor(Date.now() / 1000);
  const c = { site: "mi_ae", u: "staff@elhousenigroup.com", n: "موظف", p: { news: "w", rfqs: "r" }, iat: t, exp: t + 60, jti: hex(16), ...claims };
  const b = b64u(new TextEncoder().encode(JSON.stringify(c)));
  return b + "." + b64u(new Uint8Array(await crypto.subtle.sign({ name: "Ed25519" }, key, new TextEncoder().encode(b))));
}
const post = t => new Request(ORIGIN + "/api/auth/portal", { method: "POST", headers: { "CF-Connecting-IP": "203.0.113.9", Origin: "https://panel.gcctendersgate.org", "Content-Type": "application/x-www-form-urlencoded" }, body: "t=" + encodeURIComponent(t) });
const tokenOf = html => (/localStorage\.setItem\("mig-tok","([^"]+)"\)/.exec(html) || [])[1];
const A = async (env, path, token, body) => { const r = await handleAdmin(new Request(ORIGIN + "/api/me/admin" + path, { method: body ? "POST" : "GET", headers: { "CF-Connecting-IP": "203.0.113.9", Authorization: "Bearer " + token, ...(body ? { "Content-Type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined }), env); return { status: r.status, j: await r.json() }; };

test("portal token: only a valid, fresh, single-site Ed25519 token passes", async () => {
  const env = { PORTAL_PUBLIC_KEY_TEST: PUB };
  assert.ok(await verifyPortalToken(env, await tok({})));
  assert.equal(await verifyPortalToken(env, await tok({ site: "mi_eg" })), null);                        // another site's token
  const t0 = Math.floor(Date.now() / 1000);
  assert.equal(await verifyPortalToken(env, await tok({ iat: t0 - 400, exp: t0 - 200 })), null);          // expired
  assert.equal(await verifyPortalToken(env, await tok({ exp: t0 + 600 })), null);                         // too long-lived
  const other = await crypto.subtle.generateKey({ name: "Ed25519" }, true, ["sign", "verify"]);
  assert.equal(await verifyPortalToken(env, await tok({}, other.privateKey)), null);                      // wrong key
  const t = await tok({}); assert.equal(await verifyPortalToken(env, t.slice(0, -2) + "AA"), null);        // tampered
});

test("sections → tabs: no plans, invoices, audit or intelligence for the staff", () => {
  const a = accessOf({ news: "w", rfqs: "r", plans: "r", members: "r", bogus: "w" });
  assert.deepEqual(a.tabs.sort(), ["companies", "content", "directory", "members", "orders", "overview", "requests"].sort());
  assert.deepEqual(a.colls, ["news"]); assert.equal(a.members_w, false);
  assert.deepEqual(accessOf({ plans: "w" }).tabs, []);
});

test("staff sign-in: one use, an 8 h session limited to his sections; the owner gets the full /admin", async () => {
  const env = envOf({ PORTAL_PUBLIC_KEY_TEST: PUB, ADMIN_EMAILS: "boss@madeinuaegate.ae" });
  const t = await tok({});
  const r = await handleAuth(post(t), env); assert.equal(r.status, 200);
  const st = tokenOf(await r.text()); assert.ok(st);
  assert.equal((await handleAuth(post(t), env)).status, 401);                                             // used once only
  const w = await A(env, "/whoami", st); assert.equal(w.status, 200); assert.equal(w.j.portal, true);
  assert.ok(w.j.tabs.includes("content") && !w.j.tabs.includes("invoices"));
  assert.equal((await A(env, "/requests", st)).status, 200);
  assert.equal((await A(env, "/invoices", st)).status, 403);
  assert.equal((await A(env, "/audit", st)).status, 403);
  assert.equal((await A(env, "/members", st, { email: "x@y.ae", company: "X" })).status, 403);           // members not given as "w"
  const d = await A(env, "/content", st, { coll: "tender", op: "add", data: {} }); assert.equal(d.status, 403); // tenders not given
  const row = await env.DB.prepare("SELECT company, plan FROM members WHERE email = ?").bind("staff@elhousenigroup.com").first();
  assert.equal(row.plan, "visitor"); assert.equal(row.company, "فريق المنصة");
  const s = await env.DB.prepare("SELECT expires_at FROM portal_sessions").first("expires_at");
  assert.ok(Date.parse(s) - Date.now() <= 8 * 3600e3 + 5000);
  // the session ends with its portal row
  await env.DB.prepare("UPDATE portal_sessions SET expires_at = '2000-01-01T00:00:00.000Z'").run();
  assert.equal((await A(env, "/whoami", st)).status, 401);
  // a staff member with no section of this site is refused
  assert.equal((await handleAuth(post(await tok({ p: { plans: "r" } })), env)).status, 403);
  // the owner: refused until his admin mailbox has an account here, then the full /admin
  assert.equal((await handleAuth(post(await tok({ own: 1, u: "owner@elhousenigroup.com" })), env)).status, 403);
  await env.DB.prepare("INSERT INTO members (id, email, created_at) VALUES ('uboss', 'boss@madeinuaegate.ae', ?)").bind(new Date().toISOString()).run();
  const o = await handleAuth(post(await tok({ own: 1, u: "owner@elhousenigroup.com" })), env); assert.equal(o.status, 200);
  const ot = tokenOf(await o.text());
  const ow = await A(env, "/whoami", ot); assert.equal(ow.status, 200); assert.equal(ow.j.portal, undefined); assert.equal(ow.j.email, "boss@madeinuaegate.ae");
  assert.equal((await A(env, "/invoices", ot)).status, 200);
  // GET is refused
  assert.equal((await handleAuth(new Request(ORIGIN + "/api/auth/portal"), env)).status, 405);
});
