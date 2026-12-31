import type { GameDefinition } from "@/games/types";

const patronSavasiGame: GameDefinition = {
  id: "patron-savasi",
  name: "Patron Savaşı",
  needs: "words",
  minItems: 1,
  steps: [
    "Grammar Goblin canavarının 10 canı, senin ise 4 kalbin var.",
    "Soruları doğru yanıtlayıp kılıç saldırısıyla canavara hasar ver.",
    "10 canı sıfırlayıp zafer kazan; kalan her kalp için +50 bonus puan al!",
  ],
  start: () => {
    // Rendered via PatronSavasiGame component
  },
};

export default patronSavasiGame;
