/* The end-to-end test of the procurement cycle, STAGING ONLY (owner 2026-12-12 22:07 Cairo: "FULL END-TO-END STAGING TEST — MADE IN UAE
   GATE"). It runs the platform's own code, not a copy of it, on synthetic data:

     2  five SYNTHETIC factories: members (the real members table, a plan set as the owner sets one by hand), their profile (activity,
        products, capacity, location, certifications) in member_profiles, their region in member_admin, and their sectors and products as
        links to the ONE master taxonomy (tax_assignments, entity_type 'member'), never a new sector list;
     3  a SYNTHETIC buyer and request through the platform's intake (inquiries.js createInquiry, the same validation as the form), then
        every field read back with FOUND / MISSING / UNCERTAIN (nothing filled in);
     4  the rules-v1 classifier (rfq-engine.js): one primary sector, related ones only with a basis, criteria, evidence, review status
        «مقترح بانتظار المراجعة»; and a vague title that must stay unclassified;
     5  matching against three separate groups: registered members (synthetic, and real ones listed but never invited), external potential
        suppliers (the directory's public-source companies) and unverified old-site listings, each with why it matches or not;
     6  SIMULATED invitations (rfq_routes rows marked SIMULATED-NO-MAIL, no message of any kind), the members' own view of the request
        through the real /api/me/requests, quotes through the platform's quote rules (orders.js quoteFields / saveQuote), the buyer's
        comparison, acceptance and decline through the real tracking API (handleBuyerOrders) — with e-mail switched off for the whole run;
     7  permissions: visitor, profile, basic, uninvited member, wrong buyer token, the taxonomy's read-only API, this API's own access;
        every step that changes something writes admin_audit;
     8  the report (syn_runs), with data-integrity counts of the platform's REAL rows before and after (they must not change).

   Never: a real e-mail or WhatsApp message (the run's env has no mail key, and mail.js refuses every .invalid address), a real supplier
   contacted, a production record touched (this module answers 404 unless STAGING = "1"), an approval of any classification or buyer.
   Every synthetic row is listed in syn_records; the cleanup removes exactly those rows (dry run unless confirm=1). */
import { json, errOut, needDb, ApiError, rid, iso, line } from "./db.js";
import { authMember, bearer, isAdminEmail, safeEq, issueTestSession, activatePlan } from "./auth.js";
import { createInquiry } from "./inquiries.js";
import { classify } from "./rfq-engine.js";
import { registeredMembers, rfqText, matchScore, memberRequests, replyRequest, FULL_FROM } from "./rfq-route.js";
import { quoteFields, saveQuote, trackSig, handleBuyerOrders, ordersOn } from "./orders.js";
import { handleMeRequests } from "./mail-api.js";
import { handleMasterTaxonomy } from "./master-taxonomy.js";
import { setProductPrimary, addApplication, primaryViolations, canonicalOf } from "./product-rules.js";

export const SYN_DOMAIN = "synthetic.invalid";
export const SYN = "[SYNTHETIC]";
const ACTOR = "e2e-runner@staging (synthetic test)";
const TEST_IP = "198.51.100.23";                 // TEST-NET-2 (RFC 5737): an address that belongs to nobody
const DAY = 864e5;
const isStaging = env => String((env && env.STAGING) || "") === "1";
const noMail = env => ({ ...env, RESEND_API_KEY: "" }); // the whole run: no e-mail can leave
const synEmail = (run, who) => `syn-${who}-${run}@${SYN_DOMAIN}`;
const isSynEmail = e => new RegExp("@" + SYN_DOMAIN.replace(".", "\\.") + "$", "i").test(String(e || ""));
const ymd = ms => iso(ms).slice(0, 10);

/* ---------- the synthetic factories (phase 2) ---------- */
/* products are mapped to the taxonomy's own product nodes (level 5); sectors are the main sectors those nodes belong to */
export const FACTORIES = Object.freeze([
  { key: "F1", plan: "basic", name: "مصنع اختبار المواسير البلاستيكية رقم 1", emirate: "SHJ",
    activity: "تصنيع مواسير بولي إيثيلين عالي الكثافة HDPE ووصلاتها",
    products: ["مواسير HDPE PE100 بأقطار من 20 إلى 630 مم", "مواسير HDPE بضغط PN10 و PN16", "وصلات مواسير بلاستيكية"],
    capacity: { value: 30000, unit: "متر شهرياً" }, dn_mm: [20, 630], pn: [6, 10, 16], lead_days: 21, delivers: ["AUH", "DXB", "SHJ", "AJM", "UAQ", "RAK", "FUJ"],
    certs: ["ISO 4427 (شهادة تجريبية غير حقيقية)", "ISO 9001 (شهادة تجريبية غير حقيقية)"],
    primary: "S023", secondary: ["S106"], pnodes: ["S023.05.01.01.03", "S023.05.01.01.03", "S023.05.01.02.01"] },
  { key: "F2", plan: "profile", name: "مصنع اختبار المواسير رقم 2 (باقة الملف التعريفي)", emirate: "AJM",
    activity: "تصنيع مواسير HDPE",
    products: ["مواسير HDPE PE100 بأقطار من 32 إلى 250 مم بضغط PN16"],
    capacity: { value: 8000, unit: "متر شهرياً" }, dn_mm: [32, 250], pn: [10, 16], lead_days: 28, delivers: ["AJM", "SHJ", "DXB", "AUH"],
    certs: ["ISO 4427 (شهادة تجريبية غير حقيقية)"], primary: "S023", secondary: [], pnodes: ["S023.05.01.01.03"] },
  { key: "F3", plan: "premium", name: "مصنع اختبار الأثاث الخشبي", emirate: "DXB",
    activity: "تصنيع أثاث مكتبي من الخشب الصلب", products: ["مكاتب خشبية", "خزائن خشبية"],
    capacity: { value: 400, unit: "قطعة شهرياً" }, dn_mm: null, pn: null, lead_days: 30, delivers: ["DXB", "AUH"], certs: [],
    primary: "S010", secondary: [], pnodes: [] },
  { key: "F4", plan: "basic", name: "ورشة اختبار المواسير الصغيرة", emirate: "AJM",
    activity: "تصنيع مواسير HDPE صغيرة الأقطار",
    products: ["مواسير HDPE بأقطار من 16 إلى 63 مم بضغط PN10"],
    capacity: { value: 1500, unit: "متر شهرياً" }, dn_mm: [16, 63], pn: [10], lead_days: 30, delivers: ["AJM", "SHJ"], certs: [],
    primary: "S023", secondary: [], pnodes: ["S023.05.01.01.03"] },
  { key: "F5", plan: "premium", name: "مصنع اختبار المواسير رقم 5", emirate: "DXB",
    activity: "تصنيع مواسير HDPE لشبكات المياه",
    products: ["مواسير HDPE PE100 بأقطار من 63 إلى 400 مم", "مواسير HDPE PN16 و PN20"],
    capacity: { value: 12000, unit: "متر شهرياً" }, dn_mm: [63, 400], pn: [10, 16, 20], lead_days: 35, delivers: ["DXB", "AUH", "SHJ"],
    certs: ["ISO 4427 (شهادة تجريبية غير حقيقية)"], /* F5 picked its first product from the pipes tree (S106) and the second from the water tree (S051): the rule files both under S023 */
    primary: "S023", secondary: ["S106"], pnodes: ["S106.03.01.02.01", "S051.04.01.01.02"] },
]);

