/**
 * The active ingredients the rules know. A pattern has to begin at the start of a word, because labels add salts and endings:
 * "amoksisilin trihidrat", "amlodipine besilate". Groups are what most rules speak about.
 */
export type Group =
  | "nsaid" | "aspirin" | "penicillin" | "cephalosporin" | "quinolone" | "tetracycline" | "macrolide" | "azole" | "antibiotic" | "cation" | "ace" | "arb" | "pressure" | "potassium"
  | "sulfonylurea" | "steroid" | "anticoagulant" | "antihistamine" | "sedating" | "opioid" | "decongestant" | "nitrate" | "pde5" | "supplement" | "sulfa";

type Entry = { name: string; pattern: string; groups?: readonly Group[] };

export const SUBSTANCES = {
  paracetamol: { name: "Paracetamol", pattern: "para[cs]etamol|acetaminophen|asetaminofen" },
  ibuprofen: { name: "Ibuprofen", pattern: "ibuprofen|dexibuprofen", groups: ["nsaid"] },
  mefenamic: { name: "Asam mefenamat", pattern: "mefenam", groups: ["nsaid"] },
  diclofenac: { name: "Natrium diklofenak", pattern: "di[ck]lofena[ck]", groups: ["nsaid"] },
  piroxicam: { name: "Piroksikam", pattern: "piroxicam|piroksikam", groups: ["nsaid"] },
  meloxicam: { name: "Meloksikam", pattern: "meloxicam|meloksikam", groups: ["nsaid"] },
  naproxen: { name: "Naproksen", pattern: "naproxen|naproksen", groups: ["nsaid"] },
  ketorolac: { name: "Ketorolak", pattern: "ketorola[ck]", groups: ["nsaid"] },
  ketoprofen: { name: "Ketoprofen", pattern: "ketoprofen", groups: ["nsaid"] },
  celecoxib: { name: "Celecoxib", pattern: "celecoxib|selekoksib", groups: ["nsaid"] },
  aspirin: { name: "Aspirin", pattern: "aspirin|a[cs]etosal|acetylsalicyl|asetilsalisilat", groups: ["aspirin"] },
  amoxicillin: { name: "Amoxicillin", pattern: "amoxi[cs]il|amoksi[cs]il|co-?amoxiclav", groups: ["penicillin", "antibiotic"] },
  ampicillin: { name: "Ampicillin", pattern: "ampi[cs]il", groups: ["penicillin", "antibiotic"] },
  cloxacillin: { name: "Cloxacillin", pattern: "(?:flu|di)?cloxa[cs]il|(?:flu|di)?kloksa[cs]il", groups: ["penicillin", "antibiotic"] },
  penicillin: { name: "Penisilin", pattern: "peni[cs]il|phenoxymethylpeni[cs]il|fenoksimetilpeni[cs]il", groups: ["penicillin", "antibiotic"] },
  cefixime: { name: "Cefixime", pattern: "cefixim|sefiksim", groups: ["cephalosporin", "antibiotic"] },
  cefadroxil: { name: "Cefadroxil", pattern: "cefadroxil|sefadroksil", groups: ["cephalosporin", "antibiotic"] },
  cefalexin: { name: "Cefalexin", pattern: "ce(?:f|ph)alexin|sefaleksin", groups: ["cephalosporin", "antibiotic"] },
  cefuroxime: { name: "Cefuroxime", pattern: "cefuroxim|sefuroksim", groups: ["cephalosporin", "antibiotic"] },
  ciprofloxacin: { name: "Ciprofloxacin", pattern: "ciproflo|siproflo", groups: ["quinolone", "antibiotic"] },
  levofloxacin: { name: "Levofloxacin", pattern: "levoflo", groups: ["quinolone", "antibiotic"] },
  ofloxacin: { name: "Ofloxacin", pattern: "oflo[xk]", groups: ["quinolone", "antibiotic"] },
  doxycycline: { name: "Doxycycline", pattern: "doxycyc|doksisik", groups: ["tetracycline", "antibiotic"] },
  tetracycline: { name: "Tetrasiklin", pattern: "tetra[cs]y?i?[ck]lin", groups: ["tetracycline", "antibiotic"] },
  azithromycin: { name: "Azithromycin", pattern: "azithrom|azitrom", groups: ["macrolide", "antibiotic"] },
  erythromycin: { name: "Erythromycin", pattern: "erythrom|eritrom", groups: ["macrolide", "antibiotic"] },
  clarithromycin: { name: "Clarithromycin", pattern: "clarithrom|klaritrom", groups: ["macrolide", "antibiotic"] },
  cotrimoxazole: { name: "Kotrimoksazol", pattern: "[ck]o-?trimox|kotrimoks|sulfameth?o[xk]|sulfametoks|trimethoprim|trimetoprim", groups: ["antibiotic", "sulfa"] },
  metronidazole: { name: "Metronidazole", pattern: "metronidaz", groups: ["antibiotic"] },
  clindamycin: { name: "Clindamycin", pattern: "[ck]lindam", groups: ["antibiotic"] },
  ketoconazole: { name: "Ketoconazole", pattern: "keto[ck]onaz", groups: ["azole"] },
  itraconazole: { name: "Itraconazole", pattern: "itra[ck]onaz", groups: ["azole"] },
  antacid: { name: "Antasida", pattern: "antasida|antacid|alumini?um hydroxid|alumini?um hidroksid|magnesium hydroxid|magnesium hidroksid|hydrotalcit|hidrotalsit|magaldrat", groups: ["cation"] },
  sucralfate: { name: "Sukralfat", pattern: "su[ck]ralfat", groups: ["cation"] },
  iron: { name: "Zat besi", pattern: "ferrous|ferro\\b|fero\\b|iron\\b|zat besi|besi\\b|tablet tambah darah", groups: ["cation", "supplement"] },
  calcium: { name: "Kalsium", pattern: "calcium carbonat|calcium la[ck]tat|kalsium|calcium\\b", groups: ["cation", "supplement"] },
  zinc: { name: "Zinc", pattern: "zinc|seng\\b", groups: ["cation", "supplement"] },
  vitamin_d: { name: "Vitamin D", pattern: "cholecalciferol|colecalciferol|kolekalsiferol|vitamin d3?\\b", groups: ["supplement"] },
  omeprazole: { name: "Omeprazole", pattern: "omepraz" },
  esomeprazole: { name: "Esomeprazole", pattern: "esomepraz" },
  lansoprazole: { name: "Lansoprazole", pattern: "lansopraz" },
  domperidone: { name: "Domperidone", pattern: "domperidon" },
  amlodipine: { name: "Amlodipine", pattern: "amlodip", groups: ["pressure"] },
  nifedipine: { name: "Nifedipine", pattern: "nifedip", groups: ["pressure"] },
  captopril: { name: "Captopril", pattern: "[ck]aptopril", groups: ["ace", "pressure"] },
  lisinopril: { name: "Lisinopril", pattern: "lisinopril", groups: ["ace", "pressure"] },
  ramipril: { name: "Ramipril", pattern: "ramipril", groups: ["ace", "pressure"] },
  losartan: { name: "Losartan", pattern: "losartan", groups: ["arb", "pressure"] },
  valsartan: { name: "Valsartan", pattern: "valsartan", groups: ["arb", "pressure"] },
  candesartan: { name: "Candesartan", pattern: "[ck]andesartan", groups: ["arb", "pressure"] },
  telmisartan: { name: "Telmisartan", pattern: "telmisartan", groups: ["arb", "pressure"] },
  bisoprolol: { name: "Bisoprolol", pattern: "bisoprolol", groups: ["pressure"] },
  propranolol: { name: "Propranolol", pattern: "propranolol", groups: ["pressure"] },
  atenolol: { name: "Atenolol", pattern: "atenolol", groups: ["pressure"] },
  hydrochlorothiazide: { name: "Hidroklorotiazid", pattern: "hydrochlorothiazid|hidroklorotiazid|hct\\b", groups: ["pressure"] },
  furosemide: { name: "Furosemide", pattern: "furosemid", groups: ["pressure"] },
  spironolactone: { name: "Spironolakton", pattern: "spironola[ck]ton", groups: ["pressure", "potassium"] },
  potassium: { name: "Kalium", pattern: "potassium chlorid|kalium klorid|kalium\\b|ksr\\b", groups: ["potassium"] },
  simvastatin: { name: "Simvastatin", pattern: "simvastatin" },
  metformin: { name: "Metformin", pattern: "metformin" },
  glibenclamide: { name: "Glibenklamid", pattern: "gliben[ck]lamid|glyburid", groups: ["sulfonylurea"] },
  glimepiride: { name: "Glimepiride", pattern: "glimepirid", groups: ["sulfonylurea"] },
  gliclazide: { name: "Gliclazide", pattern: "gli[ck]lazid", groups: ["sulfonylurea"] },
  warfarin: { name: "Warfarin", pattern: "warfarin", groups: ["anticoagulant"] },
  rivaroxaban: { name: "Rivaroxaban", pattern: "rivaroxaban", groups: ["anticoagulant"] },
  clopidogrel: { name: "Clopidogrel", pattern: "[ck]lopidogrel" },
  cetirizine: { name: "Cetirizine", pattern: "(?:levo)?[cs]etiri[zs]in", groups: ["antihistamine"] },
  loratadine: { name: "Loratadine", pattern: "(?:des)?loratadin", groups: ["antihistamine"] },
  chlorpheniramine: { name: "CTM (klorfeniramin)", pattern: "(?:de[xk]s?)?(?:chlor|klor)(?:phenir|fenir|phenam)amin\\w*|(?:de[xk]s?)?(?:chlor|klor)(?:pheniramin|feniramin|phenamin)|ctm\\b", groups: ["antihistamine", "sedating"] },
  diphenhydramine: { name: "Difenhidramin", pattern: "diphenhydramin|difenhidramin", groups: ["antihistamine", "sedating"] },
  triprolidine: { name: "Triprolidin", pattern: "triprolidin", groups: ["antihistamine", "sedating"] },
  promethazine: { name: "Prometazin", pattern: "prometh?azin", groups: ["antihistamine", "sedating"] },
  pseudoephedrine: { name: "Pseudoefedrin", pattern: "pseudoephedrin|pseudoefedrin", groups: ["decongestant"] },
  phenylpropanolamine: { name: "Fenilpropanolamin", pattern: "phenylpropanolamin|fenilpropanolamin|ppa\\b", groups: ["decongestant"] },
  codeine: { name: "Kodein", pattern: "[ck]odein", groups: ["opioid"] },
  tramadol: { name: "Tramadol", pattern: "tramadol", groups: ["opioid"] },
  caffeine: { name: "Kafein", pattern: "caffein|kafein|coffein", groups: ["supplement"] },
  dexamethasone: { name: "Deksametason", pattern: "dexamet|deksamet", groups: ["steroid"] },
  prednisone: { name: "Prednison", pattern: "prednison", groups: ["steroid"] },
  methylprednisolone: { name: "Metilprednisolon", pattern: "methylprednisolon|metilprednisolon|prednisolon", groups: ["steroid"] },
  methotrexate: { name: "Metotreksat", pattern: "methotrexat|metotreksat|mtx\\b" },
  lithium: { name: "Litium", pattern: "lithium|litium" },
  levothyroxine: { name: "Levotiroksin", pattern: "levothyrox|levotirok" },
  isosorbide: { name: "Isosorbid dinitrat", pattern: "isosorbid|isdn\\b", groups: ["nitrate"] },
  nitroglycerin: { name: "Nitrogliserin", pattern: "nitrogl[iy][cs]erin|gliseril trinitrat|glyceryl trinitrat|gtn\\b", groups: ["nitrate"] },
  sildenafil: { name: "Sildenafil", pattern: "sildenafil", groups: ["pde5"] },
  tadalafil: { name: "Tadalafil", pattern: "tadalafil", groups: ["pde5"] },
} as const satisfies Record<string, Entry>;

