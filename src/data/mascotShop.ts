export type MascotSlot = "sapka" | "gozluk" | "kulaklik" | "kiyafet";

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
  { id: "kulaklik", label: "Kulaklık" },
  { id: "kiyafet", label: "Kıyafet" },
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
    scale: 0.62,
    x: 800,
    y: 230,
    z: 6,
  },
  {
    id: "item_gradcap",
    slot: "sapka",
    src: "/masqot/item_gradcap.png",
    name: "Mezuniyet Kepi",
    price: 30,
    rarity: "common",
    scale: 0.74,
    x: 800,
    y: 190,
    z: 6,
  },
  {
    id: "item_london_hat",
    slot: "sapka",
    src: "/masqot/item_london_hat.png",
    name: "Londra Beresi",
    price: 65,
    rarity: "rare",
    scale: 0.62,
    x: 800,
    y: 225,
    z: 6,
  },
  {
    id: "item_crown",
    slot: "sapka",
    src: "/masqot/item_crown.png",
    name: "Altın Taç",
    price: 150,
    rarity: "legendary",
    scale: 0.54,
    x: 800,
    y: 175,
    z: 6,
  },
  {
    id: "item_space_helmet",
    slot: "sapka",
    src: "/masqot/item_space_helmet.png",
    name: "Uzay Kaskı",
    price: 140,
    rarity: "legendary",
    scale: 0.72,
    x: 800,
    y: 410,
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
    scale: 0.42,
    x: 800,
    y: 420,
    z: 5,
  },
  {
    id: "item_smart_glasses",
    slot: "gozluk",
    src: "/masqot/item_smart_glasses.png",
    name: "Akıllı Gözlük",
    price: 45,
    rarity: "rare",
    scale: 0.5,
    x: 800,
    y: 420,
    z: 5,
  },
  {
    id: "item_sunglasses",
    slot: "gozluk",
    src: "/masqot/item_sunglasses.png",
    name: "Güneş Gözlüğü",
    price: 55,
    rarity: "rare",
    scale: 0.43,
    x: 800,
    y: 425,
    z: 5,
  },
  {
    id: "item_visor",
    slot: "gozluk",
    src: "/masqot/item_visor.png",
    name: "Siber Vizör",
    price: 120,
    rarity: "legendary",
    scale: 0.42,
    x: 800,
    y: 415,
    z: 5,
  },

  // Kulaklık (z = 4)
  {
    id: "item_studio_headphones",
    slot: "kulaklik",
    src: "/masqot/item_studio_headphones.png",
    name: "Stüdyo Kulaklık",
    price: 0,
    rarity: "common",
    scale: 0.61,
    x: 800,
    y: 380,
    z: 4,
  },
  {
    id: "item_dj_headphones",
    slot: "kulaklik",
    src: "/masqot/item_dj_headphones.png",
    name: "DJ Kulaklığı",
    price: 70,
    rarity: "rare",
    scale: 0.67,
    x: 800,
    y: 385,
    z: 4,
  },
  {
    id: "item_gaming_headset",
    slot: "kulaklik",
    src: "/masqot/item_gaming_headset.png",
    name: "Oyuncu Kulaklığı",
    price: 115,
    rarity: "legendary",
    scale: 0.65,
    x: 800,
    y: 390,
    z: 4,
  },
  {
    id: "item_catear_headset",
    slot: "kulaklik",
    src: "/masqot/item_catear_headset.png",
    name: "Kedi Kulaklık",
    price: 130,
    rarity: "legendary",
    scale: 0.61,
    x: 800,
    y: 355,
    z: 4,
  },

  // Kıyafet (z = 3, cape z = 1 behind base)
  {
    id: "item_hoodie",
    slot: "kiyafet",
    src: "/masqot/item_hoodie.png",
    name: "Kapüşonlu",
    price: 0,
    rarity: "common",
    scale: 0.72,
    x: 800,
    y: 940,
    z: 3,
  },
  {
    id: "item_london_scarf",
    slot: "kiyafet",
    src: "/masqot/item_london_scarf.png",
    name: "Londra Atkısı",
    price: 60,
    rarity: "rare",
    scale: 0.55,
    x: 800,
    y: 780,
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
    x: 800,
    y: 950,
    z: 3,
  },
  {
    id: "item_cape",
    slot: "kiyafet",
    src: "/masqot/item_cape.png",
    name: "Kahraman Pelerini",
    price: 135,
    rarity: "legendary",
    scale: 0.79,
    x: 800,
    y: 930,
    z: 1,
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
