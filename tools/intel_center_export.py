"""Export the round-5 staging research to the platform import files (config/intel-center/*.json).
Reads only the research JSON in the task folder; nothing is invented: empty stays empty."""
import io, contextlib, json, re, os, sys, hashlib, collections
B = "/mnt/project-files/.task-notes/cmsg_01GhEkF4FFHEFVQAbztu9hvGT8PBRu3HHrzRtb5bb6LKTv/buyers/"
OUTD = sys.argv[1] if len(sys.argv) > 1 else "/tmp/intel-center"
os.makedirs(OUTD, exist_ok=True)
src = open("/home/user/scripts/build5.py").read().replace('OUT="/mnt/project-files/private-sources/private-buyers-and-portals-2026-12-12-round5-staging.xlsx"', 'OUT="/tmp/x.xlsx"')
g = {}
with contextlib.redirect_stdout(io.StringIO()):
    exec(src, g)
rows = g["rows"]
top = json.load(open("/home/user/scripts/top50.json"))
rank = {(c, n): i + 1 for i, (s, c, n) in enumerate(top)}
acc = {}
for x in "ABCD":
    L = [l.split(" | ") for l in open(B + f"top50-list-{x}.txt").read().strip().split("\n")]
    for (n, c), a in zip(L, json.load(open(B + f"top50-access-{x}.json"))):
        acc[(c.strip(), n.strip())] = a

def slug(c, n):
    s = re.sub(r"[^a-z0-9]+", "-", re.sub(r"\(.*?\)", "", n).lower()).strip("-")[:48]
    return c.lower() + "-" + (s or hashlib.sha1(n.encode()).hexdigest()[:8])

def https(u):
    u = (u or "").strip()
    return u if u.startswith("https://") else ""

def clean(v):
    if v is None: return ""
    if isinstance(v, (list, dict)): return json.dumps(v, ensure_ascii=False)
    v = str(v).strip()
    return "" if v.lower() in ("not stated", "n/a", "none", "null", "unknown", "not found") else v

TYPE = {"contracting": "contractor", "manufacturing": "manufacturer", "real_estate": "developer", "oil_energy": "energy",
        "hospitality": "hospitality", "project_mgmt": "project_manager", "logistics": "logistics", "food_retail": "retailer",
        "telecom_tech": "telecom_tech"}
# what each kind of buyer usually buys (taxonomy keys): an ESTIMATE, labelled so on the platform
SUPPLY = {"contracting": ["building_materials", "metals", "electrical", "hvac", "safety_security", "machinery", "water"],
          "manufacturing": ["machinery", "chemicals", "metals", "plastics_rubber", "paper_packaging", "electrical", "services_maintenance"],
          "real_estate": ["building_materials", "wood_furniture", "electrical", "hvac", "safety_security", "water", "services_maintenance"],
          "oil_energy": ["oil_gas", "machinery", "chemicals", "metals", "safety_security", "lab_instruments", "energy"],
          "hospitality": ["food", "wood_furniture", "consumer", "textiles", "hvac", "services_maintenance"],
          "project_mgmt": ["building_materials", "electrical", "hvac", "services_maintenance"],
          "logistics": ["vehicles_transport", "logistics_marine", "paper_packaging", "machinery", "safety_security"],
          "food_retail": ["food", "paper_packaging", "plastics_rubber", "consumer", "agriculture"],
          "telecom_tech": ["it_telecom", "electrical", "energy", "safety_security"]}

