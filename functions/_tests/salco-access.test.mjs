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
