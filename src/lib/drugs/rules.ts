import type { SourceId } from "./sources";
import type { Group, SubstanceId } from "./substances";

/** SEVERE: ask before taking them together. MODERATE: possible with care, or with time between them. */
export type Level = "SEVERE" | "MODERATE";
/** "#nsaid" is a group, everything else a single substance. */
export type Who = SubstanceId | `#${Group}`;

export type PairRule = {
  id: string;
  a: readonly Who[];
  b: readonly Who[];
  level: Level;
  /** {a} and {b} become the names of the medicines. */
  effect: string;
  advice: string;
  /** Hours that `a` has to come before `b`, or after it. With enough time between them, the pair is fine. */
  gap?: { before: number; after: number };
  source: SourceId;
};

export const PAIR_RULES: readonly PairRule[] = [
  { id: "nsaid-aspirin", a: ["#nsaid"], b: ["#aspirin"], level: "SEVERE", effect: "{a} dan {b} sama-sama pereda nyeri golongan OAINS. Bersama-sama, risiko luka dan perdarahan lambung naik.", advice: "Pilih satu saja, dan tanyakan ke apoteker yang mana. Aspirin dosis rendah dari dokter jantung jangan dihentikan sendiri.", source: "ibuprofenList" },
  { id: "nsaid-nsaid", a: ["#nsaid"], b: ["#nsaid"], level: "SEVERE", effect: "{a} dan {b} sama-sama pereda nyeri golongan OAINS. Bersama-sama, risiko luka dan perdarahan lambung naik.", advice: "Pilih satu saja, dan tanyakan ke apoteker yang mana.", source: "ibuprofenList" },
  { id: "nsaid-anticoagulant", a: ["#nsaid", "#aspirin"], b: ["#anticoagulant"], level: "SEVERE", effect: "{b} mengencerkan darah, dan {a} bisa melukai lambung. Bersama-sama, perdarahan jadi lebih mudah terjadi.", advice: "Jangan minum {a} sebelum bertanya ke dokter. Untuk nyeri ringan, paracetamol dosis terendah biasanya lebih aman.", source: "anticoagulants" },
  { id: "nsaid-clopidogrel", a: ["#nsaid"], b: ["clopidogrel"], level: "SEVERE", effect: "{a} dan {b} sama-sama membuat perdarahan lebih mudah terjadi, terutama di lambung.", advice: "Tanyakan dokter dulu sebelum minum {a}.", source: "clopidogrel" },
  { id: "aspirin-clopidogrel", a: ["aspirin"], b: ["clopidogrel"], level: "MODERATE", effect: "Keduanya mencegah gumpalan darah, jadi perdarahan lebih mudah terjadi. Dokter jantung kadang memang meresepkan keduanya bersama.", advice: "Kalau keduanya dari dokter yang sama, teruskan. Kalau tidak, tanyakan dulu. Waspadai memar, mimisan, atau tinja hitam.", source: "clopidogrel" },
  { id: "clopidogrel-anticoagulant", a: ["clopidogrel"], b: ["#anticoagulant"], level: "SEVERE", effect: "Dua obat yang mencegah gumpalan darah sekaligus membuat perdarahan jauh lebih mudah terjadi.", advice: "Pastikan dokter tahu keduanya diminum. Jangan berhenti sendiri.", source: "clopidogrel" },
  { id: "nsaid-pressure", a: ["#nsaid"], b: ["#pressure"], level: "MODERATE", effect: "{a} bisa membuat {b} kurang ampuh menurunkan tekanan darah.", advice: "Pakai sesingkat mungkin, periksa tekanan darah, dan tanyakan apoteker apakah paracetamol cukup.", source: "ibuprofenList" },
  { id: "nsaid-steroid", a: ["#nsaid", "#aspirin"], b: ["#steroid"], level: "MODERATE", effect: "{a} dan {b} sama-sama memberatkan lambung.", advice: "Tanyakan dokter apakah keduanya perlu. Waspadai nyeri ulu hati atau tinja hitam.", source: "naproxen" },
  { id: "nsaid-methotrexate", a: ["#nsaid"], b: ["methotrexate", "lithium"], level: "SEVERE", effect: "{a} bisa membuat {b} menumpuk di tubuh sampai kadarnya berbahaya.", advice: "Jangan digabung sebelum bertanya ke dokter yang meresepkan {b}.", source: "ibuprofenLeaflet" },
  { id: "nsaid-sulfonylurea", a: ["#nsaid"], b: ["#sulfonylurea"], level: "MODERATE", effect: "{a} bisa menguatkan {b}, sehingga gula darah turun terlalu rendah.", advice: "Beri tahu dokter. Waspadai gemetar, keringat dingin, dan lapar mendadak.", source: "ibuprofen" },
  { id: "mefenamic-magnesium", a: ["mefenamic"], b: ["antacid"], level: "MODERATE", gap: { before: 2, after: 2 }, effect: "Antasida yang mengandung magnesium membuat {a} terserap lebih cepat dari seharusnya.", advice: "Minum di waktu yang berbeda, beri jeda sekitar 2 jam.", source: "mefenamic" },
  { id: "quinolone-cation", a: ["#quinolone"], b: ["#cation"], level: "MODERATE", gap: { before: 2, after: 6 }, effect: "{b} mengikat {a} di lambung. Antibiotiknya tidak terserap, dan infeksinya bisa tidak sembuh.", advice: "Minum {a} paling lambat 2 jam sebelum {b}, atau paling cepat 6 jam sesudahnya.", source: "ciprofloxacin" },
  { id: "tetracycline-cation", a: ["#tetracycline"], b: ["#cation"], level: "MODERATE", gap: { before: 3, after: 3 }, effect: "{b} mengikat {a} di lambung, sehingga antibiotiknya kurang terserap.", advice: "Beri jeda 2 sampai 3 jam di antara keduanya. Untuk zat besi, tanyakan apoteker, karena pengaruhnya paling besar.", source: "cations" },
  { id: "levothyroxine-cation", a: ["levothyroxine"], b: ["#cation"], level: "MODERATE", gap: { before: 4, after: 4 }, effect: "{b} menahan {a} di lambung, sehingga hormon tiroidnya kurang terserap.", advice: "Beri jeda paling sedikit 4 jam di antara keduanya.", source: "levothyroxine" },
  { id: "iron-calcium", a: ["iron"], b: ["calcium"], level: "MODERATE", gap: { before: 2, after: 2 }, effect: "Kalsium menghalangi penyerapan zat besi.", advice: "Beri jeda paling sedikit 2 jam.", source: "ironMilk" },
  { id: "clopidogrel-omeprazole", a: ["clopidogrel"], b: ["omeprazole", "esomeprazole"], level: "SEVERE", effect: "{b} membuat {a} kurang bekerja, padahal obat itu mencegah serangan jantung dan stroke.", advice: "Jangan hentikan {a}. Tanyakan dokter apakah obat lambungnya bisa diganti, misalnya dengan lansoprazole.", source: "clopidogrelAcid" },
  { id: "simvastatin-inhibitors", a: ["simvastatin"], b: ["erythromycin", "clarithromycin", "ketoconazole", "itraconazole"], level: "SEVERE", effect: "{b} membuat kadar {a} melonjak dan bisa merusak otot. Keduanya tidak boleh diminum bersama.", advice: "Hubungi dokter sebelum minum {b}. Biasanya salah satunya diganti atau dihentikan sementara.", source: "simvastatin" },
  { id: "simvastatin-amlodipine", a: ["simvastatin"], b: ["amlodipine"], level: "MODERATE", effect: "{b} menaikkan kadar {a}. Bersama-sama, simvastatin paling banyak 20 mg sehari.", advice: "Periksa kekuatan simvastatin. Kalau lebih dari 20 mg, atau otot terasa nyeri, hubungi dokter.", source: "simvastatin" },
  { id: "domperidone-heart", a: ["domperidone"], b: ["erythromycin", "clarithromycin", "ketoconazole", "itraconazole", "ciprofloxacin", "levofloxacin"], level: "SEVERE", effect: "{a} dan {b} bersama-sama bisa mengganggu irama jantung.", advice: "Jangan digabung. Minta apoteker atau dokter memilihkan pengganti salah satunya.", source: "domperidone" },
  { id: "warfarin-antibiotics", a: ["warfarin"], b: ["cotrimoxazole", "erythromycin", "ciprofloxacin", "metronidazole", "clarithromycin"], level: "SEVERE", effect: "{b} bisa menguatkan {a}, sehingga perdarahan lebih mudah terjadi.", advice: "Hubungi dokter sebelum mulai minum {b}. Biasanya INR perlu diperiksa lebih cepat.", source: "warfarin" },
  { id: "warfarin-other-antibiotics", a: ["warfarin"], b: ["#antibiotic"], level: "MODERATE", effect: "Antibiotik bisa mengubah kerja {a}.", advice: "Beri tahu klinik atau dokter yang memantau INR bahwa Anda minum antibiotik.", source: "antibioticSheet" },
  { id: "warfarin-paracetamol", a: ["warfarin"], b: ["paracetamol"], level: "MODERATE", effect: "Paracetamol adalah pereda nyeri yang paling cocok bersama {a}. Tetapi kalau diminum rutin, perdarahan bisa lebih mudah terjadi.", advice: "Pakai dosis terendah dan sesingkat mungkin.", source: "paracetamol" },
  { id: "ace-potassium", a: ["#ace", "#arb"], b: ["#potassium"], level: "MODERATE", effect: "{a} dan {b} sama-sama menaikkan kalium darah. Kalium yang terlalu tinggi berbahaya untuk jantung.", advice: "Kalau keduanya diresepkan dokter, teruskan dan pastikan kalium serta fungsi ginjal diperiksa berkala.", source: "captopril" },
  { id: "ace-arb", a: ["#ace"], b: ["#arb"], level: "SEVERE", effect: "{a} dan {b} bekerja di jalur yang sama. Bersama-sama, tekanan darah bisa anjlok, kalium naik, dan ginjal terganggu.", advice: "Tanyakan dokter, terutama kalau obatnya dari dua dokter berbeda.", source: "captopril" },
  { id: "sulfonylurea-antibiotics", a: ["#sulfonylurea"], b: ["clarithromycin", "levofloxacin", "cotrimoxazole", "metronidazole", "ciprofloxacin"], level: "SEVERE", effect: "{b} bisa menguatkan {a}, sehingga gula darah turun terlalu rendah. Pada lansia, ini bisa berujung rawat inap.", advice: "Beri tahu dokter bahwa Anda minum {a}. Periksa gula lebih sering, dan siapkan minuman manis.", source: "sulfonylurea" },
  { id: "diabetes-steroid", a: ["metformin", "#sulfonylurea"], b: ["#steroid"], level: "MODERATE", effect: "{b} menaikkan gula darah, jadi {a} terasa kurang bekerja.", advice: "Periksa gula lebih sering selama minum {b}, dan beri tahu dokter.", source: "metformin" },
  { id: "nitrate-pde5", a: ["#pde5"], b: ["#nitrate"], level: "SEVERE", effect: "{a} dan {b} bersama-sama bisa membuat tekanan darah anjlok sampai pingsan, bahkan mengancam nyawa.", advice: "Jangan pernah diminum bersama. Beri tahu dokter kalau Anda memakai keduanya.", source: "sildenafil" },
  { id: "decongestant-pressure", a: ["#decongestant"], b: ["#pressure"], level: "MODERATE", effect: "{a} untuk hidung tersumbat menyempitkan pembuluh darah dan bisa melawan kerja {b}.", advice: "Tanyakan apoteker dulu. Sering ada obat flu lain yang tidak menaikkan tekanan darah.", source: "pseudoephedrine" },
  { id: "decongestant-decongestant", a: ["#decongestant"], b: ["#decongestant"], level: "MODERATE", effect: "{a} dan {b} sama-sama pelega hidung tersumbat. Bersama-sama, jantung berdebar dan tekanan darah naik.", advice: "Pilih salah satu.", source: "pseudoephedrineWho" },
  { id: "antihistamine-antihistamine", a: ["#antihistamine"], b: ["#antihistamine"], level: "MODERATE", effect: "{a} dan {b} sama-sama obat alergi. Bersama-sama, kantuknya jauh lebih berat.", advice: "Minum salah satu saja, kecuali dokter memang meminta keduanya.", source: "drowsy" },
  { id: "sedating-opioid", a: ["#sedating"], b: ["#opioid"], level: "MODERATE", effect: "{a} dan {b} sama-sama membuat mengantuk, dan napas bisa melambat.", advice: "Tanyakan apoteker dulu. Jangan menyetir, dan jangan ditambah alkohol.", source: "drowsyMix" },
];

