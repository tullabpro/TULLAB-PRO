export type Language = 'ar' | 'en';
export type ThemeMode = 'light' | 'dark';
export type NavTab = 'offers' | 'news' | 'ai' | 'profile' | 'complaints';

export type OfferCategory =
  | 'all'
  | 'restaurants'
  | 'cafes'
  | 'bookstores'
  | 'stationery'
  | 'institutes'
  | 'services';

export type NewsCategory =
  | 'all'
  | 'university'
  | 'announcements'
  | 'education'
  | 'scholarships'
  | 'important'
  | 'app_updates';

export interface Governorate {
  id: string;
  code: string;
  name_ar: string;
  name_en: string;
}

export interface University {
  id: string;
  governorate_code: string;
  name_ar: string;
  name_en: string;
  type: 'public' | 'private' | 'institute';
}

export interface OfferRecord {
  id: string;
  business_id: string;
  governorate_id: string | null;
  category: Exclude<OfferCategory, 'all'>;
  title_ar: string;
  title_en: string;
  description_ar: string;
  description_en: string;
  discount_percentage: number | null;
  discount_label_ar: string | null;
  discount_label_en: string | null;
  redemption_instructions_ar: string | null;
  redemption_instructions_en: string | null;
  discount_code: string | null;
  image_url: string | null;
  expires_at: string | null;
  is_featured: boolean;
  business?: {
    name_ar: string;
    name_en: string;
    address_ar: string | null;
    address_en: string | null;
    logo_url: string | null;
    latitude: number | null;
    longitude: number | null;
  };
}

export interface NewsRecord {
  id: string;
  category: Exclude<NewsCategory, 'all'>;
  title_ar: string;
  title_en: string;
  excerpt_ar: string | null;
  excerpt_en: string | null;
  content_ar: string;
  content_en: string;
  source_name: string | null;
  source_url: string | null;
  image_url: string | null;
  is_featured: boolean;
  published_at: string | null;
}

export interface NotificationRecord {
  id: string;
  title_ar: string;
  title_en: string;
  body_ar: string;
  body_en: string;
  category: string;
  action_tab: string | null;
  is_read: boolean;
  created_at: string;
}

export interface ComplaintRecord {
  id: string;
  reference_number: string;
  category: 'offer' | 'business' | 'technical' | 'account' | 'suggestion' | 'other';
  subject: string;
  details: string;
  full_name?: string | null;
  governorate_id?: string | null;
  contact_phone?: string | null;
  status: 'submitted' | 'in_review' | 'resolved' | 'closed';
  admin_response: string | null;
  created_at: string;
}

export interface SummarySection {
  heading: string;
  content: string;
  bullets: string[];
}

export interface GlossaryItem {
  term: string;
  definition: string;
}

export interface StudySummary {
  id: string;
  title: string;
  overview: string;
  keyPoints: string[];
  sections: SummarySection[];
  glossary: GlossaryItem[];
  studyTips: string[];
  language: Language;
  university?: string;
  faculty?: string;
  subject?: string;
  sourceType: 'text' | 'pdf' | 'image' | 'camera';
  createdAt: string;
}

export interface QuizQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface StudyQuiz {
  title: string;
  questions: QuizQuestion[];
  language: Language;
  difficulty: 'easy' | 'medium' | 'hard';
}

export interface StudentProfile {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  governorate_id: string | null;
  university_custom: string | null;
  specialization: string | null;
  avatar_url?: string | null;
  referral_code: string;
  points_balance: number;
  preferred_lang: Language;
  preferred_theme: ThemeMode;
  notifications_enabled: boolean;
  is_verified: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface PointsTransaction {
  id: string;
  tx_type: 'quiz_reward' | 'referral_bonus' | 'campaign_bonus' | 'redemption' | 'admin_adjustment';
  points: number;
  description_ar: string;
  description_en: string;
  created_at: string;
}
