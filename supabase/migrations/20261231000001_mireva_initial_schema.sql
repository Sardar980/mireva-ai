-- ============================================================================
-- MIRÉVA AI — Complete Production PostgreSQL Schema & RLS Policies
-- Created by Sardar Mobeen • Mobeen Digital Solutions
-- Completely isolated under the mireva_* namespace & mireva_private schema
-- ============================================================================

CREATE SCHEMA IF NOT EXISTS mireva_private;
REVOKE ALL ON SCHEMA mireva_private FROM PUBLIC;
GRANT USAGE ON SCHEMA mireva_private TO authenticated;

-- 1. User Profiles
CREATE TABLE IF NOT EXISTS public.mireva_profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  full_name text NOT NULL DEFAULT '',
  display_name text NOT NULL DEFAULT '',
  avatar_path text,
  role text NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'seller', 'admin')),
  language text NOT NULL DEFAULT 'en' CHECK (language IN ('en', 'ur')),
  notifications_enabled boolean NOT NULL DEFAULT true,
  email_digest boolean NOT NULL DEFAULT false,
  ai_retention_days integer NOT NULL DEFAULT 30 CHECK (ai_retention_days IN (7, 30, 90, 365)),
  style_preferences jsonb NOT NULL DEFAULT '{}'::jsonb,
  onboarding_completed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Helper function in unexposed schema for non-recursive admin RLS checks
CREATE OR REPLACE FUNCTION mireva_private.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.mireva_profiles p
    WHERE p.id = (SELECT auth.uid())
      AND p.role = 'admin'
  );
$$;

REVOKE ALL ON FUNCTION mireva_private.is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION mireva_private.is_admin() TO authenticated;

-- 2. Personal Body & Size Profile (Private)
CREATE TABLE IF NOT EXISTS public.mireva_body_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  age integer CHECK (age IS NULL OR (age >= 2 AND age <= 120)),
  height_cm numeric(6,2),
  weight_kg numeric(6,2),
  shoulder_cm numeric(6,2),
  chest_cm numeric(6,2),
  waist_cm numeric(6,2),
  hip_cm numeric(6,2),
  sleeve_cm numeric(6,2),
  shirt_length_cm numeric(6,2),
  trouser_length_cm numeric(6,2),
  inseam_cm numeric(6,2),
  preferred_fit text NOT NULL DEFAULT 'tailored' CHECK (preferred_fit IN ('slim', 'tailored', 'regular', 'relaxed', 'modest_loose')),
  preferred_size text NOT NULL DEFAULT 'M',
  unit_system text NOT NULL DEFAULT 'metric' CHECK (unit_system IN ('metric', 'imperial')),
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3. Digital Wardrobe
CREATE TABLE IF NOT EXISTS public.mireva_wardrobe_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  section text NOT NULL DEFAULT 'stitched' CHECK (
    section IN ('stitched', 'unstitched', 'saved_outfits', 'ai_looks', 'favorites', 'recently_tried', 'purchased', 'custom_designs', 'seasonal')
  ),
  name text NOT NULL,
  category text NOT NULL,
  color text NOT NULL DEFAULT '',
  fabric text NOT NULL DEFAULT '',
  brand text NOT NULL DEFAULT '',
  size text NOT NULL DEFAULT '',
  purchase_price numeric(12,2),
  currency text NOT NULL DEFAULT 'PKR',
  purchase_date date,
  occasion text NOT NULL DEFAULT '',
  season text NOT NULL DEFAULT 'All-Season',
  notes text NOT NULL DEFAULT '',
  image_path text,
  external_image_url text,
  is_favorite boolean NOT NULL DEFAULT false,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_mireva_wardrobe_user_section ON public.mireva_wardrobe_items(user_id, section, created_at DESC);

