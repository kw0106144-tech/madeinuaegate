# «التحديث اليومي» — the daily content update of madeinuaegate.ae

**Page addresses (khaled, 2026-12-22: «مش عايز ولا منصة ولا صفحة فيها index.html»):** never write `.html`, `.htm` or `index.html`
in an address of THIS site: not in data, pages, scripts, messages or reports (write `/tenders`, `/event#ev12`, `/`).
`deploy/clean_urls.py` rewrites the build and `deploy/check.py` refuses a page that links one; never switch them off.
Only the source addresses of other companies' sites keep their own ending.

Every day a scheduled Claude session adds the NEW real items of the last days to the site, then pushes to `main`
(`deploy-site` publishes it). Eight kinds of content (procurement every day for the local, Gulf and international markets: section «Procurement»; retail offers every day: section «العروض / Offers»), plus the daily market closes (section «Market prices» below):

| Kind | File the merge script writes | Shown on |
|---|---|---|
| Industry news | `data/real.js` → `REAL.news` | `/news/`, home page, Sheikha / Sultan search |
| Procurement news (contract awards) | `data/real.js` → `REAL.awards` (and news items with category «مشتريات») | `/winners/`, `/news/` |
| Project news (new projects with their latest news) | `data/projects.js` → `MIG.PROJECTS_REAL` | `/projects/`, `/project-news/` |
| Exhibitions & events in the UAE | `data/real.js` → `REAL.events` | `/events/`, `/event#evN` |
| Videos | `data/videos.js` → `MIGVIDS` (+ `img/yt/<id>.jpg`) | `/videos/` |
| Tenders & RFQs open now (this country) | `data/real.js` → `REAL.tenders` | `/tenders/`, `/rfqs/`, home «المرصد الصناعي» (tenders by region, open opportunities by sector), Fatima / Faisal search |
| International tenders (GCC, Arab, Africa, Asia, Europe) | `data/real.js` → `REAL.tenders_intl` | `/tenders/` (markets), home counters |
| Retail offers of the stores («العروض») | `data/offers.js` → `MIGOFFERS` (+ `MIGOUTLETS`, `img/offers/<id>.jpg`) | `/offers`, `/offer#id`, `/outlets`, home «آخر العروض» |

## The rules (owner's decisions — never break them)
1. **Only real, verified items.** Open every article / page yourself (curl or WebFetch) and take the date and every number from
   it. Never invent, never "sample", never guess a date. Can't verify → drop it.
2. Every item keeps its **source URL**. Never a phone number or a personal e-mail in any text.
3. **No duplicates**: the merge script drops a URL or title already in the data; also do not add a second article about a story
   already covered (read the latest items first).
4. Arabic is Modern Standard Arabic; every Arabic text gets a faithful English twin (`*_en` fields). The script writes the English
   into `data/i18n-en.js` (numbers become `{n}`).
5. Nothing political or unrelated to industry, trade, energy, construction, procurement and the industrial economy of the UAE.
6. Never touch anything else (legal text, plan prices, plans, Sheikha / Sultan, the site code).

## Steps
1. `cd` to the repository root (`kw0106144-tech/madeinuaegate`), `git pull --ff-only origin main`.
2. Read what is there: the newest 30 `REAL.news`, the newest 15 `REAL.awards`, all `MIG.PROJECTS_REAL` names, all `REAL.events`
   (name_en + start_date), all `MIGVIDS` ids. Note today's UAE date.
