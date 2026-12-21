/* The Salco Woods opportunities page (salco-woods.html, salco.part.py) behind a username and password (khaled 2026-12-20:
   «متخليهاش تفتح لاي حد … اعملها username وباسوورد»). Handled in functions/_middleware.js before anything else answers:
   - GET /salco-woods (or .html) with a valid session cookie → the page; without one → the sign-in form (the page itself is never sent);
   - POST /salco-access/login  → checks the username and password, sets the session cookie (7 days), back to the page;
   - GET /salco-access/request → while no password is set, the site makes a one-time link (only its SHA-256 is stored, salco_setup,
     24 hours) and mails it to the owner's address OWNER_TO (one mail per 10 minutes); nobody else ever sees the link;
   - GET|POST /salco-access/setup?t=… → the owner sets the password himself, once, with that link (the salco_access row is the lock);
   - GET /salco-access/owner + POST /salco-access/owner-set → the owner sets or changes it from his signed-in /admin session, no e-mail
     (khaled 2026-12-21: «أضيف الزرار»): the page sends the admin's own Bearer (localStorage mig-tok); the server checks the session and
     the admin mailbox (auth.js), never a team-portal account. A new password ends every open session (new skey).
   D1 table salco_access (schema/salco-access.sql; created here too if the schema step has not run). The password is stored as
   PBKDF2-SHA256 (salt, 100 000 rounds); the session cookie is an HMAC with a random key kept in the same row, so a new password ends
   every open session. Failed sign-ins are slowed per address in this isolate. Without D1 the page stays closed. */
