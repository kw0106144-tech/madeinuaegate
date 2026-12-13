// node --test functions/_tests/prepared-matches.test.mjs — the opportunities prepared for an invited company (khaled 2026-12-13, fpgulf.com).
import { test } from "node:test";
import assert from "node:assert/strict";
import { PREPARED, preparedFor, itemState } from "../_lib/prepared-matches.js";
import { memberOut } from "../_lib/auth.js";

const AT = Date.parse("2026-12-13T20:00:00Z");

test("only the company's domain or name gets the list", () => {
  assert.ok(preparedFor("ops@fpgulf.com", "", AT));
  assert.ok(preparedFor("OPS@FPGULF.COM", "", AT));
  assert.ok(preparedFor("x@gmail.com", "Frontier Pitts Middle East", AT));
  assert.equal(preparedFor("x@notfpgulf.com", "Acme", AT), null);
  assert.equal(preparedFor("x@fpgulf.com.evil.com", "", AT), null);
  assert.equal(preparedFor("", "", AT), null);
});

test("every item keeps its original link or none, never a made-up one", () => {
  for (const p of PREPARED) for (const it of p.items) {
    assert.ok(it.title && it.ref, "title and reference");
    assert.ok(it.source === "" || /^https:\/\//.test(it.source), it.ref);
    assert.ok(it.fit === "direct" || it.fit === "partial" || (it.fit === "estimated" && it.kind === "project"), it.ref);
  }
});

test("a closed item is never shown as open; undated and old items say so", () => {
  assert.equal(itemState({ deadline: "2026-12-15" }, "2026-12-13"), "open");
  assert.equal(itemState({ deadline: "2026-12-13" }, "2026-12-13"), "open");
  assert.equal(itemState({ deadline: "2026-12-12" }, "2026-12-13"), "closed");
  assert.equal(itemState({ deadline: "", published: "2026-09-09" }, "2026-12-13"), "undated");
  assert.equal(itemState({ deadline: "", published: "2025-06-25" }, "2026-12-13"), "old");
  const later = preparedFor("a@fpgulf.com", "", Date.parse("2026-12-16T08:00:00Z"));
  assert.equal(later.items.find(i => i.ref === "820902-2").state, "closed");
  const p = preparedFor("a@fpgulf.com", "", AT);
  assert.deepEqual(p.counts, { open: 18, undated: 2, projects: 8, closed: 13 });
  assert.equal(p.items[0].state, "open");
  for (const it of p.items.filter(i => i.state === "open")) assert.ok(it.deadline >= p.day);
});

test("a project is an estimated need, never an RFQ, with no deadline", () => {
  const p = preparedFor("a@fpgulf.com", "", AT);
  const pj = p.items.filter(i => i.kind === "project");
  assert.ok(pj.length > 0);
  for (const it of pj) { assert.equal(it.state, "project"); assert.equal(it.fit, "estimated"); assert.equal(it.deadline, ""); assert.ok(/^https:\/\//.test(it.source), it.ref); }
  for (const it of p.items.filter(i => i.kind !== "project")) assert.notEqual(it.fit, "estimated");
  const order = p.items.map(i => i.state), firstProject = order.indexOf("project"), lastOpen = order.lastIndexOf("open");
  assert.ok(lastOpen < firstProject);
});

test("memberOut carries the list only for that company", () => {
  assert.ok(memberOut({ id: "u1", email: "a@fpgulf.com" }).prepared);
  assert.equal("prepared" in memberOut({ id: "u2", email: "b@example.com" }), false);
});