export type FoodKind = "COFFEE" | "TEA" | "MILK" | "ALCOHOL" | "GRAPEFRUIT" | "CRANBERRY" | "HERBAL" | "FOOD";
export type FoodRule = { who: readonly Who[]; food: readonly FoodKind[]; name: string; advice: string; source: SourceId };

export const FOOD_RULES: readonly FoodRule[] = [
  { who: ["#quinolone"], food: ["MILK"], name: "Susu, yogurt, dan jus berkalsium", advice: "Minum obatnya 2 jam sebelum atau 6 jam sesudahnya. Sebagai bagian dari makan besar, susu tidak masalah.", source: "ciprofloxacin" },
  { who: ["ciprofloxacin"], food: ["COFFEE"], name: "Kopi dan minuman berkafein", advice: "Kurangi. Obat ini membuat kafein bertahan lebih lama, jadi jantung bisa berdebar.", source: "ciprofloxacin" },
  { who: ["#tetracycline"], food: ["MILK"], name: "Susu dan suplemen kalsium", advice: "Beri jeda 2 sampai 3 jam, karena kalsium mengikat antibiotik ini.", source: "cations" },
  { who: ["iron"], food: ["TEA", "COFFEE"], name: "Teh dan kopi", advice: "Beri jeda 1 sampai 2 jam. Teh manis setelah minum tablet besi membuat zat besinya kurang terserap.", source: "iron" },
  { who: ["iron"], food: ["MILK"], name: "Susu, keju, dan yogurt", advice: "Beri jeda paling sedikit 2 jam.", source: "ironMilk" },
  { who: ["levothyroxine"], food: ["COFFEE", "TEA", "FOOD"], name: "Sarapan, kopi, dan teh", advice: "Minum obatnya dengan air putih saat perut kosong, 30 sampai 60 menit sebelumnya.", source: "levothyroxineFood" },
  { who: ["levothyroxine"], food: ["MILK"], name: "Susu", advice: "Tunggu paling sedikit 4 jam sesudah minum obat.", source: "levothyroxine" },
  { who: ["warfarin"], food: ["CRANBERRY", "GRAPEFRUIT"], name: "Jus cranberry dan grapefruit", advice: "Hindari. Keduanya bisa menguatkan efek pengencer darah.", source: "warfarinFood" },
  { who: ["warfarin"], food: ["ALCOHOL"], name: "Alkohol", advice: "Jangan minum banyak. Perdarahan jadi lebih mudah terjadi.", source: "warfarinFood" },
  { who: ["warfarin"], food: ["HERBAL"], name: "Suplemen bawang putih, jahe, vitamin K", advice: "Tanyakan dokter dulu. Bumbu dalam masakan sehari-hari berbeda dengan kapsul suplemen.", source: "warfarinHerbs" },
  { who: ["simvastatin"], food: ["GRAPEFRUIT"], name: "Grapefruit", advice: "Hindari sama sekali. Kadar obat bisa melonjak dan merusak otot.", source: "simvastatinFood" },
  { who: ["amlodipine"], food: ["GRAPEFRUIT"], name: "Grapefruit", advice: "Jangan minum jusnya banyak-banyak. Kadar obat bisa naik.", source: "simvastatinFood" },
  { who: ["clopidogrel"], food: ["GRAPEFRUIT"], name: "Grapefruit", advice: "Hindari jusnya. Obatnya jadi kurang mencegah gumpalan darah.", source: "clopidogrelFood" },
  { who: ["metformin"], food: ["ALCOHOL"], name: "Alkohol", advice: "Batasi. Bersama obat ini, asam laktat bisa menumpuk dan gula darah turun terlalu rendah.", source: "metforminAlcohol" },
  { who: ["metronidazole"], food: ["ALCOHOL"], name: "Alkohol", advice: "Hindari sama sekali, sampai 48 jam sesudah dosis terakhir. Reaksinya mual berat dan jantung berdebar.", source: "antibioticAlcohol" },
  { who: ["#antihistamine"], food: ["ALCOHOL"], name: "Alkohol", advice: "Hindari, karena kantuknya jauh lebih berat.", source: "antihistamines" },
  { who: ["captopril"], food: ["FOOD"], name: "Makanan", advice: "Minum 1 jam sebelum makan, karena makanan mengurangi penyerapannya.", source: "captoprilFood" },
  { who: ["#nsaid"], food: ["HERBAL"], name: "Suplemen ginkgo biloba", advice: "Hindari. Perdarahan jadi lebih mudah terjadi.", source: "ibuprofen" },
  { who: ["paracetamol", "#nsaid", "#aspirin", "#steroid", "#anticoagulant", "clopidogrel"], food: ["HERBAL"], name: "Jamu pegal linu", advice: "Hati-hati dengan produk tanpa izin edar. BPOM berulang kali menemukan paracetamol, deksametason, dan diklofenak yang dicampurkan diam-diam. Cek nomornya di cekbpom.pom.go.id.", source: "jamu" },
];