3. Research (WebSearch + open each page). Targets per day — fewer is fine, **zero is fine** when nothing new is real:
   - **news** (up to 15): UAE manufacturing, industrial investment, MoIAT / Operation 300bn / ICV, industrial and free zones,
     exports and non-oil trade, energy industry, construction materials, food manufacturing; published in the last 3 days.
     Sources that work: albayan.ae, emaratalyoum.com, gulfnews.com, khaleejtimes.com, thenationalnews.com, zawya.com,
     mediaoffice.ae, mediaoffice.abudhabi. Procurement / tender news can use category «مشتريات».
   - **procurement, every day** (tenders, RFQs and procurement requests, contract awards, procurement and project news — local,
     Gulf and international): section «Procurement» below, with its sources, targets and fields.
   - **projects** (up to 6): newly announced or newly awarded UAE projects (construction, infrastructure, industrial, energy,
     health, education, hospitality), last 7 days, each with one news line.
   - **events** (up to 5): UAE industrial exhibitions / conferences whose next edition's dates are now published on the official
     site or venue calendar (dwtc.com, adnec.ae, expo-centre.ae). Start date after today.
   - **offers, every day** (retail offers of the stores, owner decision 2026-11-29): section «العروض / Offers» below — re-check every
     offer the data still holds and add the stores' new offers; the script removes the ended ones by date.
   - **videos** (up to 8): YouTube videos from official / reputable channels about UAE industry, last 14 days. Verify each with
     `curl -s "https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=<ID>&format=json"` (must be 200), title and
     channel from oEmbed, upload date from the watch page.
4. Write the verified items as JSON arrays in a NEW scratch directory (outside the repo), file names and fields exactly:
   - `new-news.json`: `title_ar, summary_ar, title_en, summary_en, source_name (Arabic outlet name as in the data, e.g.
     «صحيفة البيان», «جلف نيوز», «خليج تايمز», «ذا ناشيونال», «الإمارات اليوم», «زاوية»), date (YYYY-MM-DD), category_ar
     (استثمار|صناعة|صادرات|طاقة|معارض|شؤون حكومية|تقنية|اقتصاد|مشتريات|مشروعات), region_code (AUH DXB SHJ AJM UAQ RAK FUJ or ""), url,
     image_source_url`
   - `new-awards.json`, `new-tenders.json`, `new-tenders-intl.json`: section «Procurement» below.
   - `new-projects.json`: `name_ar, name_en, region_code, city, city_en, sector_ar (سكني|تجاري|بنية تحتية|صناعي|صحي|تعليمي|ضيافة
     وسياحة|طاقة ومرافق — use the values of MIG.SECTORS in data/projects.js), stage (0 التخطيط … 6, as MIG.STAGES), value_aed_million
     (number or null), owner_ar/en, contractor_ar/en, consultant_ar/en ("" when not published), start, end, update_date,
     update_ar, update_en, source_url`
   - `new-events.json`: `id (kebab-slug-year), name_ar, name_en, start_date, end_date, city, city_en, region_code, venue, venue_en,
     organizer, sector_ar, sector_en, url, about_ar, about_en, agenda_ar[], agenda_en[], source_url, image_source_url`
   - `new-offers.json`: section «العروض / Offers» below.
   - `new-videos.json`: `id, title_original, title_ar, title_en, channel, date, duration (MM:SS), category_ar (تقارير اقتصادية|مؤتمرات
     وفعاليات|مصانع وجولات|تقنية وصناعة متقدمة|استثمار وتصدير|لقاءات صناعية), emirate`
5. `python3 -I tools/daily_media/merge.py . <scratch dir>` — it prints what it added and what it dropped (and why).
6. Checks (all must pass): `node --check data/real.js data/projects.js data/videos.js data/offers.js data/i18n-en.js`;
   `node --test functions/_tests/*.test.mjs`; `bash deploy/build.sh <new empty dir>` ends with `check: OK`.
7. Nothing added, re-checked or removed → stop, commit nothing. Otherwise `git add -A data img/yt img/offers && git commit` with a message
   like «Daily update: N news, N awards, N projects, N events, N videos, N tenders, N RFQs, N offers (N re-checked, N ended)» (sections
   «Procurement» and «العروض / Offers») and `git push origin main`. A day with no new item still commits when the script removed ended
   offers (`offers_pruned` in its summary line).
8. Wait for the `deploy-site` run of that commit to succeed (`gh api "repos/kw0106144-tech/madeinuaegate/actions/runs?head_sha=<sha>"`).
   Then open https://madeinuaegate.ae/news/ and the same with `?lang=en` (Playwright): the newest item is there and the English
   page shows no Arabic line except the «العربية» button. If an English line shows Arabic, add its pair to `data/i18n-en.js`
   (load / dump the JSON after `window.I18N_EN=`) and push again.
