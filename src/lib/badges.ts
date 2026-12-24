export interface StudentBadge {
  id: string;
  label: string;
  icon: string;
  description: string;
  tone: "lime" | "orange" | "ink" | "gold";
}

export interface BadgeInput {
  totalPoints: number;
  gamesPlayed?: number;
  learnedWords?: number;
  ownedItemsCount?: number;
}

/**
 * Computes earned badges strictly from real student metrics in Supabase.
 */
export function computeStudentBadges(input: BadgeInput): StudentBadge[] {
  const badges: StudentBadge[] = [];
  const totalPoints = Math.max(0, Number(input.totalPoints ?? 0));
  const gamesPlayed = Math.max(0, Number(input.gamesPlayed ?? 0));
  const learnedWords = Math.max(0, Number(input.learnedWords ?? 0));
  const ownedItemsCount = Math.max(0, Number(input.ownedItemsCount ?? 0));

  if (totalPoints > 0 || gamesPlayed > 0) {
    badges.push({
      id: "first_step",
      label: "İlk Adım",
      icon: "🌱",
      description: "İlk İngilizce oyununu tamamladı.",
      tone: "lime",
    });
  }

  if (totalPoints >= 100) {
    badges.push({
      id: "points_100",
      label: "100 Puan Kulübü",
      icon: "⭐",
      description: "100 puan barajını aştı.",
      tone: "orange",
    });
  }

  if (totalPoints >= 300) {
    badges.push({
      id: "wise_owl",
      label: "Bilge Baykuş",
      icon: "🦉",
      description: "300 puan toplayarak bilgelik rozetini kazandı.",
      tone: "ink",
    });
  }

  if (totalPoints >= 600) {
    badges.push({
      id: "super_student",
      label: "Süper Öğrenci",
      icon: "🚀",
      description: "600+ puan ile zirveye göz kırptı.",
      tone: "gold",
    });
  }

  if (totalPoints >= 1000) {
    badges.push({
      id: "legend",
      label: "Efsane Şampiyon",
      icon: "👑",
      description: "1000+ puan ile efsane oldu.",
      tone: "gold",
    });
  }

  if (gamesPlayed >= 5) {
    badges.push({
      id: "game_master",
      label: "Oyun Ustası",
      icon: "🎮",
      description: "En az 5 oyun oturumunu tamamladı.",
      tone: "lime",
    });
  }

  if (learnedWords >= 10) {
    badges.push({
      id: "word_explorer",
      label: "Kelime Kaşifi",
      icon: "📚",
      description: "En az 10 kelime öğrendi.",
      tone: "ink",
    });
  }

  if (ownedItemsCount >= 6) {
    badges.push({
      id: "stylist",
      label: "Stil Sahibi",
      icon: "🎩",
      description: "Baykuş gardırobunu özel eşyalarla süsledi.",
      tone: "orange",
    });
  }

  return badges;
}
