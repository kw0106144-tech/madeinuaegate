# Procurement sources of the daily update, OM (moved out of the public tools/daily_media/PLAYBOOK.md on 2026-12-17)

Owner khaled 2026-12-17 («شيلهم»): a tender's sources are internal. This file is read by the daily update; never copy it into a public repository.

**Sources, local (Oman, the 11 governorates)**
- Government: the Tender Board's eTendering portal «إسناد» (etendering.tenderboard.gov.om): its public dashboard «المناقصات المطروحة»
  (`/product/publicDash?viewFlag=NewTenders`, `&pageNo=2` … for the next pages) lists every floated tender with its number, title,
  entity, category, type and bid closing date; the tender detail and the awarded / cancelled lists need a signed-in session.
  It shows no publish date: such a tender goes into `new-tenders.json` with `publish_date` "" (the pages show none; never a guessed
  date), `source_url` = the dashboard page it was read on, and its closing date as listed (still in the future).
- Semi-government: OQ (oq.com), Petroleum Development Oman (pdo.co.om), Nama Group (nama.om), Omantel, Oman LNG, Asyad, Madayn
  (madayn.om) and OPAZ (opaz.gov.om) — their own procurement and supplier pages.
- Private (`kind` private): RFQs / EOIs that developers, contractors and manufacturers publish on their own procurement pages.
- Procurement and industry news: Madayn's news (madayn.om/ar/feed/, the Arabic feed, and madayn.om/feed/ for the English twin of each
  item), the Oman News Agency (omannews.gov.om), the ministries' news pages. Never an item from a search snippet: open the notice itself.
- 2026-11-28: the Tender Board's public dashboard opened from the build machine (172 open supply and construction tenders were added);
  omannews.gov.om, chamberoman.om and the tender detail pages did not open from it.

**Sources, Gulf** (official portals of the other GCC states; their national oil, power and water companies)
- Saudi Arabia — Etimad (tenders.etimad.sa, also its award results «نتائج الترسية»), Saudi Aramco, SABIC, Ma'aden, NEOM, SEC, NWC
- Kuwait — the Central Agency for Public Tenders (capt.gov.kw) and its notices in the official gazette Kuwait Al-Youm, KNPC / KOC / KIPIC tenders
- United Arab Emirates — the federal Digital Procurement Platform (procurement.gov.ae), Abu Dhabi ADGPG, Dubai eSupply, ADNOC, DEWA
- Qatar — Monaqasat (monaqasat.mof.gov.qa), Ashghal, QatarEnergy, Kahramaa
- Bahrain — the Tender Board (tenderboard.gov.bh), Bapco Energies, EWA, Alba

**Sources, international**: World Bank procurement notices (projects.worldbank.org → «Procurement notices», Invitation for Bids /
Request for Bids / Request for Quotations; awards: «Contract award» notices), African Development Bank (afdb.org → «Project-related
procurement» and «Corporate procurement»), UNGM (ungm.org/Public/Notice: UN agencies' tenders and RFQs), UNDP (procurement-notices.undp.org),
UNICEF Supply Division, UNOPS (esourcing.unops.org), EU TED (ted.europa.eu: contract notices and contract award notices; goods of
industrial sectors), Islamic Development Bank (isdb.org project procurement), EBRD (ecepp.ebrd.com), Asian Development Bank (adb.org
tenders / CSRN). Goods, equipment, materials, supply & installation and works that factories and suppliers can bid on; skip pure
consultancy, staffing, cleaning and catering.

**Awards**: the result pages of the same portals (the Tender Board's award results, OQ / PDO / Nama announcements; World Bank «Contract award», TED «Contract award notice»), the
awarding entity's or the winner's own announcement, and reputable business press (MEED, Zawya Projects, the Oman News Agency and the national news agencies).
An award names its winner and its awarding entity; the value only when the source publishes it (`value_million` + `currency`).
