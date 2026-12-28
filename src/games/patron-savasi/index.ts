import type { GameDefinition } from "@/games/types";

const patronSavasiGame: GameDefinition = {
  id: "patron-savasi",
  name: "Patron Savaşı",
  needs: "words",
  minItems: 1,
  steps: [
    "Karşındaki Grammar Goblin canavarına karşı 4 kalbinle savaşa başla.",
    "İngilizce sorularına doğru cevap vererek kılıç saldırısı yap ve boss canını azalt.",
    "Yanlış cevapta canavar saldırır; 10 canı sıfırla ve kalan her kalp için +50 bonus kazan!",
  ],
  start: () => {
    // Rendered via PatronSavasiGame component
  },
};

export default patronSavasiGame;
