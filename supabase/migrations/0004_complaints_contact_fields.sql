-- ============================================================================
-- TULLAB PRO | طلاب برو — Complaints Contact Fields Migration (0004)
-- ============================================================================
-- Safely adds optional contact snapshot columns to `public.complaints`:
--   - full_name      : complainant's full name at submission time
--   - governorate_id : FK to public.governorates(id) (nullable for old rows)
--   - contact_phone  : phone number to reach the complainant
--
-- Fully idempotent & non-destructive:
--   - Preserves ALL existing complaints, reference_number, status,
--     attachment_urls, admin_response, resolved_at, and timestamps.
--   - Preserves existing RLS policies on public.complaints without change.
-- ============================================================================

ALTER TABLE public.complaints
  ADD COLUMN IF NOT EXISTS full_name TEXT,
  ADD COLUMN IF NOT EXISTS governorate_id UUID REFERENCES public.governorates(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS contact_phone TEXT;

CREATE INDEX IF NOT EXISTS idx_complaints_governorate_id
  ON public.complaints(governorate_id);

-- Ensure RLS remains enabled (existing policies are preserved untouched)
ALTER TABLE public.complaints ENABLE ROW LEVEL SECURITY;
