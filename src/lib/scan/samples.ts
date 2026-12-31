/** Three invented labels: a picture for the scanner, and the same words for the reader that works offline. scripts/samples/labels.html is where the pictures come from. */
export const SAMPLES = [
  {
    id: "puskesmas", name: "Etiket Puskesmas, antibiotik", image: "/samples/puskesmas.webp",
    text: "Amoxicillin 500 mg kapsul No. XV\n3 x sehari 1 kapsul\nSesudah makan\nANTIBIOTIK, HABISKAN",
  },
  {
    id: "demam-anak", name: "Resep demam anak", image: "/samples/demam-anak.webp",
    text: "Sanmol Sirup 120 mg/5 ml\nIsi 60 ml\n4 x sehari 1½ sendok takar (7,5 ml)\nBila demam, jeda 4 jam\nKocok dahulu",
  },
  {
    id: "maag-nyeri", name: "Obat maag dan nyeri", image: "/samples/maag-nyeri.webp",
    text: "Ibuprofen 400 mg tab No. X\nS 3 dd 1 tab pc prn nyeri\ntiap 8 jam\n\nAntasida DOEN tab No. XX\nS 3 dd 1 tab ac\nKunyah sebelum ditelan",
  },
] as const;
