-- ============================================================================
-- Ortak Kelime Havuzu RLS & Bildirim Sistemi (Notifications)
-- ============================================================================
-- 1. Ensures approved words & units are readable in shared vocabulary pool queries.
-- 2. Creates public.notifications (teacher adds words -> notification created).
-- 3. Creates public.notification_reads (per-student read tracking for 5A & 5B).

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. Shared Vocabulary Pool RLS Policies
-- ----------------------------------------------------------------------------
-- Students authenticate via signed HttpOnly session cookie and server routes
-- use service_role, but we also allow SELECT of approved shared words & units
-- so client-side or anon SELECT queries against the shared pool never fail RLS.

DROP POLICY IF EXISTS "Approved words are readable" ON public.words;
CREATE POLICY "Approved words are readable"
  ON public.words FOR SELECT
  USING (status = 'approved');

DROP POLICY IF EXISTS "Units are readable" ON public.units;
CREATE POLICY "Units are readable"
  ON public.units FOR SELECT
  USING (true);

-- ----------------------------------------------------------------------------
-- 2. Notifications Table
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.notifications (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id    UUID        NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  teacher_id   UUID        REFERENCES public.teachers(id) ON DELETE SET NULL,
  teacher_name TEXT        NOT NULL DEFAULT 'Hasan Hoca',
  type         TEXT        NOT NULL DEFAULT 'vocabulary_pool',
  title        TEXT        NOT NULL,
  message      TEXT        NOT NULL,
  word_count   INTEGER     NOT NULL DEFAULT 1 CHECK (word_count >= 1),
  word_ids     UUID[]      NOT NULL DEFAULT '{}',
  target_url   TEXT        NOT NULL DEFAULT '/sozluk?tab=havuz&yeni=1',
  is_read      BOOLEAN     NOT NULL DEFAULT false,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notifications_school_created
  ON public.notifications (school_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_notifications_type_created
  ON public.notifications (type, created_at DESC);

-- ----------------------------------------------------------------------------
-- 3. Per-Student Notification Read Tracking
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.notification_reads (
  notification_id UUID        NOT NULL REFERENCES public.notifications(id) ON DELETE CASCADE,
  student_id      UUID        NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  read_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (notification_id, student_id)
);

CREATE INDEX IF NOT EXISTS idx_notification_reads_student
  ON public.notification_reads (student_id, read_at DESC);

-- ----------------------------------------------------------------------------
-- 4. Row Level Security for Notifications
-- ----------------------------------------------------------------------------
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_reads ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Teachers manage school notifications" ON public.notifications;
CREATE POLICY "Teachers manage school notifications"
  ON public.notifications FOR ALL
  USING (school_id = public.current_teacher_school_id())
  WITH CHECK (school_id = public.current_teacher_school_id());

DROP POLICY IF EXISTS "Teachers view notification reads" ON public.notification_reads;
CREATE POLICY "Teachers view notification reads"
  ON public.notification_reads FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.notifications n
      WHERE n.id = notification_reads.notification_id
        AND n.school_id = public.current_teacher_school_id()
    )
  );

COMMENT ON TABLE public.notifications IS
  'Öğretmenin ortak kelime havuzuna yeni kelime eklediğinde oluşturduğu öğrenci bildirimleri.';
COMMENT ON TABLE public.notification_reads IS
  'Her öğrencinin (5A & 5B) bildirimleri bağımsız olarak okundu işaretlemesini tutar.';

COMMIT;
