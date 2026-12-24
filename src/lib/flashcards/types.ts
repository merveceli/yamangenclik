export type FlashcardSourceType = "deck" | "pool" | "notebook";

export interface FlashcardItem {
  key: string; // normalized lowercase key for tracking within session
  id?: string | null; // flashcard row id (for deck cards)
  wordId?: string | null; // public.words id (when linked to shared pool)
  english: string;
  turkish: string;
  phonetic?: string | null;
  exampleSentence?: string | null;
  exampleSentenceTr?: string | null;
  imageUrl?: string | null;
  audioUrl?: string | null;
  unitTitle?: string | null;
}

export interface StudentAssignedDeckSummary {
  assignmentId: string;
  deckId: string;
  title: string;
  description: string | null;
  unitId: string | null;
  unitTitle: string | null;
  teacherName: string;
  cardCount: number;
  instructions: string | null;
  startsAt: string;
  dueDate: string | null;
  status: "not_started" | "in_progress" | "completed";
  latestSessionId: string | null;
  knownCount: number;
  reviewCount: number;
  accuracyPct: number;
  completedAt: string | null;
  lastStudiedAt: string | null;
}

export interface StudentFlashcardSessionSummary {
  id: string;
  sourceType: FlashcardSourceType;
  deckId: string | null;
  assignmentId: string | null;
  deckTitle: string;
  status: "in_progress" | "completed";
  totalCards: number;
  knownCount: number;
  reviewCount: number;
  accuracyPct: number;
  currentIndex: number;
  roundNumber: number;
  startedAt: string;
  lastStudiedAt: string;
  completedAt: string | null;
}

export interface StudentFlashcardStats {
  todayStudied: number;
  todayKnown: number;
  totalKnownWords: number;
  totalReviewWords: number;
  completedDecksCount: number;
  totalSessionsCount: number;
  dailyGoal: number;
}

export interface TeacherDeckCardInput {
  id?: string;
  wordId?: string | null;
  english: string;
  turkish: string;
  phonetic?: string | null;
  exampleSentence?: string | null;
  exampleSentenceTr?: string | null;
  imageUrl?: string | null;
  audioUrl?: string | null;
  orderIndex?: number;
}

export interface TeacherDeckSummary {
  id: string;
  teacherId: string;
  isOwner: boolean;
  teacherName: string;
  title: string;
  description: string | null;
  unitId: string | null;
  unitTitle: string | null;
  topicLabel: string | null;
  isArchived: boolean;
  cardCount: number;
  assignmentCount: number;
  activeAssignmentCount: number;
  createdAt: string;
  updatedAt: string;
  assignments: TeacherAssignmentSummary[];
}

export interface TeacherAssignmentSummary {
  id: string;
  deckId: string;
  targetType: "class" | "student" | "both_classes";
  targetClassIds: string[];
  targetStudentIds: string[];
  targetLabels: string[];
  instructions: string | null;
  startsAt: string;
  dueDate: string | null;
  isActive: boolean;
  createdAt: string;
}

export function normalizeWordKey(word: string): string {
  return word.trim().toLocaleLowerCase("en-US");
}

export function extractUnitTitle(
  units: { title?: string | null } | { title?: string | null }[] | null | undefined
): string | null {
  if (!units) return null;
  if (Array.isArray(units)) return units[0]?.title ?? null;
  return units.title ?? null;
}

export function calculateAccuracyPct(knownCount: number, totalCount: number): number {
  if (totalCount <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((knownCount / totalCount) * 100)));
}
