import type { GameDefinition } from "@/games/types";

const hafizaKartlariGame: GameDefinition = {
  id: "hafiza-kartlari",
  name: "Hafıza Kartları",
  needs: "words",
  minItems: 6,
  steps: [
    "Kapalı kartlardan iki tanesini çevir.",
    "İngilizce kelime ile Türkçe anlamını (veya görselini) eşleştir.",
    "Tüm çiftleri en az hamlede tamamlayarak yüksek puan kazan.",
  ],
  start: () => {
    // Rendered via HafizaKartlariGame component
  },
};

export default hafizaKartlariGame;
