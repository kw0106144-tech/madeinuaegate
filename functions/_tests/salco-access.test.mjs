// salco-woods.html behind a username and password (functions/_lib/salco-access.js, khaled 2026-12-20)
import { test } from "node:test";
import assert from "node:assert/strict";
import { D1, ORIGIN, mockResend } from "./auth-helpers.mjs";
import { salcoGate, SW_USER } from "../_lib/salco-access.js";

const PAGE = "<html>SECRET OPPORTUNITIES</html>";
const ctx = (env, path, { method = "GET", form, cookie, ip = "198.51.100.9" } = {}) => {
  const h = { "CF-Connecting-IP": ip };
  if (cookie) h.Cookie = cookie;
  if (form) { h["Content-Type"] = "application/x-www-form-urlencoded"; h.Origin = ORIGIN; }
  return { request: new Request(ORIGIN + path, { method, headers: h, body: form ? new URLSearchParams(form).toString() : undefined }), env, next: async () => new Response(PAGE, { status: 200, headers: { "Content-Type": "text/html" } }) };
};

test("salco-woods: not ours → null; the page never goes out without a session", async () => {
  const env = { DB: new D1() };
  assert.equal(await salcoGate(ctx(env, "/tenders")), null);
  for (const p of ["/salco-woods", "/salco-woods.html", "/salco-woods/"]) {
    const r = await salcoGate(ctx(env, p)); const t = await r.text();
    assert.equal(r.status, 401); assert.ok(!t.includes("SECRET")); assert.ok(t.includes('name="p"'));
    assert.match(r.headers.get("X-Robots-Tag"), /noindex/);
  }
  const forged = await salcoGate(ctx(env, "/salco-woods", { cookie: "sw_access=9999999999999.abc" }));
  assert.equal(forged.status, 401);
  const noDb = await salcoGate(ctx({}, "/salco-woods")); assert.equal(noDb.status, 401);
});

test("salco-woods: link mailed to the owner only, password set once, sign-in opens the page", async () => {
  const env = { DB: new D1(), RESEND_API_KEY: "re_test_dummy_key" }, mail = mockResend();
  try {
    assert.equal((await salcoGate(ctx(env, "/salco-access/setup?t=" + "a".repeat(64)))).status, 410);
    const r1 = await salcoGate(ctx(env, "/salco-access/request")); assert.equal(r1.status, 200);
    assert.equal(mail.sent.length, 1); assert.deepEqual(mail.sent[0].body.to, ["m.alhusiny@gmail.com"]);
    const again = await salcoGate(ctx(env, "/salco-access/request")); assert.equal(again.status, 200); assert.equal(mail.sent.length, 1, "one mail per 10 minutes");
    const t = /setup\?t=([0-9a-f]{64})/.exec(mail.sent[0].body.text)[1];
    assert.ok(!(await r1.text()).includes(t), "the page never shows the link");
    assert.equal((await salcoGate(ctx(env, "/salco-access/setup?t=" + t))).status, 200);
    const short = await salcoGate(ctx(env, "/salco-access/setup?t=" + t, { method: "POST", form: { p: "short", p2: "short" } })); assert.equal(short.status, 400);
    const pw = "test-only-pw-123";
    const ok = await salcoGate(ctx(env, "/salco-access/setup?t=" + t, { method: "POST", form: { p: pw, p2: pw } })); assert.equal(ok.status, 200);
    const row = await env.DB.prepare("SELECT hash FROM salco_access WHERE user = ?").bind(SW_USER).first();
    assert.ok(row && row.hash && !row.hash.includes(pw));
    assert.equal((await salcoGate(ctx(env, "/salco-access/setup?t=" + t, { method: "POST", form: { p: pw + "x", p2: pw + "x" } }))).status, 410, "the link works once");
    assert.equal((await salcoGate(ctx(env, "/salco-access/request"))).status, 410, "no new link once the password is set");
    const bad = await salcoGate(ctx(env, "/salco-access/login", { method: "POST", form: { u: SW_USER, p: "wrong-password" } }));
    assert.equal(bad.status, 401); assert.equal(bad.headers.get("Set-Cookie"), null);
    const good = await salcoGate(ctx(env, "/salco-access/login", { method: "POST", form: { u: SW_USER, p: pw } }));
    assert.equal(good.status, 303); const ck = good.headers.get("Set-Cookie"); assert.match(ck, /HttpOnly; Secure/);
    const page = await salcoGate(ctx(env, "/salco-woods", { cookie: ck.split(";")[0] }));
    assert.equal(page.status, 200); assert.equal(await page.text(), PAGE); assert.match(page.headers.get("Cache-Control"), /no-store/);
  } finally { mail.restore(); }
});