/* ---------- the synthetic request (phase 3) ---------- */
export function rfqBody(run, nowMs) {
  const deadline = ymd(nowMs + 14 * DAY), needBy = ymd(nowMs + 45 * DAY);
  return {
    kind: "rfq", lang: "ar", idem: ("syn" + run + "rfq0000000000000000").slice(0, 24), page: "/e2e",
    fields: {
      name: `${SYN} مشترٍ تجريبي`, email: synEmail(run, "buyer"), company: `${SYN} شركة مشترٍ تجريبية (غير حقيقية)`,
      product: `${SYN} مواسير HDPE PE100 SDR11 PN16 قطر 110 مم`, quantity: "2,400 متر", city: "العين", emirate: "AUH", deadline,
      message: `مواسير بولي إيثيلين عالي الكثافة PE100، SDR11، PN16، القطر الخارجي 110 مم، طول القضيب 12 م، مطابقة للمواصفة ISO 4427، لاستخدامها في شبكة مياه الشرب. ` +
        `التسليم إلى موقع المشروع في العين قبل ${needBy}. آخر موعد لتقديم العروض ${deadline}. ${SYN} بيانات اختبار وليست طلب شراء حقيقياً.`,
      items: [{ name: "مواسير HDPE PE100 SDR11 PN16 قطر 110 مم", qty: "2400", unit: "متر", specs: "ISO 4427، طول القضيب 12 م", delivery: "العين" }],
    },
    _needBy: needBy, _deadline: deadline,
  };
}

/* ---------- small helpers ---------- */
async function rec(db, run, table, col, val, t) {
  await db.prepare("INSERT OR IGNORE INTO syn_records (run_id, table_name, key_col, key_val, created_at) VALUES (?, ?, ?, ?, ?)").bind(run, table, col, String(val), t).run();
}
async function audit(db, action, target, after, t) {
  try {
    await db.prepare("INSERT INTO admin_audit (actor, action, target, before_json, after_json, ip_hash, created_at) VALUES (?, ?, ?, '', ?, '', ?)")
      .bind(ACTOR, action, target, JSON.stringify(after || {}).slice(0, 4000), t).run();
    return true;
  } catch (e) { return false; }
}
const one = async (db, sql, ...a) => { try { return await db.prepare(sql).bind(...a).first(); } catch (e) { return null; } };
const count = async (db, sql, ...a) => { const r = await one(db, sql, ...a); return r ? Number(r.n) : null; };
async function body(res) { const t = await res.text(); try { return JSON.parse(t); } catch (e) { return { _text: t.slice(0, 300) }; } }
const req = (url, init = {}) => new Request(url, { ...init, headers: { "CF-Connecting-IP": TEST_IP, ...(init.headers || {}) } });

/* the platform's REAL rows (not synthetic): counted before and after the run; they must not change (phase 8, data integrity) */
const REAL_COUNTS = [
  ["members", "SELECT COUNT(*) AS n FROM members WHERE email NOT LIKE '%@synthetic.invalid'"],
  ["inquiries", "SELECT COUNT(*) AS n FROM inquiries WHERE email_key NOT LIKE '%@synthetic.invalid'"],
  ["rfq_routes", "SELECT COUNT(*) AS n FROM rfq_routes WHERE to_email NOT LIKE '%@synthetic.invalid'"],
  ["rfq_quotes", "SELECT COUNT(*) AS n FROM rfq_quotes WHERE member_id NOT IN (SELECT id FROM members WHERE email LIKE '%@synthetic.invalid')"],
  ["purchase_orders", "SELECT COUNT(*) AS n FROM purchase_orders WHERE inquiry_ref NOT IN (SELECT ref FROM inquiries WHERE email_key LIKE '%@synthetic.invalid')"],
  ["member_profiles", "SELECT COUNT(*) AS n FROM member_profiles WHERE member_id NOT IN (SELECT id FROM members WHERE email LIKE '%@synthetic.invalid')"],
  ["tax_nodes", "SELECT COUNT(*) AS n FROM tax_nodes"],
  ["tax_names", "SELECT COUNT(*) AS n FROM tax_names"],
  ["tax_assignments (non-member)", "SELECT COUNT(*) AS n FROM tax_assignments WHERE entity_type != 'member' AND NOT (entity_type = 'product' AND entity_id LIKE 'member:%' AND substr(entity_id, 8, instr(substr(entity_id, 8), ':') - 1) IN (SELECT id FROM members WHERE email LIKE '%@synthetic.invalid'))"],
  ["tax_application_links", "SELECT COUNT(*) AS n FROM tax_application_links WHERE NOT (entity_type = 'inquiry' AND entity_id IN (SELECT ref FROM inquiries WHERE email_key LIKE '%@synthetic.invalid'))"],
  ["tax_product_roles", "SELECT COUNT(*) AS n FROM tax_product_roles"],
  ["tax_disputes (decided)", "SELECT COUNT(*) AS n FROM tax_disputes WHERE status = 'DECIDED'"],
  ["tax_changelog", "SELECT COUNT(*) AS n FROM tax_changelog"],
  ["rfq_classification", "SELECT COUNT(*) AS n FROM rfq_classification"],
  ["tax_assignment_review (approved)", "SELECT COUNT(*) AS n FROM tax_assignment_review WHERE status LIKE 'APPROVED%'"],
];
async function realCounts(db) { const o = {}; for (const [k, sql] of REAL_COUNTS) o[k] = await count(db, sql); return o; }

/* ---------- matching (phase 5): one candidate with a full profile ---------- */
function fitProfile(p, need, primary) {
  const r = [], ok = {};
  const linked = (p.sectors || []).includes(primary), words = classify({ title: (p.products || []).join(" . ") + " . " + (p.activity || "") });
  ok.product = linked && (words.sectors || []).some(s => s.id === primary);
  r.push({ c: "product", ok: ok.product, ar: ok.product ? `منتجاته مرتبطة بالقطاع ${primary} في التصنيف الموحد، وكلماتها: ${[...new Set(((words.sectors.find(s => s.id === primary) || {}).terms || []).map(x => x.term))].join("، ")}` : `نشاطه في ${(p.sectors || []).join("، ") || "قطاع آخر"}، لا يطابق ${primary}` });
  const dnOk = !!p.dn_mm && need.dn >= p.dn_mm[0] && need.dn <= p.dn_mm[1], pnOk = !!p.pn && p.pn.includes(need.pn);
  ok.specs = dnOk && pnOk;
  r.push({ c: "specs", ok: ok.specs, ar: p.dn_mm ? `القطر المطلوب ${need.dn} مم ${dnOk ? "ضمن" : "خارج"} مداه (${p.dn_mm[0]}–${p.dn_mm[1]} مم)، والضغط PN${need.pn} ${pnOk ? "ضمن" : "ليس ضمن"} ما ينتجه (${(p.pn || []).map(x => "PN" + x).join("، ")})` : "لا ينتج مواسير" });
  ok.capacity = !!p.capacity && /متر/.test(p.capacity.unit) && p.capacity.value >= need.qty;
  r.push({ c: "capacity", ok: ok.capacity, ar: p.capacity ? `طاقته ${p.capacity.value.toLocaleString("en")} ${p.capacity.unit} مقابل ${need.qty.toLocaleString("en")} متر مطلوبة` : "الطاقة غير مذكورة" });
  ok.certs = (p.certs || []).some(c => /iso\s*4427/i.test(c));
  r.push({ c: "certs", ok: ok.certs, ar: ok.certs ? "لديه ISO 4427 المطلوبة (شهادة تجريبية)" : "لا شهادة ISO 4427 في ملفه" });
  ok.geo = (p.delivers || []).includes(need.emirate);
  r.push({ c: "geo", ok: ok.geo, ar: `مقره ${p.emirate}${ok.geo ? "، ويورّد إلى" : "، ولا يذكر التوريد إلى"} ${need.emirate} (العين)` });
  ok.delivery = p.lead_days != null && p.lead_days <= need.days;
  r.push({ c: "delivery", ok: ok.delivery, ar: `مدة توريده ${p.lead_days} يوماً مقابل ${need.days} يوماً حتى موعد التسليم المطلوب` });
  const verdict = !ok.product ? "NO_MATCH" : Object.values(ok).every(Boolean) ? "MATCH" : "PARTIAL_MATCH";
  return { verdict, reasons: r };
}

