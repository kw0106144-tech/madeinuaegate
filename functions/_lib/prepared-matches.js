/* Prepared matches for one invited company (khaled 2026-12-13 21:21 «ومتنسيش الشركة دي مهمه جدا … https://fpgulf.com/ ضيفي ليهم كل الفرص
   في الامارات والخليج والعالم تبقي موجوده بس وهما لما يسجلوا يطلعوا عليها»).

   What it is: a fixed list, kept here, of the opportunities already on the Made in platforms that match what the company sells, keyed to its
   e-mail domain (and its company name). When a member with that domain signs in, GET /api/me carries the list (member.prepared) and the
   dashboard shows it. Nothing is sent to anyone and no one is contacted: the company sees it only after it registers by itself.

   Rules kept: every item is a public notice already on one of the platforms, with its original link (an item without a link shows none;
   none is made up); open / closed is worked out from the closing date on the day the member signs in (UAE time), so a closed item is never
   shown as open; an item with no closing date is shown as «no closing date», and one older than 180 days as old; «partial» marks an item
   that is near their products but not their core line. No contact, quantity, budget or deadline is added. Gathered 2026-12-13. */

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const STALE_DAYS = 180;

export const PREPARED = Object.freeze([
  {
    key: "fpgulf",
    domains: ["fpgulf.com"],
    names: [/frontier[\s-]*pitts/i],
    company: "Frontier Pitts Middle East LLC",
    activity_ar: "حواجز ومصدات المركبات المعتمدة ضد الاصطدام (بولارد، مصدات طرق، حواجز ذراع)، البوابات الأمنية والبوابات الدوارة، وتركيبها وصيانتها",
    activity_en: "Crash-rated hostile-vehicle bollards, road blockers and barriers, security gates and turnstiles, with installation and maintenance",
    source: "https://fpgulf.com/",
    sectors: ["S046", "S084", "S101"],
    gathered: "2026-12-13",
    items: [
      {
        "market": "الإمارات",
        "kind": "tender",
        "ref": "820902-2",
        "title": "استحداث بوابة أمنية لدخول الشركات والموردين",
        "title_en": "",
        "entity": "القيادة العامة لشرطة دبي",
        "published": "2026-12-08",
        "deadline": "2026-12-15",
        "source": "https://www.dubaipolice.gov.ae/app/services/public-tender",
        "fit": "direct"
      },
      {
        "market": "طاجيكستان",
        "kind": "rfq",
        "ref": "RFQ/TAJ/035/2026",
        "title": "توريد وتسليم نظام حواجز (بولارد) أوتوماتيكي لمكتب برامج المنظمة في دوشنبه",
        "title_en": "Supply and delivery of an automatic bollard system for the OSCE Programme Office in Dushanbe",
        "entity": "منظمة الأمن والتعاون في أوروبا – مكتب البرامج في دوشنبه",
        "published": "2026-12-10",
        "deadline": "2026-12-17",
        "source": "https://www.ungm.org/Public/Notice/325409",
        "fit": "direct"
      },
      {
        "market": "هولندا",
        "kind": "tender",
        "ref": "809689-2026",
        "title": "نظام إلكتروني للتحكم في الدخول لمنشآت سبورت050 الرياضية",
        "title_en": "Electronic access control system for Sport050",
        "entity": "بلدية خرونينغن",
        "published": "2026-11-20",
        "deadline": "2027-02-05",
        "source": "https://ted.europa.eu/en/notice/-/detail/809689-2026",
        "fit": "partial"
      },
      {
        "market": "الإمارات",
        "kind": "tender",
        "ref": "633105000213",
        "title": "توريد وتركيب وتشغيل بوابات دخول دوّارة ونظام تحكم",
        "title_en": "Supply, installation and commissioning of turnstile access gates and control system",
        "entity": "بلدية منطقة الظفرة",
        "published": "2026-10-01",
        "deadline": "2026-10-01",
        "source": "https://supplier.adgpg.gov.ae/pages/tender-detail.html?tenderid=1413444",
        "fit": "direct"
      },
      {
        "market": "الإمارات",
        "kind": "tender",
        "ref": "SEMI-4224",
        "title": "توريد وتركيب أنظمة كاميرات مراقبة بالذكاء الاصطناعي والتحكم بالدخول والنداء العام والمباني الذكية",
        "title_en": "Supply and installation of AI CCTV, access control, PA and smart building systems for the main and new buildings",
        "entity": "هيئة النقل - عجمان",
        "published": "2026-09-16",
        "deadline": "2026-09-21",
        "source": "https://ajmandof.ae/en/tenders/300000134963910",
        "fit": "partial"
      },
      {
        "market": "السعودية",
        "kind": "tender",
        "ref": "261139003897",
        "title": "توريد و تركيب سياج حديدي مع اسلاك شائكة في نجران",
        "title_en": "",
        "entity": "وزارة الحرس الوطني",
        "published": "2026-11-12",
        "deadline": "2026-11-30",
        "source": "https://tenders.etimad.sa/Tender/DetailsForVisitor?STenderId=P0FUZa*@@**QAoPdqiDH82*@@**prw==",
        "fit": "partial"
      },
      {
        "market": "عُمان",
        "kind": "tender",
        "ref": "2026/4779/و ص/م ع خ ص د م-231",
        "title": "توريد وتركيب واختبار وتشغيل نظام التحكم في الدخول لوحدة غسيل الكلى بمستشفى آدم",
        "title_en": "",
        "entity": "وزارة الصحة",
        "published": "",
        "deadline": "2026-12-05",
        "source": "https://etendering.tenderboard.gov.om/product/publicDash?viewFlag=NewTenders&pageNo=7",
        "fit": "partial"
      },
      {
        "market": "السعودية",
        "kind": "tender",
        "ref": "118544520",
        "title": "دعوة لتقديم العطاءات لتوريد وتركيب بوابات أمنية",
        "title_en": "",
        "entity": "تحقيق عام",
        "published": "",
        "deadline": "2026-10-10",
        "source": "https://madeinsaudigate.com/tender-item/%d8%af%d8%b9%d9%88%d8%a9-%d9%84%d8%aa%d9%82%d8%af%d9%8a%d9%85-%d8%a7%d9%84%d8%b9%d8%b7%d8%a7%d8%a1%d8%a7%d8%aa-%d9%84%d8%aa%d9%88%d8%b1%d9%8a%d8%af-%d9%88%d8%aa%d8%b1%d9%83%d9%8a%d8%a8-%d8%a8%d9%88/",
        "fit": "direct"
      },
      {
        "market": "السعودية",
        "kind": "tender",
        "ref": "118386253",
        "title": "دعوة لتقديم العطاءات لبناء السياج الأمني ​​والبوابات الخاصة بمحمية التنوع البيولوجي",
        "title_en": "",
        "entity": "محمية الامام عبد العزيز بن محمد",
        "published": "",
        "deadline": "2026-10-22",
        "source": "https://madeinsaudigate.com/tender-item/%d8%af%d8%b9%d9%88%d8%a9-%d9%84%d8%aa%d9%82%d8%af%d9%8a%d9%85-%d8%a7%d9%84%d8%b9%d8%b7%d8%a7%d8%a1%d8%a7%d8%aa-%d9%84%d8%a8%d9%86%d8%a7%d8%a1-%d8%a7%d9%84%d8%b3%d9%8a%d8%a7%d8%ac-%d8%a7%d9%84%d8%a3/",
        "fit": "direct"
      },
      {
        "market": "السعودية",
        "kind": "tender",
        "ref": "120026754",
        "title": "دعوة لتقديم العطاءات لتوريد وتركيب أجهزة التحكم في الدخول",
        "title_en": "",
        "entity": "جامعة الأمير سطام بن عبد العزيز",
        "published": "",
        "deadline": "2026-11-21",
        "source": "https://madeinsaudigate.com/tender-item/%d8%af%d8%b9%d9%88%d8%a9-%d9%84%d8%aa%d9%82%d8%af%d9%8a%d9%85-%d8%a7%d9%84%d8%b9%d8%b7%d8%a7%d8%a1%d8%a7%d8%aa-%d9%84%d8%aa%d9%88%d8%b1%d9%8a%d8%af-%d9%88%d8%aa%d8%b1%d9%83%d9%8a%d8%a8-%d8%a3%d8%ac-4/",
        "fit": "partial"
      },
      {
        "market": "السعودية",
        "kind": "rfq",
        "ref": "39656",
        "title": "يجب استهداف الشركات المتخصصة في أنظمة حماية المحيطات",
        "title_en": "",
        "entity": "",
        "published": "2026-09-09",
        "deadline": "",
        "source": "https://madeinsaudigate.com/industrial-rfqs/%d9%8a%d8%ac%d8%a8-%d8%a7%d8%b3%d8%aa%d9%87%d8%af%d8%a7%d9%81-%d8%a7%d9%84%d8%b4%d8%b1%d9%83%d8%a7%d8%aa-%d8%a7%d9%84%d9%85%d8%aa%d8%ae%d8%b5%d8%b5%d8%a9-%d9%81%d9%8a-%d8%a3%d9%86%d8%b8%d9%85%d8%a9-2/",
        "fit": "direct"
      },
      {
        "market": "الإمارات",
        "kind": "rfq",
        "ref": "013751",
        "title": "واقيات أعمدة وحواجز مرنة للسلامة – باللونين الأصفر والأسود",
        "title_en": "",
        "entity": "",
        "published": "2026-08-18",
        "deadline": "2026-09-01",
        "source": "https://madeinuaegate.ae/tenders/rfq-flexible-safety-pole-bollard-protector-yellow-black-18-8-2026-013751/",
        "fit": "partial"
      },
      {
        "market": "قطر",
        "kind": "rfq",
        "ref": "Q6466",
        "title": "البوابة الرئيسية – أعمال تحسين المحطة",
        "title_en": "",
        "entity": "",
        "published": "2025-06-25",
        "deadline": "",
        "source": "",
        "fit": "direct"
      },
      {
        "market": "مصر",
        "kind": "tender",
        "ref": "CAF-",
        "title": "مطلوب تقديم عروض أسعار لتوريد أجهزة ومعدات التحكم في الدخول",
        "title_en": "",
        "entity": "جهة حكومية",
        "published": "",
        "deadline": "",
        "source": "https://www.madeinegyptgate.com/tender-item/%d9%85%d8%b7%d9%84%d9%88%d8%a8-%d8%aa%d9%82%d8%af%d9%8a%d9%85-%d8%b9%d8%b1%d9%88%d8%b6-%d8%a3%d8%b3%d8%b9%d8%a7%d8%b1-%d9%84%d8%aa%d9%88%d8%b1%d9%8a%d8%af-%d8%a3%d8%ac%d9%87%d8%b2%d8%a9-%d9%88%d9%85/",
        "fit": "partial"
      }
    ]
  }
]);

