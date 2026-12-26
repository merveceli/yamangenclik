export type MascotSlot =
  | "sapka"
  | "gozluk"
  | "kulaklik"
  | "kiyafet"
  | "arkaplan";

export type MascotRarity = "common" | "rare" | "legendary";

export interface MascotCategoryInfo {
  id: MascotSlot;
  label: string;
}

export interface MascotItem {
  id: string;
  slot: MascotSlot;
  src: string;
  name: string;
  price: number;
  rarity: MascotRarity;
  scale: number;
  x: number;
  y: number;
  z: number;
  /** CSS translate X (%) relative to full 1:1 object-fit:contain stage */
  tx?: number;
  /** CSS translate Y (%) relative to full 1:1 object-fit:contain stage */
  ty?: number;
  /** CSS scale multiplier relative to full 1:1 object-fit:contain stage */
  fitScale?: number;
  /** Optional CSS background value for `arkaplan` items */
  bgCss?: string;
  /** Optional subtle border/accent color for `arkaplan` items */
  bgAccent?: string;
  /** Short Turkish description shown in shop cards */
  description?: string;
}

export interface ItemOffset {
  dx: number;
  dy: number;
  scale: number;
}

export type EquippedBySlot = Partial<Record<MascotSlot, string>>;
export type OffsetsByItem = Record<string, ItemOffset>;

export const MASCOT_STAGE_SIZE = 1600;
export const MASCOT_BASE_SRC = "/masqot/owl_base.png";
export const MASCOT_BASE_Z = 2;

export const MASCOT_CATEGORIES: MascotCategoryInfo[] = [
  { id: "sapka", label: "Şapka" },
  { id: "gozluk", label: "Gözlük" },
  { id: "kiyafet", label: "Atkı & Kıyafet" },
  { id: "kulaklik", label: "Kulaklık" },
  { id: "arkaplan", label: "Arka Plan" },
];

