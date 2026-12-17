/* Prepared matches for one invited company (khaled 2026-12-13 21:21 «ومتنسيش الشركة دي مهمه جدا … https://fpgulf.com/ ضيفي ليهم كل الفرص
   في الامارات والخليج والعالم تبقي موجوده بس وهما لما يسجلوا يطلعوا عليها»).

   What it is: a fixed list, kept here, of the opportunities already on the Made in platforms that match what the company sells, keyed to its
   e-mail domain (and its company name). When a member with that domain signs in, GET /api/me carries the list (member.prepared) and the
   dashboard shows it. Nothing is sent to anyone and no one is contacted: the company sees it only after it registers by itself.

   Rules kept: every item is a public notice already on one of the platforms, with its original link (an item without a link shows none;
   none is made up); open / closed is worked out from the closing date on the day the member signs in (UAE time), so a closed item is never
   shown as open; an item with no closing date is shown as «no closing date», and one older than 180 days as old; «partial» marks an item
   that is near their products but not their core line. No contact, quantity, budget or deadline is added. Gathered 2026-12-13.

   Widened the same night (khaled 21:33 «أنا عايز طلبات ومشاريع ومناقصات تبقي جاهزه ليهم لما نبقي نسجلهم»): kind is tender, rfq or project.
   A project is a published project (airport, stadium) where their products are usually needed; its fit is «estimated»: no purchase
   request is published for their products, so it is never shown as an RFQ, and it has no deadline. No account is created for anyone. */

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
      },
      {
        "market": "الإمارات",
        "kind": "tender",
        "ref": "808851-3,1",
        "title": "تقديم خدمة الحواجز الحديدية الأمنية لتعزيز الوضع الأمني",
        "title_en": "",
        "entity": "القيادة العامة لشرطة دبي",
        "published": "2026-11-30",
        "deadline": "2026-12-14",
        "source": "https://www.dubaipolice.gov.ae/app/services/public-tender",
        "fit": "direct"
      },
      {
        "market": "الإمارات",
        "kind": "tender",
        "ref": "820137-2",
        "title": "توريد وتركيب وتحديث بوابات الدخول والخروج بمواقع مختلفة بالقوة",
        "title_en": "",
        "entity": "القيادة العامة لشرطة دبي",
        "published": "2026-11-27",
        "deadline": "2026-12-14",
        "source": "https://www.dubaipolice.gov.ae/app/services/public-tender",
        "fit": "direct"
      },
      {
        "market": "عُمان",
        "kind": "tender",
        "ref": "2026/104/ص ح ا/ق ت-86",
        "title": "توريد وتركيب حاجز بوابة جديد في مواقف السيارات بالطابق الأرضي لمبنى الصندوق الرئيسي",
        "title_en": "Supply and installation of a new gate barrier in the lower-ground car park (main building)",
        "entity": "صندوق الحماية الاجتماعية",
        "published": "2026-12-10",
        "deadline": "2026-12-16",
        "source": "https://etendering.tenderboard.gov.om/product/nitParameterView?mode=public&tenderNo=102653&PublicUrl=1&CTRL_STRDIRECTION=RTL&encparam=mode,tenderNo,PublicUrl,CTRL_STRDIRECTION,randomno&hashval=84ac871aaaab3113a52e6ef10c90492da3692cbfd1f8a46c012029df1d3c6137",
        "fit": "direct"
      },
      {
        "market": "عُمان",
        "kind": "tender",
        "ref": "2026/20/مواصلات/ م ر -17",
        "title": "مشروع البوابات الذكية لمحطات ومراكز تشغيل حافلات مواصلات",
        "title_en": "(T-47-2026) Smart Gate for Mwasalat Bus Stations and Depots",
        "entity": "الشركة الوطنية العمانية للنقل (مواصلات)",
        "published": "2026-11-30",
        "deadline": "2026-12-21",
        "source": "https://etendering.tenderboard.gov.om/product/nitParameterView?mode=public&tenderNo=102250&PublicUrl=1&CTRL_STRDIRECTION=RTL&encparam=mode,tenderNo,PublicUrl,CTRL_STRDIRECTION,randomno&hashval=65d058834ff5dba372b1159ecf8509a4315576b028b7327432b6a9d9dcdbeec8",
        "fit": "partial"
      },
      {
        "market": "النرويج",
        "kind": "tender",
        "ref": "800431-2026",
        "title": "توريد حواجز حماية معيارية للأفراد",
        "title_en": "Procurement of Modular Personnel Protection Barriers – 300061",
        "entity": "هيئة المباني والعقارات الدفاعية النرويجية (فورسفارسبيغ)",
        "published": "2026-11-18",
        "deadline": "2026-12-21",
        "source": "https://ted.europa.eu/en/notice/-/detail/800431-2026",
        "fit": "partial"
      },
      {
        "market": "فرنسا",
        "kind": "tender",
        "ref": "857634-2026",
        "title": "توريد حواجز: حواجز الشرطة وحواجز تسوير مواقع العمل",
        "title_en": "Supply of barriers: police barriers and site-fence barriers",
        "entity": "متروبول إكس مرسيليا بروفانس",
        "published": "2026-12-10",
        "deadline": "2027-01-14",
        "source": "https://ted.europa.eu/en/notice/-/detail/857634-2026",
        "fit": "partial"
      },
      {
        "market": "السعودية",
        "kind": "rfq",
        "ref": "261239001660",
        "title": "توريد وتركيب باب زجاجي سحاب مزود بنظام التحكم بالدخول بغرفة العمليات (A-1/055) بديوان الوزارة بالرياض",
        "title_en": "",
        "entity": "وزارة البيئة والمياه والزراعة",
        "published": "2026-12-08",
        "deadline": "2026-12-16",
        "source": "https://tenders.etimad.sa/Tender/DetailsForVisitor?STenderId=qWk0WN2QL1N*@@**aPFmJXrUsQ==",
        "fit": "partial"
      },
      {
        "market": "السعودية",
        "kind": "tender",
        "ref": "261139012267",
        "title": "توريد وتركيب مصدات امنية وابواب شتر كهربائية لمواقع تابعة لإدارة التشغيل و الصيانة",
        "title_en": "",
        "entity": "رئاسة هيئة الأركان العامة",
        "published": "2026-11-29",
        "deadline": "2026-12-17",
        "source": "https://tenders.etimad.sa/Tender/DetailsForVisitor?STenderId=QxNNzr0L*@@***@@**tJavXrMzEnGw==",
        "fit": "direct"
      },
      {
        "market": "السعودية",
        "kind": "tender",
        "ref": "2000003388",
        "title": "توريد وتركيب أنظمة دخول بوابات الخارجية",
        "title_en": "",
        "entity": "وزارة البلديات والإسكان",
        "published": "2026-12-03",
        "deadline": "2026-12-20",
        "source": "https://tenders.etimad.sa/Tender/DetailsForVisitor?STenderId=YViHNTbrEXjCGCyoJqkHtQ==",
        "fit": "direct"
      },
      {
        "market": "السعودية",
        "kind": "tender",
        "ref": "261139000832",
        "title": "عملية تهيئة البوابات الأمنية لمبنى وزارة الداخلية بالطريق الدائري الشرقي بمدينة الرياض",
        "title_en": "",
        "entity": "وزارة الداخلية - الديوان العام",
        "published": "2026-12-06",
        "deadline": "2026-12-21",
        "source": "https://tenders.etimad.sa/Tender/DetailsForVisitor?STenderId=eL6z55W8k+8mPRJo3iOjEA==",
        "fit": "direct"
      },
      {
        "market": "السعودية",
        "kind": "rfq",
        "ref": "261239001554",
        "title": "توريد وتركيب ودمج واختبار وتشغيل حساس أمان لكشف وجود المركبات للحواجز الهيدروليكية القائمة",
        "title_en": "",
        "entity": "مستشفى مجمع الملك فهد الطبي بالظهران",
        "published": "2026-12-08",
        "deadline": "2026-12-23",
        "source": "https://tenders.etimad.sa/Tender/DetailsForVisitor?STenderId=*@@**rACJMnDTYnGGKTmKjwQKQ==",
        "fit": "direct"
      },
      {
        "market": "السعودية",
        "kind": "tender",
        "ref": "261239001344",
        "title": "مشروع مصدات هيدروليكية ودينموات للأبواب الخارجية لمعهد سلاح التموين",
        "title_en": "",
        "entity": "القوات البرية",
        "published": "2026-12-07",
        "deadline": "2026-12-24",
        "source": "https://tenders.etimad.sa/Tender/DetailsForVisitor?STenderId=TZSc+CcJU*@@**67DauNzzD0CA==",
        "fit": "direct"
      },
      {
        "market": "السعودية",
        "kind": "tender",
        "ref": "261139006050",
        "title": "توريد وتركيب البوابات الرئيسية ومظلات السيارات وتنفيذ أعمال الدهانات للمراكز التابعة لقيادة الأفواج الأمنية بمنطقة عسير",
        "title_en": "",
        "entity": "وزارة الداخلية - الديوان العام",
        "published": "2026-12-10",
        "deadline": "2026-12-25",
        "source": "https://tenders.etimad.sa/Tender/DetailsForVisitor?STenderId=OxKiuceDaShHcixYPwNnTA==",
        "fit": "direct"
      },
      {
        "market": "السعودية",
        "kind": "tender",
        "ref": "261139005683",
        "title": "تنفيذ الأعمال الانشائية والكهروميكانيكية والتقنية وتطوير البوابات الالكترونية لمبنى الصندوق الصناعي",
        "title_en": "",
        "entity": "صندوق التنمية الصناعية",
        "published": "2026-11-25",
        "deadline": "2026-12-14",
        "source": "https://tenders.etimad.sa/Tender/DetailsForVisitor?STenderId=cg9sMInK6HU3eNCJ3HwtnQ==",
        "fit": "partial"
      },
      {
        "market": "البحرين",
        "kind": "tender",
        "ref": "32/2026/GFG (26/BAC/102026656/ITC)",
        "title": "توريد وتركيب حواجز زجاجية مُصفّحة (لامينيتد) لتكوين مناطق انتظار مغلقة للمسافرين عند البوابات 20A و20B و21A في مطار البحرين الدولي",
        "title_en": "Supply and installation of laminated glass partitions to form enclosed passenger holding areas at Gates 20A, 20B and 21A of Bahrain International Airport",
        "entity": "شركة مطار البحرين (مجموعة طيران الخليج)",
        "published": "2026-11-19",
        "deadline": "2027-01-04",
        "source": "https://www.tenderboard.gov.bh/TenderDetails/?id=32%2f2026%2fGFG+(26%2fBAC%2f102026656%2fITC)",
        "fit": "partial"
      },
      {
        "market": "الكويت",
        "kind": "tender",
        "ref": "1065686",
        "title": "مجس وحاجز",
        "title_en": "sensor and Barrier",
        "entity": "مؤسسة البترول الكويتية وشركاتها التابعة (بوابة K-Tendering)",
        "published": "2026-11-26",
        "deadline": "2026-12-07",
        "source": "https://ktendering.com.kw/esop/kuw-kpc-host/public/report/runningTenders.jsp?ipc=1",
        "fit": "direct"
      },
      {
        "market": "عُمان",
        "kind": "tender",
        "ref": "2026/4848/و ص/م ن ز و م-229",
        "title": "توريد وتركيب حاجز تنظيم المرور بمستشفى نزوى",
        "title_en": "",
        "entity": "وزارة الصحة",
        "published": "",
        "deadline": "2026-12-06",
        "source": "https://etendering.tenderboard.gov.om/product/publicDash?viewFlag=NewTenders",
        "fit": "direct"
      },
      {
        "market": "الإمارات",
        "kind": "tender",
        "ref": "UHS/ENG/TENDER/020/2026",
        "title": "نظام بوابات حواجز لمنطقة التحميل ومواقف الموظفين",
        "title_en": "",
        "entity": "مستشفى الجامعة بالشارقة",
        "published": "",
        "deadline": "2026-07-20",
        "source": "https://www.uhs.ae/tender/15",
        "fit": "direct"
      },
      {
        "market": "السعودية",
        "kind": "tender",
        "ref": "119913456",
        "title": "دعوة لتقديم العطاءات لصيانة كاميرات المراقبة وأنظمة التحكم في البوابات في نظام تحلية مياه البحر",
        "title_en": "",
        "entity": "الهيئة السعودية للمياه",
        "published": "",
        "deadline": "2026-11-11",
        "source": "https://madeinsaudigate.com/tender-item/%d8%af%d8%b9%d9%88%d8%a9-%d9%84%d8%aa%d9%82%d8%af%d9%8a%d9%85-%d8%a7%d9%84%d8%b9%d8%b7%d8%a7%d8%a1%d8%a7%d8%aa-%d9%84%d8%b5%d9%8a%d8%a7%d9%86%d8%a9-%d9%83%d8%a7%d9%85%d9%8a%d8%b1%d8%a7%d8%aa-%d8%a7/",
        "fit": "partial"
      },
      {
        "market": "الإمارات",
        "kind": "project",
        "ref": "uae-r010",
        "title": "مبنى المسافرين الجديد في مطار آل مكتوم الدولي",
        "title_en": "",
        "entity": "حكومة دبي",
        "published": "2024-04-28",
        "deadline": "",
        "stage": "التنفيذ",
        "source": "https://wam.ae/en/article/13vzfla-mohammed-bin-rashid-approves-designs-start-work",
        "fit": "estimated"
      },
      {
        "market": "السعودية",
        "kind": "project",
        "ref": "saudi-r009",
        "title": "مبنى صالة الطيران الخاص - مطار الملك سلمان الدولي",
        "title_en": "",
        "entity": "شركة تطوير مطار الملك سلمان الدولي",
        "published": "2026-10-05",
        "deadline": "",
        "stage": "الترسية",
        "source": "https://www.meed.com/rtccictas-wins-214m-king-salman-airport-private-aviation-terminal",
        "fit": "estimated"
      },
      {
        "market": "السعودية",
        "kind": "project",
        "ref": "saudi-r010",
        "title": "أعمال التمهيد والبنية السفلية للصالة 6 - مطار الملك سلمان الدولي",
        "title_en": "",
        "entity": "شركة تطوير مطار الملك سلمان الدولي",
        "published": "2026-07-14",
        "deadline": "",
        "stage": "التنفيذ",
        "source": "https://www.meed.com/contractors-win-king-salman-airport-package-deal",
        "fit": "estimated"
      },
      {
        "market": "السعودية",
        "kind": "project",
        "ref": "saudi-r060",
        "title": "توسعة مطار حائل الدولي",
        "title_en": "",
        "entity": "شركة التجمع الثاني للمطارات (مطارات القابضة)",
        "published": "2026-07-16",
        "deadline": "",
        "stage": "الترسية",
        "source": "https://www.meed.com/contractor-wins-hail-airport-project-deal",
        "fit": "estimated"
      },
      {
        "market": "السعودية",
        "kind": "project",
        "ref": "saudi-r046",
        "title": "مبنى الركاب الجديد في مطار أبها الدولي (شراكة بين القطاعين العام والخاص)",
        "title_en": "",
        "entity": "مطارات القابضة والمركز الوطني للتخصيص",
        "published": "2026-02-10",
        "deadline": "",
        "stage": "طرح العقود",
        "source": "https://guest.meed.com/contract-award-nears-for-abha-airport-expansion-ppp",
        "fit": "estimated"
      },
      {
        "market": "السعودية",
        "kind": "project",
        "ref": "saudi-r105",
        "title": "تطوير ملعب الأمير فيصل بن فهد لكأس العالم 2034",
        "title_en": "",
        "entity": "وزارة الرياضة",
        "published": "2026-11-25",
        "deadline": "",
        "stage": "طرح العقود",
        "source": "https://guest.meed.com/contractors-submit-world-cup-stadiums-upgrade-works/",
        "fit": "estimated"
      },
      {
        "market": "السعودية",
        "kind": "project",
        "ref": "saudi-r115",
        "title": "برنامج تطوير الملاعب: ملاعب بسعة 45,000 مقعد لكأس العالم 2034",
        "title_en": "",
        "entity": "وزارة الرياضة",
        "published": "2026-11-30",
        "deadline": "",
        "stage": "طرح العقود",
        "source": "https://www.saudigulfprojects.com/2026/11/saudi-ministry-of-sport-prequalification-45000-seat-stadiums-fifa-world-cup-2034/",
        "fit": "estimated"
      },
      {
        "market": "الكويت",
        "kind": "project",
        "ref": "kuwait-r006",
        "title": "تشغيل وإدارة وتطوير مبنى الركاب الجديد T2 في مطار الكويت الدولي",
        "title_en": "",
        "entity": "الإدارة العامة للطيران المدني",
        "published": "2026-11-23",
        "deadline": "",
        "stage": "طرح العقود",
        "source": "https://guest.meed.com/kuwait-schedules-terminal-2-operator-price-negotiations/",
        "fit": "estimated"
      }
    ]
  }
]);