-- 4. AI Try-On, Tailoring, Beauty, Photoshoot & Prompt Jobs
CREATE TABLE IF NOT EXISTS public.mireva_tryon_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  job_type text NOT NULL CHECK (job_type IN ('virtual_tryon', 'fabric_tailoring', 'beauty_look', 'photoshoot', 'prompt_studio')),
  person_category text NOT NULL DEFAULT 'women' CHECK (person_category IN ('men', 'women', 'children')),
  status text NOT NULL DEFAULT 'uploading' CHECK (
    status IN ('uploading', 'analyzing_fabric', 'preparing_outfit', 'generating', 'validating', 'completed', 'failed', 'needs_correction')
  ),
  source_photo_path text,
  garment_manifest jsonb NOT NULL DEFAULT '{}'::jsonb,
  tailoring_config jsonb NOT NULL DEFAULT '{}'::jsonb,
  styling_prompt text NOT NULL DEFAULT '',
  backdrop_preset text,
  output_image_path text,
  provider_used text,
  validation_report jsonb NOT NULL DEFAULT '{}'::jsonb,
  error_message text,
  credits_charged integer NOT NULL DEFAULT 0,
  is_saved boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_mireva_tryon_jobs_user ON public.mireva_tryon_jobs(user_id, created_at DESC);