9. Final report: what was added (counts + titles) and what was dropped.

## Procurement (every day — owner decision 2026-11-28)
Every daily update covers, every day: **government tenders, semi-government tenders, requests for quotations (RFQs) and
procurement requests (public and private), contract awards (public and private), procurement news and project news**, each for
three markets: **local** (the UAE, the seven emirates), **Gulf** (Saudi Arabia, Kuwait, Qatar, Oman, Bahrain) and **international** (Africa, Asia, Europe — an Arab country goes to its
continent: Egypt / Morocco → `africa`, Jordan / Iraq → `asia`). Market prices, industry news, videos and events stay as above.

| Category | Local | Gulf | International | Input file → data |
|---|---|---|---|---|
| Government tenders (`kind` gov, `category` tender) | up to 20 | up to 6 | up to 6 | local: `new-tenders.json` → `REAL.tenders`; Gulf / intl: `new-tenders-intl.json` → `REAL.tenders_intl` |
| Semi-government tenders (`kind` semi-gov: state-owned / government-linked companies) | up to 10 | up to 4 | up to 4 | same files |
| RFQs and procurement requests (`category` rfq; `kind` gov / semi-gov / private) | up to 15 | up to 5 | up to 5 | same files |
| Contract awards, public and private (`kind`) | up to 8 | up to 4 | up to 4 | `new-awards.json` (`market`) → `REAL.awards` |
| Procurement news and requests (public and private) | up to 5 | up to 3 | up to 3 | `new-news.json`, `category_ar` «مشتريات» (+ `market`, `country_*` abroad) → `REAL.news` |
| Project news | up to 6 (`new-projects.json` → `MIG.PROJECTS_REAL`) | up to 3 | up to 3 | Gulf / intl: `new-news.json`, `category_ar` «مشروعات», `market`, `country_*` |

The targets are ceilings: **up to N new verified items per day, never pad**. Zero is a correct answer for a category on a day when
nothing new and real was published. An item counts only when its own page was **opened that day** and every field below was read
on it (no item from a search snippet, a mirror alone, memory or an older list). A mirror or aggregator may only lead you to the
notice: open the official notice and take the reference number and the dates from it.

**Sources, local (the UAE, the seven emirates)**
- Government: the federal Digital Procurement Platform (procurement.gov.ae, Ministry of Finance), the Abu Dhabi Government
  Procurement Gate (ADGPG / ADERP RFQs), Dubai eSupply (esupply.dubai.gov.ae «Current opportunities»), Ajman DoF Tawreed, the Sharjah
  and Ras Al Khaimah government entities' tender pages, UAEU and the federal authorities.
- Semi-government: ADNOC group procurement, the DEWA Supplier Portal (open tenders, RFx, local-purchase RFQs), EWEC and Etihad Water &
  Electricity (SAP Ariba), TAQA, SEWA, EGA, ENOC, Dubai RTA, Etihad Rail, AD Ports, Dubai Airports, Etihad ESCO.
- Private (`kind` private): RFQs / EOIs that developers, contractors and manufacturers publish on their own procurement pages.
- Procurement news: WAM (wam.ae), the Dubai / Abu Dhabi media offices, MEED, Zawya Projects, the outlets of «news» above.

**Sources, Gulf** (official portals of the other GCC states; their national oil, power and water companies)
- Saudi Arabia — Etimad (tenders.etimad.sa, also its award results «نتائج الترسية»), Saudi Aramco, SABIC, Ma'aden, NEOM, SEC, NWC
- Kuwait — the Central Agency for Public Tenders (capt.gov.kw) and its notices in the official gazette Kuwait Al-Youm, KNPC / KOC / KIPIC tenders
- Qatar — Monaqasat (monaqasat.mof.gov.qa), QatarEnergy, Kahramaa, Ashghal
- Oman — the Tender Board / Esnad (etendering.tenderboard.gov.om), OQ, Nama, Oman LNG
- Bahrain — the Tender Board (tenderboard.gov.bh), Bapco Energies, EWA, Alba

