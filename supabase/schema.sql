-- ============================================================================
-- English Learning Platform (5th Grade) - Initial PostgreSQL Schema & RLS
-- ============================================================================
-- Run this script in Supabase SQL Editor.
-- Designed for 5-A & 5-B initially, scalable to more classes and schools.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. SCHOOLS & CLASSES
CREATE TABLE IF NOT EXISTS public.schools (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.classes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  name TEXT NOT NULL,           -- e.g. '5-A', '5-B'
  grade_level SMALLINT NOT NULL DEFAULT 5,
  label TEXT,                   -- e.g. 'Kız Sınıfı', 'Erkek Sınıfı'
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (school_id, name)
);

-- 2. TEACHERS (linked 1:1 with auth.users)
CREATE TABLE IF NOT EXISTS public.teachers (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. STUDENTS (school_number + class_id login, no password required)
CREATE TABLE IF NOT EXISTS public.students (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  class_id UUID NOT NULL REFERENCES public.classes(id) ON DELETE CASCADE,
  school_number TEXT NOT NULL,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  login_pin_hash TEXT,
  total_points INTEGER NOT NULL DEFAULT 0,
  stars INTEGER NOT NULL DEFAULT 0,
  daily_word_goal SMALLINT NOT NULL DEFAULT 5,
  mascot_type TEXT NOT NULL DEFAULT 'owl',
  mascot_level SMALLINT NOT NULL DEFAULT 1,
  mascot_xp INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (class_id, school_number)
);

CREATE INDEX IF NOT EXISTS idx_students_class_number ON public.students(class_id, school_number);

-- 4. LOGIN RATE LIMITING
CREATE TABLE IF NOT EXISTS public.login_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ip_address TEXT NOT NULL,
  class_id UUID REFERENCES public.classes(id) ON DELETE CASCADE,
  school_number TEXT,
  attempt_count SMALLINT NOT NULL DEFAULT 1,
  locked_until TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (ip_address)
);

