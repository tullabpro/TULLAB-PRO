-- ============================================================================
-- TULLAB PRO | طلاب برو — Reference Data Seed (0002)
-- ============================================================================
-- Real Syrian geographical & public university catalog ONLY.
-- No fictional businesses, partnerships, or offers are seeded.
-- ============================================================================

INSERT INTO public.governorates (code, name_ar, name_en, sort_order) VALUES
  ('SY-DI', 'دمشق', 'Damascus', 1),
  ('SY-RD', 'ريف دمشق', 'Rif Dimashq', 2),
  ('SY-HL', 'حلب', 'Aleppo', 3),
  ('SY-HM', 'حمص', 'Homs', 4),
  ('SY-HA', 'حماة', 'Hama', 5),
  ('SY-LA', 'اللاذقية', 'Latakia', 6),
  ('SY-TA', 'طرطوس', 'Tartus', 7),
  ('SY-ID', 'إدلب', 'Idlib', 8),
  ('SY-DY', 'دير الزور', 'Deir ez-Zor', 9),
  ('SY-RA', 'الرقة', 'Raqqa', 10),
  ('SY-HK', 'الحسكة', 'Al-Hasakah', 11),
  ('SY-DR', 'درعا', 'Daraa', 12),
  ('SY-QU', 'القنيطرة', 'Quneitra', 13),
  ('SY-SU', 'السويداء', 'As-Suwayda', 14)
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.universities (governorate_id, name_ar, name_en, type)
SELECT g.id, v.name_ar, v.name_en, v.type
FROM (VALUES
  ('SY-DI', 'جامعة دمشق', 'Damascus University', 'public'),
  ('SY-DI', 'الجامعة الافتراضية السورية', 'Syrian Virtual University', 'public'),
  ('SY-DI', 'المعهد العالي للعلوم التطبيقية والتكنولوجيا', 'Higher Institute for Applied Sciences and Technology', 'institute'),
  ('SY-HL', 'جامعة حلب', 'University of Aleppo', 'public'),
  ('SY-LA', 'جامعة اللاذقية (تشرين)', 'Latakia University (Tishreen)', 'public'),
  ('SY-HM', 'جامعة حمص (البعث)', 'Homs University (Al-Baath)', 'public'),
  ('SY-HA', 'جامعة حماة', 'Hama University', 'public'),
  ('SY-TA', 'جامعة طرطوس', 'Tartus University', 'public'),
  ('SY-DY', 'جامعة الفرات', 'Al-Furat University', 'public'),
  ('SY-ID', 'جامعة إدلب', 'Idlib University', 'public')
) AS v(gov_code, name_ar, name_en, type)
JOIN public.governorates g ON g.code = v.gov_code
WHERE NOT EXISTS (
  SELECT 1 FROM public.universities u WHERE u.name_en = v.name_en
);