const uaeDay = nowMs => new Date(nowMs + 4 * 3600e3).toISOString().slice(0, 10);
const daysBetween = (a, b) => Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 864e5);

/* the state of one item on a given UAE day: open | closed | undated | old */
export function itemState(it, day) {
  if (DAY.test(it.deadline || "")) return it.deadline >= day ? "open" : "closed";
  if (DAY.test(it.published || "") && daysBetween(it.published, day) > STALE_DAYS) return "old";
  return "undated";
}

const ORDER = { open: 0, undated: 1, closed: 2, old: 3 };

/* the prepared list for a member (by e-mail domain, else by company name), or null */
export function preparedFor(email, company, nowMs = Date.now()) {
  const dom = String(email || "").toLowerCase().split("@")[1] || "", co = String(company || "");
  const p = PREPARED.find(x => (dom && x.domains.includes(dom)) || (co && x.names.some(re => re.test(co))));
  if (!p) return null;
  const day = uaeDay(nowMs);
  const items = p.items.map(it => ({ ...it, state: itemState(it, day), days_left: DAY.test(it.deadline || "") ? daysBetween(day, it.deadline) : null }))
    .sort((a, b) => (ORDER[a.state] - ORDER[b.state]) || String(a.deadline || "9").localeCompare(String(b.deadline || "9")));
  const count = s => items.filter(x => x.state === s).length;
  return { key: p.key, company: p.company, activity_ar: p.activity_ar, activity_en: p.activity_en, sectors: p.sectors, gathered: p.gathered, day,
    counts: { open: count("open"), undated: count("undated"), closed: count("closed") + count("old") }, items };
}
