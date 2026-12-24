-- ============================================================================
-- Yaman Gençlik - Real Student Roster Migration (5A Kız: 21, 5B Erkek: 17)
-- ============================================================================
-- 1. Ensures public.students has `gender` ('Kız' | 'Erkek') and
--    `class_name` ('5A' | '5B') columns with CHECK constraints.
-- 2. Deletes all existing/mock student rows (cascading to dependent records).
-- 3. Inserts the 38 real students matching existing columns & foreign keys.
-- 4. Preserves and ensures RLS policies allow full row access for teachers
--    (and service_role routes) including `class_name` and `gender`.

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. Schema updates: add gender and class_name columns if missing
-- ----------------------------------------------------------------------------
ALTER TABLE public.students
  ADD COLUMN IF NOT EXISTS gender TEXT,
  ADD COLUMN IF NOT EXISTS class_name TEXT;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'students_gender_check'
      AND conrelid = 'public.students'::regclass
  ) THEN
    ALTER TABLE public.students
      ADD CONSTRAINT students_gender_check
      CHECK (gender IS NULL OR gender IN ('Kız', 'Erkek'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'students_class_name_check'
      AND conrelid = 'public.students'::regclass
  ) THEN
    ALTER TABLE public.students
      ADD CONSTRAINT students_class_name_check
      CHECK (class_name IS NULL OR class_name IN ('5A', '5B'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_students_class_name_gender
  ON public.students(class_name, gender);

COMMENT ON COLUMN public.students.gender IS
  'Öğrenci cinsiyeti (Kız / Erkek).';
COMMENT ON COLUMN public.students.class_name IS
  'Öğrenci sınıf adı (5A / 5B).';

-- ----------------------------------------------------------------------------
-- 2. Clean old/mock students and insert the 38 real students
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  v_school_id   UUID;
  v_class_5a_id UUID;
  v_class_5b_id UUID;
BEGIN
  -- Resolve existing school or create default Yaman Gençlik school
  SELECT id INTO v_school_id
  FROM public.schools
  ORDER BY created_at ASC
  LIMIT 1;

  IF v_school_id IS NULL THEN
    INSERT INTO public.schools (id, name)
    VALUES ('11111111-1111-1111-1111-111111111111', 'Yaman Gençlik')
    RETURNING id INTO v_school_id;
  END IF;

  -- Resolve or create 5-A (Kız Sınıfı)
  SELECT id INTO v_class_5a_id
  FROM public.classes
  WHERE school_id = v_school_id
    AND name IN ('5-A', '5A')
  ORDER BY CASE WHEN name = '5-A' THEN 0 ELSE 1 END
  LIMIT 1;

  IF v_class_5a_id IS NULL THEN
    INSERT INTO public.classes (school_id, name, grade_level, label, is_active)
    VALUES (v_school_id, '5-A', 5, 'Kız Sınıfı', true)
    RETURNING id INTO v_class_5a_id;
  END IF;

  -- Resolve or create 5-B (Erkek Sınıfı)
  SELECT id INTO v_class_5b_id
  FROM public.classes
  WHERE school_id = v_school_id
    AND name IN ('5-B', '5B')
  ORDER BY CASE WHEN name = '5-B' THEN 0 ELSE 1 END
  LIMIT 1;

  IF v_class_5b_id IS NULL THEN
    INSERT INTO public.classes (school_id, name, grade_level, label, is_active)
    VALUES (v_school_id, '5-B', 5, 'Erkek Sınıfı', true)
    RETURNING id INTO v_class_5b_id;
  END IF;

  -- Remove all old/mock students (dependent rows use ON DELETE CASCADE)
  DELETE FROM public.students;

  -- 5A Sınıfı (Kızlar - 21 Öğrenci)
  INSERT INTO public.students (
    school_id,
    class_id,
    school_number,
    first_name,
    last_name,
    class_name,
    gender,
    is_active
  )
  VALUES
    (v_school_id, v_class_5a_id, '1',    'ELİF GÖKÇE',   'YAYLA',       '5A', 'Kız', true),
    (v_school_id, v_class_5a_id, '2',    'NURBANU',      'KAYA',        '5A', 'Kız', true),
    (v_school_id, v_class_5a_id, '3',    'ZEYNEP NİSA',  'ADİL',        '5A', 'Kız', true),
    (v_school_id, v_class_5a_id, '191',  'AMİNA',        'SARIHAN',     '5A', 'Kız', true),
    (v_school_id, v_class_5a_id, '199',  'ELİF NUR',     'ÇELİK',       '5A', 'Kız', true),
    (v_school_id, v_class_5a_id, '204',  'HATİCE KÜBRA', 'DEMİR',       '5A', 'Kız', true),
    (v_school_id, v_class_5a_id, '236',  'AYSİMA',       'KÜSKÜ',       '5A', 'Kız', true),
    (v_school_id, v_class_5a_id, '238',  'AYŞE NİHLE',   'ASLAN',       '5A', 'Kız', true),
    (v_school_id, v_class_5a_id, '239',  'HATİCE KÜBRA', 'KARADUMAN',   '5A', 'Kız', true),
    (v_school_id, v_class_5a_id, '248',  'ADA',          'NOMAN',       '5A', 'Kız', true),
    (v_school_id, v_class_5a_id, '250',  'ZÜMRA',        'ÖZTÜRK',      '5A', 'Kız', true),
    (v_school_id, v_class_5a_id, '265',  'ZEYNEB HÜMA',  'ŞİT',         '5A', 'Kız', true),
    (v_school_id, v_class_5a_id, '457',  'ZEYNEP YÜSRA', 'ÜZEN',        '5A', 'Kız', true),
    (v_school_id, v_class_5a_id, '523',  'ESLEM BERRA',  'UYANIK',      '5A', 'Kız', true),
    (v_school_id, v_class_5a_id, '544',  'NİL ERVA',     'ALBAYRAK',    '5A', 'Kız', true),
    (v_school_id, v_class_5a_id, '574',  'ZEHRA',        'ERİKCİ',      '5A', 'Kız', true),
    (v_school_id, v_class_5a_id, '587',  'ZEYNEP',       'ERİKCİ',      '5A', 'Kız', true),
    (v_school_id, v_class_5a_id, '770',  'ZEYNEP NEVA',  'BAYBABA',     '5A', 'Kız', true),
    (v_school_id, v_class_5a_id, '778',  'AMİNE YADE',   'BAYBABA',     '5A', 'Kız', true),
    (v_school_id, v_class_5a_id, '3354', 'ZEYNEP',       'AYTEKİN',     '5A', 'Kız', true),
    (v_school_id, v_class_5a_id, '5542', 'AMINA',        'BULKHAIROVA', '5A', 'Kız', true),

    -- 5B Sınıfı (Erkekler - 17 Öğrenci)
    (v_school_id, v_class_5b_id, '39',   'ASAF BERA',       'KARAYEL',      '5B', 'Erkek', true),
    (v_school_id, v_class_5b_id, '51',   'ALİ EMRE',        'COŞKUN',       '5B', 'Erkek', true),
    (v_school_id, v_class_5b_id, '88',   'İLYAS EMİN',      'USLU',         '5B', 'Erkek', true),
    (v_school_id, v_class_5b_id, '90',   'YUSUF ALİ',       'GÜNEŞ',        '5B', 'Erkek', true),
    (v_school_id, v_class_5b_id, '185',  'YUSUF EREN',      'DOST',         '5B', 'Erkek', true),
    (v_school_id, v_class_5b_id, '188',  'ENES',            'NİZAMOĞLU',    '5B', 'Erkek', true),
    (v_school_id, v_class_5b_id, '192',  'ENES',            'ÇUHADAROĞLU',  '5B', 'Erkek', true),
    (v_school_id, v_class_5b_id, '202',  'MUHAMMED SAMİ',   'ÜVAK',         '5B', 'Erkek', true),
    (v_school_id, v_class_5b_id, '228',  'MİRAÇ BÜNYAMİN',  'TAŞKIN',       '5B', 'Erkek', true),
    (v_school_id, v_class_5b_id, '235',  'ÖMER FARUK',      'ASRU',         '5B', 'Erkek', true),
    (v_school_id, v_class_5b_id, '240',  'ZİYAUDDİN HALİD', 'ELİTAŞ',       '5B', 'Erkek', true),
    (v_school_id, v_class_5b_id, '256',  'YUSUF TALHA',     'KARAGÖL',      '5B', 'Erkek', true),
    (v_school_id, v_class_5b_id, '273',  'ALİ KEREM',       'ÖZTÜRK',       '5B', 'Erkek', true),
    (v_school_id, v_class_5b_id, '349',  'MİRAÇ KADİR',     'DOĞAN',        '5B', 'Erkek', true),
    (v_school_id, v_class_5b_id, '351',  'YAKUP EYMEN',     'DURAN',        '5B', 'Erkek', true),
    (v_school_id, v_class_5b_id, '494',  'YAVUZ SELİM',     'NOHUT',        '5B', 'Erkek', true),
    (v_school_id, v_class_5b_id, '963',  'BEDİRHAN AYAZ',   'KARADAŞ',      '5B', 'Erkek', true);
END $$;

-- ----------------------------------------------------------------------------
-- 3. Row Level Security (RLS) verification
-- ----------------------------------------------------------------------------
-- Students authenticate via signed HttpOnly cookie on server routes using
-- service_role (which bypasses RLS), so direct anon access stays locked down.
-- Teachers authenticate via Supabase Auth and manage the full student row
-- (including the new class_name and gender columns).
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Teachers manage school students" ON public.students;
CREATE POLICY "Teachers manage school students"
  ON public.students FOR ALL
  USING (school_id = public.current_teacher_school_id())
  WITH CHECK (school_id = public.current_teacher_school_id());

COMMIT;
