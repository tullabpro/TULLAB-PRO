# TULLAB PRO — Fresh Supabase Project Setup

This application is designed for a **brand-new, dedicated Supabase project** exclusively for **TULLAB PRO | طلاب برو**.
Do **not** reuse any previous FAZAA or TULLAB PRO project credentials, database tables, or accounts.

## 1. Create a New Supabase Project
1. Sign in to [supabase.com](https://supabase.com/dashboard) and click **New Project**.
2. Name it `tullab-pro-prod` (or `tullab-pro-dev`), choose a nearby region (e.g., Frankfurt / Europe), and set a strong database password.

## 2. Run SQL Migrations
Open **SQL Editor** in your new Supabase project and execute in order:
1. `supabase/migrations/0001_initial_schema.sql` — Creates all tables, enums, triggers, helper functions (`is_admin()`), and Row Level Security policies.
2. `supabase/migrations/0002_seed_reference_data.sql` — Seeds all 14 Syrian governorates and real public universities (zero fictional businesses or offers).

## 3. Configure Environment Variables
Add these values from **Project Settings → API** to your deployment environment / AI Studio **Settings → Secrets**:

**Client-side (public, safe with RLS):**
```env
VITE_SUPABASE_URL="https://<your-new-project-ref>.supabase.co"
VITE_SUPABASE_ANON_KEY="<your-new-anon-public-key>"
```

**Server-side ONLY (never expose to frontend or prefix with `VITE_`):**
```env
SUPABASE_URL="https://<your-new-project-ref>.supabase.co"
SUPABASE_SERVICE_ROLE_KEY="<your-new-service-role-key>"
```

## 4. Configure Auth URLs
Under **Authentication → URL Configuration**:
- Set **Site URL** to your deployed TULLAB PRO URL.
- Add redirect URLs for password reset and email verification (`<your-app-url>/**`).

## 5. Connecting `TULLAB PRO ADMIN` (Future Separate Website)
The separate administration portal connects to this **exact same** new Supabase project:
1. Promote your administrator account in SQL Editor:
   ```sql
   UPDATE public.profiles SET role = 'super_admin' WHERE email = 'your-admin@domain.com';
   ```
2. Any business (`is_verified = true, is_active = true`) and offer (`status = 'approved'`) published from **TULLAB PRO ADMIN** will automatically appear in this student app.
3. Published news (`is_published = true`) and broadcast notifications (`is_broadcast = true`) appear automatically under the News tab and header notifications bell.
