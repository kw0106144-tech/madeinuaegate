// node --test functions/_tests/  — /api/pay: the public invoice view, bank transfer (2026-11-26) and card payment
// through N-Genius again when its keys are set (owner 2026-12-15), fail soft without D1; the N-Genius adapter helpers (code kept, unused).
import test from "node:test";
import assert from "node:assert/strict";
import { onRequest as inquiries } from "../api/inquiries/[[path]].js";
import { onRequest as pay } from "../api/pay/[[path]].js";
import { ngClassify, okPayPage, ngConfig } from "../_lib/pay-ngenius.js";
import { returnQuery } from "../_lib/pay.js";
import { envOf, payEnv, call, signupBody, mockNgenius, OUTLET } from "./pay-helpers.mjs";

async function signup(env, plan = "basic") {
  const r = await call(inquiries, env, "/api/inquiries", { method: "POST", body: signupBody({ plan }) });
  assert.equal(r.status, 201);
  return { ...r.data, t: r.data.invoice.pay_url.split("#inv=")[1] };
}
const view = (env, t, ip) => call(pay, env, "/api/pay/invoice?t=" + t, ip ? { ip } : {});
const checkout = (env, t, lang = "ar") => call(pay, env, "/api/pay/checkout", { method: "POST", body: { t, lang } });

test("public invoice view: amounts and status, bank transfer, no personal data beyond the company", async () => {
  const env = envOf(), s = await signup(env, "premium");
  const r = await view(env, s.t);
  assert.equal(r.status, 200);
  const i = r.data.invoice;
  assert.deepEqual([i.no, i.status, i.plan, i.net_minor, i.vat_minor, i.total_minor, i.currency, i.vat_bp], [s.invoice.no, "open", "premium", 2500000, 125000, 2625000, "AED", 500]);
  assert.equal(i.company, "مصنع الاختبار للصناعات");
  assert.equal(r.data.method, "bank_transfer"); assert.equal(r.data.review.state, "open");
  const txt = JSON.stringify(r.data);
  for (const pii of ["example.ae", "+971", "أحمد", "100123456700003", "CN-1234567"]) assert.ok(!txt.includes(pii), "no " + pii);
  assert.equal((await view(env, "x".repeat(32))).status, 404);
  assert.equal((await view(env, "short")).status, 404);
});

test("without the N-Genius keys online checkout is refused with the bank-transfer answer; nothing reaches the gateway", async () => {
  const env = envOf(), s = await signup(env), ng = mockNgenius({ state: "PURCHASED" });
  try {
    const r = await checkout(env, s.t);
    assert.equal(r.status, 410); assert.equal(r.data.code, "bank_transfer_only");
    assert.match(r.data.error, /الدفع بالتحويل البنكي فقط/); assert.match(r.data.error, /bank transfer only/);
    assert.equal(ng.calls.length, 0);
    assert.equal(env.DB.rows("SELECT * FROM payments").length, 0);
    assert.equal(env.DB.rows("SELECT action FROM pay_audit")[0].action, "checkout_refused");
    assert.equal((await view(env, s.t)).data.card, false);
    const back = await call(pay, env, `/api/pay/return/ngenius?t=${s.t}?ref=ord-1`);
    assert.equal(back.status, 303); assert.equal(back.headers.get("Location"), "/pay.html#inv=" + s.t);
    assert.equal((await call(pay, env, "/api/pay/webhook/ngenius", { method: "POST", body: { order: { reference: "ord-0001-aaaa-bbbb" } } })).status, 410);
    assert.equal(ng.calls.length, 0);
    assert.equal((await call(pay, env, "/api/pay/checkout")).status, 405);
  } finally { ng.restore(); }
});

test("card payment on again with the N-Genius keys (owner 2026-12-15): checkout → the gateway page; the return verifies and activates", async () => {
  const env = payEnv({ NGENIUS_ENV: "live" }), s = await signup(env), ng = mockNgenius({ state: "PURCHASED" });
  try {
    assert.equal((await view(env, s.t)).data.card, true);
    const r = await checkout(env, s.t);
    assert.equal(r.status, 200); assert.match(r.data.redirect_url, /^https:\/\/paypage\./);
    const ref = Object.keys(ng.orders)[0]; assert.ok(ref);
    assert.ok(ng.calls.some(c => /api-gateway\.ngenius-payments\.com/.test(c.url)));
    const back = await call(pay, env, `/api/pay/return/ngenius?t=${s.t}?ref=${ref}`);
    assert.equal(back.status, 303); assert.match(back.headers.get("Location"), /done=1/);
    assert.equal(env.DB.rows("SELECT status FROM invoices")[0].status, "paid");
    assert.equal((await call(pay, env, "/api/pay/health")).data.card, true);
  } finally { ng.restore(); }
});

test("fail soft without D1: 503 db_off; health says bank transfer", async () => {
  const t = "A".repeat(32);
  assert.equal((await view({}, t)).data.code, "db_off");
  assert.equal((await checkout({}, t)).data.code, "db_off");
  assert.equal((await call(pay, {}, "/api/pay/proof", { method: "POST", body: { t } })).data.code, "db_off");
  assert.deepEqual((await call(pay, {}, "/api/pay/health")).data, { ok: true, db: false, method: "bank_transfer", card: false, card_mode: "", review: false });
});

test("adapter helpers", () => {
  assert.equal(ngClassify({ _embedded: { payment: [{ state: "FAILED" }, { state: "CAPTURED", _id: "x" }] } }).status, "paid");
  assert.equal(ngClassify({ _embedded: { payment: [{ state: "DECLINED" }] } }).status, "failed");
  assert.equal(ngClassify({ _embedded: { payment: [{ state: "AWAIT_3DS" }] } }).status, "pending");
  assert.equal(ngClassify({}).status, "pending");
  assert.ok(okPayPage("https://paypage.ngenius-payments.com/?code=1"));
  for (const u of ["http://paypage.ngenius-payments.com/", "https://ngenius-payments.com.evil.io/", "https://user:pw@paypage.ngenius-payments.com/", "https://paypage.ngenius-payments.com:8443/", "javascript:alert(1)"]) assert.equal(okPayPage(u), false, u);
  assert.equal(ngConfig({ NGENIUS_API_KEY: "short", NGENIUS_OUTLET_REF: OUTLET }).ready, false);
  assert.equal(ngConfig({ NGENIUS_API_KEY: "k".repeat(20), NGENIUS_OUTLET_REF: "not-a-uuid" }).ready, false);
  assert.equal(ngConfig({ NGENIUS_ENV: "LIVE" }).host, "api-gateway.ngenius-payments.com");
  assert.equal(ngConfig({ NGENIUS_ENV: "prod" }).mode, "sandbox");
  const q = returnQuery(new URL("https://x/api/pay/return/ngenius?t=abc?ref=r1"));
  assert.deepEqual([q.get("t"), q.get("ref")], ["abc", "r1"]);
});
