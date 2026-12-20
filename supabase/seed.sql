-- ============================================================================
-- Seed Data for Initial Setup (5-A Kız Sınıfı & 5-B Erkek Sınıfı)
-- ============================================================================

INSERT INTO public.schools (id, name)
VALUES ('11111111-1111-1111-1111-111111111111', 'Okulumuz İngilizce Platformu')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.classes (id, school_id, name, grade_level, label, is_active)
VALUES
  ('22222222-2222-2222-2222-222222222221', '11111111-1111-1111-1111-111111111111', '5-A', 5, 'Kız Sınıfı', true),
  ('22222222-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111', '5-B', 5, 'Erkek Sınıfı', true)
ON CONFLICT (school_id, name) DO NOTHING;

-- Sample students for quick testing (replace/import real lists from Teacher Panel)
INSERT INTO public.students (school_id, class_id, school_number, first_name, last_name, total_points, stars)
VALUES
  ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222221', '1045', 'Aylin', 'Kaya', 520, 14),
  ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222221', '1046', 'Zeynep', 'Demir', 480, 12),
  ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', '2011', 'Efe', 'Yılmaz', 510, 13),
  ('11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', '2012', 'Deniz', 'Arslan', 460, 11)
ON CONFLICT (class_id, school_number) DO NOTHING;

-- Starter Mascot Items
INSERT INTO public.mascot_items (name, category, unlock_level, cost_stars, asset_key)
VALUES
  ('Mezuniyet Şapkası', 'hat', 1, 0, 'grad_cap'),
  ('Yıldız Gözlük', 'glasses', 2, 10, 'star_glasses'),
  ('Londra Arka Planı', 'background', 3, 20, 'london_bg'),
  ('Altın Rozet', 'badge', 2, 15, 'gold_badge')
ON CONFLICT DO NOTHING;

-- Note: After creating the 3 teacher accounts in Supabase Auth (Authentication > Users),
-- link each teacher by running:
-- INSERT INTO public.teachers (id, school_id, full_name, email)
-- VALUES ('<AUTH_USER_UUID>', '11111111-1111-1111-1111-111111111111', 'Öğretmen Adı', 'ogretmen@okul.edu.tr');
