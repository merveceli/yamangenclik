-- ============================================================================
-- Baykuş Maskot Mağazası & Öğrenci Ayarları Migration
-- ============================================================================
-- Adds persistent mascot ownership, equipped items, offsets, spent_points
-- (so spending points in the shop NEVER lowers leaderboard total_points),
-- and student preferences to public.students.

BEGIN;

ALTER TABLE public.students
  ADD COLUMN IF NOT EXISTS mascot_owned_items TEXT[] NOT NULL DEFAULT ARRAY[
    'item_beanie',
    'item_pixel_glasses',
    'item_studio_headphones',
    'item_hoodie',
    'bg_cream'
  ]::TEXT[],
  ADD COLUMN IF NOT EXISTS mascot_equipped JSONB NOT NULL DEFAULT '{}'::JSONB,
  ADD COLUMN IF NOT EXISTS mascot_offsets JSONB NOT NULL DEFAULT '{}'::JSONB,
  ADD COLUMN IF NOT EXISTS spent_points INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS preferences JSONB NOT NULL DEFAULT '{"soundEffects":true,"ttsSpeed":"normal","theme":"cream","fontSize":"normal"}'::JSONB;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'students_spent_points_non_negative'
      AND conrelid = 'public.students'::regclass
  ) THEN
    ALTER TABLE public.students
      ADD CONSTRAINT students_spent_points_non_negative
      CHECK (spent_points >= 0);
  END IF;
END $$;

COMMENT ON COLUMN public.students.mascot_owned_items IS
  'Öğrencinin satın aldığı veya ücretsiz sahip olduğu baykuş maskot eşya ID listesi.';
COMMENT ON COLUMN public.students.mascot_equipped IS
  'Öğrencinin baykuşuna kuşandığı eşyalar (slot -> itemId JSONB).';
COMMENT ON COLUMN public.students.mascot_offsets IS
  'Öğrencinin aksesuar ince ayar konum/ölçek değerleri.';
COMMENT ON COLUMN public.students.spent_points IS
  'Maskot mağazasında harcanan puan. Kullanılabilir bakiye = total_points - spent_points. Skor tablosundaki total_points düşmez.';
COMMENT ON COLUMN public.students.preferences IS
  'Öğrenci arayüz tercihleri: soundEffects, ttsSpeed, theme, fontSize.';

COMMIT;
