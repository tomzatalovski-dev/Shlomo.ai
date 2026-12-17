import { describe, expect, it } from "vitest";
import { choisirDecideur, citeLeVendeur, gainParDefaut, interditsDuVendeur, memePersonne, phraseAnonyme, messageModele, metierLisible, nomLisible, sansDirigeants, sujetPremier } from "@/lib/approche";

describe("décideur", () => {
  it("préfère un administrateur à un simple membre", () => {
    const d = choisirDecideur([{ nom: "PAUL MARTIN", qualite: "LLP member" }, { nom: "ANNE-LISE D'ORMESSON", qualite: "Director" }]);
    expect(d).toEqual({ nom: "Anne-Lise D'Ormesson", qualite: "Director" });
  });
  it("prend le premier dirigeant à défaut, et rien s'il n'y en a pas", () => {
    expect(choisirDecideur([{ nom: "JEAN DUPONT" }])?.nom).toBe("Jean Dupont");
    expect(choisirDecideur([])).toBeNull();
  });
  it("préfère une personne à une société dirigeante, et signale une société seule", () => {
    expect(choisirDecideur([{ nom: "TESSI", qualite: "Président de SAS", societe: true }, { nom: "MARIE DURAND", qualite: "Directeur Général" }])).toEqual({ nom: "Marie Durand", qualite: "Directeur Général" });
    expect(choisirDecideur([{ nom: "TESSI", qualite: "Président de SAS", societe: true }])).toEqual({ nom: "TESSI", qualite: "Président de SAS", societe: true });
  });
  it("écrit d'abord à l'actionnaire majoritaire, pas au premier administrateur de la liste", () => {
    const conseil = [{ nom: "Anna Brown", qualite: "Director", depuis: "2019-03-01" }, { nom: "Mark Ian Cockerham", qualite: "Director", depuis: "2004-04-08" }];
    expect(choisirDecideur(conseil, [{ nom: "Mark Ian Cockerham", part: 75 }])).toMatchObject({ nom: "Mark Ian Cockerham", qualite: "Director and majority shareholder" });
    // Un majoritaire qui ne siège pas au conseil reste celui qui dit oui.
    expect(choisirDecideur(conseil, [{ nom: "Peter Long", part: 50 }])).toMatchObject({ nom: "Peter Long", qualite: "Majority shareholder" });
    // Sans majoritaire : l'administrateur qui détient une part, puis le plus ancien en poste.
    expect(choisirDecideur(conseil, [{ nom: "Anna Brown", part: 25 }])).toMatchObject({ nom: "Anna Brown", qualite: "Director and shareholder" });
    expect(choisirDecideur(conseil)).toMatchObject({ nom: "Mark Ian Cockerham", pourquoi: "Longest-serving director, since 2004" });
    expect(choisirDecideur([...conseil, { nom: "Zoe Hart", qualite: "Director", occupation: "Managing Director", depuis: "2022-01-01" }])).toMatchObject({ nom: "Zoe Hart" });
  });
  it("rapproche un nom du registre des contrôles de celui des dirigeants", () => {
    expect(memePersonne("Mark Ian Cockerham", "Mark Cockerham")).toBe(true);
    expect(memePersonne("Mark Ian Cockerham", "Mary Cockerham")).toBe(false);
  });
  it("retire le nom d'usage entre parenthèses", () => expect(nomLisible("ERIC VIALATOUX (VIALATOUX)")).toBe("Eric Vialatoux"));
  it("met les noms en forme", () => expect(nomLisible("ÉLODIE DE LA TOUR")).toBe("Élodie De La Tour"));
});