buyers, ids = [], set()
for r in rows:
    c, n = r["country"], r["official_name"]
    i = slug(c, n)
    k = 2
    while i in ids: i = slug(c, n) + "-" + str(k); k += 1
    ids.add(i)
    a = acc.get((c, n), {})
    pe = clean(a.get("procurement_email")) or clean(r.get("procurement_email"))
    pp = clean(a.get("procurement_phone")) or clean(r.get("procurement_phone"))
    if r.get("_mail"): pe = pe  # kept, flagged in ownership/contact note below
    flags = [x for x in (r.get("_own"), r.get("_stake"), r.get("_weak")) if x]
    own_review = "pending" if (r["list"] != "private" or r.get("_stake") or r.get("_weak")) else "clear"
    b = {
        "id": i, "name_en": n, "country": c, "city": clean(r.get("city")), "sector": r.get("sector") or "",
        "buyer_type": TYPE.get(r.get("sector"), "company"), "activity": clean(r.get("activity")),
        "website": https(r.get("official_site")),
        "products_bought": clean(a.get("products_bought")) or clean(r.get("products_bought")),
        "supply_sectors": SUPPLY.get(r.get("sector"), []),
        "procurement_url": https(a.get("procurement_url")) or https(r.get("procurement_dept_url")) or https(r.get("portal_url")),
        "registration_url": https(r.get("supplier_registration_url")),
        "rfq_page_url": https(r.get("rfq_page_url")),
        "procurement_email": pe, "procurement_phone": pp,
        "contact_note": r.get("_mail", ""),
        "contact_source_url": https(a.get("evidence_url")) or https(r.get("access_evidence_url")) or https(r.get("source_url")),
        "access_class": r.get("access_class") or "NO_PUBLIC_PROCUREMENT_ACCESS",
        "procurement_system": clean(a.get("procurement_system")) or clean(r.get("procurement_system")),
        "accepts_new_suppliers": a.get("accepts_new_suppliers", "not_checked"),
        "receives_quotes": a.get("receives_quotes", "not_checked"),
        "system_sends_rfqs": a.get("system_sends_rfqs", "not_checked"),
        "ownership": r.get("ownership") or "UNKNOWN", "ownership_list": r["list"], "ownership_review": own_review,
        "ownership_note": " | ".join(flags) or clean(r.get("ownership_note"))[:600],
        "ownership_evidence_url": https(r.get("ownership_evidence_url")),
        "group_note": r.get("_grp", ""), "same_as": r.get("_same", ""),
        "priority_rank": rank.get((c, n), 0),
        "partnership_approach": clean(r.get("partnership_approach")),
        "source_url": https(r.get("source_url")) or https(r.get("official_site")) or https(r.get("ownership_evidence_url")) or https(r.get("ownership_source_url")),
        "evidence_quote": clean(a.get("evidence_quote"))[:400],
        "collected_on": "2026-12-12", "verified_on": clean(a.get("checked_on")) or clean(r.get("verified_on")) or "",
        "verified": clean(a.get("verified")) or clean(r.get("verified")),
        "notes": (clean(a.get("notes")) + (" | " if a.get("notes") else "") + clean(r.get("notes")))[:1500],
    }
    buyers.append(b)

# RFQs and purchase requests: every one re-checked in round 5, none proved open
R = json.load(open(B + "rfqs-v5.json"))
def ddate(s):
    s = (s or "").strip()
    m = re.match(r"^(\d{4})-(\d{2})-(\d{2})", s)
    if m: return m.group(0)
    m = re.match(r"^(\d{1,2})/(\d{1,2})/(\d{4})", s)
    if m: return "%s-%02d-%02d" % (m.group(3), int(m.group(1)), int(m.group(2)))
    return ""
rfqs = []
for grp in ("results", "new_results"):
    for x in R[grp]:
        url = https(x.get("url"))
        rid = "rfq-" + hashlib.sha1((x.get("buyer", "") + "|" + x.get("title", "") + "|" + url).encode()).hexdigest()[:12]
        rfqs.append({"id": rid, "buyer": x.get("buyer", ""), "country": x.get("buyer_country", ""), "buyer_ownership": x.get("buyer_ownership", ""),
                     "title": x.get("title", ""), "request_type": x.get("request_type", ""), "category": clean(x.get("category")),
                     "published": ddate(x.get("published")), "closing": ddate(x.get("deadline")), "deadline_text": clean(x.get("deadline")),
                     "how_to_access": clean(x.get("how_to_access")), "source_url": url,
                     "status": "closed" if x.get("recheck_status") == "expired_by_deadline" else "unverified",
                     "recheck": x.get("recheck_status", ""), "recheck_evidence": clean(x.get("recheck_evidence"))[:600],
                     "verified_on": x.get("rechecked_on") or x.get("verified_on", ""), "active": bool(x.get("active_opportunity"))})
assert not any(r["active"] for r in rfqs)