**Sources, international**: World Bank procurement notices (projects.worldbank.org → «Procurement notices», Invitation for Bids /
Request for Bids / Request for Quotations; awards: «Contract award» notices), African Development Bank (afdb.org → «Project-related
procurement» and «Corporate procurement»), UNGM (ungm.org/Public/Notice: UN agencies' tenders and RFQs), UNDP (procurement-notices.undp.org),
UNICEF Supply Division, UNOPS (esourcing.unops.org), EU TED (ted.europa.eu: contract notices and contract award notices; goods of
industrial sectors), Islamic Development Bank (isdb.org project procurement), EBRD (ecepp.ebrd.com), Asian Development Bank (adb.org
tenders / CSRN). Goods, equipment, materials, supply & installation and works that factories and suppliers can bid on; skip pure
consultancy, staffing, cleaning and catering.

**Awards**: the result pages of the same portals (Dubai eSupply and the federal platform award notices, ADNOC / DEWA / EWEC announcements; World Bank «Contract award», TED «Contract award notice»), the
awarding entity's or the winner's own announcement, and reputable business press (MEED, Zawya Projects, the national news agencies).
An award names its winner and its awarding entity; the value only when the source publishes it (`value_million` + `currency`).

**Fields** (the merge script refuses an item without its required fields, with a reason):
- `new-tenders.json` (local) and `new-tenders-intl.json` (Gulf, international), one object per notice: `ref` (the notice number),
  `category` (tender|rfq), `kind` (gov|semi-gov|private), `title_ar`, `title_en`, `title_original` (as published), `entity_ar`,
  `entity_en`, `region_code` (AUH DXB SHJ AJM UAQ RAK FUJ, or null for a federal notice), `city`, `city_en`, `sector_ar`, `sector_en`, `publish_date`, `closing_date` (YYYY-MM-DD, from the notice),
  `procurement_type` (as published, e.g. «Open tender», «RFQ», «مناقصة عامة»; required for an RFQ), `estimated_value` + `currency`
  (ISO code, only when published — never a guess), `source_url` (https: the official notice or its portal page), `detail_url` (https,
  the notice itself, when it has its own address), `via` (where you found it). Gulf / intl also: `market` (gulf|africa|asia|europe; Georgia, Armenia and Azerbaijan are `asia` — owner 2026-11-29, merge.py refuses them elsewhere),
  `country_ar`, `country_en`, `source_name` (e.g. «World Bank – Procurement Notices»).
- `new-awards.json`: `market` (local|gulf|africa|asia|europe), `kind` (gov|semi-gov|private: who awarded), `ref` (the tender /
  contract number when published, else ""), `title_ar`, `title_en`, `winner_ar`, `winner_en`, `awarding_entity_ar`,
  `awarding_entity_en`, `sector_ar`, `sector_en`, `region_code` (local: AUH DXB SHJ AJM UAQ RAK FUJ) or `country_ar` + `country_en` (Gulf / intl), `city`,
  `city_en`, `date` (the day the award was published), `value_million` + `currency` (when published), `source_url` (https).
- Procurement and project news abroad: `new-news.json` as above, plus `market` and `country_ar` / `country_en`.

**What the script refuses** (and prints with its reason): a missing required field; a source that is not https; a publish date in
the future; a tender / RFQ whose closing date is before today (the pages count it as closed; one that closes TODAY is still open until the end of
the day: owner 2026-12-04 «مفتوحة لاخر يومها») or before its publish date; a
duplicate (same reference number + entity, same title + entity, same notice / source page — also against everything already in the
data); an e-mail address, a phone number, or a person's name / contact line («المهندس …», «للتواصل», «Mr …», «contact person») in any
text; a Gulf item from a non-GCC country or an international item from a GCC country; an unknown market, kind or category; a
`status` field. **The status is never stored as text**: the pages derive open / closing soon / closed from `closing_date` every day.

Commit message: «Daily update: N news, N awards (local / Gulf / intl), N projects, N events, N videos, N tenders, N RFQs (local /
Gulf / intl), N market closes»; the merge script prints these counts (`tenders`, `rfqs`, `awards`, `local`, `gulf`, `intl`).

**Counts on the pages**: never type a number. Every count a page shows (home «المرصد الصناعي», the directory, products, tenders,
RFQs, awards, projects, news) is computed from the data at build time (`site.py` `COUNTS` → `{{N_…}}`; `deploy/check.py` «counts»); the build refuses a number in front of one of those
words that is not computed (or an approved figure on the check's allow-list: the owner's «12 ألف») and the same words with two different numbers
on two pages.

## العروض / Offers (every day — owner decision 2026-11-29)
The retail offers of the stores (`data/offers.js` → `/offers`, `/offer#id`, `/outlets`, home «آخر العروض») go stale within
days: a leaflet runs one or two weeks, and an online price changes without notice. Every daily update therefore (1) re-checks every
offer the data still holds, (2) adds the stores' new offers, and (3) lets the script remove what has ended. **Never invent or
estimate a price, a «was» price, a discount or a date; never keep an offer you could not open today.**

**Sources — the retailers' OWN pages only.** A leaflet aggregator, a deals site, a marketplace or social media may lead you to an
offer, but the price, the dates and `source_url` come from the retailer's own page, opened today. The stores the data cites (each is
an entry of `OFFER_STORES` in `merge.py`, with its own domain):

