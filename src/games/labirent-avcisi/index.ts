import type { GameDefinition } from "@/games/types";

const labirentAvcisiGame: GameDefinition = {
  id: "labirent-avcisi",
  name: "Labirent Avcısı",
  needs: "words",
  minItems: 8,
  steps: [
    "Üstteki Türkçe ipucuna göre doğru İngilizce kelimeyi bul.",
    "Ok tuşları, WASD veya ekrandaki yön düğmeleriyle labirentte ilerle.",
    "Sevimli bekçilere yakalanmadan doğru kelimeyi topla.",
  ],
  start: () => {
    // Rendered via LabirentAvcisiGame component
  },
};

export default labirentAvcisiGame;