# projects and their supply needs (STATED = the source names it; ESTIMATE = inferred, never a purchase request)
P = json.load(open(B + "projects-v5.json"))
projects, supply = [], []
for p in P:
    pid = "prj-" + hashlib.sha1((p["project_name"] + "|" + p["country"]).encode()).hexdigest()[:12]
    projects.append({"id": pid, "name": p["project_name"], "country": p["country"], "city": clean(p.get("city")),
                     "owner": clean(p.get("owner")), "owner_ownership": clean(p.get("owner_ownership")), "owner_flag": clean(p.get("owner_flag")),
                     "type": clean(p.get("project_type")), "stage": clean(p.get("stage")), "stage_source_url": https(p.get("stage_source_url")),
                     "stage_source_date": clean(p.get("stage_source_date")), "stage_verified": clean(p.get("stage_source_verified")),
                     "main_contractor": clean(p.get("main_contractor_v5")) or clean(p.get("main_contractor")),
                     "contractor_documented": clean(p.get("main_contractor_documented")),
                     "contractor_source_url": https(p.get("main_contractor_source_url")) or https(p.get("main_contractor_url")),
                     "value": clean(p.get("value_if_published")), "value_source_url": https(p.get("value_source_url")),
                     "verified_on": clean(p.get("verified_on")), "notes": clean(p.get("notes"))[:1200]})
    for j, m in enumerate(p.get("materials_items") or []):
        supply.append({"id": pid + "-m" + str(j + 1), "project_id": pid, "project": p["project_name"], "country": p["country"],
                       "owner": clean(p.get("owner")), "contractor": clean(p.get("main_contractor_v5")) or clean(p.get("main_contractor")),
                       "item": m.get("item", ""), "category": m.get("category", ""), "basis": m.get("basis", "ESTIMATE"),
                       "reason": clean(m.get("reason"))[:400], "source_url": https(p.get("stage_source_url")), "verified_on": clean(p.get("verified_on"))})

# procurement platforms (systems) and which of the buyers use them, as evidenced
PL = json.load(open(B + "portals-v2.json"))
platforms = []
for x in PL:
    pid = "plt-" + re.sub(r"[^a-z0-9]+", "-", x["name"].lower()).strip("-")[:40]
    platforms.append({"id": pid, "name": x["name"], "url": https(x.get("url")), "countries": clean(x.get("countries"))[:600],
                      "request_types": clean(x.get("request_types"))[:400], "real_rfqs": clean(x.get("real_rfqs"))[:200],
                      "registration": clean(x.get("new_supplier_registration"))[:400], "registration_url": https(x.get("registration_url")),
                      "access_conditions": clean(x.get("access_conditions"))[:600], "fee": clean(x.get("fee_published"))[:300],
                      "integration": clean(x.get("api_or_integration"))[:400], "terms_on_reuse": clean(x.get("terms_on_reuse"))[:400],
                      "verified_on": clean(x.get("verified_on")), "notes": clean(x.get("notes"))[:1000],
                      "users": [{"company": u.get("company", ""), "country": u.get("country", ""), "ownership": u.get("ownership", ""),
                                 "evidence_url": https(u.get("evidence_url")), "note": clean(u.get("note"))[:300]} for u in (x.get("buyers_on_it") or [])]})

meta = {"exported_on": "2026-12-12", "source": "round-5 staging research (private-buyers-and-portals-2026-12-12-round5-staging.xlsx)",
        "counts": {"buyers": len(buyers), "private": sum(b["ownership_list"] == "private" for b in buyers),
                   "state_review": sum(b["ownership_list"] == "state_review" for b in buyers),
                   "ownership_unverified": sum(b["ownership_list"] == "ownership_unverified" for b in buyers),
                   "top50": sum(1 for b in buyers if b["priority_rank"]), "rfqs": len(rfqs), "rfqs_active": 0,
                   "projects": len(projects), "supply": len(supply), "supply_stated": sum(s["basis"] == "STATED" for s in supply),
                   "platforms": len(platforms)}}
for name, data in (("buyers", buyers), ("rfqs", rfqs), ("projects", projects), ("supply", supply), ("platforms", platforms), ("meta", meta)):
    json.dump(data, open(os.path.join(OUTD, name + ".json"), "w"), ensure_ascii=False, indent=1)
print(json.dumps(meta, ensure_ascii=False))
