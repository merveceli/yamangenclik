import type { GameDefinition } from "@/games/types";

const blokCekGame: GameDefinition = {
  id: "blok-cek",
  name: "Blok Çek",
  needs: "words",
  minItems: 1,
  steps: [
    "Üstteki krem kartta verilen Türkçe anlam veya ipucunu dikkatlice oku.",
    "Kulede parlayan 3 ahşap bloktan DOĞRU İngilizce yazılışa sahip olanı çek.",
    "Doğru blok tepeye eklenir (+10); 3 yanlış çekişte kule devrilir ve oyun biter!",
  ],
  start: () => {
    // Rendered via BlokCekGame component
  },
};

export default blokCekGame;