/** Under this age in years. A birth year alone leaves a year open, so the engine takes the younger possibility. */
export type AgeRule = { who: readonly Who[]; under: number; level: Level; effect: string; advice: string; source: SourceId };
export const AGE_RULES: readonly AgeRule[] = [
  { who: ["aspirin"], under: 16, level: "SEVERE", effect: "Aspirin pada anak di bawah 16 tahun berkaitan dengan sindrom Reye, kerusakan otak dan hati yang jarang tetapi berat.", advice: "Jangan berikan, kecuali diresepkan dokter anak.", source: "aspirinAge" },
  { who: ["#decongestant"], under: 6, level: "SEVERE", effect: "Pelega hidung tersumbat tidak boleh diberikan kepada anak berumur 5 tahun ke bawah.", advice: "Jangan berikan. Tanyakan apoteker pilihan untuk anak.", source: "pseudoephedrineWho" },
  { who: ["#sedating"], under: 6, level: "MODERATE", effect: "Obat flu dan alergi yang membuat mengantuk tidak untuk anak di bawah 6 tahun tanpa resep.", advice: "Berikan hanya kalau dokter anak meresepkannya.", source: "drowsyAge" },
  { who: ["#tetracycline"], under: 12, level: "SEVERE", effect: "Antibiotik golongan ini tidak diberikan kepada anak di bawah 12 tahun.", advice: "Tanyakan dokter dulu sebelum memberikannya.", source: "antibioticSheet" },
  { who: ["mefenamic"], under: 14, level: "MODERATE", effect: "Keamanan asam mefenamat untuk anak di bawah 14 tahun belum terbukti.", advice: "Tanyakan dokter atau apoteker. Untuk demam anak, paracetamol lebih umum dipakai.", source: "mefenamicAge" },
];