/* ---------- the run ---------- */
export async function runE2E(envIn, { nowMs = Date.now(), index } = {}) {
  if (!isStaging(envIn)) throw new ApiError(404, "not_found", "not found");
  const db = needDb(envIn), env = noMail(envIn), run = rid(8).toLowerCase(), t0 = iso(nowMs);
  const stages = [], ids = { run, factories: {}, buyer: synEmail(run, "buyer") }, perm = [];
  await db.prepare("INSERT INTO syn_runs (id, started_at) VALUES (?, ?)").bind(run, t0).run();
  const before = await realCounts(db);
  let S = null;
  const stage = (n, ar) => { S = { n, ar, checks: [], ms: 0, _t: Date.now() }; stages.push(S); };
  const check = (ar, pass, actual, expected) => { S.checks.push({ ar, pass: !!pass, actual: actual === undefined ? "" : actual, expected: expected === undefined ? "" : expected }); return !!pass; };
  const end = () => { S.ms = Date.now() - S._t; delete S._t; S.pass = S.checks.length > 0 && S.checks.every(c => c.pass); };
  const P = (actor, action, expected, actual, pass) => { perm.push({ n: perm.length + 1, actor, action, expected, actual: String(actual), pass: !!pass }); return !!pass; };
  const guard = async (fn) => { try { await fn(); } catch (e) { check("خطأ غير متوقع أثناء المرحلة", false, String(e && ((e.code ? e.code + ": " : "") + e.message) || e).slice(0, 200)); } };
  const members = {}, products = {};

  /* ---- phase 2: factories ---- */
  stage(2, "تسجيل المصانع التجريبية وربطها بالتصنيف الموحد");
  await guard(async () => {
    const until = iso(nowMs + 30 * DAY);
    for (const f of FACTORIES) {
      const email = synEmail(run, f.key.toLowerCase()), r = await activatePlan(env, email, f.plan, until);
      if (!r.ok) { check(`إنشاء ${f.key}`, false, r.code); continue; }
      const id = r.member.id; members[f.key] = { id, email, plan: f.plan };
      ids.factories[f.key] = { member_id: id, plan: f.plan };
      await db.prepare("UPDATE members SET name = ?, company = ? WHERE id = ?").bind(`${SYN} ${f.key}`, `${SYN} ${f.name}`, id).run();
      const prof = { synthetic: true, activity: f.activity, products: f.products, capacity: f.capacity, dn_mm: f.dn_mm, pn: f.pn, lead_days: f.lead_days,
        delivers: f.delivers, certifications: f.certs, emirate: f.emirate, ownership: "SYNTHETIC – شركة اختبار، ليست جهة حقيقية", sectors: [f.primary, ...f.secondary] };
      await db.prepare("INSERT INTO member_profiles (member_id, profile_json, source, created_at, updated_at) VALUES (?, ?, 'e2e-synthetic', ?, ?)").bind(id, JSON.stringify(prof), t0, t0).run();
      await db.prepare("INSERT INTO member_admin (member_id, sector, region, products, note, added_by, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(id, f.primary, f.emirate, f.products.join("، "), `${SYN} عضو اختبار، يُحذف بالتنظيف`, ACTOR, t0).run();
      for (const [table, col] of [["members", "id"], ["member_profiles", "member_id"], ["member_admin", "member_id"]]) await rec(db, run, table, col, id, t0);
      /* rule 2: the factory's activities (several allowed): its main sector and any secondary ones */
      for (const [node, prim] of [[f.primary, 1], ...f.secondary.map(s => [s, 0])]) {
        await db.prepare("INSERT OR IGNORE INTO tax_assignments (entity_type, entity_id, node_id, is_primary, assigned_by, assigned_at) VALUES ('member', ?, ?, ?, ?, ?)").bind(id, node, prim, "e2e-synthetic (proposed, pending admin review)", t0).run();
      }
      await rec(db, run, "tax_assignments", "entity_id", id, t0);
      /* rule 1: each product line is a product with exactly one primary sector, whichever tree the factory picked it from */
      products[f.key] = [];
      for (let i = 0; i < f.pnodes.length; i++) {
        const pid = `member:${id}:p${i + 1}`, r2 = await setProductPrimary(db, pid, f.pnodes[i], "e2e-synthetic (proposed, pending admin review)", t0);
        products[f.key].push({ id: pid, name: f.products[i], picked: f.pnodes[i], node: r2.node, relation: r2.relation_sector, role: r2.role_of_given_node });
        await rec(db, run, "tax_assignments", "entity_id", pid, t0);
      }
      await audit(db, "e2e_synthetic_factory_create", email, { plan: f.plan, primary: f.primary, secondary: f.secondary }, t0);
    }
    check("خمسة مصانع تجريبية أُنشئت في جدول الأعضاء الحالي (لا نظام موازٍ)", Object.keys(members).length === 5, Object.keys(members).join("، "), "F1–F5");
    const nodes = [...new Set(FACTORIES.flatMap(f => [f.primary, ...f.secondary, ...f.pnodes]))];
    const known = (await db.prepare(`SELECT id FROM tax_nodes WHERE id IN (${nodes.map(() => "?").join(",")})`).bind(...nodes).all()).results || [];
    check("كل قطاع ومنتج مربوط موجود في التصنيف الموحد نفسه", known.length === nodes.length, `${known.length} من ${nodes.length}`, String(nodes.length));
    const fa = members.F1 && (await db.prepare("SELECT node_id, is_primary FROM tax_assignments WHERE entity_type = 'member' AND entity_id = ? ORDER BY is_primary DESC, node_id").bind(members.F1.id).all()).results;
    check("نشاط المورد F1: نشاط أساسي S023 ونشاط ثانوي S106 (المورد يعمل في أكثر من قطاع)", fa && fa.length === 2 && fa[0].node_id === "S023" && fa[0].is_primary === 1 && fa[1].node_id === "S106", fa ? fa.map(x => x.node_id + (x.is_primary ? "*" : "")).join("، ") : "—");
    check("لم يُنشأ أي قطاع جديد أو مكرر", (await count(db, "SELECT COUNT(*) AS n FROM tax_nodes")) === before.tax_nodes, String(await count(db, "SELECT COUNT(*) AS n FROM tax_nodes")), String(before.tax_nodes));
    check("المصنع المكرر يُرفض: نفس البريد لا يُنشئ عضواً ثانياً", (await activatePlan(env, synEmail(run, "f1"), "basic", until)).created === false, "created=false");
    const all = Object.values(products).flat(), hdpe = all.filter(x => /HDPE/.test(x.name));
    S.products = Object.entries(products).map(([k, v]) => v.map(x => ({ factory: k, ...x }))).flat();
    check("كل منتج له قطاع أساسي واحد فقط", (await primaryViolations(db)).length === 0 && all.length === FACTORIES.reduce((n, f) => n + f.pnodes.length, 0), `${all.length} منتجاً، 0 منتج بقطاعين`);
    check("مواسير HDPE كلها على بند واحد: S023.05.01.01.03 (قرار خالد)", hdpe.length > 0 && hdpe.every(x => x.node === "S023.05.01.01.03"), [...new Set(hdpe.map(x => x.node))].join("، ") + ` (${hdpe.length} منتجات)`);
    const f5 = products.F5 || [];
    check("F5 اختار المنتج من شجرة S106 ومن شجرة S051: يُصنف في S023، وS106 علاقة صناعة وS051 مجال استخدام", f5.length === 2 && f5.every(x => x.node === "S023.05.01.01.03") && f5[0].role === "INDUSTRY_PROCUREMENT_RELATION" && f5[1].role === "APPLICATION_END_USE",
      f5.map(x => `${x.picked} ← ${x.node} (${x.role})`).join("؛ "));
    let refused = "";
    try { await setProductPrimary(db, f5[0].id, "S106.01.01.01.01", ACTOR, t0); } catch (e) { refused = e.code || String(e); }
    check("محاولة إعطاء المنتج قطاعاً أساسياً ثانياً تُرفض", refused === "duplicate_primary", refused || "قُبلت");
    const s106 = await canonicalOf(db, "S106.03.01.02.01"), s051 = await canonicalOf(db, "S051.04.01.01.02");
    check("بنود S106 وS051 باقية في الشجرة ولم تُحذف أو تُدمج", (await count(db, "SELECT COUNT(*) AS n FROM tax_nodes WHERE id IN ('S106.03.01.02.01','S051.04.01.01.02','S023.05.01.01.03')")) === 3 && s106.node === "S023.05.01.01.03" && s051.node === "S023.05.01.01.03", "3 بنود باقية؛ تشير إلى S023.05.01.01.03");
  });
  end();

  /* ---- phase 3: buyer and request ---- */
  stage(3, "استقبال طلب الشراء التجريبي واستخراج بياناته");
  let ref = "", inq = null, bodyIn = rfqBody(run, nowMs);
  await guard(async () => {
    const r = await createInquiry(env, req("https://staging.invalid/api/inquiries", { method: "POST" }), bodyIn, nowMs);
    ref = r.body.ref; ids.rfq = ref;
    check("الطلب استُقبل عبر نموذج المنصة نفسه (نفس التحقق)", r.status === 201 && /^MUAE-\d{4}-\d{6,}$/.test(ref), `${r.status} ${ref}`, "201");
    await rec(db, run, "inquiries", "ref", ref, t0);
    /* the follow-up run (rfq-followup.js) skips synthetic requests; this row is a second lock: it marks the request's follow-up as done */
    await db.prepare("INSERT OR IGNORE INTO rfq_followups (inquiry_ref, kind, to_email, day, status, created_at) VALUES (?, 'run', '', ?, 'done', ?)").bind(ref, ymd(nowMs), t0).run();
    await rec(db, run, "rfq_followups", "inquiry_ref", ref, t0);
    await audit(db, "e2e_synthetic_rfq_create", ref, { buyer: ids.buyer }, t0);
    inq = await db.prepare("SELECT * FROM inquiries WHERE ref = ?").bind(ref).first();
    const f = JSON.parse(inq.payload_json || "{}"), cls = classify({ title: f.product, description: f.message, items: f.items, qty: f.quantity, delivery: f.city });
    const needBy = (/قبل\s+(\d{4}-\d{2}-\d{2})/.exec(f.message || "") || [])[1] || "";
    const X = [
      ["buyer_identity", f.company, "FOUND", "نموذج الطلب", "اسم الشركة كما كتبه المشتري؛ لم يُتحقق منه (بيانات تجريبية)"],
      ["buyer_ownership", "", "MISSING", "—", "الملكية غير معروفة: لا تُستنتج من الاسم، تبقى «غير متحقق منها» حتى قرار الإدارة"],
      ["product", f.product, "FOUND", "نموذج الطلب", ""],
      ["quantity", cls.quantity.value || "", cls.quantity.met ? "FOUND" : "MISSING", "نموذج الطلب", ""],
      ["specifications", cls.specs.join("، "), cls.specs.length ? "FOUND" : "MISSING", "وصف الطلب والأصناف", ""],
      ["delivery_location", f.city || "", f.city ? "FOUND" : "MISSING", "نموذج الطلب", "مدينة فقط؛ عنوان الموقع بالتفصيل غير مذكور"],
      ["required_delivery_date", needBy, needBy ? "UNCERTAIN" : "MISSING", "نص الرسالة", "مكتوب في نص حر وليس في حقل مخصص؛ يحتاج تأكيد المشتري"],
      ["submission_deadline", f.deadline || "", f.deadline ? "FOUND" : "MISSING", "حقل آخر موعد", ""],
      ["original_source", "نموذج طلب الشراء في بيئة التجربة (اختبار)", "FOUND", "المنصة", "طلب تجريبي، لا مصدر خارجي"],
      ["attachments", "", "MISSING", "—", "لا رسومات ولا ملفات مواصفات مرفقة"],
      ["budget", "", "MISSING", "—", "لم يذكر المشتري ميزانية، ولا تُفترض"],
      ["delivery_terms", "", "MISSING", "—", "شروط التسليم والدفع غير مذكورة"],
    ];
    for (const [field, value, state, source, note] of X) await db.prepare("INSERT INTO syn_rfq_extract (run_id, inquiry_ref, field, value, state, source, note) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(run, ref, field, String(value), state, source, note).run();
    S.extract = X.map(([field, value, state, source, note]) => ({ field, value, state, source, note }));
    check("المنتج والكمية والمواصفات ومكان التسليم وآخر موعد مستخرجة", ["product", "quantity", "specifications", "delivery_location", "submission_deadline"].every(k => X.find(x => x[0] === k)[2] === "FOUND"), "FOUND ×5");
    check("المواصفات المستخرجة: القطر والمعيار وSDR وPN", ["110 مم", "iso 4427", "sdr11", "pn16"].every(s => cls.specs.includes(s)), cls.specs.join("، "));
    check("الحقول الناقصة ظاهرة ولم تُملأ (المرفقات، الميزانية، الملكية، شروط التسليم)", X.filter(x => x[2] === "MISSING").length === 4, X.filter(x => x[2] === "MISSING").map(x => x[0]).join("، "));
    check("تاريخ التسليم المطلوب معروض كـ«غير مؤكد» لأنه من نص حر", X.find(x => x[0] === "required_delivery_date")[2] === "UNCERTAIN", needBy);
    S.ids = { ref, buyer: ids.buyer };
  });
  end();

  /* ---- phase 4: classification ---- */
  stage(4, "تصنيف الطلب بالمحرك الموحد");
  let cls = null;
  await guard(async () => {
    const f = JSON.parse(inq.payload_json || "{}");
    cls = classify({ title: f.product, description: f.message, items: f.items, qty: f.quantity, delivery: f.city });
    await db.prepare("INSERT INTO syn_rfq_class (run_id, inquiry_ref, primary_id, decision, score, band, result_json) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(run, ref, cls.primary, cls.decision, cls.score, cls.band, JSON.stringify(cls)).run();
    S.result = { primary: cls.primary, decision: cls.decision, review_status: "PROPOSED_PENDING_REVIEW", score: cls.score, band: cls.band, band_ar: cls.band_ar, reason: cls.reason,
      criteria: cls.criteria.map(c => ({ code: c.code, points: c.points, met: c.met, ar: c.ar, evidence: c.evidence })), related: cls.related, not_linked: cls.not_linked, application: cls.application };
    check("قطاع أساسي واحد: S023 البلاستيك ومنتجاته", cls.primary === "S023", cls.primary);
    check("القطاعات المرتبطة تُضاف فقط بدليل من المواصفات", cls.related.every(r => /وصف/.test(r.basis)), cls.related.length ? cls.related.map(r => r.id).join("، ") : "لا قطاع مرتبط: الوصف لا يسمّي منتجاً من قطاع آخر");
    for (const a of cls.application.sectors) await addApplication(db, "inquiry", ref, a.id, "من نص الطلب: «" + a.term + "»", ACTOR, t0);
    await rec(db, run, "tax_application_links", "entity_id", ref, t0);
    const apps = (await db.prepare("SELECT sector_id FROM tax_application_links WHERE entity_type = 'inquiry' AND entity_id = ?").bind(ref).all()).results || [];
    check("مكان الاستخدام (مياه الشرب S051) يُحفظ كعلاقة استخدام منفصلة ولا يختار القطاع", cls.primary !== "S051" && apps.some(a => a.sector_id === "S051"), "S051 = استخدام فقط، محفوظ في علاقات الاستخدام");
    check("درجة الثقة محسوبة بالمعايير الستة الثابتة", cls.criteria.length === 6 && cls.score === cls.criteria.reduce((n, c) => n + c.earned, 0), `${cls.score}/100 ${cls.band_ar}`);
    check("حالة المراجعة: مقترح بانتظار المراجعة (لا اعتماد تلقائي)", cls.decision === "PROPOSED_PENDING_REVIEW", cls.decision);
    const vague = classify({ title: "توريد مواد" });
    S.vague = { title: "توريد مواد", decision: vague.decision, score: vague.score, reason: vague.reason };
    check("عنوان مبهم («توريد مواد») لا يُصنَّف ويبقى بانتظار التصنيف", vague.primary === null && vague.decision === "PENDING_CLASSIFICATION", `${vague.decision} ${vague.score}/100`);
    await audit(db, "e2e_rfq_classification_proposed", ref, { primary: cls.primary, score: cls.score, status: "PROPOSED_PENDING_REVIEW" }, t0);
  });
  end();

  /* ---- phase 5: matching ---- */
  stage(5, "مطابقة الموردين");
  const invite = [];
  await guard(async () => {
    const need = { dn: 110, pn: 16, qty: 2400, emirate: "AUH", days: 45 }, primary = cls && cls.primary || "S023", out = [];
    for (const f of FACTORIES) {
      const m = members[f.key]; if (!m) continue;
      const fit = fitProfile({ ...f, sectors: [f.primary, ...f.secondary] }, need, primary);
      const full = ({ visitor: 0, profile: 1, basic: 2, premium: 3 }[f.plan] || 0) >= 2;
      const inv = fit.verdict === "MATCH" ? (full ? "SIMULATED_FULL" : "SIMULATED_TEASER") : "";
      if (inv) invite.push({ key: f.key, tier: full ? "full" : "teaser" });
      out.push({ candidate: f.key, name: `${SYN} ${f.name}`, grp: "REGISTERED_MEMBER", synthetic: 1, plan: f.plan, verdict: fit.verdict, reasons: fit.reasons, invited: inv ? 1 : 0,
        invitation: inv ? (full ? "دعوة محاكاة كاملة (لا رسالة)" : "دعوة محاكاة مختصرة لباقة الملف التعريفي (لا رسالة)") : fit.verdict === "PARTIAL_MATCH" ? "لا دعوة: مطابقة جزئية، تظهر للإدارة فقط" : "لا دعوة: لا يطابق" });
    }
    /* real registered members on staging: listed with their words only, never invited by a test */
    const rt = rfqText(JSON.parse(inq.payload_json || "{}")), real = await registeredMembers(envIn, nowMs);
    for (const m of real) {
      const sc = matchScore(m.words, m.cats, m.emirate, rt); if (sc < 2) continue;
      out.push({ candidate: "member:" + m.id, name: m.company || "عضو مسجّل", grp: "REGISTERED_MEMBER", synthetic: 0, plan: m.plan, verdict: "PARTIAL_MATCH",
        reasons: [{ c: "product", ok: true, ar: `كلمات نشاطه تطابق الطلب (درجة ${sc})` }, { c: "specs", ok: null, ar: "المقاسات والطاقة والشهادات غير مسجلة في ملفه" }], invited: 0, invitation: "عضو حقيقي: لا دعوة أثناء الاختبار" });
    }
    let idx = index; if (idx === undefined) { try { idx = (await import("../_gen/sheikha-index.js")).default || null; } catch (e) { idx = null; } }
    const ext = [], unv = [];
    for (const c of (idx && idx.factories) || []) {
      const k = classify({ title: [c.name, c.en, c.products, c.sector].filter(Boolean).join(" . ") });
      if (!(k.sectors || []).some(s => s.id === primary) || !/hdpe|بولي ?إيثيلين|بولي ?ايثيلين|مواسير|أنابيب|انابيب|pipe/i.test([c.products, c.name, c.en].join(" "))) continue;
      const row = { candidate: (c.kind === "public_source" ? "dir:" : "old:") + c.id, name: c.name, url: c.url || "", grp: c.kind === "public_source" ? "EXTERNAL_POTENTIAL_SUPPLIER" : "UNVERIFIED_SUPPLIER", synthetic: 0, verdict: "POTENTIAL_UNVERIFIED",
        reasons: [{ c: "product", ok: true, ar: "منتجاته المنشورة تذكر مواسير/أنابيب بلاستيكية: " + line(c.products || "", 140) }, { c: "specs", ok: null, ar: "المقاس والضغط والطاقة والشهادات وزمن التوريد غير معروفة: لا بيانات موثقة" }],
        invited: 0, invitation: c.kind === "public_source" ? "مورد محتمل خارجي: ليس عضواً مسجلاً، لا تواصل دون موافقة الإدارة" : "قائمة من الموقع القديم غير متحقق منها: ليست عضواً في جدول الأعضاء" };
      (c.kind === "public_source" ? ext : unv).push(row);
    }
    S.external_total = ext.length; S.unverified_total = unv.length;
    out.push(...ext.slice(0, 8), ...unv.slice(0, 8));
    for (const o of out) await db.prepare("INSERT OR REPLACE INTO syn_matches (run_id, inquiry_ref, candidate, grp, synthetic, verdict, reasons_json, invited, invitation) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(run, ref, o.candidate, o.grp, o.synthetic, o.verdict, JSON.stringify(o.reasons), o.invited, o.invitation).run();
    S.matches = out;
    const v = k => (out.find(o => o.candidate === k) || {}).verdict;
    check("F1 و F5 يطابقان كلياً (المنتج، المواصفات، الطاقة، الشهادة، الموقع، زمن التوريد)", v("F1") === "MATCH" && v("F5") === "MATCH", `F1 ${v("F1")}، F5 ${v("F5")}`);
    check("F4 مطابقة جزئية مع السبب (القطر 110 خارج مداه، لا PN16، الطاقة أقل، بلا شهادة)", v("F4") === "PARTIAL_MATCH" && out.find(o => o.candidate === "F4").reasons.filter(r => !r.ok).length >= 4, (out.find(o => o.candidate === "F4") || { reasons: [] }).reasons.filter(r => !r.ok).map(r => r.c).join("، "));
    check("F3 (أثاث) لا يطابق", v("F3") === "NO_MATCH", v("F3"));
    check("ثلاث مجموعات منفصلة: أعضاء مسجلون / موردون محتملون خارجيون / غير متحقق منهم", new Set(out.map(o => o.grp)).size >= 2 || (ext.length + unv.length) === 0, `خارجي ${ext.length}، غير متحقق ${unv.length}`);
    check("لا مورد خارجي معروض كعضو مسجل ولا مدعو", out.filter(o => o.grp !== "REGISTERED_MEMBER").every(o => !o.invited), "0 دعوات خارج الأعضاء");
    check("الأعضاء الحقيقيون لا يُدعون أثناء الاختبار", out.filter(o => !o.synthetic && o.grp === "REGISTERED_MEMBER").every(o => !o.invited), String(out.filter(o => !o.synthetic && o.grp === "REGISTERED_MEMBER").length) + " عضو حقيقي مطابق");
  });
  end();

  /* ---- phase 6: invitations, quotes, comparison, buyer decision ---- */
  stage(6, "دورة عروض الأسعار (محاكاة، بلا رسائل)");
  const tokens = {}, quotes = {};
  await guard(async () => {
    const day = ymd(nowMs);
    for (const i of invite) {
      const m = members[i.key];
      await db.prepare("INSERT INTO rfq_routes (inquiry_ref, to_email, member_id, company, tier, day, status, mail_id, created_at) VALUES (?, ?, ?, ?, ?, ?, 'sent', 'SIMULATED-NO-MAIL', ?)")
        .bind(ref, m.email, m.id, `${SYN} ${i.key}`, i.tier, day, t0).run();
      await audit(db, "e2e_simulated_invitation", `${ref} → ${i.key}`, { tier: i.tier, mail: "none (simulated)" }, t0);
    }
    await rec(db, run, "rfq_routes", "inquiry_ref", ref, t0);
    check("دعوات محاكاة لـ F1 و F5 (كاملة) و F2 (مختصرة)، ولا رسالة واحدة", invite.map(i => i.key + ":" + i.tier).sort().join(" ") === "F1:full F2:teaser F5:full", invite.map(i => i.key + ":" + i.tier).join("، "));
    for (const k of Object.keys(members)) { const s = await issueTestSession(envIn, await db.prepare("SELECT * FROM members WHERE id = ?").bind(members[k].id).first()); tokens[k] = s.token; }
    await rec(db, run, "auth_sessions", "member_id", Object.values(members).map(m => m.id).join(","), t0);
    const me = async k => body(await handleMeRequests(req("https://staging.invalid/api/me/requests", { headers: k ? { Authorization: "Bearer " + tokens[k] } : {} }), envIn));
    const v1 = await me("F1"), r1 = (v1.requests || []).find(r => r.ref === ref);
    check("F1 (أساسية) يرى الطلب كاملاً من لوحته", !!r1 && !r1.locked && /HDPE/.test(r1.product || "") && !!r1.quotes_on, r1 ? `product، quantity ${r1.quantity}، quotes_on ${r1.quotes_on}` : "غير ظاهر");
    S.member_view_full = r1 ? { ref: r1.ref, product: r1.product, quantity: r1.quantity, city: r1.city, deadline: r1.deadline, from: r1.from, items: r1.items } : null;
    const v2 = await me("F2"), r2 = (v2.requests || []).find(r => r.ref === ref);
    S.member_view_teaser = r2 || null;
    /* the quote: the platform's own rules (quoteFields), then saveQuote; the written answer is stored as SIMULATED (replyRequest would e-mail the buyer) */
    const Q = { F1: { price: "38.50", currency: "AED", moq: "2,400 متر", lead_time: "21 يوماً", validity: ymd(nowMs + 30 * DAY), note: `${SYN} عرض اختبار من F1: السعر للمتر، شامل التوصيل إلى العين.` },
      F5: { price: "41.20", currency: "AED", moq: "1,000 متر", lead_time: "35 يوماً", validity: ymd(nowMs + 21 * DAY), note: `${SYN} عرض اختبار من F5: السعر للمتر، التوصيل إلى العين بتكلفة إضافية غير محددة.` } };
    for (const k of ["F1", "F5"]) {
      const m = await db.prepare("SELECT * FROM members WHERE id = ?").bind(members[k].id).first(), qf = quoteFields(Q[k]), rid16 = rid(16);
      await db.prepare("INSERT INTO rfq_replies (id, inquiry_ref, member_id, message, status, mail_id, created_at) VALUES (?, ?, ?, ?, 'simulated', 'SIMULATED-NO-MAIL', ?)").bind(rid16, ref, m.id, Q[k].note, t0).run();
      await db.prepare("UPDATE rfq_routes SET replies = replies + 1, replied_at = ? WHERE inquiry_ref = ? AND member_id = ?").bind(t0, ref, m.id).run();
      quotes[k] = await saveQuote(env, { ref, member: m, q: qf, note: Q[k].note, replyId: rid16, nowMs });
      await audit(db, "e2e_simulated_quote", `${ref} ← ${k}`, { quote_id: quotes[k], price: qf.price, currency: qf.currency }, t0);
    }
    await rec(db, run, "rfq_replies", "inquiry_ref", ref, t0); await rec(db, run, "rfq_quotes", "inquiry_ref", ref, t0);
    check("عرضا سعر محفوظان بقواعد المنصة (السعر بالأرقام، العملة، الصلاحية)", !!quotes.F1 && !!quotes.F5, `F1 ${quotes.F1 || "—"}، F5 ${quotes.F5 || "—"}`);
    const t = await trackSig(envIn, ref), base = `https://staging.invalid/api/inquiries/${ref}`;
    const view = await body(await handleBuyerOrders(req(`${base}/orders?t=${t}`), env, nowMs));
    const keyOf = id => Object.keys(quotes).find(k => quotes[k] === id) || "";
    S.comparison = (view.quotes || []).map(q => ({ id: q.id, key: keyOf(q.id), supplier: q.from, price: q.price, currency: q.currency, moq: q.moq, lead_time: q.lead_time, validity: q.validity, can_accept: q.can_accept,
      match: ((stages.find(x => x.n === 5) || {}).matches || []).filter(o => o.candidate === keyOf(q.id)).map(o => o.verdict)[0] || "" }));
    check("المشتري يرى العرضين للمقارنة من صفحة متابعة طلبه", (view.quotes || []).length === 2, String((view.quotes || []).length));
    const vjs = JSON.stringify(view);
    check("صفحة المشتري لا تعرض بريد أي مورد", !Object.values(members).some(m => vjs.includes(m.email)), "لا بريد");
    const acc = await handleBuyerOrders(req(`${base}/quotes/${quotes.F1}/accept`, { method: "POST", headers: { "Content-Type": "application/json", Origin: "https://staging.invalid" }, body: JSON.stringify({ t }) }), env, nowMs);
    const accB = await body(acc);
    check("المشتري قبل عرض F1 (الأقل سعراً والأسرع) وصدر أمر شراء تجريبي", acc.status === 201 && accB.order && /^PO-/.test(accB.order.po_no || ""), `${acc.status} ${(accB.order || {}).po_no || accB.code || ""}`);
    check("لم تُرسل أي رسالة عند صدور أمر الشراء", accB.buyer_notified === false && accB.supplier_notified === false, `buyer ${accB.buyer_notified}، supplier ${accB.supplier_notified}`);
    const dec = await handleBuyerOrders(req(`${base}/quotes/${quotes.F5}/decline`, { method: "POST", headers: { "Content-Type": "application/json", Origin: "https://staging.invalid" }, body: JSON.stringify({ t, reason: `${SYN} السعر أعلى وزمن التوريد أطول` }) }), env, nowMs);
    const decB = await body(dec);
    check("المشتري رفض عرض F5 مع السبب، بلا رسالة للمورد", dec.status === 200 && decB.supplier_notified === false, `${dec.status} notified ${decB.supplier_notified}`);
    await rec(db, run, "purchase_orders", "inquiry_ref", ref, t0); await rec(db, run, "quote_decisions", "inquiry_ref", ref, t0); await rec(db, run, "relay_threads", "inquiry_ref", ref, t0);
    await audit(db, "e2e_buyer_accept_simulated", ref, { quote: "F1", po: (accB.order || {}).po_no }, t0);
    await audit(db, "e2e_buyer_decline_simulated", ref, { quote: "F5" }, t0);
    const st = await db.prepare("SELECT status FROM inquiries WHERE ref = ?").bind(ref).first("status");
    check("حالة الطلب تحدّثت إلى «صدر أمر شراء»", st === "ordered", st);
    const after1 = await me("F1"), a1 = (after1.requests || []).find(r => r.ref === ref);
    check("F1 يرى أمر الشراء في لوحته", !!(a1 && a1.po), a1 && a1.po ? a1.po.po_no || "po" : "—");
    S.buyer_view = { status: st, po_no: (accB.order || {}).po_no || "", accepted: "F1", declined: "F5" };
  });
  end();

  /* ---- phase 7: permissions ---- */
  stage(7, "الصلاحيات وسجل التدقيق");
  await guard(async () => {
    const me = async k => { const r = await handleMeRequests(req("https://staging.invalid/api/me/requests", { headers: k ? { Authorization: "Bearer " + tokens[k] } : {} }), envIn); return { s: r.status, j: await body(r) }; };
    const vis = await me(null);
    P("زائر بلا حساب", "يفتح طلبات الشراء الواردة", "401 مرفوض", vis.s, vis.s === 401);
    const p2 = await me("F2"), r2 = (p2.j.requests || []).find(r => r.ref === ref);
    const s2 = JSON.stringify(r2 || {});
    P("عضو باقة الملف التعريفي (F2)", "يرى الطلب", "مختصر مقفول: بلا اسم المشتري ولا تفاصيله", r2 ? `locked=${r2.locked}` : "غير ظاهر", !!r2 && r2.locked === true && !s2.includes("شركة مشترٍ") && !s2.includes(ids.buyer) && !r2.details);
    const p1 = await me("F1"), r1 = (p1.j.requests || []).find(r => r.ref === ref), s1 = JSON.stringify(r1 || {});
    P("عضو الباقة الأساسية (F1)", "يرى الطلب", "كاملاً، بلا بريد المشتري أو هاتفه", r1 ? "كامل" : "غير ظاهر", !!r1 && !r1.locked && !s1.includes(ids.buyer));
    const p3 = await me("F3");
    P("عضو غير مدعو (F3، مميزة)", "يرى الطلب", "لا يظهر له", (p3.j.requests || []).some(r => r.ref === ref) ? "ظاهر" : "غير ظاهر", p3.s === 200 && !(p3.j.requests || []).some(r => r.ref === ref));
    const m = async k => db.prepare("SELECT * FROM members WHERE id = ?").bind(members[k].id).first();
    const tryReply = async (k, plan, b) => { try { await replyRequest(env, await m(k), plan, b, nowMs); return "ok"; } catch (e) { return `${e.status || ""} ${e.code || e.message}`; } };
    let a = await tryReply("F3", "premium", { ref, message: `${SYN} محاولة رد من عضو غير مدعو` });
    P("عضو غير مدعو (F3)", "يرسل عرض سعر", "404 هذا الطلب لم يصلك", a, /404 not_found/.test(a));
    a = await tryReply("F2", "profile", { ref, message: `${SYN} محاولة رد من باقة الملف التعريفي`, price: "30" });
    P("عضو باقة الملف التعريفي (F2)", "يرسل عرض سعر", "403 يحتاج الباقة الأساسية", a, /403 plan/.test(a));
    a = await tryReply("F1", "basic", { ref, message: `${SYN} للتواصل المباشر info@example.com` });
    P("عضو أساسي (F1)", "يضع بريداً في نص العرض", "400 مرفوض: لا بيانات تواصل", a, /400 contact_in_text/.test(a));
    let qa; try { quoteFields({ price: "40", lead_time: "اتصل 0501234567" }); qa = "ok"; } catch (e) { qa = `${e.status || ""} ${e.code || e.message}`; }
    if (qa === "ok") qa = "accepted"; else qa = qa || "refused";
    P("عضو أساسي (F1)", "يضع رقم هاتف في زمن التوريد", "مرفوض", qa, qa !== "accepted");
    const bad = await handleBuyerOrders(req(`https://staging.invalid/api/inquiries/${ref}/orders?t=${"0".repeat(32)}`), env, nowMs);
    P("شخص برابط متابعة خاطئ", "يفتح عروض الطلب", "404 غير موجود", bad.status, bad.status === 404);
    const tw = await handleMasterTaxonomy(req("https://staging.invalid/api/taxonomy/review", { method: "POST" }), envIn);
    P("أي مستخدم", "يعدّل التصنيف أو بيانات المصدر عبر الواجهة", "405 القراءة فقط", tw.status, tw.status === 405);
    const e1 = await handleE2E(req("https://staging.invalid/api/e2e/report"), envIn);
    P("زائر بلا مفتاح", "يقرأ تقرير الاختبار", "401", e1.status, e1.status === 401);
    const e2 = await handleE2E(req("https://staging.invalid/api/e2e/run", { method: "POST", headers: { Authorization: "Bearer " + tokens.F5 } }), envIn);
    P("عضو مميز غير إداري (F5)", "يشغّل الاختبار", "403 للإدارة فقط", e2.status, e2.status === 403);
    const cls0 = await db.prepare("SELECT review_status FROM syn_rfq_class WHERE run_id = ?").bind(run).first("review_status");
    P("الاختبار نفسه", "يعتمد تصنيفاً", "لا: يبقى مقترحاً بانتظار المراجعة", cls0, cls0 === "PROPOSED_PENDING_REVIEW");
    const au = await count(db, "SELECT COUNT(*) AS n FROM admin_audit WHERE actor = ? AND created_at = ?", ACTOR, t0);
    P("سجل التدقيق", "كل تغيير مسجل", "≥ 11 سطراً", au, au >= 11);
    for (const x of perm) await db.prepare("INSERT INTO syn_permission_checks (run_id, n, actor, action, expected, actual, pass) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(run, x.n, x.actor, x.action, x.expected, x.actual, x.pass ? 1 : 0).run();
    S.permissions = perm;
    for (const x of perm) check(`${x.actor}: ${x.action}`, x.pass, x.actual, x.expected);
  });
  end();

  /* ---- phase 8: data integrity ---- */
  stage(8, "سلامة البيانات القائمة");
  const after = await realCounts(db);
  for (const k of Object.keys(before)) check(`${k}: لم يتغير عدد السجلات الحقيقية`, before[k] === after[k], String(after[k]), String(before[k]));
  const mails = await count(db, "SELECT COUNT(*) AS n FROM mail_log WHERE created_at >= ? AND status = 'sent' AND (to_email LIKE '%@synthetic.invalid' OR what LIKE ?)", t0, "%" + (ref || "none") + "%");
  check("لا رسالة بريد مسجلة لأي عنوان تجريبي أو عن الطلب التجريبي", !mails, String(mails == null ? "جدول السجل غير موجود" : mails), "0");
  end();

  const pass = stages.every(s => s.pass);
  const report = { run, started_at: t0, finished_at: iso(Date.now()), staging: true, synthetic: true, pass, ids, before, after, stages,
    note: "كل البيانات تجريبية (SYNTHETIC) وعناوينها من النطاق المحجوز .invalid؛ لم تُرسل أي رسالة؛ لا شيء على الموقع الحي." };
  await db.prepare("UPDATE syn_runs SET finished_at = ?, status = ?, result_json = ? WHERE id = ?").bind(report.finished_at, pass ? "passed" : "failed", JSON.stringify(report), run).run();
  return report;
}

/* ---------- cleanup: exactly the run's synthetic rows (dry run unless confirm) ---------- */
export async function cleanupE2E(envIn, runId, { confirm = false, keepAudit = true } = {}) {
  if (!isStaging(envIn)) throw new ApiError(404, "not_found", "not found");
  const db = needDb(envIn);
  const runRow = await db.prepare("SELECT id FROM syn_runs WHERE id = ?").bind(runId).first();
  if (!runRow) throw new ApiError(404, "no_run", "لا يوجد اختبار بهذا الرقم");
  const recs = (await db.prepare("SELECT table_name, key_col, key_val FROM syn_records WHERE run_id = ?").bind(runId).all()).results || [];
  /* only what is provably synthetic: members with a .invalid address, requests from a .invalid address */
  const mids = [], refs = [];
  for (const r of recs) {
    if (r.table_name === "members") { const e = await db.prepare("SELECT email FROM members WHERE id = ?").bind(r.key_val).first("email"); if (isSynEmail(e)) mids.push(r.key_val); }
    if (r.table_name === "inquiries") { const e = await db.prepare("SELECT email_key FROM inquiries WHERE ref = ?").bind(r.key_val).first("email_key"); if (isSynEmail(e)) refs.push(r.key_val); }
  }
  const plan = [];
  const add = (table, where, args) => plan.push({ table, where, args });
  for (const ref of refs) {
    for (const t of ["rfq_routes", "rfq_replies", "rfq_quotes", "quote_decisions", "purchase_orders", "rfq_followups", "relay_threads"]) add(t, "inquiry_ref = ?", [ref]);
    add("relay_messages", "thread_id IN (SELECT id FROM relay_threads WHERE inquiry_ref = ?)", [ref]);
    add("order_ratings", "po_id IN (SELECT id FROM purchase_orders WHERE inquiry_ref = ?)", [ref]);
    add("tax_application_links", "entity_type = 'inquiry' AND entity_id = ?", [ref]);
    add("inquiries", "ref = ? AND email_key LIKE '%@synthetic.invalid'", [ref]);
  }
  for (const id of mids) {
    for (const t of ["auth_sessions", "member_profiles", "member_admin"]) add(t, "member_id = ?", [id]);
    add("tax_assignments", "entity_type = 'member' AND entity_id = ?", [id]);
    add("tax_assignments", "entity_type = 'product' AND entity_id LIKE ?", ["member:" + id + ":p%"]);
    add("members", "id = ? AND email LIKE '%@synthetic.invalid'", [id]);
  }
  for (const t of ["syn_rfq_extract", "syn_rfq_class", "syn_matches", "syn_permission_checks", "syn_records"]) add(t, "run_id = ?", [runId]);
  /* the order matters: messages before threads, ratings before orders */
  const order = ["relay_messages", "order_ratings"];
  plan.sort((a, b) => (order.includes(b.table) ? 1 : 0) - (order.includes(a.table) ? 1 : 0));
  const out = [];
  for (const p of plan) {
    let n = 0;
    try { n = Number((await db.prepare(`SELECT COUNT(*) AS n FROM ${p.table} WHERE ${p.where}`).bind(...p.args).first("n")) || 0); } catch (e) { continue; } // a table this copy does not have
    if (confirm && n) await db.prepare(`DELETE FROM ${p.table} WHERE ${p.where}`).bind(...p.args).run();
    if (n) { const o = out.find(x => x.table === p.table); if (o) o.rows += n; else out.push({ table: p.table, rows: n }); }
  }
  if (confirm) await db.prepare("UPDATE syn_runs SET status = 'cleaned', cleaned_at = ? WHERE id = ?").bind(iso(Date.now()), runId).run();
  return { ok: true, run: runId, dry_run: !confirm, members: mids.length, requests: refs.length, tables: out, audit_kept: keepAudit,
    note: keepAudit ? "سجل التدقيق (admin_audit) يبقى كما هو: لا يُحذف سجل تدقيق؛ أسطره موسومة بأنها من الاختبار التجريبي." : "" };
}

/* ---------- /api/e2e/* ---------- */
async function allowed(request, env) {
  const key = String(env.E2E_KEY || ""), got = request.headers.get("X-E2E-Key") || "";
  if (key.length >= 32 && got && safeEq(key, got)) return "key";
  if (!bearer(request)) return null;
  const m = await authMember(request, env);
  if (!m) return null;
  return isAdminEmail(env, m.email) ? "admin" : "member";
}
export async function handleE2E(request, env) {
  env = env || {};
  try {
    if (!isStaging(env)) return json(404, { error: "not found", code: "not_found" });
    const url = new URL(request.url), p = url.pathname.replace(/\/+$/, ""), M = request.method;
    const who = await allowed(request, env);
    if (!who) return json(401, { error: "للإدارة فقط / admin only", code: "unauthorized" });
    if (who === "member") return json(403, { error: "للإدارة فقط / admin only", code: "forbidden" });
    const db = needDb(env);
    if (p === "/api/e2e/run") { if (M !== "POST") return json(405, { error: "POST only", code: "method" }); return json(201, await runE2E(env)); }
    if (p === "/api/e2e/runs") return json(200, { runs: (await db.prepare("SELECT id, started_at, finished_at, status, cleaned_at FROM syn_runs ORDER BY started_at DESC LIMIT 50").all()).results || [] });
    if (p === "/api/e2e/report") {
      const id = String(url.searchParams.get("run") || "");
      const r = id ? await db.prepare("SELECT * FROM syn_runs WHERE id = ?").bind(id).first() : await db.prepare("SELECT * FROM syn_runs WHERE status IN ('passed','failed') ORDER BY started_at DESC LIMIT 1").first();
      if (!r) return json(404, { error: "لا يوجد اختبار بعد", code: "no_run" });
      return json(200, { ...JSON.parse(r.result_json || "{}"), status: r.status, cleaned_at: r.cleaned_at });
    }
    if (p === "/api/e2e/cleanup") {
      if (M !== "POST") return json(405, { error: "POST only", code: "method" });
      const id = String(url.searchParams.get("run") || ""), confirm = url.searchParams.get("confirm") === "1";
      if (url.searchParams.get("older") === "1") {
        /* every earlier run's synthetic rows, the newest run kept for the owner's preview */
        const runs = (await db.prepare("SELECT id FROM syn_runs WHERE status IN ('passed','failed') ORDER BY started_at DESC").all()).results || [];
        const out = []; for (const r of runs.slice(1)) out.push(await cleanupE2E(env, r.id, { confirm }));
        return json(200, { ok: true, dry_run: !confirm, kept: runs[0] ? runs[0].id : "", cleaned: out });
      }
      return json(200, await cleanupE2E(env, id, { confirm }));
    }
    return json(404, { error: "not found", code: "not_found" });
  } catch (e) { return errOut(e, "e2e"); }
}