-- 5. Natural Language Prompts History
CREATE TABLE IF NOT EXISTS public.mireva_prompts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  prompt_text text NOT NULL,
  language text NOT NULL DEFAULT 'en' CHECK (language IN ('en', 'ur', 'roman_ur')),
  structured_spec jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_saved boolean NOT NULL DEFAULT false,
  last_job_id uuid REFERENCES public.mireva_tryon_jobs(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_mireva_prompts_user ON public.mireva_prompts(user_id, created_at DESC);

-- 6. AI Assistant Conversations & Messages
CREATE TABLE IF NOT EXISTS public.mireva_assistant_conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL DEFAULT 'New Fashion Consultation',
  language text NOT NULL DEFAULT 'en' CHECK (language IN ('en', 'ur')),
  consent_use_preferences boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_mireva_conv_user ON public.mireva_assistant_conversations(user_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS public.mireva_assistant_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.mireva_assistant_conversations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
  content text NOT NULL,
  provider text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_mireva_msg_conv ON public.mireva_assistant_messages(conversation_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_mireva_msg_user ON public.mireva_assistant_messages(user_id);

-- 7. Sellers & Marketplace Catalogue
CREATE TABLE IF NOT EXISTS public.mireva_sellers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  brand_name text NOT NULL,
  business_type text NOT NULL DEFAULT 'Boutique',
  city text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  website text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  verification_status text NOT NULL DEFAULT 'pending' CHECK (verification_status IN ('pending', 'approved', 'rejected', 'suspended')),
  verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.mireva_catalogue_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  name_ur text NOT NULL DEFAULT '',
  brand text NOT NULL,
  category text NOT NULL,
  sub_category text NOT NULL DEFAULT '',
  gender text NOT NULL DEFAULT 'women' CHECK (gender IN ('women', 'men', 'children', 'unisex')),
  season text NOT NULL DEFAULT 'All-Season',
  occasion text NOT NULL DEFAULT 'Formal',
  price_pkr numeric(12,2) NOT NULL DEFAULT 0,
  colors text[] NOT NULL DEFAULT '{}',
  sizes text[] NOT NULL DEFAULT '{}',
  fabric text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  description_ur text NOT NULL DEFAULT '',
  image_url text NOT NULL,
  gallery text[] NOT NULL DEFAULT '{}',
  garment_components text[] NOT NULL DEFAULT '{}',
  is_featured boolean NOT NULL DEFAULT false,
  is_published boolean NOT NULL DEFAULT true,
  seller_id uuid REFERENCES public.mireva_sellers(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_mireva_catalogue_cat ON public.mireva_catalogue_items(category, is_published);
CREATE INDEX IF NOT EXISTS idx_mireva_catalogue_seller ON public.mireva_catalogue_items(seller_id);

CREATE TABLE IF NOT EXISTS public.mireva_user_favorites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  catalogue_item_id uuid NOT NULL REFERENCES public.mireva_catalogue_items(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(user_id, catalogue_item_id)
);
CREATE INDEX IF NOT EXISTS idx_mireva_favorites_user ON public.mireva_user_favorites(user_id);

CREATE TABLE IF NOT EXISTS public.mireva_recently_viewed (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  catalogue_item_id uuid NOT NULL REFERENCES public.mireva_catalogue_items(id) ON DELETE CASCADE,
  viewed_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(user_id, catalogue_item_id)
);
CREATE INDEX IF NOT EXISTS idx_mireva_recent_user ON public.mireva_recently_viewed(user_id, viewed_at DESC);

-- 8. Cart, Orders, Reviews
CREATE TABLE IF NOT EXISTS public.mireva_cart_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  catalogue_item_id uuid NOT NULL REFERENCES public.mireva_catalogue_items(id) ON DELETE CASCADE,
  selected_color text NOT NULL DEFAULT 'Default',
  selected_size text NOT NULL DEFAULT 'M',
  quantity integer NOT NULL DEFAULT 1 CHECK (quantity > 0 AND quantity <= 20),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(user_id, catalogue_item_id, selected_color, selected_size)
);
CREATE INDEX IF NOT EXISTS idx_mireva_cart_user ON public.mireva_cart_items(user_id);

CREATE TABLE IF NOT EXISTS public.mireva_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  order_number text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'awaiting_gateway_config' CHECK (
    status IN ('pending_payment', 'awaiting_gateway_config', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled')
  ),
  payment_provider text NOT NULL DEFAULT 'unconfigured',
  payment_status text NOT NULL DEFAULT 'requires_gateway_setup' CHECK (
    payment_status IN ('unpaid', 'requires_gateway_setup', 'paid', 'refunded')
  ),
  subtotal_pkr numeric(12,2) NOT NULL DEFAULT 0,
  shipping_pkr numeric(12,2) NOT NULL DEFAULT 0,
  total_pkr numeric(12,2) NOT NULL DEFAULT 0,
  shipping_address jsonb NOT NULL DEFAULT '{}'::jsonb,
  items jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_mireva_orders_user ON public.mireva_orders(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.mireva_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  catalogue_item_id uuid NOT NULL REFERENCES public.mireva_catalogue_items(id) ON DELETE CASCADE,
  rating integer NOT NULL CHECK (rating >= 1 AND rating <= 5),
  comment text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_mireva_reviews_item ON public.mireva_reviews(catalogue_item_id);
CREATE INDEX IF NOT EXISTS idx_mireva_reviews_user ON public.mireva_reviews(user_id);

-- 9. Live Fashion Content & Editorial Archive
CREATE TABLE IF NOT EXISTS public.mireva_content_feeds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  feed_url text NOT NULL UNIQUE,
  category text NOT NULL DEFAULT 'Fashion News',
  is_active boolean NOT NULL DEFAULT true,
  last_fetched_at timestamptz,
  last_status text NOT NULL DEFAULT 'idle',
  last_error text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.mireva_editorial_articles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  title text NOT NULL,
  title_ur text NOT NULL DEFAULT '',
  summary text NOT NULL DEFAULT '',
  summary_ur text NOT NULL DEFAULT '',
  content text NOT NULL DEFAULT '',
  category text NOT NULL DEFAULT 'Style Guides',
  source_name text NOT NULL DEFAULT 'MIRÉVA Editorial Atelier',
  source_url text,
  image_url text NOT NULL DEFAULT '/assets/brand/mireva-hero-editorial.webp',
  is_featured boolean NOT NULL DEFAULT false,
  is_published boolean NOT NULL DEFAULT true,
  published_at timestamptz NOT NULL DEFAULT now(),
  fetched_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_mireva_articles_pub ON public.mireva_editorial_articles(is_published, published_at DESC);

CREATE TABLE IF NOT EXISTS public.mireva_saved_articles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  article_id uuid NOT NULL REFERENCES public.mireva_editorial_articles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(user_id, article_id)
);
CREATE INDEX IF NOT EXISTS idx_mireva_saved_articles_user ON public.mireva_saved_articles(user_id);

-- 10. Subscriptions, Credits, Usage Logs, Notifications, Settings & Audit Logs
CREATE TABLE IF NOT EXISTS public.mireva_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  plan_tier text NOT NULL DEFAULT 'free' CHECK (plan_tier IN ('free', 'premium', 'professional')),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'cancelled', 'past_due')),
  credits_balance integer NOT NULL DEFAULT 25 CHECK (credits_balance >= 0),
  monthly_credit_allowance integer NOT NULL DEFAULT 25,
  payment_provider text,
  current_period_end timestamptz,
  cancelled_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.mireva_ai_usage_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  feature text NOT NULL,
  provider text NOT NULL DEFAULT 'unconfigured',
  model text NOT NULL DEFAULT '',
  status text NOT NULL,
  credits_used integer NOT NULL DEFAULT 0,
  latency_ms integer,
  error_code text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_mireva_usage_user ON public.mireva_ai_usage_logs(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.mireva_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL,
  body text NOT NULL,
  kind text NOT NULL DEFAULT 'system',
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_mireva_notif_user ON public.mireva_notifications(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.mireva_app_settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.mireva_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id text NOT NULL DEFAULT '',
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_mireva_audit_created ON public.mireva_audit_logs(created_at DESC);

-- ============================================================================
-- ENABLE ROW LEVEL SECURITY ON ALL MIRÉVA TABLES
-- ============================================================================
ALTER TABLE public.mireva_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mireva_body_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mireva_wardrobe_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mireva_tryon_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mireva_prompts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mireva_assistant_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mireva_assistant_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mireva_sellers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mireva_catalogue_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mireva_user_favorites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mireva_recently_viewed ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mireva_cart_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mireva_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mireva_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mireva_content_feeds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mireva_editorial_articles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mireva_saved_articles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mireva_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mireva_ai_usage_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mireva_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mireva_app_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mireva_audit_logs ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- RLS POLICIES (Strictly using TO authenticated / TO anon, initPlan auth.uid())
-- ============================================================================

-- Profiles: users read/create/update own profile (cannot self-escalate role to admin); admins manage all
DROP POLICY IF EXISTS "mireva_profiles_select" ON public.mireva_profiles;
CREATE POLICY "mireva_profiles_select" ON public.mireva_profiles
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = id OR mireva_private.is_admin());

DROP POLICY IF EXISTS "mireva_profiles_insert" ON public.mireva_profiles;
CREATE POLICY "mireva_profiles_insert" ON public.mireva_profiles
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = id AND role = 'user');

DROP POLICY IF EXISTS "mireva_profiles_update" ON public.mireva_profiles;
CREATE POLICY "mireva_profiles_update" ON public.mireva_profiles
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = id OR mireva_private.is_admin())
  WITH CHECK (
    mireva_private.is_admin()
    OR (
      (SELECT auth.uid()) = id
      AND role = (SELECT p.role FROM public.mireva_profiles p WHERE p.id = (SELECT auth.uid()))
    )
  );

-- Body Profiles (Strictly private to owner; never exposed to others)
DROP POLICY IF EXISTS "mireva_body_select" ON public.mireva_body_profiles;
CREATE POLICY "mireva_body_select" ON public.mireva_body_profiles
  FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);