export type ConditionRule = { who: readonly Who[]; condition: RegExp; level: Level; effect: string; advice: string; source: SourceId };
export const CONDITION_RULES: readonly ConditionRule[] = [
  { who: ["#decongestant"], condition: /hipertensi|darah tinggi|tekanan darah tinggi|jantung/i, level: "MODERATE", effect: "{a} menyempitkan pembuluh darah dan bisa menaikkan tekanan darah.", advice: "Tanyakan apoteker obat flu tanpa pelega hidung.", source: "pseudoephedrine" },
  { who: ["#nsaid"], condition: /hipertensi|darah tinggi|jantung|ginjal/i, level: "MODERATE", effect: "{a} bisa memberatkan jantung dan ginjal, serta menaikkan tekanan darah.", advice: "Tanyakan dokter dulu. Paracetamol sering jadi pilihan pertama.", source: "ibuprofenLeaflet" },
  { who: ["#nsaid", "#aspirin"], condition: /maag|asam lambung|lambung|gerd|tukak|ulkus/i, level: "MODERATE", effect: "{a} bisa melukai lambung yang sudah sensitif.", advice: "Tanyakan apoteker pereda nyeri lain, dan jangan minum saat perut kosong.", source: "mefenamic" },
];

export type AllergyRule = { allergy: RegExp; who: readonly Who[]; level: Level; effect: string; advice: string; source: SourceId | null };
export const ALLERGY_RULES: readonly AllergyRule[] = [
  { allergy: /peni[cs]il|amo[xk]s?i[cs]il|ampi[cs]il/i, who: ["#penicillin"], level: "SEVERE", effect: "{a} termasuk golongan penisilin. Reaksi alerginya bisa berupa bengkak, sesak napas, sampai syok.", advice: "Jangan diminum. Hubungi dokter atau apoteker untuk antibiotik lain.", source: "penicillinAllergy" },
  { allergy: /peni[cs]il|amo[xk]s?i[cs]il|ampi[cs]il/i, who: ["#cephalosporin"], level: "MODERATE", effect: "{a} berkerabat dengan penisilin. Kebanyakan orang tetap aman, tetapi sebagian kecil ikut bereaksi.", advice: "Pastikan dokter tahu alergi ini, terutama kalau dulu reaksinya berat.", source: "penicillinAllergy" },
  { allergy: /sefalo|cephalo|sefi[ksx]|cefi|sefadro|cefadro/i, who: ["#cephalosporin"], level: "SEVERE", effect: "{a} termasuk golongan sefalosporin, yang tercatat sebagai alergi.", advice: "Jangan diminum sebelum bertanya ke dokter.", source: null },
  { allergy: /sulfa|kotrimoks|cotrimox/i, who: ["#sulfa"], level: "SEVERE", effect: "{a} adalah antibiotik sulfa, yang tercatat sebagai alergi.", advice: "Jangan diminum. Hubungi dokter atau apoteker untuk antibiotik lain.", source: null },
  { allergy: /aspirin|asetosal|nsaid|oains|ibuprofen|mefenam|di[ck]lofena/i, who: ["#nsaid", "#aspirin"], level: "SEVERE", effect: "{a} segolongan dengan pereda nyeri yang tercatat sebagai alergi, dan bisa memicu reaksi yang sama.", advice: "Jangan diminum sebelum bertanya ke dokter.", source: "mefenamic" },
];
