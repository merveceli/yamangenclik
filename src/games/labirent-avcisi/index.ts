import type { GameDefinition } from "@/games/types";

const labirentAvcisiGame: GameDefinition = {
  id: "labirent-avcisi",
  name: "Labirent Avcısı",
  needs: "words",
  minItems: 4,
  steps: [
    "Üstteki soruda sorulan Türkçe kelimenin İngilizce karşılığını bul.",
    "D-Pad, kaydırma veya ok/WASD tuşlarıyla yıldızı hareket ettirip doğru köşe odasına gir.",
    "Pembe ve turuncu hayaletlere yakalanma! Doğru oda +10 XP verir, 3 canın var.",
  ],
  start: () => {
    // Rendered via LabirentAvcisiGame component
  },
};

export default labirentAvcisiGame;