// the owner sets the password from his signed-in /admin session (khaled 2026-12-21: «أضيف الزرار»), no e-mail
import { envOf } from "./pay-helpers.mjs";
import { handleAuth } from "../_lib/auth.js";
import { SETTINGS } from "../_lib/content.js";
test("salco-woods: the admin's own session sets the password; anybody else is refused", async () => {
  const env = envOf({ RESEND_API_KEY: "re_test_dummy" }), mail = mockResend();
  const rq = (path, { method = "GET", token, body } = {}) => new Request(ORIGIN + path, { method, headers: { "CF-Connecting-IP": "203.0.113.8", ...(token ? { Authorization: "Bearer " + token } : {}), ...(body !== undefined ? { "Content-Type": "application/json" } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const C = (path, o) => ({ request: rq(path, o), env, next: async () => new Response(PAGE, { status: 200 }) });
  try {
    const admin = SETTINGS.find(s => s[0] === "email")[4];
    await handleAuth(rq("/api/auth/request", { method: "POST", body: { email: admin, lang: "ar" } }), env);
    const t = (await (await handleAuth(rq("/api/auth/verify", { method: "POST", body: { email: admin, code: mail.code() } }), env)).json()).token;
    const page = await salcoGate(C("/salco-access/owner")); assert.equal(page.status, 200); assert.ok((await page.text()).includes("owner-set"));
    const pw = "test-only-pw-456";
    assert.equal((await salcoGate(C("/salco-access/owner-set", { method: "POST", body: { p: pw, p2: pw } }))).status, 401, "no session");
    assert.equal((await salcoGate(C("/salco-access/owner-set", { method: "POST", token: "nope", body: { p: pw, p2: pw } }))).status, 401);
    assert.equal((await salcoGate(C("/salco-access/owner-set", { method: "POST", token: t, body: { p: "short", p2: "short" } }))).status, 400);
    const ok = await salcoGate(C("/salco-access/owner-set", { method: "POST", token: t, body: { p: pw, p2: pw } }));
    assert.equal(ok.status, 200);
    const login = await salcoGate({ request: new Request(ORIGIN + "/salco-access/login", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded", Origin: ORIGIN, "CF-Connecting-IP": "203.0.113.9" }, body: new URLSearchParams({ u: SW_USER, p: pw }).toString() }), env, next: async () => new Response(PAGE) });
    assert.equal(login.status, 303);
    const ck = login.headers.get("Set-Cookie").split(";")[0];
    assert.equal((await salcoGate({ request: new Request(ORIGIN + "/salco-woods", { headers: { Cookie: ck } }), env, next: async () => new Response(PAGE) })).status, 200);
    /* a changed password ends the open session */
    assert.equal((await salcoGate(C("/salco-access/owner-set", { method: "POST", token: t, body: { p: pw + "x", p2: pw + "x" } }))).status, 200);
    assert.equal((await salcoGate({ request: new Request(ORIGIN + "/salco-woods", { headers: { Cookie: ck } }), env, next: async () => new Response(PAGE) })).status, 401);
  } finally { mail.restore(); }
});

test("salco-woods: a phone's form post (Origin: null) signs in; another site's post is refused", async () => {
  const env = envOf({ RESEND_API_KEY: "re_test_dummy" }), mail = mockResend();
  const rq = (path, { method = "GET", token, body } = {}) => new Request(ORIGIN + path, { method, headers: { "CF-Connecting-IP": "203.0.113.10", ...(token ? { Authorization: "Bearer " + token } : {}), ...(body !== undefined ? { "Content-Type": "application/json" } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  try {
    const admin = SETTINGS.find(s => s[0] === "email")[4];
    await handleAuth(rq("/api/auth/request", { method: "POST", body: { email: admin, lang: "ar" } }), env);
    const t = (await (await handleAuth(rq("/api/auth/verify", { method: "POST", body: { email: admin, code: mail.code() } }), env)).json()).token;
    const pw = "test-only-pw-789";
    assert.equal((await salcoGate({ request: rq("/salco-access/owner-set", { method: "POST", token: t, body: { p: pw, p2: pw } }), env, next: async () => new Response(PAGE) })).status, 200);
    const post = (hdr, u = SW_USER) => salcoGate({ request: new Request(ORIGIN + "/salco-access/login", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded", "CF-Connecting-IP": "203.0.113.11", ...hdr }, body: new URLSearchParams({ u, p: pw }).toString() }), env, next: async () => new Response(PAGE) });
    assert.equal((await post({ Origin: "null", "Sec-Fetch-Site": "same-origin" })).status, 303, "in-app browser");
    assert.equal((await post({})).status, 303, "no Origin, no Sec-Fetch-Site");
    assert.equal((await post({ Origin: "https://evil.example" })).status, 403);
    assert.equal((await post({ Origin: "null", "Sec-Fetch-Site": "cross-site" })).status, 403);
    assert.equal((await post({ Origin: ORIGIN }, admin.toUpperCase())).status, 303, "the admin mailbox works as the username too");
  } finally { mail.restore(); }
});