describe("message", () => {
  const faits = { repreneur: "MENUISERIE DURAND", decideur: "Jean Durand", profil: "region", effectifVendeur: "10 à 19 salariés", raisons: ["Environ 4 fois votre effectif"], interdits: ["ATELIER MOREL", "Annecy"] };
  it("ne cite jamais le vendeur dans le modèle", () => {
    const m = messageModele(faits);
    expect(citeLeVendeur(m, faits.interdits)).toBe(false);
    expect(m).toContain("Dear Jean Durand,");
    expect(m).toContain("in a region where you already operate, with 10 to 19 employees");
  });
  it("dit d'abord ce que le repreneur y gagnerait, puis demande un simple oui", () => {
    const m = messageModele({ ...faits, interet: "It would add a team that installs heat pumps for housing associations, a client type you do not yet serve." });
    expect(m.split("\n\n")[2]).toMatch(/^It would add a team that installs heat pumps/);
    expect(m).toMatch(/simply reply "yes"/);
    expect(m).not.toMatch(/fifteen-minute call|for its size and its standing/);
  });
  it("écrit une phrase de gain sûre quand l'IA n'en a pas", () => {
    const m = messageModele({ ...faits, profil: "Same trade, your area", effectifVendeur: "25 employees", metierVendeur: "Electrical installation" });
    expect(m).toContain("owner of an electrical installation business, in the same trade as you");
    expect(m).toContain("in an area where you already operate, with 25 employees");
    expect(m).toContain("It would add a trained team of 25 employees and an established client base where you already work");
    expect(gainParDefaut({ profil: "Related trade, elsewhere in the UK", metierVendeur: "Plumbing" })).toMatch(/^It would let you offer plumbing to your own customers/);
    expect(gainParDefaut({ profil: "Same trade, elsewhere in the UK", effectifVendeur: "Up to 50 employees" })).toBe("It would give you a trained team and an established client base in another part of the country, without opening a site from scratch.");
  });
  it("ne récite pas les comptes du repreneur, mais dit qu'il a déjà racheté dans le métier", () => {
    const m = messageModele({ ...faits, raisons: ["Over £1m of cash in the bank", "Has already bought a company in your trade (2021)"] });
    expect(m).not.toMatch(/£|cash/);
    expect(m).toContain("already taken over a company in this trade");
  });
  it("lit les libellés du registre comme on parle", () => {
    expect(metierLisible("Manufacture of condiments and seasonings")).toBe("condiments and seasonings manufacturing");
    expect(metierLisible("Retail sale of hardware, paints and glass in specialised stores")).toBe("hardware, paints and glass retail");
    expect(metierLisible("Other building completion and finishing")).toBe("building completion and finishing");
  });
  it("donne un objet qui dit le métier, la taille et la zone", () => {
    expect(sujetPremier({ profil: "Same trade, your area", effectifVendeur: "25 employees", metierVendeur: "Electrical installation" })).toBe("Confidential: Electrical installation business, 25 employees, in your area, open to a sale");
    expect(sujetPremier({ profil: "Same trade, elsewhere in the UK" })).toBe("Confidential: A business in your trade, open to a sale");
    expect(sujetPremier({ metierVendeur: "Processing and preserving of meat" })).toBe("Confidential: Meat processing business, open to a sale");
  });
  it("repère un texte qui cite le vendeur", () => {
    expect(citeLeVendeur("La société Atelier Morel est à céder.", faits.interdits)).toBe(true);
    expect(citeLeVendeur("Une société basée à ANNECY.", faits.interdits)).toBe(true);
  });
});

import { lireRelecture } from "@/lib/approche";

describe("relecture par un second agent", () => {
  it("lit un verdict bien formé", () => {
    expect(lireRelecture('{"verdict":"valide","problemes":[]}')).toEqual({ verdict: "valide", problemes: [] });
    expect(lireRelecture('Voici : {"verdict":"a_corriger","problemes":["Le message dit Monsieur."]}')).toEqual({ verdict: "a_corriger", problemes: ["Le message dit Monsieur."] });
  });
  it("ne tient jamais une réponse illisible pour une validation", () => {
    expect(lireRelecture(null)).toBeNull();
    expect(lireRelecture("tout va bien")).toBeNull();
    expect(lireRelecture('{"verdict":"parfait"}')).toBeNull();
    expect(lireRelecture('{"verdict":"a_corriger","problemes":[]}')).toBeNull();
  });
});

import { MENTION_PROSPECTION } from "@/lib/approche";
describe("mention de prospection", () => {
  it("dit d'où viennent les coordonnées, pour qui Shlomo écrit et comment s'opposer", () => {
    expect(MENTION_PROSPECTION).toMatch(/public register at Companies House/);
    expect(MENTION_PROSPECTION).toMatch(/on behalf of a business for sale/);
    expect(MENTION_PROSPECTION).toMatch(/STOP/);
  });
});

import { afterEach, vi } from "vitest";
import { redigerMessage } from "@/lib/approche";

describe("point de vue de la phrase de gain", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });
  it("dit au rédacteur de retourner la phrase écrite pour le vendeur (« your » = le vendeur)", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "cle-de-test");
    let consigne = "";
    vi.stubGlobal("fetch", vi.fn(async (_u: string, init: RequestInit) => {
      const corps = JSON.parse(String(init.body));
      consigne = JSON.stringify(corps.system);
      return new Response(JSON.stringify({ content: [{ type: "text", text: "Hello,\n\nI write in confidence for the owner of a business in your trade. You would gain its meat boxes and Christmas range for your customers.\n\nIf you would like the anonymous profile, simply reply \"yes\". The name is shared once a confidentiality agreement is signed.\n\nThe Shlomo team" }], stop_reason: "end_turn", usage: {} }), { status: 200, headers: { "content-type": "application/json" } });
    }));
    await redigerMessage({ repreneur: "[Buyer]", profil: "Same trade, elsewhere in the UK", raisons: [], interet: "It would gain your meat boxes and Christmas range.", interdits: [] });
    expect(consigne).toMatch(/Turn it round for the reader/);
    expect(consigne).toMatch(/You would gain its meat boxes/);
  });
});

