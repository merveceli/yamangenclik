import type { GameDefinition } from "@/games/types";

const kostebekYakalaGame: GameDefinition = {
  id: "kostebek-yakala",
  name: "Köstebek Yakala",
  needs: "words",
  minItems: 10,
  steps: [
    "Üstteki ahşap tabelada yazan hedef üniteyi oku.",
    "Deliklerden çıkan köstebeklerin tuttuğu kelimelerden sadece hedef üniteye ait olanlara dokun.",
    "Diğer ünitelerden gelen çeldirici kelimelere dokunursan 1 can kaybedersin!",
  ],
  start: () => {
    // Rendered via KostebekYakalaGame component
  },
};

export default kostebekYakalaGame;
