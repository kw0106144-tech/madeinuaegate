import test from "node:test";
import assert from "node:assert/strict";
import { sendMail, mailOn } from "../_lib/mail.js";

test("relay: with MAIL_RELAY_TOKEN the message goes to the VPS relay, not Resend", async () => {
  const calls = []; const real = globalThis.fetch;
  globalThis.fetch = async (url, init) => { calls.push({ url: String(url), init }); return new Response(JSON.stringify({ ok: true, id: "ABC123" }), { status: 200 }); };
  try {
    const env = { MAIL_RELAY_TOKEN: "tok-test", RESEND_API_KEY: "re_x" };
    assert.equal(mailOn(env), true);
    const r = await sendMail(env, { to: "a@example.com", subject: "s", text: "t", html: "<p>t</p>", log: false });
    assert.deepEqual(r, { sent: true, id: "ABC123" });
    assert.equal(calls.length, 1); assert.match(calls[0].url, /srv2142320\.hstgr\.cloud\/mua-mail-/);
    assert.equal(calls[0].init.headers["X-Relay-Token"], "tok-test");
    const b = JSON.parse(calls[0].init.body); assert.equal(b.from, "no-reply@madeinuaegate.ae"); assert.equal(b.to, "a@example.com"); assert.equal(b.reply_to, "info@madeinuaegate.ae");
  } finally { globalThis.fetch = real; }
});

test("relay: a refusal or no id is never 'sent'", async () => {
  const real = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({ ok: false, error: "auth" }), { status: 403 });
  try { const r = await sendMail({ MAIL_RELAY_TOKEN: "x" }, { to: "a@example.com", subject: "s", text: "t", log: false }); assert.equal(r.sent, false); assert.equal(r.error, "relay 403"); }
  finally { globalThis.fetch = real; }
});

test("no key and no relay: mail_off", async () => { assert.equal(mailOn({}), false); assert.deepEqual(await sendMail({}, { to: "a@example.com", subject: "s" }), { sent: false, error: "mail_off" }); });
