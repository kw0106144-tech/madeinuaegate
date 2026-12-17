# Procurement sources of the daily update, KW (moved out of the public tools/daily_media/PLAYBOOK.md on 2026-12-17)

Owner khaled 2026-12-17 («شيلهم»): a tender's sources are internal. This file is read by the daily update; never copy it into a public repository.

**Sources, local (Kuwait, the six governorates)**
- Government: the Central Agency for Public Tenders (capt.gov.kw) and its notices in the official gazette «الكويت اليوم», the
  ministries' own tender pages (Public Works, Electricity and Water and Renewable Energy, Health), the Public Authority for Industry's
  «ممارسات» (pai.gov.kw announcements).
- Semi-government: the KPC and subsidiaries K-Tendering portal — its public running-tenders reports
  `https://ktendering.com.kw/esop/kuw-kpc-host/public/report/runningTenders.jsp?ipc=0` and `?ipc=1` (KNPC, KOC, KIPIC, PIC …; open the
  portal's login page first in the same browser session, then the report); the Kuwait Ports Authority.
- Private (`kind` private): RFQs / EOIs that developers, contractors and manufacturers publish on their own procurement pages.
- Procurement news: the Public Authority for Industry's announcements, the Kuwait News Agency (kuna.net.kw), the outlets of «news»
  above. Never an item from a search snippet: open the notice itself.
- 2026-11-28: capt.gov.kw answered with a browser challenge from the build machine; the 60 open K-Tendering notices of that day
  are in data/real.js (their sources locked like every tender's).

**Sources, Gulf** (official portals of the other GCC states; their national oil, power and water companies)
- Saudi Arabia — Etimad (tenders.etimad.sa, also its award results «نتائج الترسية»), Saudi Aramco, SABIC, Ma'aden, NEOM, SEC, NWC
- Qatar — Monaqasat, the government tenders platform of the Ministry of Finance (monaqasat.mof.gov.qa), QatarEnergy, Ashghal, Kahramaa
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

**Awards**: the result pages of the same portals (CAPT and K-Tendering bid results, the ministries' announcements; World Bank «Contract award», TED «Contract award notice»), the
awarding entity's or the winner's own announcement, and reputable business press (MEED, Zawya Projects, KUNA and the national news agencies).
An award names its winner and its awarding entity; the value only when the source publishes it (`value_million` + `currency`).

- **Published notices of the big state companies** (owner 2026-12-05 «خد الإشعارات»): KPC and its subsidiaries (KNPC, KOC, KIPIC, PIC,
  KGOC, KOTC …) tender to their registered suppliers only, so their notices that are published publicly count too: Al-Kuwait Al-Youm
  (the official gazette), the tender ads of Al-Qabas, Al-Rai, Al-Anba, Arab Times and Kuwait Times, the company's own news or
  announcements page (e.g. KOC `ebusiness.kockw.com` «News & Announcements», KOTC's news page), and trade press (MEED, Zawya Projects).
  A local `new-tenders.json` item, `kind` semi-gov, ONLY when the notice itself states a closing / submission date that is after today
  (no date, or a date already past → skip it; an extension stated in a later notice wins, with that notice as the source);
  `source_url` = the page where the notice is published; `source_name` = the publisher as a published notice, e.g.
  «MEED – published tender notice (23 Nov 2026)» (shown as «المصدر»); `procurement_type` starts with «Published notice –»; `ref` = the
  notice number when it has one, else «<company> <short subject> – <publisher> notice <date>». Never invent a number or a date.
