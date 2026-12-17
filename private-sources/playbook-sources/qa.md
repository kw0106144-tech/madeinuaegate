# Procurement sources of the daily update, QA (moved out of the public tools/daily_media/PLAYBOOK.md on 2026-12-17)

Owner khaled 2026-12-17 («شيلهم»): a tender's sources are internal. This file is read by the daily update; never copy it into a public repository.

**Sources, local (Qatar, the eight municipalities)**
- Government: Monaqasat, the government tenders and auctions platform of the Ministry of Finance (monaqasat.mof.gov.qa: tenders,
  auctions and their award results), Ashghal (Public Works Authority) tenders, the Ministry of Municipality, Hamad Medical Corporation
  and the ministries' own tender pages.
- Semi-government: QatarEnergy (supplier registration and tenders), Kahramaa, Qatar Development Bank, Manateq, the Qatar Free Zones
  Authority, Mwani Qatar, Qatar Airways / Hamad International Airport, and the QatarEnergy affiliates (QAFCO, QAPCO, Qatar Steel …).
- Private (`kind` private): RFQs / EOIs that developers, contractors and manufacturers publish on their own procurement pages.
- Procurement news: the Qatar News Agency (QNA, qna.org.qa), the Government Communications Office (gco.gov.qa), the outlets of «news»
  above. Never an item from a search snippet: open the notice itself.
- Sources that worked from the build machine on 2026-11-28 (the first load: 20 Ashghal tenders, 2 awards, 9 projects, 1 procurement news):
  - **Ashghal e-Tendering list** `https://www.ashghal.gov.qa/en/Tenders/pages/erPTenders.aspx` and its Arabic twin
    `https://www.ashghal.gov.qa/ar/Tenders/pages/erPTenders.aspx`: one table row per notice (reference `PWA/STC|GTC/N/YYYY`, title,
    publish date, closing date, `ERPTenderDetailes.aspx?TenderID=…` link). The Arabic page gives the official Arabic title. The host
    drops connections now and then: retry with `curl --http1.1 -m 90` a few times. The detail pages often fail; the list is enough
    (`source_url` = the list, `detail_url` = the row's link). Works and supply only; skip pure consultancy / supervision / cleaning /
    insurance / events (the platform serves factories and suppliers).
  - **Ashghal news** (`/en/MediaHub/News/Pages/…`) for award and tender announcements; **The Peninsula** (thepeninsulaqatar.com) and
    **Gulf Times** (gulf-times.com) articles for QatarEnergy and Kahramaa awards with the winners' names; QNA (qna.org.qa) opens too.
  - Ooredoo `https://www.ooredoo.qa/web/en/e-procurement/tenders-auctions/` and Nakilat `https://www.nakilat.com/tenders/` open, but
    their lists are filled by script / newspaper adverts (nothing to read on 2026-11-28).
- Did NOT open from the build machine on 2026-11-28 (connection reset or 403): Monaqasat (monaqasat.mof.gov.qa), QatarEnergy
  (qatarenergy.qa, its Tawteen pages), Kahramaa (km.qa), Qatar Airways, QDB (qdb.qa, its exporters directory), MOCI's manufacturers guide
  (industrialnationalproduct.moci.gov.qa), Qatar University, Qatar Rail, QAFCO tenders, Mwani, UDC, Qatar Museums, web.archive.org.
  The MEED pages (guest.meed.com) open but the articles are behind the paywall: use them only to find the official announcement.

**Sources, Gulf** (official portals of the other GCC states; their national oil, power and water companies)
- Saudi Arabia — Etimad (tenders.etimad.sa, also its award results «نتائج الترسية»), Saudi Aramco, SABIC, Ma'aden, NEOM, SEC, NWC
- Kuwait — the Central Agency for Public Tenders (capt.gov.kw) and its notices in the official gazette Kuwait Al-Youm, KNPC / KOC / KIPIC tenders
- United Arab Emirates — the federal Digital Procurement Platform (procurement.gov.ae), Abu Dhabi ADGPG, Dubai eSupply, ADNOC, DEWA
- Oman — the Tender Board / Esnad (etendering.tenderboard.gov.om), OQ, Nama, Oman LNG
- Bahrain — the Tender Board (tenderboard.gov.bh), Bapco Energies, EWA, Alba

**Sources, international**: World Bank procurement notices (projects.worldbank.org → «Procurement notices», Invitation for Bids /
Request for Bids / Request for Quotations; awards: «Contract award» notices), African Development Bank (afdb.org → «Project-related
procurement» and «Corporate procurement»), UNGM (ungm.org/Public/Notice: UN agencies' tenders and RFQs), UNDP (procurement-notices.undp.org),
UNICEF Supply Division, UNOPS (esourcing.unops.org), EU TED (ted.europa.eu: contract notices and contract award notices; goods of
industrial sectors), Islamic Development Bank (isdb.org project procurement), EBRD (ecepp.ebrd.com), Asian Development Bank (adb.org
tenders / CSRN). Goods, equipment, materials, supply & installation and works that factories and suppliers can bid on; skip pure
consultancy, staffing, cleaning and catering.

**Awards**: the result pages of the same portals (Monaqasat award results, QatarEnergy / Ashghal / Kahramaa announcements; World Bank «Contract award», TED «Contract award notice»), the
awarding entity's or the winner's own announcement, and reputable business press (MEED, Zawya Projects, QNA and the national news agencies).
An award names its winner and its awarding entity; the value only when the source publishes it (`value_million` + `currency`).

### Semi-government issuers (owner's review 2026-12-05) — what each official page gave
`kind: "semi-gov"` (shown «جهة شبه حكومية» / "Semi-government entity"; the member report has its own section). Only the entity's own
tenders / suppliers page or Monaqasat, open items with a closing date and the source URL. 2026-12-05: QAFCO https://www.qafco.qa (suppliers
page, PDF notices: 2 added); QAPCO (image tables, only a design service open); QatarEnergy (SAP Ariba, sign-in); Kahramaa, Mwani, Ooredoo,
Nakilat, Woqod, Qatar Rail (lists filled by a script, unread); Qatar Steel (page empty); Qatar Foundation / QSTP (qf.org.qa/tenders → Oracle
sourcing, needs JavaScript); Supreme Committee (sc.qa/en/tenders: empty shell); Ministry of Transport (says its tenders are on Monaqasat);
Monaqasat / tender.www.gov.qa, Qatar Airways, Hamad Port, HMC, QCB, PSA, MEHE, MoJ, MoL, MCS (no connection); QDB, GCO, MoF (403); MoPH, MoI,
Kahramaa (a short WAF page); Awqaf (script shell); no public tenders page: Hassad, Manateq, QIA, QFC, QFZ, IPA Qatar, QNA, QMC, Aspire Zone,
MoCI, MoFA, Visit Qatar, QLC, Silatech, Qatar Chamber (an e-tender submission form only).
