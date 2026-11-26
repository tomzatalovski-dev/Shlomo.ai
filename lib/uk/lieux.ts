/**
 * Royaume-Uni : du code postal à la région. La zone postale (les lettres du début, « LS » pour Leeds) joue le rôle du département,
 * la région celui de la région française. Les zones à cheval sur deux régions sont rangées dans celle qui en couvre la plus grande part.
 */
export const REGIONS_UK: Record<string, string> = {
  LON: "London", SE: "South East", EE: "East of England", SW: "South West", WM: "West Midlands", EM: "East Midlands",
  YH: "Yorkshire and the Humber", NW: "North West", NE: "North East", WAL: "Wales", SCO: "Scotland", NI: "Northern Ireland",
};

const ZONES: Record<string, string[]> = {
  LON: ["E", "EC", "N", "NW", "SE", "SW", "W", "WC", "BR", "CR", "EN", "HA", "IG", "KT", "RM", "SM", "TW", "UB"],
  SE: ["BN", "CT", "DA", "GU", "HP", "ME", "MK", "OX", "PO", "RG", "RH", "SL", "SO", "TN"],
  EE: ["AL", "CB", "CM", "CO", "IP", "LU", "NR", "PE", "SG", "SS", "WD"],
  SW: ["BA", "BH", "BS", "DT", "EX", "GL", "PL", "SN", "SP", "TA", "TQ", "TR"],
  WM: ["B", "CV", "DY", "HR", "ST", "SY", "TF", "WR", "WS", "WV"],
  EM: ["DE", "LE", "LN", "NG", "NN"],
  YH: ["BD", "DN", "HD", "HG", "HU", "HX", "LS", "S", "WF", "YO"],
  NW: ["BB", "BL", "CA", "CH", "CW", "FY", "L", "LA", "M", "OL", "PR", "SK", "WA", "WN"],
  NE: ["DH", "DL", "NE", "SR", "TS"],
  WAL: ["CF", "LD", "LL", "NP", "SA"],
  SCO: ["AB", "DD", "DG", "EH", "FK", "G", "HS", "IV", "KA", "KW", "KY", "ML", "PA", "PH", "TD", "ZE"],
  NI: ["BT"],
};
const REGION_DE_ZONE = new Map(Object.entries(ZONES).flatMap(([region, zones]) => zones.map((z) => [z, region] as const)));

/** « LS11 9LS » donne « LS ». */
export function zonePostale(codePostal?: string | null): string | undefined {
  return codePostal?.trim().toUpperCase().match(/^([A-Z]{1,2})\d/)?.[1];
}

export function regionUK(codePostal?: string | null): string | undefined {
  const zone = zonePostale(codePostal);
  return zone ? REGION_DE_ZONE.get(zone) : undefined;
}
