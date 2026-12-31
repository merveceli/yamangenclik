import type { GameDefinition } from "@/games/types";

const kartYarisiGame: GameDefinition = {
  id: "kart-yarisi",
  name: "Kart Yarışı",
  needs: "words",
  minItems: 3,
  steps: [
    "Üstteki soruyu oku ve A, B veya C şeridindeki doğru cevaba sür.",
    "Ok tuşları, A/D, yön butonları veya tabelaya dokunarak şerit değiştir.",
    "Doğru cevaplar Turbo enerjisini doldurur; Space veya Turbo ile rakipleri solla!",
  ],
  start: () => {
    // Rendered via KartYarisiGame component
  },
};

export default kartYarisiGame;
