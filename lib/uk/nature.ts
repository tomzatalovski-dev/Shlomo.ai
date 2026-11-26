/**
 * Royaume-Uni : ce que le type de société dit de sa vente. Shlomo traite les sociétés à capital (limited, plc) et les LLP ;
 * les structures sans propriétaire à qui racheter des parts (garantie, intérêt communautaire, organisme de bienfaisance) sortent du parcours.
 */
const TYPES: Record<string, { libelle: string; horsParcours?: string }> = {
  ltd: { libelle: "Private limited company" },
  "private-limited-shares-section-30-exemption": { libelle: "Private limited company" },
  plc: { libelle: "Public limited company" },
  llp: { libelle: "Limited liability partnership" },
  "private-unlimited": { libelle: "Private unlimited company" },
  "private-unlimited-nsc": { libelle: "Private unlimited company" },
  "private-limited-guarant-nsc": { libelle: "Company limited by guarantee", horsParcours: "A company limited by guarantee has no shares to sell: it is usually a charity, club or association." },
  "private-limited-guarant-nsc-limited-exemption": { libelle: "Company limited by guarantee", horsParcours: "A company limited by guarantee has no shares to sell: it is usually a charity, club or association." },
  "community-interest-company": { libelle: "Community interest company", horsParcours: "A community interest company is locked to its community purpose and cannot be sold like an ordinary business." },
  "charitable-incorporated-organisation": { libelle: "Charitable incorporated organisation", horsParcours: "A charity cannot be sold." },
  "scottish-charitable-incorporated-organisation": { libelle: "Scottish charitable incorporated organisation", horsParcours: "A charity cannot be sold." },
  "registered-society-non-jurisdictional": { libelle: "Registered society", horsParcours: "A registered society belongs to its members and is not sold like a company." },
  "industrial-and-provident-society": { libelle: "Registered society", horsParcours: "A registered society belongs to its members and is not sold like a company." },
  "limited-partnership": { libelle: "Limited partnership", horsParcours: "A limited partnership is not sold through this service." },
  "oversea-company": { libelle: "Overseas company", horsParcours: "This is the UK registration of an overseas company: the sale is decided abroad." },
  "uk-establishment": { libelle: "UK establishment", horsParcours: "This is a branch of an overseas company, not a company in its own right." },
  "royal-charter": { libelle: "Royal charter body", horsParcours: "A royal charter body cannot be sold." },
};

const STATUTS: Record<string, string> = {
  dissolved: "This company has been dissolved.",
  liquidation: "This company is in liquidation: its sale is in the hands of the liquidator.",
  administration: "This company is in administration: its sale is in the hands of the administrator.",
  receivership: "This company is in receivership.",
  "insolvency-proceedings": "This company is in insolvency proceedings.",
  "voluntary-arrangement": "This company is under a voluntary arrangement with its creditors.",
  "converted-closed": "This company has been converted or closed.",
  removed: "This company has been removed from the register.",
};

export function natureUK(type?: string | null, statut?: string | null): { libelle?: string; horsParcours?: string } {
  const t = TYPES[type ?? ""];
  const arret = STATUTS[statut ?? ""];
  return { libelle: t?.libelle ?? (type ? type.replace(/-/g, " ") : undefined), horsParcours: arret ?? t?.horsParcours };
}
