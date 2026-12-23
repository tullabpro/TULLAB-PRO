import type { Governorate, University } from '../types.ts';

// All 14 Syrian governorates (real geographical catalog)
export const SYRIAN_GOVERNORATES: Governorate[] = [
  { id: 'SY-DI', code: 'SY-DI', name_ar: 'دمشق', name_en: 'Damascus' },
  { id: 'SY-RD', code: 'SY-RD', name_ar: 'ريف دمشق', name_en: 'Rif Dimashq' },
  { id: 'SY-HL', code: 'SY-HL', name_ar: 'حلب', name_en: 'Aleppo' },
  { id: 'SY-HM', code: 'SY-HM', name_ar: 'حمص', name_en: 'Homs' },
  { id: 'SY-HA', code: 'SY-HA', name_ar: 'حماة', name_en: 'Hama' },
  { id: 'SY-LA', code: 'SY-LA', name_ar: 'اللاذقية', name_en: 'Latakia' },
  { id: 'SY-TA', code: 'SY-TA', name_ar: 'طرطوس', name_en: 'Tartus' },
  { id: 'SY-ID', code: 'SY-ID', name_ar: 'إدلب', name_en: 'Idlib' },
  { id: 'SY-DY', code: 'SY-DY', name_ar: 'دير الزور', name_en: 'Deir ez-Zor' },
  { id: 'SY-RA', code: 'SY-RA', name_ar: 'الرقة', name_en: 'Raqqa' },
  { id: 'SY-HK', code: 'SY-HK', name_ar: 'الحسكة', name_en: 'Al-Hasakah' },
  { id: 'SY-DR', code: 'SY-DR', name_ar: 'درعا', name_en: 'Daraa' },
  { id: 'SY-QU', code: 'SY-QU', name_ar: 'القنيطرة', name_en: 'Quneitra' },
  { id: 'SY-SU', code: 'SY-SU', name_ar: 'السويداء', name_en: 'As-Suwayda' },
];

export const SYRIAN_UNIVERSITIES: University[] = [
  { id: 'univ-du', governorate_code: 'SY-DI', name_ar: 'جامعة دمشق', name_en: 'Damascus University', type: 'public' },
  { id: 'univ-svu', governorate_code: 'SY-DI', name_ar: 'الجامعة الافتراضية السورية', name_en: 'Syrian Virtual University', type: 'public' },
  { id: 'univ-hiast', governorate_code: 'SY-DI', name_ar: 'المعهد العالي للعلوم التطبيقية والتكنولوجيا', name_en: 'Higher Institute for Applied Sciences and Technology', type: 'institute' },
  { id: 'univ-au', governorate_code: 'SY-HL', name_ar: 'جامعة حلب', name_en: 'University of Aleppo', type: 'public' },
  { id: 'univ-lu', governorate_code: 'SY-LA', name_ar: 'جامعة اللاذقية (تشرين)', name_en: 'Latakia University (Tishreen)', type: 'public' },
  { id: 'univ-hu', governorate_code: 'SY-HM', name_ar: 'جامعة حمص (البعث)', name_en: 'Homs University (Al-Baath)', type: 'public' },
  { id: 'univ-hama', governorate_code: 'SY-HA', name_ar: 'جامعة حماة', name_en: 'Hama University', type: 'public' },
  { id: 'univ-tu', governorate_code: 'SY-TA', name_ar: 'جامعة طرطوس', name_en: 'Tartus University', type: 'public' },
  { id: 'univ-furat', governorate_code: 'SY-DY', name_ar: 'جامعة الفرات', name_en: 'Al-Furat University', type: 'public' },
  { id: 'univ-idlib', governorate_code: 'SY-ID', name_ar: 'جامعة إدلب', name_en: 'Idlib University', type: 'public' },
];

export const OFFER_CATEGORIES = [
  { key: 'all', label_ar: 'الكل', label_en: 'All' },
  { key: 'restaurants', label_ar: 'مطاعم', label_en: 'Restaurants' },
  { key: 'cafes', label_ar: 'مقاهي', label_en: 'Cafes' },
  { key: 'bookstores', label_ar: 'مكتبات', label_en: 'Bookstores' },
  { key: 'stationery', label_ar: 'قرطاسية', label_en: 'Stationery' },
  { key: 'institutes', label_ar: 'معاهد تعليمية', label_en: 'Institutes' },
  { key: 'services', label_ar: 'خدمات طلابية', label_en: 'Student Services' },
] as const;

export const NEWS_CATEGORIES = [
  { key: 'all', label_ar: 'الكل', label_en: 'All' },
  { key: 'university', label_ar: 'الجامعات', label_en: 'Universities' },
  { key: 'announcements', label_ar: 'إعلانات طلابية', label_en: 'Student News' },
  { key: 'education', label_ar: 'التعليم', label_en: 'Education' },
  { key: 'scholarships', label_ar: 'المنح الدراسية', label_en: 'Scholarships' },
  { key: 'important', label_ar: 'تنبيهات مهمة', label_en: 'Important' },
  { key: 'app_updates', label_ar: 'تحديثات التطبيق', label_en: 'App Updates' },
] as const;