export type SubstanceId = keyof typeof SUBSTANCES;
export const SUBSTANCE_IDS = Object.keys(SUBSTANCES) as SubstanceId[];
export const substanceName = (id: SubstanceId): string => SUBSTANCES[id].name;
export const groupsOf = (id: SubstanceId): readonly Group[] => (SUBSTANCES[id] as Entry).groups ?? [];

/**
 * Common Indonesian brands and what is in them. Brands come in variants with other contents, so an entry only adds to what somebody read
 * on the package, and the longest name that fits wins: "Panadol Extra" is not "Panadol".
 */
export const BRANDS: readonly { name: string; contains: readonly SubstanceId[] }[] = [
  { name: "Sanmol", contains: ["paracetamol"] },
  { name: "Panadol", contains: ["paracetamol"] },
  { name: "Panadol Extra", contains: ["paracetamol", "caffeine"] },
  { name: "Tempra", contains: ["paracetamol"] },
  { name: "Bodrex", contains: ["paracetamol", "caffeine"] },
  { name: "Oskadon", contains: ["paracetamol", "caffeine"] },
  { name: "Procold", contains: ["paracetamol", "pseudoephedrine", "chlorpheniramine"] },
  { name: "Decolgen", contains: ["paracetamol", "phenylpropanolamine", "chlorpheniramine"] },
  { name: "Actifed", contains: ["pseudoephedrine", "triprolidine"] },
  { name: "Tremenza", contains: ["pseudoephedrine", "triprolidine"] },
  { name: "Rhinos SR", contains: ["pseudoephedrine", "loratadine"] },
  { name: "Proris", contains: ["ibuprofen"] },
  { name: "Ponstan", contains: ["mefenamic"] },
  { name: "Mefinal", contains: ["mefenamic"] },
  { name: "Cataflam", contains: ["diclofenac"] },
  { name: "Voltaren", contains: ["diclofenac"] },
  { name: "Aspilets", contains: ["aspirin"] },
  { name: "Cardio Aspirin", contains: ["aspirin"] },
  { name: "Amoxsan", contains: ["amoxicillin"] },
  { name: "Cefspan", contains: ["cefixime"] },
  { name: "Baquinor", contains: ["ciprofloxacin"] },
  { name: "Flagyl", contains: ["metronidazole"] },
  { name: "Bactrim", contains: ["cotrimoxazole"] },
  { name: "Promag", contains: ["antacid"] },
  { name: "Mylanta", contains: ["antacid"] },
  { name: "Vometa", contains: ["domperidone"] },
  { name: "Norvasc", contains: ["amlodipine"] },
  { name: "Glucophage", contains: ["metformin"] },
  { name: "Simarc", contains: ["warfarin"] },
  { name: "Plavix", contains: ["clopidogrel"] },
  { name: "Incidal", contains: ["cetirizine"] },
  { name: "Sangobion", contains: ["iron"] },
  { name: "Caltrate", contains: ["calcium"] },
  { name: "Euthyrox", contains: ["levothyroxine"] },
  { name: "Cedocard", contains: ["isosorbide"] },
  { name: "Viagra", contains: ["sildenafil"] },
];

// Only at the start of a word: "esomeprazole" is not also "omeprazole", and "besilat" is not iron, which is "besi" in Indonesian.
const FINDERS = SUBSTANCE_IDS.map((id) => ({ id, pattern: new RegExp(`(?<![\\p{L}\\p{N}])(?:${SUBSTANCES[id].pattern})`, "iu") }));
const BY_LENGTH = [...BRANDS].sort((a, b) => b.name.length - a.name.length).map((brand) => ({ ...brand, pattern: new RegExp(`(?<![\\p{L}\\p{N}])${brand.name.replace(/ /g, "\\s+")}(?![\\p{L}\\p{N}])`, "iu") }));

/** Every known substance that a text names, directly or through a brand. */
export function substancesIn(...texts: readonly string[]): SubstanceId[] {
  const text = texts.join(" | ");
  const found = new Set<SubstanceId>();
  for (const { id, pattern } of FINDERS) if (pattern.test(text)) found.add(id);
  const brand = BY_LENGTH.find((entry) => entry.pattern.test(text));
  for (const id of brand?.contains ?? []) found.add(id);
  return SUBSTANCE_IDS.filter((id) => found.has(id));
}