DROP POLICY IF EXISTS "mireva_body_insert" ON public.mireva_body_profiles;
CREATE POLICY "mireva_body_insert" ON public.mireva_body_profiles
  FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = user_id);
DROP POLICY IF EXISTS "mireva_body_update" ON public.mireva_body_profiles;
CREATE POLICY "mireva_body_update" ON public.mireva_body_profiles
  FOR UPDATE TO authenticated USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);
DROP POLICY IF EXISTS "mireva_body_delete" ON public.mireva_body_profiles;
CREATE POLICY "mireva_body_delete" ON public.mireva_body_profiles
  FOR DELETE TO authenticated USING ((SELECT auth.uid()) = user_id);

-- Wardrobe Items (Strictly private to owner)
DROP POLICY IF EXISTS "mireva_wardrobe_all" ON public.mireva_wardrobe_items;
CREATE POLICY "mireva_wardrobe_select" ON public.mireva_wardrobe_items
  FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);
CREATE POLICY "mireva_wardrobe_insert" ON public.mireva_wardrobe_items
  FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "mireva_wardrobe_update" ON public.mireva_wardrobe_items
  FOR UPDATE TO authenticated USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "mireva_wardrobe_delete" ON public.mireva_wardrobe_items
  FOR DELETE TO authenticated USING ((SELECT auth.uid()) = user_id);

-- Try-On Jobs (Owner only; admin can view aggregated monitoring metadata)
CREATE POLICY "mireva_tryon_select" ON public.mireva_tryon_jobs
  FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);
