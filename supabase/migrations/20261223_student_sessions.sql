-- ============================================================================
-- Student Sessions Tracking (Öğrenci Giriş–Çıkış Kayıtları)
-- ============================================================================
-- Tracks every student login (`login_at`) and logout/close (`logout_at`).
-- Columns requested:
--   id, student_id, student_no, full_name, class_name, gender, login_at, logout_at
-- Plus `school_id` for multi-school RLS isolation matching public.students.

BEGIN;

CREATE TABLE IF NOT EXISTS public.student_sessions (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id  UUID        REFERENCES public.schools(id) ON DELETE CASCADE,
  student_id UUID        NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  student_no TEXT        NOT NULL,
  full_name  TEXT        NOT NULL,
  class_name TEXT        NOT NULL,
  gender     TEXT        NOT NULL,
  login_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  logout_at  TIMESTAMPTZ NULL
);

-- Guard CHECK constraints matching public.students conventions
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'student_sessions_class_name_check'
      AND conrelid = 'public.student_sessions'::regclass
  ) THEN
    ALTER TABLE public.student_sessions
      ADD CONSTRAINT student_sessions_class_name_check
      CHECK (class_name IN ('5A', '5B'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'student_sessions_gender_check'
      AND conrelid = 'public.student_sessions'::regclass
  ) THEN
    ALTER TABLE public.student_sessions
      ADD CONSTRAINT student_sessions_gender_check
      CHECK (gender IN ('Kız', 'Erkek'));
  END IF;
END $$;

-- Helpful indexes for teacher dashboard filtering & sorting
CREATE INDEX IF NOT EXISTS idx_student_sessions_login_at
  ON public.student_sessions (login_at DESC);

CREATE INDEX IF NOT EXISTS idx_student_sessions_student_id
  ON public.student_sessions (student_id, login_at DESC);

CREATE INDEX IF NOT EXISTS idx_student_sessions_class_login
  ON public.student_sessions (class_name, login_at DESC);

CREATE INDEX IF NOT EXISTS idx_student_sessions_school_login
  ON public.student_sessions (school_id, login_at DESC);

-- Backfill school_id automatically if omitted on insert
CREATE OR REPLACE FUNCTION public.fill_student_session_school_id()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.school_id IS NULL THEN
    SELECT school_id INTO NEW.school_id
    FROM public.students
    WHERE id = NEW.student_id;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_student_sessions_fill_school ON public.student_sessions;
CREATE TRIGGER trg_student_sessions_fill_school
  BEFORE INSERT ON public.student_sessions
  FOR EACH ROW
  EXECUTE FUNCTION public.fill_student_session_school_id();

-- Row Level Security (RLS)
-- Students write via server routes using service_role (bypasses RLS).
-- Authenticated teachers can read their school's session logs.
ALTER TABLE public.student_sessions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Teachers read school student sessions" ON public.student_sessions;
CREATE POLICY "Teachers read school student sessions"
  ON public.student_sessions FOR SELECT
  USING (
    school_id = public.current_teacher_school_id()
    OR EXISTS (
      SELECT 1 FROM public.students s
      WHERE s.id = student_sessions.student_id
        AND s.school_id = public.current_teacher_school_id()
    )
  );

COMMENT ON TABLE public.student_sessions IS
  'Öğrenci giriş (login_at) ve çıkış/kapatma (logout_at) oturum kayıtları.';

COMMIT;
