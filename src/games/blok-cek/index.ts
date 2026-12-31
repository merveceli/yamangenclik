import type { GameDefinition } from "@/games/types";

const blokCekGame: GameDefinition = {
  id: "blok-cek",
  name: "Blok Çek",
  needs: "words",
  minItems: 1,
  steps: [
    "Üstteki kartta verilen Türkçe anlamı dikkatlice oku.",
    "Kulede parlayan 3 ahşap bloktan doğru İngilizce yazılışı olanı çek.",
    "Doğru blok tepeye eklenir (+10 puan); 3 yanlış çekişte kule devrilir!",
  ],
  start: () => {
    // Rendered via BlokCekGame component
  },
};

export default blokCekGame;
