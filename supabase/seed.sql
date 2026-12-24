-- ============================================================================
-- Seed Data for Initial Setup (Yaman Gençlik - 5A Kız Sınıfı & 5B Erkek Sınıfı)
-- ============================================================================
-- Not: Gerçek 38 öğrenci listesi supabase/migrations/20261223_yaman_genclik_students.sql
-- dosyası üzerinden yüklenir. Bu dosyada sahte/mock öğrenci kaydı tutulmaz.

INSERT INTO public.schools (id, name)
VALUES ('11111111-1111-1111-1111-111111111111', 'Yaman Gençlik')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.classes (id, school_id, name, grade_level, label, is_active)
VALUES
  ('22222222-2222-2222-2222-222222222221', '11111111-1111-1111-1111-111111111111', '5-A', 5, 'Kız Sınıfı', true),
  ('22222222-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111', '5-B', 5, 'Erkek Sınıfı', true)
ON CONFLICT (school_id, name) DO NOTHING;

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
