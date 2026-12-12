// robots.txt rules for the source check (functions/_lib/robots.js, tools/intel_check_sources.mjs; owner 2026-12-12).
import { test } from "node:test";
import assert from "node:assert/strict";
import { parse, allowed } from "../_lib/robots.js";
import { feedsAndTerms, AGENT } from "../../tools/intel_check_sources.mjs";

test("robots.txt: our group, else *; longest rule wins; Allow wins a tie; wildcards", () => {
  const g = parse("User-agent: *\nDisallow: /tenders/\nAllow: /tenders/public\n\nUser-agent: BadBot\nDisallow: /\n# comment\n");
  assert.equal(allowed(g, AGENT, "/"), true);
  assert.equal(allowed(g, AGENT, "/tenders/list"), false);
  assert.equal(allowed(g, AGENT, "/tenders/public/1"), true);
  assert.equal(allowed(g, "BadBot/2", "/"), false);
  assert.equal(allowed(parse("User-agent: *\nDisallow: /\n"), AGENT, "/x"), false, "a site that disallows all");
  assert.equal(allowed(parse("User-agent: *\nDisallow:\n"), AGENT, "/x"), true, "an empty Disallow allows all");
  assert.equal(allowed(parse("User-agent: *\nDisallow: /*.pdf$\n"), AGENT, "/a/b.pdf"), false);
  assert.equal(allowed(parse("User-agent: *\nDisallow: /*.pdf$\n"), AGENT, "/a/b.pdf?x"), true);
  assert.equal(allowed(parse("User-agent: madeingate-sourcecheck\nDisallow: /\nUser-agent: *\nAllow: /\n"), AGENT, "/"), false, "our own group wins");
  assert.equal(allowed(parse(""), AGENT, "/"), true);
  const two = parse("User-agent: a\nUser-agent: *\nDisallow: /x\n");
  assert.equal(allowed(two, AGENT, "/x"), false, "one group for several agents");
});

test("the source check finds a declared feed and a terms link, and nothing else", () => {
  const r = feedsAndTerms('<link rel="alternate" type="application/rss+xml" href="/feed.xml"><a href="/about">من نحن</a><a href="/ar/terms">الشروط والأحكام</a>', "https://ex.gov.sa/ar/");
  assert.equal(r.feed, "https://ex.gov.sa/feed.xml"); assert.equal(r.terms_link, "https://ex.gov.sa/ar/terms");
  assert.deepEqual(feedsAndTerms("<p>nothing</p>", "https://ex.ae/"), { feed: "", terms_link: "" });
});
