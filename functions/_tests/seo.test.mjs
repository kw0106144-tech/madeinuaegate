// node --test functions/_tests/*.test.mjs — search engines and AI search assistants are never refused by the copier rule, and the
// English version of a page (?lang=en) gets its own head: lang/dir, canonical, og:url, og:locale and the English title and description.
import test from "node:test";
import assert from "node:assert/strict";
import { onRequest as gate, COPIER, enHead, pageKey } from "../_middleware.js";

const BOTS = [
  "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
  "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Googlebot/2.1; +http://www.google.com/bot.html) Chrome/131.0.6778.204 Safari/537.36",
  "Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)",
  "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; OAI-SearchBot/1.0; +https://openai.com/searchbot",
  "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ChatGPT-User/1.0; +https://openai.com/bot",
  "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; GPTBot/1.2; +https://openai.com/gptbot",
  "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; PerplexityBot/1.0; +https://perplexity.ai/perplexitybot)",
  "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Perplexity-User/1.0; +https://perplexity.ai/perplexity-user)",
  "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; ClaudeBot/1.0; +claudebot@anthropic.com)",
  "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Claude-SearchBot/1.0; +https://www.anthropic.com)",
  "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Claude-User/1.0; +Claude-User@anthropic.com)",
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15 (Applebot/0.1; +http://www.apple.com/go/applebot)",
  "DuckDuckBot/1.1; (+http://duckduckgo.com/duckduckbot.html)",
  "Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.6778.204 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
  "Google-Extended",
];

test("COPIER never matches a search engine or an AI search assistant", () => {
  for (const ua of BOTS) assert.equal(COPIER.test(ua), false, ua);
  assert.equal(COPIER.test("Mozilla/4.5 (compatible; HTTrack 3.0x; Windows 98)"), true);
});

const HEAD = '<!doctype html>\n<html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>عن المنصة – صنع في الإمارات</title>\n<meta name="description" content="وصف">\n'
  + '<link rel="canonical" href="https://madeinuaegate.ae/about">\n<meta property="og:locale" content="ar_AE">\n<meta property="og:locale:alternate" content="en_US">\n'
  + '<meta property="og:title" content="عن المنصة – صنع في الإمارات">\n<meta property="og:description" content="وصف">\n<meta property="og:url" content="https://madeinuaegate.ae/about">\n'
  + '<meta name="twitter:title" content="عن المنصة – صنع في الإمارات">\n<meta name="twitter:description" content="وصف">\n</head><body><p>عن المنصة</p></body></html>';

test("enHead: the English head of a page, the body left alone", () => {
  const h = enHead(HEAD, "/about", { t: "About – Made in UAE", d: 'The "platform" & more' });
  assert.match(h, /<html lang="en" dir="ltr">/);
  assert.match(h, /<link rel="canonical" href="https:\/\/madeinuaegate\.ae\/about\?lang=en">/);
  assert.match(h, /<meta property="og:url" content="https:\/\/madeinuaegate\.ae\/about\?lang=en">/);
  assert.match(h, /<meta property="og:locale" content="en_US">/);
  assert.match(h, /<meta property="og:locale:alternate" content="ar_AE">/);
  assert.match(h, /<title>About – Made in UAE<\/title>/);
  assert.match(h, /<meta name="description" content="The &quot;platform&quot; &amp; more">/);
  assert.match(h, /<meta name="twitter:title" content="About – Made in UAE">/);
  assert.match(h, /<body><p>عن المنصة<\/p><\/body>/);
  const k = enHead(HEAD, "/about", null);  // no English text: the Arabic title stays (the browser translates it)
  assert.match(k, /<title>عن المنصة – صنع في الإمارات<\/title>/);
  assert.match(k, /hreflang|canonical" href="https:\/\/madeinuaegate\.ae\/about\?lang=en"/);
  assert.equal(pageKey("/"), "/"); assert.equal(pageKey("/index.html"), "/"); assert.equal(pageKey("/home"), "/"); assert.equal(pageKey("/about.html"), "/about");
  assert.match(enHead(HEAD, "/", null), /canonical" href="https:\/\/madeinuaegate\.ae\/\?lang=en"/);
});

test("enHead: the page's <title> that site.py writes right after </head> (before the page's markup) gets the English title too", () => {
  const SITE = '<!doctype html>\n<html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="description" content="وصف">\n<link rel="canonical" href="https://madeinuaegate.ae/project-news">\n'
    + '<meta property="og:title" content="أخبار المشاريع – صنع في الإمارات">\n</head><body><script>window.I18N_V="?v=1";</script><script>var a="</title>";</script><title>أخبار المشاريع – صنع في الإمارات</title>\n'
    + '<style>a{}</style><div dir="rtl" lang="ar"><svg><title>شعار</title></svg><p>أخبار</p></div></body></html>';
  const h = enHead(SITE, "/project-news", { t: "Project News – Made in UAE", d: "Project news" });
  assert.match(h, /<\/script><title>Project News – Made in UAE<\/title>/);
  assert.doesNotMatch(h, /<title>أخبار المشاريع/);
  assert.match(h, /<svg><title>شعار<\/title><\/svg>/, "a title inside the page's markup is left alone");
  assert.match(h, /<meta property="og:title" content="Project News – Made in UAE">/);
  const noTop = SITE.replace('<title>أخبار المشاريع – صنع في الإمارات</title>\n', "");
  assert.match(enHead(noTop, "/project-news", { t: "X" }), /<svg><title>شعار<\/title><\/svg>/, "no page title: nothing in the markup is touched");

  /* a page the build gave no English pair: ?lang=en keeps the Arabic canonical (the hreflang set names no English page) */
  const AR = HEAD.replace('<link rel="canonical" href="https://madeinuaegate.ae/about">', '<link rel="canonical" href="https://madeinuaegate.ae/about">\n<link rel="alternate" hreflang="ar-AE" href="https://madeinuaegate.ae/about">\n<!-- https://madeinuaegate.ae/about: no English pair -->');
  assert.match(enHead(AR, "/about", null), /<link rel="canonical" href="https:\/\/madeinuaegate\.ae\/about">/);
  const EN = AR.replace("<!-- https://madeinuaegate.ae/about: no English pair -->", '<link rel="alternate" hreflang="en" href="https://madeinuaegate.ae/about?lang=en">');
  assert.match(enHead(EN, "/about", null), /<link rel="canonical" href="https:\/\/madeinuaegate\.ae\/about\?lang=en">/);
});

test("middleware: ?lang=en gets the English head; the Arabic page and the private pages are left alone", async () => {
  const env = { ASSETS: { fetch: async u => (String(u).endsWith("/seo-en.json") ? new Response(JSON.stringify({ "/about": { t: "About – Made in UAE", d: "About the platform" } }), { headers: { "Content-Type": "application/json" } }) : new Response("no", { status: 404 })) } };
  const page = async () => new Response(HEAD, { status: 200, headers: { "Content-Type": "text/html; charset=utf-8", ETag: '"abc"' } });
  const go = url => gate({ request: new Request(url, { headers: { "User-Agent": BOTS[0] } }), env, next: page, waitUntil: () => {} });
  let r = await go("https://madeinuaegate.ae/about?lang=en");
  assert.equal(r.status, 200);
  let b = await r.text();
  assert.match(b, /<title>About – Made in UAE<\/title>/); assert.match(b, /about\?lang=en/);
  assert.equal(r.headers.get("Content-Language"), "en"); assert.equal(r.headers.get("ETag"), 'W/"en-abc"');
  r = await go("https://madeinuaegate.ae/about");
  b = await r.text();
  assert.match(b, /<title>عن المنصة – صنع في الإمارات<\/title>/); assert.equal(r.headers.get("ETag"), '"abc"');
  r = await go("https://madeinuaegate.ae/dashboard?lang=en");
  b = await r.text();
  assert.doesNotMatch(b, /lang=en/);
});
