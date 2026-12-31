import type { GameDefinition } from "@/games/types";

const kacisOdasiGame: GameDefinition = {
  id: "kacis-odasi",
  name: "Kaçış Odası",
  needs: "words",
  minItems: 6,
  steps: [
    "Odadaki 6 kilitli ipucu kartına dokunup soruyu aç.",
    "İstersen ipucu alarak doğru İngilizce kelimeyi seç ve şifre rakamını kazan.",
    "6 haneli şifreyi tamamlayıp çıkış kapısını aç ve 3 odayı bitir!",
  ],
  start: () => {
    // Rendered via KacisOdasiGame component
  },
};

export default kacisOdasiGame;
