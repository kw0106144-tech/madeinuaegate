/* ISO 3166 alpha-3 → alpha-2 for the countries of config/regions.json, so a source that names a country by its alpha-3 code
   (the World Bank, TED) lands on the same country as the rest of the platform. A code that is not here is not one of ours. */
export const ISO3 = Object.freeze({
  ARE: "AE", BHR: "BH", ISR: "IL", IRQ: "IQ", IRN: "IR", JOR: "JO", KWT: "KW", LBN: "LB", OMN: "OM", PSE: "PS", QAT: "QA", SAU: "SA", SYR: "SY", YEM: "YE", EGY: "EG", TUR: "TR",
  AGO: "AO", BFA: "BF", BEN: "BJ", BWA: "BW", COD: "CD", CAF: "CF", COG: "CG", CIV: "CI", CMR: "CM", CPV: "CV", DJI: "DJ", DZA: "DZ", ERI: "ER", ETH: "ET", GAB: "GA",
  GHA: "GH", GMB: "GM", GIN: "GN", GNQ: "GQ", GNB: "GW", KEN: "KE", COM: "KM", LBR: "LR", LSO: "LS", LBY: "LY", MAR: "MA", MDG: "MG", MLI: "ML", MUS: "MU", MWI: "MW",
  MOZ: "MZ", NAM: "NA", NER: "NE", NGA: "NG", RWA: "RW", SYC: "SC", SDN: "SD", SLE: "SL", SEN: "SN", SOM: "SO", SSD: "SS", STP: "ST", SWZ: "SZ", TCD: "TD", TGO: "TG",
  TUN: "TN", TZA: "TZ", UGA: "UG", ZAF: "ZA", ZMB: "ZM", ZWE: "ZW",
  AZE: "AZ", BGD: "BD", BRN: "BN", CHN: "CN", GEO: "GE", HKG: "HK", IDN: "ID", IND: "IN", JPN: "JP", KHM: "KH", KOR: "KR", KAZ: "KZ", LAO: "LA", LKA: "LK", MMR: "MM",
  MNG: "MN", MYS: "MY", NPL: "NP", PHL: "PH", PAK: "PK", SGP: "SG", THA: "TH", TWN: "TW", UZB: "UZ", VNM: "VN",
  AUT: "AT", BEL: "BE", BGR: "BG", CHE: "CH", CZE: "CZ", DEU: "DE", DNK: "DK", EST: "EE", ESP: "ES", FIN: "FI", FRA: "FR", GBR: "GB", GRC: "GR", HRV: "HR", HUN: "HU",
  IRL: "IE", ISL: "IS", ITA: "IT", LTU: "LT", LUX: "LU", LVA: "LV", NLD: "NL", NOR: "NO", POL: "PL", PRT: "PT", ROU: "RO", SRB: "RS", SWE: "SE", SVK: "SK", UKR: "UA",
  ARG: "AR", BRB: "BB", BOL: "BO", BRA: "BR", BHS: "BS", BLZ: "BZ", CAN: "CA", CHL: "CL", COL: "CO", CRI: "CR", CUB: "CU", DOM: "DO", ECU: "EC", GTM: "GT", GUY: "GY",
  HND: "HN", HTI: "HT", JAM: "JM", MEX: "MX", NIC: "NI", PAN: "PA", PER: "PE", PRY: "PY", SUR: "SR", SLV: "SV", TTO: "TT", USA: "US", URY: "UY", VEN: "VE",
});
