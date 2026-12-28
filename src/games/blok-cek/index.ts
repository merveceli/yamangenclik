import type { GameDefinition } from "@/games/types";

const blokCekGame: GameDefinition = {
  id: "blok-cek",
  name: "Blok Çek",
  needs: "words",
  minItems: 1,
  steps: [
    "Üstteki Türkçe anlam veya ipucunu dikkatlice oku.",
    "Jenga kulesinde aynı katmanda parlayan 3 ahşap bloktan doğru yazılışlı olanını çek.",
    "Doğru blok kuleden çıkıp en tepeye eklenir (+10); 3 yanlış çekişte kule devrilir!",
  ],
  start: () => {
    // Rendered via BlokCekGame component
  },
};

export default blokCekGame;