CREATE POLICY "mireva_tryon_insert" ON public.mireva_tryon_jobs
  FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "mireva_tryon_update" ON public.mireva_tryon_jobs
  FOR UPDATE TO authenticated USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "mireva_tryon_delete" ON public.mireva_tryon_jobs
  FOR DELETE TO authenticated USING ((SELECT auth.uid()) = user_id);

-- Prompts
CREATE POLICY "mireva_prompts_select" ON public.mireva_prompts
  FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);
CREATE POLICY "mireva_prompts_insert" ON public.mireva_prompts
  FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "mireva_prompts_update" ON public.mireva_prompts
  FOR UPDATE TO authenticated USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "mireva_prompts_delete" ON public.mireva_prompts
  FOR DELETE TO authenticated USING ((SELECT auth.uid()) = user_id);

-- Assistant Conversations & Messages
CREATE POLICY "mireva_conv_select" ON public.mireva_assistant_conversations
  FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);
CREATE POLICY "mireva_conv_insert" ON public.mireva_assistant_conversations
  FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "mireva_conv_update" ON public.mireva_assistant_conversations
  FOR UPDATE TO authenticated USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "mireva_conv_delete" ON public.mireva_assistant_conversations
  FOR DELETE TO authenticated USING ((SELECT auth.uid()) = user_id);

CREATE POLICY "mireva_msg_select" ON public.mireva_assistant_messages
  FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);
CREATE POLICY "mireva_msg_insert" ON public.mireva_assistant_messages
  FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "mireva_msg_delete" ON public.mireva_assistant_messages
  FOR DELETE TO authenticated USING ((SELECT auth.uid()) = user_id);

-- Sellers
CREATE POLICY "mireva_sellers_select" ON public.mireva_sellers
  FOR SELECT TO anon, authenticated
  USING (verification_status = 'approved' OR (SELECT auth.uid()) = user_id OR mireva_private.is_admin());
CREATE POLICY "mireva_sellers_insert" ON public.mireva_sellers
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id AND verification_status = 'pending');
CREATE POLICY "mireva_sellers_update" ON public.mireva_sellers
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id OR mireva_private.is_admin())
  WITH CHECK (
    mireva_private.is_admin()
    OR ((SELECT auth.uid()) = user_id AND verification_status = 'pending')
  );

-- Catalogue Items (Public read for published items; verified sellers & admins can manage)
CREATE POLICY "mireva_catalogue_select" ON public.mireva_catalogue_items
  FOR SELECT TO anon, authenticated
  USING (
    is_published = true
    OR mireva_private.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.mireva_sellers s
      WHERE s.id = seller_id AND s.user_id = (SELECT auth.uid())
    )
  );
CREATE POLICY "mireva_catalogue_insert" ON public.mireva_catalogue_items
  FOR INSERT TO authenticated
  WITH CHECK (
    mireva_private.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.mireva_sellers s
      WHERE s.id = seller_id AND s.user_id = (SELECT auth.uid()) AND s.verification_status = 'approved'
    )
  );
CREATE POLICY "mireva_catalogue_update" ON public.mireva_catalogue_items
  FOR UPDATE TO authenticated
  USING (
    mireva_private.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.mireva_sellers s
      WHERE s.id = seller_id AND s.user_id = (SELECT auth.uid()) AND s.verification_status = 'approved'
    )
  )
  WITH CHECK (
    mireva_private.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.mireva_sellers s
      WHERE s.id = seller_id AND s.user_id = (SELECT auth.uid()) AND s.verification_status = 'approved'
    )
  );
CREATE POLICY "mireva_catalogue_delete" ON public.mireva_catalogue_items
  FOR DELETE TO authenticated USING (mireva_private.is_admin());

-- Favorites & Recently Viewed
CREATE POLICY "mireva_fav_select" ON public.mireva_user_favorites
  FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);
CREATE POLICY "mireva_fav_insert" ON public.mireva_user_favorites
  FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "mireva_fav_delete" ON public.mireva_user_favorites
  FOR DELETE TO authenticated USING ((SELECT auth.uid()) = user_id);

CREATE POLICY "mireva_recent_select" ON public.mireva_recently_viewed
  FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);