import { sendMail } from "./mail.js";
import { authMember, isAdminEmail } from "./auth.js";
export const SW_USER = "salcowoods";
const OWNER_TO = "m.alhusiny@gmail.com";   // khaled's reports address (owner 2026-12-20)
const COOKIE = "sw_access";
const ITER = 100000;
const enc = new TextEncoder();
const hex = b => Array.from(new Uint8Array(b), x => x.toString(16).padStart(2, "0")).join("");
const rnd = n => hex(crypto.getRandomValues(new Uint8Array(n)));
const sha = async s => hex(await crypto.subtle.digest("SHA-256", enc.encode(s)));
async function pbkdf2(pw, salt, iter) {
  const k = await crypto.subtle.importKey("raw", enc.encode(pw), "PBKDF2", false, ["deriveBits"]);
  return hex(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: enc.encode(salt), iterations: iter }, k, 256));
}
async function hmac(key, msg) {
  const k = await crypto.subtle.importKey("raw", enc.encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", k, enc.encode(msg)));
}
function same(a, b) { a = String(a); b = String(b); if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; }
async function row(env) {
  if (!env || !env.DB) return null;
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS salco_access (user TEXT PRIMARY KEY, salt TEXT NOT NULL, hash TEXT NOT NULL, iter INTEGER NOT NULL, skey TEXT NOT NULL, set_at INTEGER NOT NULL)").run();
  await env.DB.prepare("CREATE TABLE IF NOT EXISTS salco_setup (th TEXT PRIMARY KEY, exp INTEGER NOT NULL, made INTEGER NOT NULL)").run();
  return await env.DB.prepare("SELECT user, salt, hash, iter, skey FROM salco_access WHERE user = ?").bind(SW_USER).first();
}
function cookieOf(request) {
  const c = request.headers.get("Cookie") || "", m = c.match(new RegExp("(?:^|;\\s*)" + COOKIE + "=([^;]+)"));
  return m ? m[1] : "";
}
async function validSession(env, request) {
  const v = cookieOf(request); if (!v) return false;
  const [exp, sig] = v.split(".");
  if (!/^\d{13}$/.test(exp || "") || Number(exp) < Date.now()) return false;
  const r = await row(env).catch(() => null); if (!r) return false;
  return same(sig || "", await hmac(r.skey, SW_USER + "|" + exp));
}
const SEC = { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow", "Referrer-Policy": "same-origin", "X-Content-Type-Options": "nosniff", "X-Frame-Options": "SAMEORIGIN", "Content-Security-Policy": "frame-ancestors 'self'; object-src 'none'; base-uri 'self'; form-action 'self'" };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
function shell(title, inner, status = 200, extra = {}) {
  const html = '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex, nofollow"><title>' + esc(title) + ' – صنع في الإمارات</title><style>body{margin:0;font:16px/1.7 system-ui,"Segoe UI",Tahoma,sans-serif;background:#f4f7f5;color:#1d2a22;display:grid;place-items:center;min-height:100vh;padding:16px;box-sizing:border-box}main{background:#fff;border:1px solid #dfe7e1;border-radius:16px;padding:26px 22px;width:min(100%,380px);box-shadow:0 10px 30px -18px rgba(0,0,0,.3)}h1{font-size:1.25rem;margin:0 0 6px;color:#00532a}p{margin:0 0 14px;color:#51605a;font-size:.95rem}label{display:block;font-weight:700;margin:12px 0 4px}input{width:100%;box-sizing:border-box;font:inherit;padding:11px 12px;border:1px solid #c9d4cc;border-radius:10px}button{margin-top:18px;width:100%;font:inherit;font-weight:800;border:0;border-radius:10px;padding:12px;background:#00843d;color:#fff;cursor:pointer}.err{background:#fde8e6;color:#8a2a20;border-radius:10px;padding:9px 12px;font-weight:700}.ok{background:#e3f7ea;color:#0b6b35;border-radius:10px;padding:9px 12px;font-weight:700}small{color:#6b7a72}</style></head><body><main>' + inner + '</main></body></html>';
  return new Response(html, { status, headers: { ...SEC, ...extra } });
}
function loginForm(err, status = 200) {
  return shell("دخول", '<h1>صفحة خاصة</h1><p>الصفحة دي متاحة بعد تسجيل الدخول.</p>' + (err ? '<div class="err" role="alert">' + esc(err) + '</div>' : "") +
    '<form method="post" action="/salco-access/login"><label for="u">اسم المستخدم</label><input id="u" name="u" autocomplete="username" autocapitalize="off" spellcheck="false" required>' +
    '<label for="p">كلمة المرور</label><input id="p" name="p" type="password" autocomplete="current-password" required><button type="submit">دخول</button></form>', status);
}
const FAILS = new Map();   // ip → [count, until]
function slowed(ip) { const f = FAILS.get(ip); return f && f[0] >= 8 && f[1] > Date.now(); }
function fail(ip) { const f = FAILS.get(ip) || [0, 0]; FAILS.set(ip, [f[1] > Date.now() ? f[0] + 1 : 1, Date.now() + 15 * 60e3]); if (FAILS.size > 5000) FAILS.clear(); }
/* a sign-in sent from this site's own form: mobile and in-app browsers send «Origin: null» on a form post (and some send none); then
   the browser's own Sec-Fetch-Site says where it came from. A post from another site is still refused. */
function fromSite(request, url) {
  const o = request.headers.get("Origin") || "", sfs = (request.headers.get("Sec-Fetch-Site") || "").toLowerCase();
  if (o && o !== "null") return o === url.origin;
  return !sfs || sfs === "same-origin" || sfs === "none";
}
async function form(request) { try { return Object.fromEntries(new URLSearchParams(await request.text())); } catch (e) { return {}; } }

/* null: not ours, go on. A Response: answer with it. */
export async function salcoGate(context) {
  const { request, env } = context, url = new URL(request.url), path = url.pathname, m = request.method;
  const page = /^\/salco-woods(\.html)?\/?$/.test(path);
  if (!page && !path.startsWith("/salco-access/")) return null;
  const ip = request.headers.get("CF-Connecting-IP") || "?";
  if (page) {
    if (m !== "GET" && m !== "HEAD") return new Response("Method not allowed", { status: 405, headers: { Allow: "GET, HEAD", "Cache-Control": "no-store" } });
    if (await validSession(env, request).catch(() => false)) {
      const res = await context.next();
      const h = new Headers(res.headers); h.set("Cache-Control", "no-store, private"); h.set("X-Robots-Tag", "noindex, nofollow"); h.set("Referrer-Policy", "same-origin");
      return new Response(res.body, { status: res.status, statusText: res.statusText, headers: h });
    }
    return loginForm("", 401);
  }
  if (path === "/salco-access/login") {
    if (m !== "POST") return Response.redirect(url.origin + "/salco-woods", 303);
    if (!fromSite(request, url)) return loginForm("الطلب مش من الموقع.", 403);
    if (slowed(ip)) return loginForm("محاولات كتير غلط. جرّب بعد ربع ساعة.", 429);
    const b = await form(request), r = await row(env).catch(() => null);
    if (!r) return loginForm("الدخول مش متاح دلوقتي.", 503);
    const un = String(b.u || "").trim().toLowerCase(), okUser = same(un, SW_USER) || isAdminEmail(env, un);
    const okPw = same(await pbkdf2(String(b.p || ""), r.salt, r.iter), r.hash);
    if (!okUser || !okPw) { fail(ip); return loginForm("اسم المستخدم أو كلمة المرور غلط.", 401); }
    FAILS.delete(ip);
    const exp = String(Date.now() + 7 * 864e5), sig = await hmac(r.skey, SW_USER + "|" + exp);
    return new Response(null, { status: 303, headers: { Location: "/salco-woods", "Cache-Control": "no-store", "Set-Cookie": COOKIE + "=" + exp + "." + sig + "; Path=/; Max-Age=604800; HttpOnly; Secure; SameSite=Lax" } });
  }
  if (path === "/salco-access/logout") return new Response(null, { status: 303, headers: { Location: "/salco-woods", "Cache-Control": "no-store", "Set-Cookie": COOKIE + "=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax" } });
  if (path === "/salco-access/request") {
    if (m !== "GET" && m !== "HEAD") return new Response("Method not allowed", { status: 405, headers: { Allow: "GET" } });
    if (!env || !env.DB) return shell("رابط كلمة المرور", '<h1>غير متاح</h1><p>الخدمة مش متاحة دلوقتي.</p>', 503);
    const r = await row(env);
    if (r) return shell("رابط كلمة المرور", '<h1>كلمة المرور متعيّنة</h1><p>كلمة المرور اتعيّنت قبل كده.</p><p><a href="/salco-woods">الدخول</a></p>', 410);
    const last = await env.DB.prepare("SELECT MAX(made) AS t FROM salco_setup").first();
    if (last && last.t && Date.now() - last.t < 10 * 60e3) return shell("رابط كلمة المرور", '<h1>الرابط اتبعت</h1><p>رابط تعيين كلمة المرور اتبعت لإيميل صاحب المنصة من أقل من 10 دقايق.</p>');
    if (m === "HEAD") return new Response(null, { status: 200, headers: { "Cache-Control": "no-store" } });
    const t = rnd(32), now = Date.now();
    await env.DB.prepare("DELETE FROM salco_setup WHERE exp < ?").bind(now).run();
    await env.DB.prepare("INSERT INTO salco_setup (th, exp, made) VALUES (?, ?, ?)").bind(await sha(t), now + 864e5, now).run();
    const link = url.origin + "/salco-access/setup?t=" + t;
    const sent = await sendMail(env, { to: OWNER_TO, subject: "تعيين كلمة مرور صفحة فرص Salco Woods", log: { kind: "salco_setup", company: "", what: "set-password link" },
      text: "اسم المستخدم: " + SW_USER + "\n\nاختار كلمة المرور من الرابط ده (مرة واحدة، صالح 24 ساعة):\n" + link + "\n\nبعدها افتح الصفحة: " + url.origin + "/salco-woods",
      html: '<div dir="rtl" style="font-family:Arial,sans-serif;font-size:15px;line-height:1.8"><p>اسم المستخدم: <b dir="ltr">' + SW_USER + '</b></p><p>اختار كلمة المرور من الرابط ده (مرة واحدة، صالح 24 ساعة):<br><a href="' + link + '">تعيين كلمة المرور</a></p><p>بعدها افتح الصفحة: <a href="' + url.origin + '/salco-woods">' + url.origin + '/salco-woods</a></p></div>' });
    if (!sent || !sent.sent) { await env.DB.prepare("DELETE FROM salco_setup WHERE th = ?").bind(await sha(t)).run(); return shell("رابط كلمة المرور", '<h1>ماتبعتش</h1><p>الإيميل ماتبعتش دلوقتي (' + esc(String((sent && sent.error) || "?").slice(0, 80)) + ').</p>', 503); }
    return shell("رابط كلمة المرور", '<h1>الرابط اتبعت</h1><p>رابط تعيين كلمة المرور اتبعت لإيميل صاحب المنصة.</p>');
  }
  if (path === "/salco-access/setup") {
    const t = url.searchParams.get("t") || "";
    if (!env || !env.DB) return shell("تعيين كلمة المرور", '<h1>غير متاح</h1><p>تعيين كلمة المرور مش متاح دلوقتي.</p>', 503);
    const r = await row(env).catch(() => undefined);
    if (r === undefined) return shell("تعيين كلمة المرور", '<h1>غير متاح</h1><p>تعيين كلمة المرور مش متاح دلوقتي.</p>', 503);
    const tr = /^[0-9a-f]{64}$/.test(t) ? await env.DB.prepare("SELECT exp FROM salco_setup WHERE th = ?").bind(await sha(t)).first() : null;
    const live = !!(tr && tr.exp > Date.now());
    if (!live || r) return shell("تعيين كلمة المرور", '<h1>الرابط ده مش شغال</h1><p>الرابط انتهى أو اتستخدم قبل كده.</p>', 410);
    const box = err => shell("تعيين كلمة المرور", '<h1>تعيين كلمة المرور</h1><p>اسم المستخدم: <b dir="ltr">' + SW_USER + '</b></p>' + (err ? '<div class="err" role="alert">' + esc(err) + '</div>' : "") +
      '<form method="post" action="/salco-access/setup?t=' + t + '"><input type="hidden" name="u" value="' + SW_USER + '" autocomplete="username"><label for="p">كلمة المرور الجديدة</label><input id="p" name="p" type="password" autocomplete="new-password" minlength="10" required>' +
      '<label for="p2">اكتبها تاني</label><input id="p2" name="p2" type="password" autocomplete="new-password" minlength="10" required><small>10 حروف على الأقل.</small><button type="submit">حفظ</button></form>', err ? 400 : 200);
    if (m === "GET" || m === "HEAD") return box("");
    if (m !== "POST") return new Response("Method not allowed", { status: 405, headers: { Allow: "GET, POST" } });
    if (!fromSite(request, url)) return box("الطلب مش من الموقع.");
    const b = await form(request), pw = String(b.p || "");
    if (pw.length < 10) return box("كلمة المرور لازم تكون 10 حروف على الأقل.");
    if (pw !== String(b.p2 || "")) return box("الكلمتين مش زي بعض.");
    const salt = rnd(16), hash = await pbkdf2(pw, salt, ITER), skey = rnd(32);
    const ins = await env.DB.prepare("INSERT OR IGNORE INTO salco_access (user, salt, hash, iter, skey, set_at) VALUES (?, ?, ?, ?, ?, ?)").bind(SW_USER, salt, hash, ITER, skey, Date.now()).run();
    await env.DB.prepare("DELETE FROM salco_setup").run();
    if (!ins || !ins.meta || ins.meta.changes !== 1) return shell("تعيين كلمة المرور", '<h1>الرابط ده مش شغال</h1><p>الرابط اتستخدم قبل كده.</p>', 410);
    return shell("تعيين كلمة المرور", '<h1>تم الحفظ</h1><div class="ok">كلمة المرور اتحفظت.</div><p style="margin-top:14px">ادخل الصفحة باسم المستخدم <b dir="ltr">' + SW_USER + '</b> وكلمة المرور اللي اخترتها.</p><p><a href="/salco-woods">فتح صفحة الفرص</a></p>');
  }
  if (path === "/salco-access/owner") {
    if (m !== "GET" && m !== "HEAD") return new Response("Method not allowed", { status: 405, headers: { Allow: "GET" } });
    return shell("كلمة مرور صفحة Salco Woods", '<h1>كلمة مرور صفحة Salco Woods</h1><p>للإدارة فقط، من جلسة لوحة الإدارة على الجهاز ده. اسم المستخدم: <b dir="ltr">' + SW_USER + '</b></p><div id="msg" role="status"></div>' +
      '<form id="f"><input type="hidden" name="u" value="' + SW_USER + '" autocomplete="username"><label for="p">كلمة المرور الجديدة</label><input id="p" type="password" autocomplete="new-password" minlength="10" required>' +
      '<label for="p2">اكتبها تاني</label><input id="p2" type="password" autocomplete="new-password" minlength="10" required><small>10 حروف على الأقل.</small><button type="submit">حفظ</button></form>' +
      '<p style="margin-top:14px"><a href="/admin">لوحة الإدارة</a> · <a href="/salco-woods">فتح الصفحة</a></p>' +
      '<script>(function(){var f=document.getElementById("f"),msg=document.getElementById("msg");function say(c,t){msg.className=c;msg.textContent=t;}' +
      'var tk="";try{tk=localStorage.getItem("mig-tok")||"";}catch(e){}if(!tk){say("err","ادخل لوحة الإدارة الأول على الجهاز ده، وبعدين ارجع للصفحة دي.");}' +
      'f.addEventListener("submit",function(e){e.preventDefault();var p=document.getElementById("p").value,p2=document.getElementById("p2").value;if(p.length<10){say("err","كلمة المرور لازم تكون 10 حروف على الأقل.");return;}if(p!==p2){say("err","الكلمتين مش زي بعض.");return;}' +
      'say("","جاري الحفظ…");fetch("/salco-access/owner-set",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+tk},body:JSON.stringify({p:p,p2:p2}),cache:"no-store"}).then(function(r){return r.json().catch(function(){return {};}).then(function(j){return [r.status,j];});}).then(function(a){' +
      'if(a[0]===200){f.reset();say("ok","كلمة المرور اتحفظت. ادخل الصفحة باسم المستخدم '+SW_USER+' وكلمة المرور دي.");}else if(a[0]===401||a[0]===403){say("err","جلسة الإدارة مش شغالة على الجهاز ده. ادخل لوحة الإدارة الأول.");}else{say("err",(a[1]&&a[1].error)||"ماتحفظتش، جرّب تاني.");}},function(){say("err","مافيش اتصال، جرّب تاني.");});});})();</script>');
  }
  if (path === "/salco-access/owner-set") {
    const J = (st, o) => new Response(JSON.stringify(o), { status: st, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
    if (m !== "POST") return J(405, { error: "POST only" });
    if (!fromSite(request, url)) return J(403, { error: "origin" });
    if (!env || !env.DB) return J(503, { error: "الخدمة مش متاحة دلوقتي." });
    if (slowed(ip)) return J(429, { error: "محاولات كتير. جرّب بعد ربع ساعة." });
    const me = await authMember(request, env).catch(() => null);
    if (!me || me._portal || !isAdminEmail(env, me.email)) { fail(ip); return J(me ? 403 : 401, { error: "للإدارة فقط." }); }
    let b = {}; try { b = JSON.parse(await request.text()); } catch (e) { b = {}; }
    const pw = String((b && b.p) || "");
    if (pw.length < 10 || pw.length > 200) return J(400, { error: "كلمة المرور لازم تكون من 10 حروف على الأقل." });
    if (pw !== String((b && b.p2) || "")) return J(400, { error: "الكلمتين مش زي بعض." });
    await row(env);
    const salt = rnd(16), hash = await pbkdf2(pw, salt, ITER), skey = rnd(32);
    await env.DB.prepare("INSERT OR REPLACE INTO salco_access (user, salt, hash, iter, skey, set_at) VALUES (?, ?, ?, ?, ?, ?)").bind(SW_USER, salt, hash, ITER, skey, Date.now()).run();
    await env.DB.prepare("DELETE FROM salco_setup").run();
    return J(200, { ok: true, user: SW_USER });
  }
  return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
}
