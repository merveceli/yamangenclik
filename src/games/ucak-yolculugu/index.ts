import type { GameDefinition } from "@/games/types";

const ucakYolculuguGame: GameDefinition = {
  id: "ucak-yolculugu",
  name: "Uçak Yolculuğu",
  needs: "words",
  minItems: 6,
  steps: [
    "Üstteki Türkçe kelimenin İngilizcesini bul.",
    "Parmağını sürükleyerek veya yukarı/aşağı ok tuşlarıyla uçağı yönlendir.",
    "Doğru kelimenin bulunduğu bulutun içinden geç!",
  ],
  start: () => {
    // Rendered via UcakYolculuguGame component
  },
};

export default ucakYolculuguGame;