describe("sens du message", () => {
  it("refuse l'affaire à vendre qui gagnerait ce que possède le destinataire", async () => {
    const { sensInverse, messageModele: modele } = await import("@/lib/approche");
    expect(sensInverse("The business would gain your trade channel to chefs, caterers and retailers.")).toBe(true);
    expect(sensInverse("It would gain your online shop.")).toBe(true);
    expect(sensInverse("You would gain its trade channel to chefs and caterers.")).toBe(false);
    expect(sensInverse("It would gain you a foothold in Cornwall.")).toBe(false);
    expect(sensInverse(modele({ repreneur: "MALDON LTD", profil: "Same trade, your area", effectifVendeur: "49 employees", metierVendeur: "Salt extraction", raisons: [], interdits: [] }))).toBe(false);
  });
});

describe("essais du 7 décembre 2026 : anonymat et libellés", () => {
  it("retire le nom du dirigeant du vendeur de la phrase de gain", () => {
    const d = [{ nom: "Keith John Hawker" }];
    expect(sansDirigeants("It would add your networking work, and Keith Hawker's decades of expertise to its team.", d)).toBe("It would add your networking work, and your director's decades of expertise to its team.");
    expect(sansDirigeants("Run by Mr Hawker since 1981.", d)).toBe("Run by your director since 1981.");
    // Un nom de famille qui est aussi un métier ne touche que la forme avec majuscule.
    expect(sansDirigeants("A baker's range, built by Peter Baker.", [{ nom: "Peter Baker" }])).toBe("A baker's range, built by your director.");
  });
  it("écarte une phrase de gain qui nomme le village ou la société du vendeur", () => {
    const v = { nom: "BARRY IVES (HAULAGE) LIMITED", adresse: "Rippers Court, Station Road Sible Hedingham, Halstead Essex, CO9 3PY", ville: "Halstead", dirigeants: [{ nom: "Amanda Jane Jeggo" }] };
    expect(phraseAnonyme("It would gain your Sible Hedingham premises, adding a second site for its repair work.", v)).toBeNull();
    expect(phraseAnonyme("It would gain the Ives name and its loyal customers.", v)).toBeNull();
    expect(phraseAnonyme("It would gain your HGV repair work, which its car-focused services do not offer.", v)).toBe("It would gain your HGV repair work, which its car-focused services do not offer.");
  });
  it("interdit le nom des dirigeants dans le message", () => {
    const interdits = interditsDuVendeur("K.C.P. COMPUTER SERVICES LIMITED", "South Croydon", [{ nom: "Keith John Hawker" }]);
    expect(citeLeVendeur("You would gain Keith Hawker's expertise.", interdits)).toBe(true);
    expect(citeLeVendeur("You would gain a specialist's expertise.", interdits)).toBe(false);
  });
  it("lit les libellés du registre à double sens", () => {
    expect(metierLisible("Manufacture of bread; manufacture of fresh pastry goods and cakes")).toBe("bread manufacturing");
    expect(metierLisible("Information technology consultancy activities")).toBe("information technology consultancy");
    expect(sujetPremier({ metierVendeur: "Manufacture of bread; manufacture of fresh pastry goods and cakes", effectifVendeur: "84 employees" })).toMatch(/^Confidential: Bread manufacturing business/);
  });
});

describe("phrase de gain : ni lieu ni marque du vendeur (15 déc. 2026)", () => {
  const v = { nom: "GLENTONS BAKERY LIMITED", adresse: "2 Station Road, Ashington", ville: "Ashington" };
  it("écarte les villes des boutiques, les marques et les slogans", () => {
    expect(phraseAnonyme("It would gain your Newbiggin and Pegswood shops, giving its biscuits local counter outlets.", v)).toBeNull();
    expect(phraseAnonyme("It would gain your Bedlington and Meadowfield shops, adding retail counters.", v)).toBeNull();
    expect(phraseAnonyme("It would gain your \"Local Craft Bakers\" identity, a neighbourhood brand.", v)).toBeNull();
    expect(phraseAnonyme("It would gain your Fresh Everyday daily-baked lines across your shops.", v)).toBeNull();
  });
  it("garde les grandes zones et les sigles de métier", () => {
    const ok = "It would gain your shop network across north-east England and made-to-order cakes, a retail channel for its manufacturing.";
    expect(phraseAnonyme(ok, v)).toBe(ok);
    expect(phraseAnonyme("It would gain your shops in the North East and your CCTV maintenance contracts.", v)).not.toBeNull();
    expect(phraseAnonyme("It would gain your NHS contracts. It adds a second line.", v)).not.toBeNull();
  });
});
