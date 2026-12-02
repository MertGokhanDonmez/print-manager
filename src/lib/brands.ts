// Makara formundaki marka seçenekleri. Listede olmayan marka "Diğer" ile yazılabilir.

export interface ChoiceGroup {
  label: string;
  options: string[];
}

export const BRAND_GROUPS: ChoiceGroup[] = [
  {
    label: "Çek markaları",
    options: ["Prusament", "Fillamentum", "Filament PM", "Print With Smile", "C-TECH"],
  },
  {
    label: "Çekya'da yaygın (Avrupa)",
    options: ["Spectrum", "Devil Design", "Fiberlogy", "3DJAKE", "AzureFilm", "Gembird", "Extrudr", "Das Filament"],
  },
  {
    label: "Diğer markalar",
    options: ["Bambu Lab", "Polymaker", "eSUN", "Elegoo", "Sunlu", "Creality", "Anycubic", "Jayo", "Overture", "Eryone", "Geeetech", "Kingroon"],
  },
];