| Store (`store_en`) | The retailer's own site | Where its offers are |
|---|---|---|
| Sharjah Co-operative Society (جمعية الشارقة التعاونية) | `sharjahcoop.ae` | the offer / product pages of its online store (`/en/<product>/p/<code>`): the live price and the «was» price; usually no end date |
| Carrefour UAE (Hypermarket) (كارفور) | `carrefouruae.com` | its promotions / leaflet pages and the product pages of its online store |
| LuLu Hypermarket (لولو هايبرماركت) | `luluhypermarket.com` | its «Offers» / leaflet pages for the UAE and the product pages of its online store |
| Almaya Supermarkets (أسواق المايا) | `almaya.ae` | its offers / leaflet pages |
| West Zone Supermarket (ويست زون سوبرماركت) | `westzone.com` | its offers / leaflet pages |
| Choithrams (شويترامز) | `choithrams.com` | the product pages of its online store (the live price and the struck «was» price; the origin is printed on the page) |
| ACE (إيس) — tools, DIY, garden, outdoor, home appliances | `aceuae.com` | the product pages of its online store (`/en/products/<slug>/<code>`; JSON-LD price + the «was» price) |
| Jumbo Electronics (جامبو للإلكترونيات) — electronics and appliances | `jumbo.ae` | its offers pages (`/dsf-offers`, …) and its product pages (price + «was» price) |
| Danube Home (دانوب هوم) — furniture, home, outdoor | `danubehome.com` (`/ae/en/…`) | the product pages of its UAE online store (price + «was» price) |
| IKEA UAE (ايكيا الإمارات) — furniture and home | `ikea.com` (`/ae/en/…` only) | `/ae/en/offers/` and the product pages: the JSON-LD `validFrom` / `validThrough` of an offer are its dates |
| Life Pharmacy (صيدلية لايف) — health, beauty, supplements, baby | `lifepharmacy.com` | its offer collections (`/summer-savers` …) and its product pages (price + «was» price) |
| Sun & Sand Sports (صن آند ساند سبورتس) — footwear, sportswear | `sssports.com` (`en-ae.`) | `/sale` and the product pages (open them in a real browser: curl gets a redirect loop) |

Until 2026-11-16 the Carrefour, LuLu, Al Maya and West Zone offers were read from the leaflets republished on `d4donline.com`; that is
no longer accepted as a source (`merge.py` refuses a `source_url` that is not on the retailer's own domain). A retailer whose own site
does not show the offer today has no offer today. Another retailer (a co-operative society, a hypermarket chain) is added by adding
its entry to `OFFER_STORES` — `store_en: (store_ar, (its own domain,), its site)` — after opening its official site, in the same commit.
Sites that refused automated readers when the stores were widened (2026-12-04: Sharaf DG, Emax, Home Centre, Centrepoint, Union Coop,
Spinneys, Aster, Brands For Less, LuLu, Carrefour) are not sources while their own page cannot be read; try them again another day.
When a store's branches could not be read, an online-store price is placed as `cities_ar` `["المتجر الإلكتروني"]` (+ `cities_en`
`["Online store"]`) with `region_codes` `[]` — never a guessed city.