-- 5. UNITS & SHARED VOCABULARY POOL
CREATE TABLE IF NOT EXISTS public.units (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  grade_level SMALLINT NOT NULL DEFAULT 5,
  title TEXT NOT NULL,
  description TEXT,
  order_index INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.words (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  unit_id UUID REFERENCES public.units(id) ON DELETE SET NULL,
  english TEXT NOT NULL,
  turkish TEXT NOT NULL,
  phonetic TEXT,
  example_sentence TEXT,
  example_sentence_tr TEXT,
  memory_tip TEXT,
  audio_url TEXT,
  image_url TEXT,
  difficulty SMALLINT NOT NULL DEFAULT 1 CHECK (difficulty BETWEEN 1 AND 3),
  status TEXT NOT NULL DEFAULT 'pending_approval' CHECK (status IN ('draft', 'pending_approval', 'approved')),
  created_by UUID REFERENCES public.teachers(id) ON DELETE SET NULL,
  approved_by UUID REFERENCES public.teachers(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_words_school_status ON public.words(school_id, status);
CREATE INDEX IF NOT EXISTS idx_words_unit ON public.words(unit_id);

-- 6. PERSONAL WORD NOTEBOOK & SPACED REPETITION
CREATE TABLE IF NOT EXISTS public.student_word_progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  word_id UUID NOT NULL REFERENCES public.words(id) ON DELETE CASCADE,
  mastery_level SMALLINT NOT NULL DEFAULT 0 CHECK (mastery_level BETWEEN 0 AND 5),
  correct_count INTEGER NOT NULL DEFAULT 0,
  wrong_count INTEGER NOT NULL DEFAULT 0,
  consecutive_correct SMALLINT NOT NULL DEFAULT 0,
  next_review_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  is_favorite BOOLEAN NOT NULL DEFAULT false,
  needs_review BOOLEAN NOT NULL DEFAULT false,
  first_learned_at TIMESTAMPTZ,
  last_practiced_at TIMESTAMPTZ,
  UNIQUE (student_id, word_id)
);

CREATE INDEX IF NOT EXISTS idx_swp_student_review ON public.student_word_progress(student_id, next_review_at);

-- 7. GAME SESSIONS, ANSWERS & DAILY PROGRESS
CREATE TABLE IF NOT EXISTS public.game_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  game_mode TEXT NOT NULL CHECK (game_mode IN (
    'listen_find', 'word_hunt', 'quick_fill', 'matching', 'letter_order', 'quiz_marathon', 'word_test'
  )),
  activity_id UUID,
  score INTEGER NOT NULL DEFAULT 0,
  correct_count SMALLINT NOT NULL DEFAULT 0,
  wrong_count SMALLINT NOT NULL DEFAULT 0,
  duration_sec INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.game_answers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES public.game_sessions(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  word_id UUID NOT NULL REFERENCES public.words(id) ON DELETE CASCADE,
  is_correct BOOLEAN NOT NULL,
  response_time_ms INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.daily_progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  progress_date DATE NOT NULL DEFAULT CURRENT_DATE,
  words_practiced SMALLINT NOT NULL DEFAULT 0,
  goal_completed BOOLEAN NOT NULL DEFAULT false,
  UNIQUE (student_id, progress_date)
);

-- 8. MASCOT ITEMS & UNLOCKS
CREATE TABLE IF NOT EXISTS public.mascot_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('hat', 'glasses', 'background', 'badge')),
  unlock_level SMALLINT NOT NULL DEFAULT 1,
  cost_stars INTEGER NOT NULL DEFAULT 0,
  asset_key TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.student_mascot_items (
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  item_id UUID NOT NULL REFERENCES public.mascot_items(id) ON DELETE CASCADE,
  is_equipped BOOLEAN NOT NULL DEFAULT false,
  unlocked_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (student_id, item_id)
);

-- 9. ACTIVITIES, HOMEWORK & EXAMS
CREATE TABLE IF NOT EXISTS public.activities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  teacher_id UUID NOT NULL REFERENCES public.teachers(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  type TEXT NOT NULL CHECK (type IN ('study', 'game', 'homework', 'exam')),
  target_class_ids UUID[] NOT NULL DEFAULT '{}',
  time_limit_sec INTEGER,
  question_count SMALLINT NOT NULL DEFAULT 10,
  due_date TIMESTAMPTZ,
  is_published BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.activity_questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  activity_id UUID NOT NULL REFERENCES public.activities(id) ON DELETE CASCADE,
  word_id UUID REFERENCES public.words(id) ON DELETE SET NULL,
  question_type TEXT NOT NULL CHECK (question_type IN ('mcq', 'listening', 'fill_blank', 'matching', 'grammar')),
  prompt TEXT NOT NULL,
  options_json JSONB,
  correct_answer TEXT NOT NULL,
  order_index SMALLINT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS public.activity_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  activity_id UUID NOT NULL REFERENCES public.activities(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  score INTEGER NOT NULL DEFAULT 0,
  correct_count SMALLINT NOT NULL DEFAULT 0,
  wrong_count SMALLINT NOT NULL DEFAULT 0,
  answers_json JSONB,
  completed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (activity_id, student_id)
);

-- 10. LIVE CLASSROOM SESSIONS (REALTIME)
CREATE TABLE IF NOT EXISTS public.live_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  teacher_id UUID NOT NULL REFERENCES public.teachers(id) ON DELETE CASCADE,
  activity_id UUID REFERENCES public.activities(id) ON DELETE SET NULL,
  join_code TEXT NOT NULL UNIQUE,
  target_class_ids UUID[] NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'active', 'finished')),
  current_question_index SMALLINT NOT NULL DEFAULT 0,
  question_started_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.live_participants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  live_session_id UUID NOT NULL REFERENCES public.live_sessions(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  score INTEGER NOT NULL DEFAULT 0,
  is_online BOOLEAN NOT NULL DEFAULT true,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (live_session_id, student_id)
);

