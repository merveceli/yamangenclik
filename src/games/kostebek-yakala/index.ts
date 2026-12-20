import type { GameDefinition } from "@/games/types";

const kostebekYakalaGame: GameDefinition = {
  id: "kostebek-yakala",
  name: "Köstebek Yakala",
  needs: "words",
  minItems: 10,
  steps: [
    "Üstte yazan hedef kategoriyi oku.",
    "Deliklerden çıkan köstebeklerin elindeki kelimelerden sadece hedef kategoriye ait olanlara dokun (veya 1-9 tuşlarını kullan).",
    "Her 20 saniyede kural değişir, dikkatli ol!",
  ],
  start: () => {
    // Rendered via KostebekYakalaGame component
  },
};

export default kostebekYakalaGame;