**What to collect** — offers on EVERY KIND OF PRODUCT (owner 2026-12-04: «العروض كل حاجه في اي منتج»): food and groceries, detergents,
electronics, home appliances, furniture and home, tools / DIY / building materials, garden and outdoor, fashion and footwear, pharmacy,
beauty and baby — spread over the categories and the stores, the UAE-made ones first (the pages put `made_in_uae` first), up to 15 new
offers a day; keep about 40–80 live offers in all; fewer is fine, **zero is fine**. For each offer, read on the page itself:
- the product as the store names it (`product_en`), its faithful Arabic name (`product_ar`), the brand, the size / pack (`size_unit`);
- the price now (`price_aed`) and, only when the page shows it, the price before (`old_price_aed`); the script computes the discount;
- **the validity dates**: `valid_from` and `valid_to` exactly as the leaflet / page publishes them (YYYY-MM-DD). `valid_to` is `null`
  ONLY when the page publishes no end date (an online store's standing price) — such an offer stays on the site only while it is
  re-checked: the pages hide it, and the script removes it, when its `source_checked` is more than 7 days old;
- where it is valid: `cities_ar` (+ `cities_en`), `region_codes` (AUH DXB SHJ AJM UAQ RAK FUJ), a branch as an example (`branch_example`);
- `made_in_uae`: `true` only when the page, the leaflet or the product's label states the UAE origin; otherwise `false`;
- `source_url` (https, the retailer's own page of THIS offer or of the leaflet that shows it) and `source_checked` (today);
- the product's picture, saved by you as `img/offers/<id>.jpg` (from the retailer's own page; the script links it when the file is there).

**Re-check (every day, before adding)**: list the offers of `data/offers.js` (`id`, `store_en`, `source_url`, `valid_to`,
`source_checked`). Open each `source_url`. Still offered at the same or a new price → put it in `new-offers.json` again with today's
`source_checked` (same `id`): the script updates the row instead of adding one. Page gone, product not on offer any more, or the page
does not open → leave it out of `new-offers.json`: it ends by its `valid_to`, or 7 days after its last check when it has no end date.
When the store's page shows that the offer is OVER before its date (the product is back at its normal price, the leaflet was
withdrawn), end it at once: write its `id` in `ended-offers.json` (a JSON array of ids) and the script removes it in this run.

