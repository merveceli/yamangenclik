import type { GameDefinition } from "@/games/types";

const kisaCevapGame: GameDefinition = {
  id: "kisa-cevap",
  name: "Kısa Cevap",
  needs: "words",
  minItems: 1,
  steps: [
    "Karttaki görsele ve Türkçe anlama bakarak İngilizce kelimeyi hatırla.",
    "Alttaki kutucuğa cevabını yaz ve Enter'a bas veya Kontrol Et butonuna dokun.",
    "Takılırsan Yardım / İpucu ile ilk harfi ve harf sayısını aç; 10 soruyu tamamla!",
  ],
  start: () => {
    // Rendered via KisaCevapGame component
  },
};

export default kisaCevapGame;
