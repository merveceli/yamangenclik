-- ============================================================================
-- Personal Student Vocabulary Notebook (Kişisel Kelime Defteri)
-- ============================================================================
-- Stores only words each student personally adds (unknown/wrong/hard words).
-- Requested columns:
--   student_id, word, meaning, unit, example, created_at
-- Plus `id` primary key and case-insensitive unique constraint per student.

BEGIN;

CREATE TABLE IF NOT EXISTS public.student_vocabulary_notebook (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID        NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  word       TEXT        NOT NULL,
  meaning    TEXT        NOT NULL DEFAULT '',
  unit       TEXT        NULL,
  example    TEXT        NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Prevent a student from adding the same word twice (case/whitespace insensitive)
CREATE UNIQUE INDEX IF NOT EXISTS uq_student_vocab_notebook_student_word
  ON public.student_vocabulary_notebook (student_id, lower(btrim(word)));

CREATE INDEX IF NOT EXISTS idx_student_vocab_notebook_student_created
  ON public.student_vocabulary_notebook (student_id, created_at DESC);

-- Row Level Security (RLS)
-- Students access via server routes using service_role (bypasses RLS) after
-- verifying their signed HttpOnly session cookie. Direct anon access is locked down.
ALTER TABLE public.student_vocabulary_notebook ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Teachers read school student notebooks"
  ON public.student_vocabulary_notebook;
CREATE POLICY "Teachers read school student notebooks"
  ON public.student_vocabulary_notebook FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.students s
      WHERE s.id = student_vocabulary_notebook.student_id
        AND s.school_id = public.current_teacher_school_id()
    )
  );

COMMENT ON TABLE public.student_vocabulary_notebook IS
  'Öğrencilerin oyunlarda ve testlerde bilmedikleri kelimeleri kendi hesaplarına ekledikleri kişisel kelime defteri.';

COMMIT;