**`new-offers.json`** — one object per offer:
`id` (lower-case slug `store-product-size`, e.g. `shjcoop-al-ain-water-12x330ml`; the same id as the data for a re-check), `product_ar`,
`product_en`, `brand`, `made_in_uae` (true|false), `category_ar` + `category_en` (use the categories of the data: «ألبان وأجبان», «عصائر»,
«مياه ومشروبات», «منظفات», «إلكترونيات», «أجهزة منزلية», «أثاث», «عدد وأدوات», «أحذية», «ملابس», «تجميل وعناية شخصية» …; the script stores
`category_en` in the row), `size_unit` (+ `size_unit_en`), `price_aed` (number), `old_price_aed` (number or
null), `store_en` (exactly as in `OFFER_STORES`; the script writes `store_ar`), `cities_ar` (+ `cities_en`), `region_codes`,
`branch_example` (+ `branch_example_en`), `lat` / `lon` (optional, the branch's approximate position), `valid_from` (or null), `valid_to`
(or null), `source_url`, `source_checked`, `note` (what the page says: the leaflet's name and dates, «origin not stated» …).

**What the script does** (`python3 -I tools/daily_media/merge.py . <scratch dir>`, with or without `new-offers.json`):
- refuses, with its reason: a missing field; a store that is not in `OFFER_STORES`; a `source_url` that is not https or not on that
  retailer's own domain; a price that is not a positive number; a «was» price not above the price; a typed `discount_pct` that is not
  the computed one; a `valid_to` before today, a `valid_from` after today or after `valid_to`; a `source_checked` that is not today
  (yesterday is accepted) or in the future; an e-mail, a phone number or a person's name in a text; the same offer twice in the input;
- **dedup**: the same `id`, or the same store + product + size, is a re-check of the row the data has (counted `offers_refreshed`);
- **expiry pruning, on every run**: removes every offer whose `valid_to` is before today, every offer without an end date whose
  `source_checked` is more than 7 days old (`OFFER_FRESH_DAYS`), and the ids of `ended-offers.json` (an id the data does not have is
  printed and ignored), each with its picture — printed as `DROP offer-ended <id> <why>`;
- keeps the stores in `MIGOUTLETS` (the outlets page lists a store whose offers have all ended as «لا توجد عروض سارية مرصودة حالياً»);
- prints the counts in its summary line: `offers` (new), `offers_refreshed`, `offers_pruned`.
The pages never show an ended offer even when a day is missed: `MIGOFFOK` (site.py) applies the same two date rules in the browser.

After the deploy: open `/offers` and `/outlets` (and `?lang=en`): the new offers are there, each with its dates and
«تم التحقق <today>», and no ended offer is listed.

## Market prices (every day): `REAL.market` → home ticker and `/bourse/`
Owner decision 2026-11-28: the prices on the site are REAL closes, refreshed every day; the browser never moves a price and never
shows a typed fallback (no `REAL.market` closes → the ticker is hidden; `/bourse/` lists the names without a price). Exchanges:
**Abu Dhabi Securities Exchange (ADX)** and **Dubai Financial Market (DFM)** — the indices FADGI / DFMGI and the stocks of `REAL.market`.
1. List the rows: `symbol`, `exchange`, `as_of_date`, `source_url`, `cross_check_url` of every `REAL.market` row in `data/real.js`.
2. Open each row's source page TODAY: the TradingView symbol page `https://www.tradingview.com/symbols/<ADX|DFM>-<symbol>/`, or
   the exchange's official page (adx.ae, dfm.ae) when it opens. Careful: the page's server-rendered `daily_bar` can be a day old
   while its «change» is already today's; read the page's own quote feed for the same symbol,
   `https://scanner.tradingview.com/symbol?symbol=<ADX|DFM>:<symbol>&fields=close,change,time&no_404=true` (`close`, `change` = the
   day's %, `time` = the date of that daily bar), and check it against the row's `cross_check_url` when it has one (Yahoo chart
   for DFM names `…/v8/finance/chart/<symbol>.AE`, Euroland price feed for ADX names: `Last`, `ChangePercent`, `Date`).
   A stock that did not trade keeps the date of its last trade (that is the date you write).
3. Write `market.json` in the scratch directory: `[{"symbol", "close", "change_pct", "as_of_date" (YYYY-MM-DD of that close),
   "source_url" (https, the page you read)}]`; pass the row's `cross_check_url` again only when it agreed today (otherwise the
   script clears it).
4. Rules: only numbers read on a page opened today. A page that does not open, does not show the number, disagrees with its
   cross-check, or shows a date older than the stored one → leave that symbol out (it stays as it is, with its own date): never
   estimate, never copy another day. On Saturdays, Sundays and holidays there is no new close: the date simply stays the last
   trading day (re-running is harmless).
5. `python3 -I tools/daily_media/merge.py . <scratch dir>` (with or without `new-*.json`). It updates only `close`, `change_pct`,
   `as_of_date`, `source_url` (and `cross_check_url`) of rows that exist, never adds or removes a row, keeps the names, and refuses
   an unknown symbol, a close that is not a positive number, a change outside −30…30 %, a date in the future or older than the
   stored one, a non-https source. It prints and writes `<scratch dir>/market-report.txt` (OK / DROP / SAME per symbol).
6. Commit `data/real.js` with the rest of the daily update («Daily update: … N market closes (as of YYYY-MM-DD)»); the checks of
   step 6 above apply. After the deploy, look at the home ticker and `/bourse/` (and `?lang=en`): the date shown is the new one.
