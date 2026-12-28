import type { GameDefinition } from "@/games/types";

const kartYarisiGame: GameDefinition = {
  id: "kart-yarisi",
  name: "Kart Yarışı",
  needs: "words",
  minItems: 3,
  steps: [
    "Üstteki krem kartta sorulan kelimeyi oku ve doğru şeridi belirle.",
    "Sol/Sağ ok tuşları (veya dokunmatik < > butonları) ile şerit değiştir, tabelaya dokunabilirsin.",
    "Doğru şeritten geçince +10 XP ve Turbo kazan! Her 10 doğru 1 tur (Lap 1-3) tamamlar.",
  ],
  start: () => {
    // Rendered via KartYarisiGame component
  },
};

export default kartYarisiGame;
