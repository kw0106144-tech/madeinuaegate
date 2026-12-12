#!/usr/bin/env node
/* The source check (owner 2026-12-12: «Validate every source URL before activating automated data collection», «احترم ... ملفات
   robots.txt»): for every source of config/intel-sources.json, read the host's robots.txt once and, only when it lets us, the source's
   official page once. It records what it saw and changes nothing: no data is collected, no form is sent, nothing is signed in to.
   One request at a time per host, a pause between hosts' requests, 20 s timeout, our own agent name.
     node tools/intel_check_sources.mjs [country,...] > checks.json   (the summary goes to stderr)
   Each line of the report: {id, country, section, priority, url, robots: allowed|disallowed|no-robots|robots-error, http, final_url,
   type, feed, terms_link, error}. "feed" = an RSS/Atom link the page itself declares; "terms_link" = a link whose text or address
   names the terms of use, for the person who reads the terms (a human decides on the terms, never this script). */
import { readFileSync } from "node:fs";
import { parse, allowed } from "../functions/_lib/robots.js";

export const AGENT = "MadeInGate-SourceCheck/1.0 (+https://madeinuaegate.ae)";
const TIMEOUT = 20000, PAUSE = 1500;
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function get(url) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), TIMEOUT);
  try { return await fetch(url, { redirect: "follow", signal: c.signal, headers: { "User-Agent": AGENT, Accept: "text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.5" } }); }
  finally { clearTimeout(t); }
}
export function feedsAndTerms(html, base) {
  const h = String(html || "").slice(0, 400000), abs = u => { try { return new URL(u, base).href; } catch (e) { return ""; } };
  const feed = (h.match(/<link[^>]+type=["']application\/(?:rss|atom)\+xml["'][^>]*>/i) || [""])[0].match(/href=["']([^"']+)/i);
  let terms = "";
  for (const m of h.matchAll(/<a\b[^>]*href=["']([^"'#]+)["'][^>]*>([\s\S]{0,200}?)<\/a>/gi)) {
    const text = m[2].replace(/<[^>]+>/g, " "), hay = (m[1] + " " + text).toLowerCase();
    if (/terms|conditions|disclaimer|legal|privacy|شروط|الأحكام|إخلاء|سياسة الاستخدام/.test(hay)) { terms = abs(m[1]); if (/terms|شروط/.test(hay)) break; }
  }
  return { feed: feed ? abs(feed[1]) : "", terms_link: terms };
}
async function robotsOf(origin) {
  try {
    const r = await get(origin + "/robots.txt");
    if (r.status === 404 || r.status === 410) return { state: "no-robots", groups: [] };
    if (!r.ok) return { state: "robots-error", http: r.status };
    return { state: "ok", groups: parse(await r.text()) };
  } catch (e) { return { state: "robots-error", error: String(e && e.name) }; }
}
async function main() {
  const only = (process.argv[2] || "").split(",").filter(Boolean);
  const { sources } = JSON.parse(readFileSync(new URL("../config/intel-sources.json", import.meta.url)));
  const list = sources.filter(s => s.official_url && (!only.length || only.includes(s.country)));
  const robots = new Map(), out = [], n = { allowed: 0, disallowed: 0, "no-robots": 0, "robots-error": 0, ok: 0, failed: 0, feeds: 0 };
  for (const s of list) {
    const row = { id: s.id, country: s.country, section: s.section, priority: s.owner_priority || "", url: s.official_url, robots: "", http: 0, final_url: "", type: "", feed: "", terms_link: "", error: "" };
    let u; try { u = new URL(s.official_url); } catch (e) { row.error = "bad url"; out.push(row); n.failed++; continue; }
    if (!robots.has(u.origin)) { robots.set(u.origin, await robotsOf(u.origin)); await sleep(PAUSE); }
    const rb = robots.get(u.origin);
    row.robots = rb.state === "ok" ? (allowed(rb.groups, AGENT, u.pathname + u.search) ? "allowed" : "disallowed") : rb.state;
    n[row.robots]++;
    if (row.robots === "allowed" || row.robots === "no-robots") {
      try {
        const r = await get(s.official_url);
        row.http = r.status; row.final_url = r.url; row.type = (r.headers.get("content-type") || "").split(";")[0];
        if (r.ok && /html/.test(row.type)) Object.assign(row, feedsAndTerms(await r.text(), r.url));
        if (r.ok) n.ok++; else n.failed++;
        if (row.feed) n.feeds++;
      } catch (e) { row.error = String(e && e.name); n.failed++; }
      await sleep(PAUSE);
    }
    out.push(row);
    process.stdout.write(JSON.stringify(row) + "\n");
  }
  process.stderr.write(JSON.stringify({ sources: list.length, hosts: robots.size, ...n }) + "\n");
}
if (import.meta.url === `file://${process.argv[1]}`) main();