const uaeDay = nowMs => new Date(nowMs + 4 * 3600e3).toISOString().slice(0, 10);
const daysBetween = (a, b) => Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 864e5);

/* the state of one item on a given UAE day: open | closed | undated | old */
export function itemState(it, day) {
  if (it.kind === "project") return "project";
  if (DAY.test(it.deadline || "")) return it.deadline >= day ? "open" : "closed";
  if (DAY.test(it.published || "") && daysBetween(it.published, day) > STALE_DAYS) return "old";
  return "undated";
}

const ORDER = { open: 0, undated: 1, project: 2, closed: 3, old: 4 };

/* the prepared list for a member (by e-mail domain, else by company name), or null */
export function preparedFor(email, company, nowMs = Date.now()) {
  const dom = String(email || "").toLowerCase().split("@")[1] || "", co = String(company || "");
  const p = PREPARED.find(x => (dom && x.domains.includes(dom)) || (co && x.names.some(re => re.test(co))));
  if (!p) return null;
  const day = uaeDay(nowMs);
  /* «اقفل المصدر» (owner 2026-12-17, hide-source.js): a tender's or an RFQ's original link stays with the team, never in the member's list */
  const items = p.items.map(it => ({ ...it, ...(it.kind === "tender" || it.kind === "rfq" ? { source: "" } : {}), state: itemState(it, day), days_left: DAY.test(it.deadline || "") ? daysBetween(day, it.deadline) : null }))
    .sort((a, b) => (ORDER[a.state] - ORDER[b.state]) || String(a.deadline || "9").localeCompare(String(b.deadline || "9")));
  const count = s => items.filter(x => x.state === s).length;
  return { key: p.key, company: p.company, activity_ar: p.activity_ar, activity_en: p.activity_en, sectors: p.sectors, gathered: p.gathered, day,
    counts: { open: count("open"), undated: count("undated"), projects: count("project"), closed: count("closed") + count("old") }, items };
}