CREATE TABLE IF NOT EXISTS public.live_answers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  live_session_id UUID NOT NULL REFERENCES public.live_sessions(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  question_index SMALLINT NOT NULL,
  answer TEXT NOT NULL,
  is_correct BOOLEAN NOT NULL,
  response_time_ms INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (live_session_id, student_id, question_index)
);

CREATE TABLE IF NOT EXISTS public.teacher_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id UUID NOT NULL REFERENCES public.teachers(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  live_session_id UUID REFERENCES public.live_sessions(id) ON DELETE SET NULL,
  message TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- Teachers authenticate via Supabase Auth (auth.uid() = teachers.id).
-- Students authenticate via signed HttpOnly session cookie handled by Next.js
-- server routes using service_role, so direct anon client access is locked down.
-- ============================================================================

ALTER TABLE public.schools ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teachers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.login_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.units ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.words ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_word_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.game_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.game_answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mascot_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_mascot_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.live_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.live_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.live_answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teacher_messages ENABLE ROW LEVEL SECURITY;

-- Public read of active classes (only id, name, label for login class selector)
CREATE POLICY "Public can view active classes"
  ON public.classes FOR SELECT
  USING (is_active = true);

-- Helper function: get current teacher's school_id
CREATE OR REPLACE FUNCTION public.current_teacher_school_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT school_id FROM public.teachers WHERE id = auth.uid() LIMIT 1;
$$;

-- Teachers can read their own profile
CREATE POLICY "Teachers view own profile"
  ON public.teachers FOR SELECT
  USING (id = auth.uid());

-- Teachers can manage classes in their school
CREATE POLICY "Teachers manage school classes"
  ON public.classes FOR ALL
  USING (school_id = public.current_teacher_school_id())
  WITH CHECK (school_id = public.current_teacher_school_id());

-- Teachers can manage students in their school (all 3 teachers access 5-A & 5-B)
CREATE POLICY "Teachers manage school students"
  ON public.students FOR ALL
  USING (school_id = public.current_teacher_school_id())
  WITH CHECK (school_id = public.current_teacher_school_id());

-- Teachers can manage units & shared words in their school
CREATE POLICY "Teachers manage school units"
  ON public.units FOR ALL
  USING (school_id = public.current_teacher_school_id())
  WITH CHECK (school_id = public.current_teacher_school_id());

CREATE POLICY "Teachers manage school words"
  ON public.words FOR ALL
  USING (school_id = public.current_teacher_school_id())
  WITH CHECK (school_id = public.current_teacher_school_id());

-- Teachers can view student learning logs & manage activities in their school
CREATE POLICY "Teachers view student word progress"
  ON public.student_word_progress FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.students s
      WHERE s.id = student_word_progress.student_id
        AND s.school_id = public.current_teacher_school_id()
    )
  );

CREATE POLICY "Teachers manage school activities"
  ON public.activities FOR ALL
  USING (school_id = public.current_teacher_school_id())
  WITH CHECK (school_id = public.current_teacher_school_id());

CREATE POLICY "Teachers manage activity questions"
  ON public.activity_questions FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.activities a
      WHERE a.id = activity_questions.activity_id
        AND a.school_id = public.current_teacher_school_id()
    )
  );

CREATE POLICY "Teachers view activity submissions"
  ON public.activity_submissions FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.activities a
      WHERE a.id = activity_submissions.activity_id
        AND a.school_id = public.current_teacher_school_id()
    )
  );

CREATE POLICY "Teachers manage live sessions"
  ON public.live_sessions FOR ALL
  USING (school_id = public.current_teacher_school_id())
  WITH CHECK (school_id = public.current_teacher_school_id());

CREATE POLICY "Teachers view live participants"
  ON public.live_participants FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.live_sessions ls
      WHERE ls.id = live_participants.live_session_id
        AND ls.school_id = public.current_teacher_school_id()
    )
  );

CREATE POLICY "Teachers manage teacher messages"
  ON public.teacher_messages FOR ALL
  USING (teacher_id = auth.uid())
  WITH CHECK (teacher_id = auth.uid());
