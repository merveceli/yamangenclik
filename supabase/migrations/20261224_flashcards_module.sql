-- ============================================================================
-- Yaman Gençlik — Flash Kartlar (Bilgi Kartları) Modülü Migration
-- ============================================================================
-- Non-destructive migration: creates only new tables, indexes, triggers, and
-- RLS policies for the Flashcards module integrated with existing schools,
-- classes, teachers, students, units, and words tables.

BEGIN;

-- 1. FLASHCARD DECKS (Kart Desteleri)
CREATE TABLE IF NOT EXISTS public.flashcard_decks (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id   UUID        NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  teacher_id  UUID        NOT NULL REFERENCES public.teachers(id) ON DELETE CASCADE,
  unit_id     UUID        NULL REFERENCES public.units(id) ON DELETE SET NULL,
  title       TEXT        NOT NULL,
  description TEXT        NULL,
  topic_label TEXT        NULL,
  is_archived BOOLEAN     NOT NULL DEFAULT false,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_flashcard_decks_school_archived
  ON public.flashcard_decks (school_id, is_archived, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_flashcard_decks_teacher
  ON public.flashcard_decks (teacher_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_flashcard_decks_unit
  ON public.flashcard_decks (unit_id);

-- 2. FLASHCARDS (Kart İçerikleri)
-- Links optionally to public.words (Ortak Kelime Havuzu) to avoid duplicate
-- master vocabulary entries while preserving deck-specific text overrides.
CREATE TABLE IF NOT EXISTS public.flashcards (
  id                  UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  deck_id             UUID        NOT NULL REFERENCES public.flashcard_decks(id) ON DELETE CASCADE,
  word_id             UUID        NULL REFERENCES public.words(id) ON DELETE SET NULL,
  english             TEXT        NOT NULL,
  turkish             TEXT        NOT NULL,
  phonetic            TEXT        NULL,
  example_sentence    TEXT        NULL,
  example_sentence_tr TEXT        NULL,
  image_url           TEXT        NULL,
  audio_url           TEXT        NULL,
  order_index         INTEGER     NOT NULL DEFAULT 0,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_flashcards_deck_order
  ON public.flashcards (deck_id, order_index ASC, created_at ASC);

CREATE INDEX IF NOT EXISTS idx_flashcards_word_id
  ON public.flashcards (word_id);

-- 3. FLASHCARD ASSIGNMENTS (Sınıf ve Öğrenci Atamaları)
CREATE TABLE IF NOT EXISTS public.flashcard_assignments (
  id                 UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id          UUID        NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  deck_id            UUID        NOT NULL REFERENCES public.flashcard_decks(id) ON DELETE CASCADE,
  teacher_id         UUID        NOT NULL REFERENCES public.teachers(id) ON DELETE CASCADE,
  target_type        TEXT        NOT NULL DEFAULT 'class'
    CHECK (target_type IN ('class', 'student', 'both_classes')),
  target_class_ids   UUID[]      NOT NULL DEFAULT '{}',
  target_student_ids UUID[]      NOT NULL DEFAULT '{}',
  instructions       TEXT        NULL,
  starts_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  due_date           TIMESTAMPTZ NULL,
  is_active          BOOLEAN     NOT NULL DEFAULT true,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_flashcard_assignments_school_active
  ON public.flashcard_assignments (school_id, is_active, starts_at DESC);

CREATE INDEX IF NOT EXISTS idx_flashcard_assignments_deck
  ON public.flashcard_assignments (deck_id);

-- 4. FLASHCARD SESSIONS (Çalışma Oturumları ve Kaldığın Yerden Devam)
CREATE TABLE IF NOT EXISTS public.flashcard_sessions (
  id               UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id        UUID        NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  student_id       UUID        NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  source_type      TEXT        NOT NULL DEFAULT 'deck'
    CHECK (source_type IN ('deck', 'pool', 'notebook')),
  deck_id          UUID        NULL REFERENCES public.flashcard_decks(id) ON DELETE SET NULL,
  assignment_id    UUID        NULL REFERENCES public.flashcard_assignments(id) ON DELETE SET NULL,
  deck_title       TEXT        NOT NULL,
  status           TEXT        NOT NULL DEFAULT 'in_progress'
    CHECK (status IN ('in_progress', 'completed')),
  total_cards      INTEGER     NOT NULL DEFAULT 0,
  known_count      INTEGER     NOT NULL DEFAULT 0,
  review_count     INTEGER     NOT NULL DEFAULT 0,
  accuracy_pct     SMALLINT    NOT NULL DEFAULT 0,
  current_index    INTEGER     NOT NULL DEFAULT 0,
  round_number     INTEGER     NOT NULL DEFAULT 1,
  card_keys_json   JSONB       NOT NULL DEFAULT '[]'::jsonb,
  known_keys_json  JSONB       NOT NULL DEFAULT '[]'::jsonb,
  review_keys_json JSONB       NOT NULL DEFAULT '[]'::jsonb,
  started_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_studied_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at     TIMESTAMPTZ NULL
);

CREATE INDEX IF NOT EXISTS idx_flashcard_sessions_student_status
  ON public.flashcard_sessions (student_id, status, last_studied_at DESC);

CREATE INDEX IF NOT EXISTS idx_flashcard_sessions_deck
  ON public.flashcard_sessions (deck_id, status);

CREATE INDEX IF NOT EXISTS idx_flashcard_sessions_school_date
  ON public.flashcard_sessions (school_id, last_studied_at DESC);

-- 5. FLASHCARD PROGRESS (Öğrenci Bazında Kelime İlerlemesi & Tekrar Sayısı)
CREATE TABLE IF NOT EXISTS public.flashcard_progress (
  id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id       UUID        NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  student_id      UUID        NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  deck_id         UUID        NULL REFERENCES public.flashcard_decks(id) ON DELETE SET NULL,
  flashcard_id    UUID        NULL REFERENCES public.flashcards(id) ON DELETE SET NULL,
  word_id         UUID        NULL REFERENCES public.words(id) ON DELETE SET NULL,
  word_key        TEXT        NOT NULL,
  english         TEXT        NOT NULL,
  turkish         TEXT        NOT NULL DEFAULT '',
  status          TEXT        NOT NULL DEFAULT 'review'
    CHECK (status IN ('known', 'review')),
  known_count     INTEGER     NOT NULL DEFAULT 0,
  review_count    INTEGER     NOT NULL DEFAULT 0,
  attempts_count  INTEGER     NOT NULL DEFAULT 1,
  last_result     TEXT        NOT NULL DEFAULT 'review'
    CHECK (last_result IN ('known', 'review')),
  last_studied_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (student_id, word_key)
);

CREATE INDEX IF NOT EXISTS idx_flashcard_progress_student_status
  ON public.flashcard_progress (student_id, status, last_studied_at DESC);

CREATE INDEX IF NOT EXISTS idx_flashcard_progress_deck
  ON public.flashcard_progress (deck_id, status);

CREATE INDEX IF NOT EXISTS idx_flashcard_progress_word_key
  ON public.flashcard_progress (school_id, word_key);

-- updated_at trigger helper for flashcard_decks
CREATE OR REPLACE FUNCTION public.touch_flashcard_decks_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_flashcard_decks_updated_at ON public.flashcard_decks;
CREATE TRIGGER trg_flashcard_decks_updated_at
  BEFORE UPDATE ON public.flashcard_decks
  FOR EACH ROW
  EXECUTE FUNCTION public.touch_flashcard_decks_updated_at();

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================================
-- Students authenticate via signed HttpOnly cookie handled by Next.js server
-- routes using service_role (which enforces per-student scoping and assignment
-- authorization). Direct anon access is completely locked down.
-- Teachers authenticate via Supabase Auth (auth.uid() = teachers.id).

ALTER TABLE public.flashcard_decks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.flashcards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.flashcard_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.flashcard_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.flashcard_progress ENABLE ROW LEVEL SECURITY;

-- Flashcard Decks:
-- Teachers can view decks within their school; only the owning teacher can
-- insert, update, archive, or delete their own decks.
DROP POLICY IF EXISTS "Teachers read school flashcard decks" ON public.flashcard_decks;
CREATE POLICY "Teachers read school flashcard decks"
  ON public.flashcard_decks FOR SELECT
  USING (school_id = public.current_teacher_school_id());

DROP POLICY IF EXISTS "Teachers insert own flashcard decks" ON public.flashcard_decks;
CREATE POLICY "Teachers insert own flashcard decks"
  ON public.flashcard_decks FOR INSERT
  WITH CHECK (
    school_id = public.current_teacher_school_id()
    AND teacher_id = auth.uid()
  );

DROP POLICY IF EXISTS "Teachers update own flashcard decks" ON public.flashcard_decks;
CREATE POLICY "Teachers update own flashcard decks"
  ON public.flashcard_decks FOR UPDATE
  USING (
    school_id = public.current_teacher_school_id()
    AND teacher_id = auth.uid()
  )
  WITH CHECK (
    school_id = public.current_teacher_school_id()
    AND teacher_id = auth.uid()
  );

DROP POLICY IF EXISTS "Teachers delete own flashcard decks" ON public.flashcard_decks;
CREATE POLICY "Teachers delete own flashcard decks"
  ON public.flashcard_decks FOR DELETE
  USING (
    school_id = public.current_teacher_school_id()
    AND teacher_id = auth.uid()
  );

-- Flashcards:
-- Teachers can view cards of school decks; only owning teacher can modify them.
DROP POLICY IF EXISTS "Teachers read school flashcards" ON public.flashcards;
CREATE POLICY "Teachers read school flashcards"
  ON public.flashcards FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.flashcard_decks d
      WHERE d.id = flashcards.deck_id
        AND d.school_id = public.current_teacher_school_id()
    )
  );

DROP POLICY IF EXISTS "Teachers manage own deck flashcards" ON public.flashcards;
CREATE POLICY "Teachers manage own deck flashcards"
  ON public.flashcards FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.flashcard_decks d
      WHERE d.id = flashcards.deck_id
        AND d.school_id = public.current_teacher_school_id()
        AND d.teacher_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.flashcard_decks d
      WHERE d.id = flashcards.deck_id
        AND d.school_id = public.current_teacher_school_id()
        AND d.teacher_id = auth.uid()
    )
  );

-- Flashcard Assignments:
-- Teachers can view assignments in their school; only owning teacher can create/modify/delete.
DROP POLICY IF EXISTS "Teachers read school flashcard assignments" ON public.flashcard_assignments;
CREATE POLICY "Teachers read school flashcard assignments"
  ON public.flashcard_assignments FOR SELECT
  USING (school_id = public.current_teacher_school_id());

DROP POLICY IF EXISTS "Teachers manage own flashcard assignments" ON public.flashcard_assignments;
CREATE POLICY "Teachers manage own flashcard assignments"
  ON public.flashcard_assignments FOR ALL
  USING (
    school_id = public.current_teacher_school_id()
    AND teacher_id = auth.uid()
  )
  WITH CHECK (
    school_id = public.current_teacher_school_id()
    AND teacher_id = auth.uid()
  );

-- Flashcard Sessions & Progress:
-- Teachers can read sessions and progress for students within their school.
DROP POLICY IF EXISTS "Teachers read school flashcard sessions" ON public.flashcard_sessions;
CREATE POLICY "Teachers read school flashcard sessions"
  ON public.flashcard_sessions FOR SELECT
  USING (
    school_id = public.current_teacher_school_id()
    AND EXISTS (
      SELECT 1 FROM public.students s
      WHERE s.id = flashcard_sessions.student_id
        AND s.school_id = public.current_teacher_school_id()
    )
  );

DROP POLICY IF EXISTS "Teachers read school flashcard progress" ON public.flashcard_progress;
CREATE POLICY "Teachers read school flashcard progress"
  ON public.flashcard_progress FOR SELECT
  USING (
    school_id = public.current_teacher_school_id()
    AND EXISTS (
      SELECT 1 FROM public.students s
      WHERE s.id = flashcard_progress.student_id
        AND s.school_id = public.current_teacher_school_id()
    )
  );

COMMENT ON TABLE public.flashcard_decks IS 'Öğretmenlerin oluşturduğu flash kart desteleri.';
COMMENT ON TABLE public.flashcards IS 'Deste içindeki kart içerikleri (Ortak Kelime Havuzu ile isteğe bağlı bağlantılı).';
COMMENT ON TABLE public.flashcard_assignments IS 'Flash kart destelerinin 5A/5B sınıflarına veya belirli öğrencilere atanması.';
COMMENT ON TABLE public.flashcard_sessions IS 'Öğrencilerin devam eden ve tamamlanan flash kart çalışma oturumları.';
COMMENT ON TABLE public.flashcard_progress IS 'Öğrenci bazında kelime öğrenme durumu ve tekrar sayıları.';

COMMIT;
