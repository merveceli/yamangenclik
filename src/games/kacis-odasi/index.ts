import type { GameDefinition } from "@/games/types";

const kacisOdasiGame: GameDefinition = {
  id: "kacis-odasi",
  name: "Kaçış Odası",
  needs: "words",
  minItems: 6,
  steps: [
    "Odadaki 6 kilitli ipucu kartına dokun ve soruyu aç.",
    "Bağlam cümlesini oku, gerekirse ipucu açarak doğru İngilizce kelimeyi seç.",
    "Her kilit bir şifre rakamı verir; 6 haneyi tamamla ve 3 odadan kaç!",
  ],
  start: () => {
    // Rendered via KacisOdasiGame component
  },
};

export default kacisOdasiGame;
