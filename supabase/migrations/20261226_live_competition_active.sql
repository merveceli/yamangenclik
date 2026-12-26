-- ============================================================================
-- Live Class Competition Active Flag & Realtime Broadcast Support
-- ============================================================================
-- Adds `is_active` and optional metadata columns to `public.live_sessions`
-- so teachers can broadcast active competitions and students receive an
-- instant realtime banner ("Hoca canlı sınıf yarışması başlattı! Hemen Katıl").

BEGIN;

ALTER TABLE public.live_sessions
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS title TEXT NULL,
  ADD COLUMN IF NOT EXISTS unit_title TEXT NULL,
  ADD COLUMN IF NOT EXISTS team_names TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS ended_at TIMESTAMPTZ NULL;

-- Backfill is_active based on existing status column
UPDATE public.live_sessions
SET is_active = (status = 'active')
WHERE is_active IS DISTINCT FROM (status = 'active');

CREATE INDEX IF NOT EXISTS idx_live_sessions_school_active
  ON public.live_sessions (school_id, is_active, created_at DESC);

-- Allow students (cookie-authenticated, reading via anon client for Realtime)
-- to receive active live competition announcements.
DROP POLICY IF EXISTS "Anyone can view active live sessions" ON public.live_sessions;
CREATE POLICY "Anyone can view active live sessions"
  ON public.live_sessions FOR SELECT
  USING (is_active = true OR status = 'active');

-- Add public.live_sessions to Supabase Realtime publication if not already added
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF NOT EXISTS (
      SELECT 1
      FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = 'live_sessions'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.live_sessions;
    END IF;
  END IF;
END $$;

COMMIT;
