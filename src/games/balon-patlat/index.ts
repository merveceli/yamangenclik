import type { GameDefinition } from "@/games/types";

const balonPatlatGame: GameDefinition = {
  id: "balon-patlat",
  name: "Balon Patlat",
  needs: "words",
  minItems: 6,
  steps: [
    "Üstte gösterilen Türkçe kelimenin İngilizcesini bul.",
    "Yukarı süzülen balonlardan doğru olanı dokunarak veya Enter ile patlat.",
    "Art arda 3 doğru yaparsan x2 puan çarpanı kazanırsın.",
  ],
  start: () => {
    // Rendered via BalonPatlatGame component
  },
};

export default balonPatlatGame;
