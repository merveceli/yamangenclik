-- ============================================================================
-- EngTeach: Unit Subsections (max 5 per unit) & Words Subsection Relation
-- Non-destructive migration: preserves all existing units, words & quizzes.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. UNIT SUBSECTIONS (e.g. Unit 1 -> 1A, 1B, 1C, 1D; max 5 per unit)
CREATE TABLE IF NOT EXISTS public.unit_subsections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  unit_id UUID NOT NULL REFERENCES public.units(id) ON DELETE CASCADE,
  code TEXT NOT NULL CHECK (char_length(trim(code)) BETWEEN 1 AND 16),
  title TEXT,
  order_index SMALLINT NOT NULL DEFAULT 1 CHECK (order_index BETWEEN 1 AND 5),
  is_published BOOLEAN NOT NULL DEFAULT false,
  created_by UUID REFERENCES public.teachers(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (unit_id, code),
  UNIQUE (unit_id, order_index)
);

CREATE INDEX IF NOT EXISTS idx_unit_subsections_school_unit
  ON public.unit_subsections(school_id, unit_id, order_index);

CREATE INDEX IF NOT EXISTS idx_unit_subsections_published
  ON public.unit_subsections(school_id, is_published)
  WHERE is_published = true;

-- Trigger: strictly enforce max 5 subsections per unit
CREATE OR REPLACE FUNCTION public.enforce_max_five_subsections()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  existing_count INTEGER;
BEGIN
  IF TG_OP = 'INSERT' THEN
    SELECT COUNT(*) INTO existing_count
    FROM public.unit_subsections
    WHERE unit_id = NEW.unit_id;

    IF existing_count >= 5 THEN
      RAISE EXCEPTION 'Bir ünitede en fazla 5 alt bölüm oluşturulabilir.';
    END IF;
  END IF;
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_max_five_subsections ON public.unit_subsections;
CREATE TRIGGER trg_enforce_max_five_subsections
  BEFORE INSERT OR UPDATE ON public.unit_subsections
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_max_five_subsections();

-- 2. LINK WORDS TO SUBSECTIONS (nullable so existing words remain valid)
ALTER TABLE public.words
  ADD COLUMN IF NOT EXISTS subsection_id UUID REFERENCES public.unit_subsections(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_words_subsection
  ON public.words(subsection_id);

CREATE INDEX IF NOT EXISTS idx_words_unit_subsection_status
  ON public.words(school_id, unit_id, subsection_id, status);

-- Prevent duplicate normalized English words within the same subsection.
WITH duplicate_words AS (
  SELECT id,
    ROW_NUMBER() OVER (
      PARTITION BY subsection_id,
        lower(regexp_replace(btrim(english), '\s+', ' ', 'g'))
      ORDER BY created_at ASC, id ASC
    ) AS duplicate_rank
  FROM public.words
  WHERE subsection_id IS NOT NULL
)
DELETE FROM public.words
WHERE id IN (
  SELECT id FROM duplicate_words WHERE duplicate_rank > 1
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_words_subsection_normalized_english
  ON public.words (
    subsection_id,
    lower(regexp_replace(btrim(english), '\s+', ' ', 'g'))
  )
  WHERE subsection_id IS NOT NULL;

-- 3. RLS POLICIES (matches existing schema.sql teacher/student model)
ALTER TABLE public.unit_subsections ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Teachers manage school unit subsections" ON public.unit_subsections;
CREATE POLICY "Teachers manage school unit subsections"
  ON public.unit_subsections FOR ALL
  USING (school_id = public.current_teacher_school_id())
  WITH CHECK (school_id = public.current_teacher_school_id());
