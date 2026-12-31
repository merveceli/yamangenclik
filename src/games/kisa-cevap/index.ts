import type { GameDefinition } from "@/games/types";

const kisaCevapGame: GameDefinition = {
  id: "kisa-cevap",
  name: "Kısa Cevap",
  needs: "words",
  minItems: 1,
  steps: [
    "Karttaki Türkçe anlama ve görsel ipucuna bakarak İngilizce kelimeyi hatırla.",
    "Kutuya cevabını yazıp Enter'a bas veya Kontrol Et butonuna dokun.",
    "Takılırsan İpucu ile ilk harfi ve harf sayısını aç; 10 soruyu tamamla.",
  ],
  start: () => {
    // Rendered via KisaCevapGame component
  },
};

export default kisaCevapGame;