CREATE POLICY "mireva_recent_insert" ON public.mireva_recently_viewed
  FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "mireva_recent_update" ON public.mireva_recently_viewed
  FOR UPDATE TO authenticated USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "mireva_recent_delete" ON public.mireva_recently_viewed
  FOR DELETE TO authenticated USING ((SELECT auth.uid()) = user_id);

-- Cart, Orders, Reviews
CREATE POLICY "mireva_cart_select" ON public.mireva_cart_items
  FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);
CREATE POLICY "mireva_cart_insert" ON public.mireva_cart_items
  FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "mireva_cart_update" ON public.mireva_cart_items
  FOR UPDATE TO authenticated USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "mireva_cart_delete" ON public.mireva_cart_items
  FOR DELETE TO authenticated USING ((SELECT auth.uid()) = user_id);

CREATE POLICY "mireva_orders_select" ON public.mireva_orders
  FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id OR mireva_private.is_admin());
CREATE POLICY "mireva_orders_insert" ON public.mireva_orders
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id AND payment_status IN ('unpaid', 'requires_gateway_setup'));
CREATE POLICY "mireva_orders_update" ON public.mireva_orders
  FOR UPDATE TO authenticated
  USING (mireva_private.is_admin() OR ((SELECT auth.uid()) = user_id AND status IN ('pending_payment', 'awaiting_gateway_config')))
  WITH CHECK (mireva_private.is_admin() OR ((SELECT auth.uid()) = user_id AND status = 'cancelled'));

CREATE POLICY "mireva_reviews_select" ON public.mireva_reviews
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "mireva_reviews_insert" ON public.mireva_reviews
  FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "mireva_reviews_delete" ON public.mireva_reviews
  FOR DELETE TO authenticated USING ((SELECT auth.uid()) = user_id OR mireva_private.is_admin());

-- Editorial Articles, Feeds, Saved Articles
CREATE POLICY "mireva_articles_select" ON public.mireva_editorial_articles
  FOR SELECT TO anon, authenticated USING (is_published = true OR mireva_private.is_admin());
CREATE POLICY "mireva_articles_admin_insert" ON public.mireva_editorial_articles
  FOR INSERT TO authenticated WITH CHECK (mireva_private.is_admin());
CREATE POLICY "mireva_articles_admin_update" ON public.mireva_editorial_articles
  FOR UPDATE TO authenticated USING (mireva_private.is_admin()) WITH CHECK (mireva_private.is_admin());
CREATE POLICY "mireva_articles_admin_delete" ON public.mireva_editorial_articles
  FOR DELETE TO authenticated USING (mireva_private.is_admin());

CREATE POLICY "mireva_feeds_select" ON public.mireva_content_feeds
  FOR SELECT TO anon, authenticated USING (is_active = true OR mireva_private.is_admin());
CREATE POLICY "mireva_feeds_admin_all" ON public.mireva_content_feeds
  FOR ALL TO authenticated USING (mireva_private.is_admin()) WITH CHECK (mireva_private.is_admin());

CREATE POLICY "mireva_saved_articles_select" ON public.mireva_saved_articles
  FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);
CREATE POLICY "mireva_saved_articles_insert" ON public.mireva_saved_articles
  FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "mireva_saved_articles_delete" ON public.mireva_saved_articles
  FOR DELETE TO authenticated USING ((SELECT auth.uid()) = user_id);

-- Subscriptions (Users read own, initialize free tier, or cancel; only admins/server upgrade tier or add credits)
CREATE POLICY "mireva_sub_select" ON public.mireva_subscriptions
  FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id OR mireva_private.is_admin());
CREATE POLICY "mireva_sub_insert" ON public.mireva_subscriptions
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id AND plan_tier = 'free' AND credits_balance <= 25);
CREATE POLICY "mireva_sub_update" ON public.mireva_subscriptions
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id OR mireva_private.is_admin())
  WITH CHECK (
    mireva_private.is_admin()
    OR ((SELECT auth.uid()) = user_id AND status = 'cancelled' AND plan_tier = 'free')
  );

-- AI Usage Logs
CREATE POLICY "mireva_usage_select" ON public.mireva_ai_usage_logs
  FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id OR mireva_private.is_admin());