export const MASCOT_MANIFEST: MascotItem[] = [
  // Şapka (z = 6)
  {
    id: "item_beanie",
    slot: "sapka",
    src: "/masqot/item_beanie.png",
    name: "Sokak Beresi",
    price: 0,
    rarity: "common",
    scale: 0.558,
    x: 784,
    y: 497,
    tx: -1,
    ty: -18.96,
    fitScale: 0.558,
    z: 6,
  },
  {
    id: "item_gradcap",
    slot: "sapka",
    src: "/masqot/item_gradcap.png",
    name: "Bilge Kepi",
    price: 30,
    rarity: "common",
    scale: 0.702,
    x: 767,
    y: 571,
    tx: -2.06,
    ty: -14.34,
    fitScale: 0.702,
    z: 6,
  },
  {
    id: "item_london_hat",
    slot: "sapka",
    src: "/masqot/item_london_hat.png",
    name: "Londra Şapkası",
    price: 65,
    rarity: "rare",
    scale: 0.808,
    x: 787,
    y: 315,
    tx: -0.84,
    ty: -30.29,
    fitScale: 0.808,
    z: 6,
  },
  {
    id: "item_crown",
    slot: "sapka",
    src: "/masqot/item_crown.png",
    name: "Altın Taç",
    price: 150,
    rarity: "legendary",
    scale: 0.406,
    x: 786,
    y: 302,
    tx: -0.9,
    ty: -31.13,
    fitScale: 0.406,
    z: 6,
  },
  {
    id: "item_space_helmet",
    slot: "sapka",
    src: "/masqot/item_space_helmet.png",
    name: "Uzay Kaskı",
    price: 140,
    rarity: "legendary",
    scale: 0.739,
    x: 803,
    y: 727,
    tx: 0.2,
    ty: -4.59,
    fitScale: 0.739,
    z: 6,
  },

  // Gözlük (z = 5)
  {
    id: "item_pixel_glasses",
    slot: "gozluk",
    src: "/masqot/item_pixel_glasses.png",
    name: "Piksel Gözlük",
    price: 0,
    rarity: "common",
    scale: 0.402,
    x: 821,
    y: 619,
    tx: 1.32,
    ty: -11.31,
    fitScale: 0.402,
    z: 5,
  },
  {
    id: "item_smart_glasses",
    slot: "gozluk",
    src: "/masqot/item_smart_glasses.png",
    name: "Bilgelik Gözlüğü",
    price: 45,
    rarity: "rare",
    scale: 0.475,
    x: 822,
    y: 655,
    tx: 1.38,
    ty: -9.04,
    fitScale: 0.475,
    z: 5,
  },
  {
    id: "item_sunglasses",
    slot: "gozluk",
    src: "/masqot/item_sunglasses.png",
    name: "Güneş Gözlüğü",
    price: 55,
    rarity: "rare",
    scale: 0.421,
    x: 822,
    y: 644,
    tx: 1.38,
    ty: -9.77,
    fitScale: 0.421,
    z: 5,
  },
  {
    id: "item_visor",
    slot: "gozluk",
    src: "/masqot/item_visor.png",
    name: "Siber Vizör",
    price: 120,
    rarity: "legendary",
    scale: 0.422,
    x: 819,
    y: 635,
    tx: 1.2,
    ty: -10.33,
    fitScale: 0.422,
    z: 5,
  },

  // Atkı & Kıyafet (z = 3, cape z = 1 behind base)
  {
    id: "item_hoodie",
    slot: "kiyafet",
    src: "/masqot/item_hoodie.png",
    name: "Kapüşonlu",
    price: 0,
    rarity: "common",
    scale: 0.8,
    x: 791,
    y: 872,
    tx: -0.56,
    ty: 4.5,
    fitScale: 0.8,
    z: 3,
  },
  {
    id: "item_london_scarf",
    slot: "kiyafet",
    src: "/masqot/item_london_scarf.png",
    name: "Londra Atkısı",
    price: 60,
    rarity: "rare",
    scale: 0.854,
    x: 807,
    y: 1067,
    tx: 0.43,
    ty: 16.67,
    fitScale: 0.854,
    z: 3,
  },
  {
    id: "item_varsity",
    slot: "kiyafet",
    src: "/masqot/item_varsity.png",
    name: "Kolej Ceketi",
    price: 110,
    rarity: "legendary",
    scale: 0.78,
    x: 792,
    y: 922,
    tx: -0.5,
    ty: 7.65,
    fitScale: 0.78,
    z: 3,
  },
  {
    id: "item_cape",
    slot: "kiyafet",
    src: "/masqot/item_cape.png",
    name: "Kahraman Pelerini",
    price: 135,
    rarity: "legendary",
    scale: 0.87,
    x: 841,
    y: 903,
    tx: 2.56,
    ty: 6.41,
    fitScale: 0.87,
    z: 1,
  },

  // Kulaklık (z = 4)
  {
    id: "item_studio_headphones",
    slot: "kulaklik",
    src: "/masqot/item_studio_headphones.png",
    name: "Stüdyo Kulaklık",
    price: 0,
    rarity: "common",
    scale: 0.603,
    x: 796,
    y: 619,
    tx: -0.26,
    ty: -11.3,
    fitScale: 0.603,
    z: 4,
  },
  {
    id: "item_dj_headphones",
    slot: "kulaklik",
    src: "/masqot/item_dj_headphones.png",
    name: "DJ Kulaklığı",
    price: 70,
    rarity: "rare",
    scale: 0.66,
    x: 796,
    y: 576,
    tx: -0.27,
    ty: -14,
    fitScale: 0.66,
    z: 4,
  },
  {
    id: "item_gaming_headset",
    slot: "kulaklik",
    src: "/masqot/item_gaming_headset.png",
    name: "Oyuncu Kulaklığı",
    price: 115,
    rarity: "legendary",
    scale: 0.646,
    x: 796,
    y: 600,
    tx: -0.23,
    ty: -12.52,
    fitScale: 0.646,
    z: 4,
  },
  {
    id: "item_catear_headset",
    slot: "kulaklik",
    src: "/masqot/item_catear_headset.png",
    name: "Kedi Kulaklık",
    price: 130,
    rarity: "legendary",
    scale: 0.597,
    x: 795,
    y: 550,
    tx: -0.32,
    ty: -15.6,
    fitScale: 0.597,
    z: 4,
  },

  // Arka Plan (CSS temaları — z = 0)
  {
    id: "bg_cream",
    slot: "arkaplan",
    src: "",
    name: "Krem Stüdyo",
    price: 0,
    rarity: "common",
    scale: 1,
    x: 800,
    y: 800,
    z: 0,
    bgCss:
      "radial-gradient(circle at 50% 35%, #fffdf7 0%, #f1ebdc 65%, #e3dbc6 100%)",
    bgAccent: "#ddd7c8",
    description: "Sade ve ferah çalışma köşesi.",
  },
  {
    id: "bg_yaman_campus",
    slot: "arkaplan",
    src: "",
    name: "Yaman Kampüsü",
    price: 35,
    rarity: "common",
    scale: 1,
    x: 800,
    y: 800,
    z: 0,
    bgCss:
      "radial-gradient(circle at 50% 30%, #e4f7a8 0%, #c5ef54 45%, #8ec229 100%)",
    bgAccent: "#202020",
    description: "Okulumuzun enerjik lime sahnesi.",
  },
  {
    id: "bg_sunrise",
    slot: "arkaplan",
    src: "",
    name: "Altın Şafak",
    price: 50,
    rarity: "rare",
    scale: 1,
    x: 800,
    y: 800,
    z: 0,
    bgCss:
      "radial-gradient(circle at 50% 25%, #fff0c2 0%, #ffad66 48%, #ff7139 100%)",
    bgAccent: "#ff7139",
    description: "Sıcak turuncu sabah ışıkları.",
  },
  {
    id: "bg_library",
    slot: "arkaplan",
    src: "",
    name: "Bilgelik Kütüphanesi",
    price: 75,
    rarity: "rare",
    scale: 1,
    x: 800,
    y: 800,
    z: 0,
    bgCss:
      "linear-gradient(160deg, #3c2f24 0%, #2b2119 52%, #1d1610 100%)",
    bgAccent: "#d99f59",
    description: "Baykuşun en sevdiği okuma salonu.",
  },
  {
    id: "bg_london",
    slot: "arkaplan",
    src: "",
    name: "Londra Akşamı",
    price: 95,
    rarity: "rare",
    scale: 1,
    x: 800,
    y: 800,
    z: 0,
    bgCss:
      "radial-gradient(circle at 50% 30%, #ff8a5b 0%, #6b3d4a 45%, #202020 100%)",
    bgAccent: "#ff7139",
    description: "Gün batımında Londra esintisi.",
  },
  {
    id: "bg_night_stars",
    slot: "arkaplan",
    src: "",
    name: "Yıldızlı Gece",
    price: 125,
    rarity: "legendary",
    scale: 1,
    x: 800,
    y: 800,
    z: 0,
    bgCss:
      "radial-gradient(circle at 25% 22%, rgba(255,255,255,0.65) 0 1.5px, transparent 2px), radial-gradient(circle at 75% 18%, rgba(197,239,84,0.85) 0 2px, transparent 2.5px), radial-gradient(circle at 82% 62%, rgba(255,255,255,0.5) 0 1.5px, transparent 2px), radial-gradient(circle at 18% 70%, rgba(255,113,57,0.7) 0 1.8px, transparent 2.2px), radial-gradient(circle at 50% 35%, #373737 0%, #202020 70%, #121212 100%)",
    bgAccent: "#c5ef54",
    description: "Bilge baykuşun yıldızlı gökyüzü.",
  },
];

export const FREE_ITEM_IDS: string[] = MASCOT_MANIFEST.filter(
  (item) => item.price === 0
).map((item) => item.id);

export const MASCOT_ITEM_MAP: Record<string, MascotItem> = Object.fromEntries(
  MASCOT_MANIFEST.map((item) => [item.id, item])
);

export const SPACE_HELMET_ID = "item_space_helmet";

export function isSlotBlockedByHelmet(
  slot: MascotSlot,
  equipped: EquippedBySlot
): boolean {
  return (
    equipped.sapka === SPACE_HELMET_ID &&
    (slot === "gozluk" || slot === "kulaklik")
  );
}

export function getBackgroundCss(equipped: EquippedBySlot): string {
  const bgId = equipped.arkaplan;
  if (bgId) {
    const item = MASCOT_ITEM_MAP[bgId];
    if (item?.bgCss) return item.bgCss;
  }
  return "radial-gradient(circle at 50% 35%, #fffdf7 0%, #f1ebdc 65%, #e3dbc6 100%)";
}
