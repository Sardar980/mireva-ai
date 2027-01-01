export type Language = 'en' | 'ur';
export type UserRole = 'user' | 'seller' | 'admin';
export type PersonCategory = 'women' | 'men' | 'children';

export type JobStatus =
  | 'uploading'
  | 'analyzing_fabric'
  | 'preparing_outfit'
  | 'generating'
  | 'validating'
  | 'completed'
  | 'failed'
  | 'needs_correction';

export type JobType =
  | 'virtual_tryon'
  | 'fabric_tailoring'
  | 'beauty_look'
  | 'photoshoot'
  | 'prompt_studio';

export type WardrobeSection =
  | 'stitched'
  | 'unstitched'
  | 'saved_outfits'
  | 'ai_looks'
  | 'favorites'
  | 'recently_tried'
  | 'purchased'
  | 'custom_designs'
  | 'seasonal';

export interface MirevaProfile {
  id: string;
  email: string;
  full_name: string;
  display_name: string;
  avatar_path: string | null;
  role: UserRole;
  language: Language;
  notifications_enabled: boolean;
  email_digest: boolean;
  ai_retention_days: 7 | 30 | 90 | 365;
  style_preferences: {
    undertone?: 'warm' | 'cool' | 'neutral' | 'olive';
    favoriteStyles?: string[];
    modestPreference?: boolean;
    budgetRange?: 'accessible' | 'luxury' | 'couture';
    climate?: 'warm' | 'temperate' | 'cold';
  };
  onboarding_completed: boolean;
  created_at: string;
  updated_at: string;
}

export interface BodyProfile {
  id?: string;
  user_id?: string;
  age: number | null;
  height_cm: number | null;
  weight_kg: number | null;
  shoulder_cm: number | null;
  chest_cm: number | null;
  waist_cm: number | null;
  hip_cm: number | null;
  sleeve_cm: number | null;
  shirt_length_cm: number | null;
  trouser_length_cm: number | null;
  inseam_cm: number | null;
  preferred_fit: 'slim' | 'tailored' | 'regular' | 'relaxed' | 'modest_loose';
  preferred_size: string;
  unit_system: 'metric' | 'imperial';
  notes: string;
}

export interface GarmentComponentSpec {
  slot: string;
  label: string;
  category: string;
  required: boolean;
  sourceUrl?: string;
  storagePath?: string;
  color?: string;
  print?: string;
  embroidery?: string;
  border?: string;
  isUnstitched?: boolean;
  fileSizeBytes?: number;
  dimensions?: { width: number; height: number };
  status: 'missing' | 'ready';
}

export interface GarmentManifest {
  outfitMode: 'single' | 'two_piece' | 'three_piece_complete' | 'unstitched_custom' | 'accessories';
  components: GarmentComponentSpec[];
  validationStatus: 'incomplete' | 'validated' | 'needs_correction';
  missingComponents: string[];
}

export interface TailoringConfig {
  audience: PersonCategory;
  shirtStyle: string;
  shirtLength: string;
  neckline: string;
  sleeveStyle: string;
  cuffs: string;
  hem: string;
  trouserStyle: string;
  dupattaStyle: string;
  waistcoatStyle?: string;
  embroideryPlacement: string;
  borderPlacement: string;
  colorCombination: string;
  fitPreference: string;
}

export interface TryOnJob {
  id: string;
  user_id: string;
  job_type: JobType;
  person_category: PersonCategory;
  status: JobStatus;
  source_photo_path: string | null;
  garment_manifest: GarmentManifest;
  tailoring_config: Partial<TailoringConfig>;
  styling_prompt: string;
  backdrop_preset: string | null;
  output_image_path: string | null;
  provider_used: string | null;
  validation_report: Record<string, unknown>;
  error_message: string | null;
  credits_charged: number;
  is_saved: boolean;
  created_at: string;
  updated_at: string;
}

export interface WardrobeItem {
  id: string;
  user_id: string;
  section: WardrobeSection;
  name: string;
  category: string;
  color: string;
  fabric: string;
  brand: string;
  size: string;
  purchase_price: number | null;
  currency: string;
  purchase_date: string | null;
  occasion: string;
  season: string;
  notes: string;
  image_path: string | null;
  external_image_url: string | null;
  is_favorite: boolean;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface CatalogueItem {
  id: string;
  slug: string;
  name: string;
  name_ur: string;
  brand: string;
  category: string;
  sub_category: string;
  gender: 'women' | 'men' | 'children' | 'unisex';
  season: string;
  occasion: string;
  price_pkr: number;
  colors: string[];
  sizes: string[];
  fabric: string;
  description: string;
  description_ur: string;
  image_url: string;
  gallery: string[];
  garment_components: string[];
  is_featured: boolean;
  is_published: boolean;
  seller_id?: string | null;
  created_at?: string;
}

export interface EditorialArticle {
  id: string;
  slug: string;
  title: string;
  title_ur: string;
  summary: string;
  summary_ur: string;
  content: string;
  category: string;
  source_name: string;
  source_url: string | null;
  image_url: string;
  is_featured: boolean;
  is_published: boolean;
  published_at: string;
  fetched_at: string;
}

export interface ContentFeed {
  id: string;
  name: string;
  feed_url: string;
  category: string;
  is_active: boolean;
  last_fetched_at: string | null;
  last_status: string;
  last_error: string | null;
}

export interface SubscriptionRecord {
  id: string;
  user_id: string;
  plan_tier: 'free' | 'premium' | 'professional';
  status: 'active' | 'cancelled' | 'past_due';
  credits_balance: number;
  monthly_credit_allowance: number;
  payment_provider: string | null;
  current_period_end: string | null;
  cancelled_at: string | null;
}

export interface SellerProfile {
  id: string;
  user_id: string;
  brand_name: string;
  business_type: string;
  city: string;
  phone: string;
  website: string;
  description: string;
  verification_status: 'pending' | 'approved' | 'rejected' | 'suspended';
  verified_at: string | null;
  created_at: string;
}

export interface CartItemRow {
  id: string;
  user_id: string;
  catalogue_item_id: string;
  selected_color: string;
  selected_size: string;
  quantity: number;
  item?: CatalogueItem;
}

export interface OrderRecord {
  id: string;
  user_id: string;
  order_number: string;
  status: string;
  payment_provider: string;
  payment_status: string;
  subtotal_pkr: number;
  shipping_pkr: number;
  total_pkr: number;
  shipping_address: Record<string, string>;
  items: Array<{
    itemId: string;
    name: string;
    price_pkr: number;
    quantity: number;
    color: string;
    size: string;
    image_url: string;
  }>;
  created_at: string;
}

export interface PhotoQualityReport {
  suitable: boolean;
  width: number;
  height: number;
  aspectRatio: number;
  avgBrightness: number;
  warnings: string[];
}
