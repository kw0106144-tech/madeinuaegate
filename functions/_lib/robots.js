/* robots.txt (RFC 9309) for the source check (tools/intel_check_sources.mjs, owner 2026-12-12: «احترم شروط الاستخدام، وملفات robots.txt»):
   parse(text) -> groups; allowed(groups, agent, path) -> true | false.
   The group of our own agent token wins, else the group of "*"; within it the longest matching rule wins, and Allow wins a tie.
   "*" in a rule matches any run of characters and a final "$" anchors the end. No group for us, or no robots.txt (404), allows all;
   the caller treats any other failure (401/403, 5xx, a timeout) as "not allowed" (the RFC's "unreachable": assume full disallow). */
export function parse(text) {
  const groups = []; let cur = null, lastWasAgent = false;
  for (const raw of String(text || "").split(/\r?\n/)) {
    const line = raw.replace(/#.*/, "").trim(); if (!line) continue;
    const i = line.indexOf(":"); if (i < 0) continue;
    const key = line.slice(0, i).trim().toLowerCase(), val = line.slice(i + 1).trim();
    if (key === "user-agent") {
      if (!cur || !lastWasAgent) { cur = { agents: [], rules: [] }; groups.push(cur); }
      cur.agents.push(val.toLowerCase()); lastWasAgent = true;
    } else {
      lastWasAgent = false;
      if (!cur) continue;
      if (key === "allow" || key === "disallow") cur.rules.push({ allow: key === "allow", path: val });
    }
  }
  return groups;
}
function rx(path) {
  const end = path.endsWith("$"), p = end ? path.slice(0, -1) : path;
  return new RegExp("^" + p.split("*").map(s => s.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join(".*") + (end ? "$" : ""));
}
export function allowed(groups, agent, path) {
  const a = String(agent || "").toLowerCase(), p = path || "/";
  let g = groups.filter(x => x.agents.some(n => n !== "*" && a.includes(n)));
  if (!g.length) g = groups.filter(x => x.agents.includes("*"));
  if (!g.length) return true;
  let best = null;
  for (const r of g.flatMap(x => x.rules)) {
    if (r.path === "") continue;                       // "Disallow:" with nothing allows all
    if (!rx(r.path).test(p)) continue;
    const len = r.path.length;
    if (!best || len > best.len || (len === best.len && r.allow && !best.allow)) best = { len, allow: r.allow };
  }
  return best ? best.allow : true;
}
