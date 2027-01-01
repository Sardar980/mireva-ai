import { createClient } from '@supabase/supabase-js';
import type { PhotoQualityReport } from '@/types/mireva';

export const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL || '').trim();
export const SUPABASE_PUBLISHABLE_KEY = (
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  ''
).trim();

export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY);
export const isGoogleOAuthConfigured =
  import.meta.env.VITE_GOOGLE_OAUTH_ENABLED === 'true';

if (!isSupabaseConfigured && typeof console !== 'undefined') {
  console.error(
    '[MIRÉVA AI] Missing Supabase environment variables: set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.'
  );
}

export const supabase = createClient(
  SUPABASE_URL || 'https://unconfigured.invalid',
  SUPABASE_PUBLISHABLE_KEY || 'unconfigured-publishable-key',
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      storageKey: 'mireva-ai-auth-session',
    },
  }
);

export const ALLOWED_IMAGE_MIMES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB

export function validateImageFile(file: File, maxBytes = MAX_IMAGE_BYTES): string | null {
  if (!ALLOWED_IMAGE_MIMES.includes(file.type as (typeof ALLOWED_IMAGE_MIMES)[number])) {
    return 'Unsupported file format. Please upload a JPEG, PNG, or WebP photograph.';
  }
  if (file.size > maxBytes) {
    return `File exceeds the ${(maxBytes / (1024 * 1024)).toFixed(0)} MB security limit.`;
  }
  if (file.size < 1024) {
    return 'Image file appears corrupted or empty.';
  }
  return null;
}

export async function uploadPrivateImage(
  bucket: 'mireva-user-photos' | 'mireva-garments' | 'mireva-generated-looks' | 'mireva-avatars',
  userId: string,
  file: File,
  folder = 'uploads'
): Promise<{ path: string; signedUrl: string }> {
  const err = validateImageFile(file, bucket === 'mireva-avatars' ? 5 * 1024 * 1024 : MAX_IMAGE_BYTES);
  if (err) throw new Error(err);

  const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
  const safeName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const path = `${userId}/${folder}/${safeName}`;

  const { error: uploadError } = await supabase.storage
    .from(bucket)
    .upload(path, file, {
      contentType: file.type,
      cacheControl: '3600',
      upsert: false,
    });

  if (uploadError) {
    throw new Error(`Private upload failed: ${uploadError.message}`);
  }

  const signedUrl = await getPrivateSignedUrl(bucket, path);
  return { path, signedUrl };
}

export async function getPrivateSignedUrl(
  bucket: 'mireva-user-photos' | 'mireva-garments' | 'mireva-generated-looks' | 'mireva-avatars',
  path: string,
  expiresInSeconds = 3600
): Promise<string> {
  const { data, error } = await supabase.storage
    .from(bucket)
    .createSignedUrl(path, expiresInSeconds);
  if (error || !data?.signedUrl) {
    throw new Error(error?.message || 'Unable to generate secure signed URL');
  }
  return data.signedUrl;
}

/**
 * Honest client-side visual quality check (resolution, orientation, lighting)
 * to warn users before running AI Virtual Try-On.
 */
export function analyzePhotoQuality(file: File): Promise<PhotoQualityReport> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const width = img.naturalWidth;
      const height = img.naturalHeight;
      const aspectRatio = width / Math.max(height, 1);
      const warnings: string[] = [];

      if (width < 480 || height < 600) {
        warnings.push(
          'Low resolution detected (< 480x600px). Upload a sharp, well-lit photograph for better facial & garment preservation.'
        );
      }
      if (aspectRatio > 1.35) {
        warnings.push(
          'Wide landscape framing detected. Portrait or full/half-body vertical photos produce significantly more natural virtual try-on results.'
        );
      }

      let avgBrightness = 128;
      try {
        const canvas = document.createElement('canvas');
        canvas.width = 64;
        canvas.height = 64;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, 64, 64);
          const pixels = ctx.getImageData(0, 0, 64, 64).data;
          let sum = 0;
          for (let i = 0; i < pixels.length; i += 4) {
            sum += 0.299 * pixels[i] + 0.587 * pixels[i + 1] + 0.114 * pixels[i + 2];
          }
          avgBrightness = Math.round(sum / (pixels.length / 4));
          if (avgBrightness < 45) {
            warnings.push('Image appears very dark. Even daylight or soft indoor lighting helps preserve facial structure and skin appearance.');
          } else if (avgBrightness > 230) {
            warnings.push('Image appears overexposed. Avoid harsh direct glare behind or across the face.');
          }
        }
      } catch {
        // Canvas analysis unavailable in headless environments
      }

      URL.revokeObjectURL(url);
      resolve({
        suitable: warnings.length === 0,
        width,
        height,
        aspectRatio: Number(aspectRatio.toFixed(2)),
        avgBrightness,
        warnings,
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve({
        suitable: false,
        width: 0,
        height: 0,
        aspectRatio: 0,
        avgBrightness: 0,
        warnings: ['Could not decode image dimensions. Please choose a valid JPEG, PNG, or WebP photograph.'],
      });
    };
    img.src = url;
  });
}