CREATE POLICY "mireva_usage_insert" ON public.mireva_ai_usage_logs
  FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = user_id);

-- Notifications
CREATE POLICY "mireva_notif_select" ON public.mireva_notifications
  FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id OR mireva_private.is_admin());
CREATE POLICY "mireva_notif_insert" ON public.mireva_notifications
  FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = user_id OR mireva_private.is_admin());
CREATE POLICY "mireva_notif_update" ON public.mireva_notifications
  FOR UPDATE TO authenticated USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY "mireva_notif_delete" ON public.mireva_notifications
  FOR DELETE TO authenticated USING ((SELECT auth.uid()) = user_id);

-- App Settings & Audit Logs (Admin-only writes)
CREATE POLICY "mireva_settings_select" ON public.mireva_app_settings
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "mireva_settings_admin" ON public.mireva_app_settings
  FOR ALL TO authenticated USING (mireva_private.is_admin()) WITH CHECK (mireva_private.is_admin());

CREATE POLICY "mireva_audit_select" ON public.mireva_audit_logs
  FOR SELECT TO authenticated USING (mireva_private.is_admin());
CREATE POLICY "mireva_audit_insert" ON public.mireva_audit_logs
  FOR INSERT TO authenticated WITH CHECK (mireva_private.is_admin() OR (SELECT auth.uid()) = actor_id);

-- ============================================================================
-- PRIVATE STORAGE BUCKETS & STRICT PER-USER FOLDER POLICIES
-- ============================================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('mireva-user-photos', 'mireva-user-photos', false, 10485760, ARRAY['image/jpeg', 'image/png', 'image/webp']),
  ('mireva-garments', 'mireva-garments', false, 10485760, ARRAY['image/jpeg', 'image/png', 'image/webp']),
  ('mireva-generated-looks', 'mireva-generated-looks', false, 15728640, ARRAY['image/jpeg', 'image/png', 'image/webp']),
  ('mireva-avatars', 'mireva-avatars', false, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO NOTHING;

DO $$
DECLARE
  b text;
BEGIN
  FOREACH b IN ARRAY ARRAY['mireva-user-photos', 'mireva-garments', 'mireva-generated-looks', 'mireva-avatars']
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS "%s_select" ON storage.objects', b);
    EXECUTE format('DROP POLICY IF EXISTS "%s_insert" ON storage.objects', b);
    EXECUTE format('DROP POLICY IF EXISTS "%s_update" ON storage.objects', b);
    EXECUTE format('DROP POLICY IF EXISTS "%s_delete" ON storage.objects', b);

    EXECUTE format(
      'CREATE POLICY "%s_select" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = %L AND (storage.foldername(name))[1] = (SELECT auth.uid())::text)',
      b, b
    );
    EXECUTE format(
      'CREATE POLICY "%s_insert" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = %L AND (storage.foldername(name))[1] = (SELECT auth.uid())::text)',
      b, b
    );
    EXECUTE format(
      'CREATE POLICY "%s_update" ON storage.objects FOR UPDATE TO authenticated USING (bucket_id = %L AND (storage.foldername(name))[1] = (SELECT auth.uid())::text) WITH CHECK (bucket_id = %L AND (storage.foldername(name))[1] = (SELECT auth.uid())::text)',
      b, b, b
    );
    EXECUTE format(
      'CREATE POLICY "%s_delete" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = %L AND (storage.foldername(name))[1] = (SELECT auth.uid())::text)',
      b, b
    );
  END LOOP;
END $$;

-- Seed default app settings
INSERT INTO public.mireva_app_settings (key, value)
VALUES
  ('platform_info', '{"brand": "MIRÉVA AI", "tagline": "Your Personal Fashion Universe", "creator": "Sardar Mobeen", "studio": "Mobeen Digital Solutions", "version": "1.0.0"}'::jsonb),
  ('ai_config', '{"supported_providers": ["gemini", "openai", "fal", "replicate"], "identity_guardrail_enabled": true, "complete_outfit_validation_required": true}'::jsonb),
  ('payment_gateways', '{"jazzcash": "configurable", "easypaisa": "configurable", "payfast_pk": "configurable", "stripe": "configurable"}'::jsonb)
ON CONFLICT (key) DO NOTHING;
