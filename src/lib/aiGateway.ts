import type { GarmentComponentSpec, GarmentManifest, JobType, PersonCategory } from '@/types/mireva';
import {
  isSupabaseConfigured,
  supabase,
  SUPABASE_PUBLISHABLE_KEY,
  SUPABASE_URL,
} from './supabase';

export interface AIGatewayHealth {
  configured: boolean;
  chatConfigured?: boolean;
  imageGenerationConfigured?: boolean;
  activeProvider: string;
  activeImageProvider?: string;
  activeImageModel?: string | null;
  maxVariations?: number;
  providers: {
    gemini: boolean;
    openai: boolean;
    fal: boolean;
    replicate: boolean;
  };
}

export interface GeneratedVariation {
  storagePath: string;
  signedUrl: string;
  mimeType: string;
  bytes: number;
}

export interface AIGatewayResponse {
  ok: boolean;
  status: number;
  configured?: boolean;
  code?: string;
  provider?: string;
  model?: string;
  reply?: string;
  outputImageUrl?: string;
  outputStoragePath?: string;
  variations?: GeneratedVariation[];
  referenceCount?: number;
  creditsCharged?: number;
  latencyMs?: number;
  creditsBalance?: number;
  error?: string;
  missingCredentials?: string[];
  setupInstructions?: string;
  validationReport?: Record<string, unknown>;
}

export function validateGarmentManifest(
  outfitMode: GarmentManifest['outfitMode'],
  components: GarmentComponentSpec[]
): GarmentManifest {
  const normalized: GarmentComponentSpec[] = components.map((c) => ({
    ...c,
    status: c.sourceUrl || c.storagePath ? 'ready' : 'missing',
  }));
  const required = normalized.filter((c) => c.required);
  const missingComponents = required
    .filter((c) => c.status === 'missing')
    .map((c) => c.label);

  const valid = required.length > 0 && missingComponents.length === 0;
  return {
    outfitMode,
    components: normalized,
    validationStatus: valid ? 'validated' : 'incomplete',
    missingComponents,
  };
}

export async function checkAIGatewayHealth(): Promise<AIGatewayHealth> {
  try {
    const { data: sessionData } = await supabase.auth.getSession();
    if (sessionData.session?.access_token) {
      const { data, error } = await supabase.functions.invoke('mireva-ai-gateway', {
        body: { action: 'health' },
      });
      if (!error && data && typeof data.configured === 'boolean') {
        return data as AIGatewayHealth;
      }
    }
  } catch {
    // Fallback to Vercel /api/health
  }

  try {
    const res = await fetch('/api/health');
    if (res.ok) {
      const json = await res.json();
      const configured = Boolean(json.aiConfigured);
      return {
        configured,
        chatConfigured: Boolean(json.providers?.gemini || json.providers?.openai),
        imageGenerationConfigured: configured,
        activeProvider: configured ? 'configured' : 'unconfigured',
        activeImageProvider: configured ? 'configured' : 'unconfigured',
        maxVariations: 2,
        providers: json.providers || { gemini: false, openai: false, fal: false, replicate: false },
      };
    }
  } catch {
    // Offline
  }

  return {
    configured: false,
    chatConfigured: false,
    imageGenerationConfigured: false,
    activeProvider: 'unconfigured',
    activeImageProvider: 'unconfigured',
    maxVariations: 2,
    providers: { gemini: false, openai: false, fal: false, replicate: false },
  };
}

export async function invokeMirevaAI(payload: {
  action: JobType | 'assistant_chat';
  jobId?: string;
  personCategory?: PersonCategory;
  sourcePhotoPath?: string | null;
  backdropStoragePath?: string | null;
  backdropImageUrl?: string | null;
  backdropPreset?: string | null;
  garmentManifest?: GarmentManifest;
  tailoringConfig?: Record<string, unknown>;
  fashionCategory?: string;
  occasion?: string;
  lightingStyle?: string;
  cameraComposition?: string;
  variations?: number;
  prompt?: string;
  language?: 'en' | 'ur' | 'roman_ur';
  conversationId?: string;
  messages?: Array<{ role: string; content: string }>;
  userContext?: Record<string, unknown>;
}): Promise<AIGatewayResponse> {
  // Client-side pre-validation of complete outfit manifest before hitting server
  if (
    (payload.action === 'virtual_tryon' || payload.action === 'fabric_tailoring') &&
    payload.garmentManifest
  ) {
    const checked = validateGarmentManifest(
      payload.garmentManifest.outfitMode,
      payload.garmentManifest.components
    );
    if (checked.validationStatus !== 'validated') {
      return {
        ok: false,
        status: 422,
        code: 'INCOMPLETE_OUTFIT_MANIFEST',
        error: `Complete outfit validation failed. Missing required components: ${checked.missingComponents.join(', ')}.`,
        validationReport: { missingComponents: checked.missingComponents },
      };
    }
  }

  const { data: sessionData } = await supabase.auth.getSession();
  const accessToken = sessionData.session?.access_token;
  if (!accessToken) {
    return {
      ok: false,
      status: 401,
      code: 'AUTH_REQUIRED',
      error: 'Please sign in to your MIRÉVA AI account to run AI generation.',
    };
  }

  if (!isSupabaseConfigured) {
    return {
      ok: false,
      status: 503,
      code: 'SUPABASE_NOT_CONFIGURED',
      error:
        'Supabase environment variables (VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY) are not configured.',
    };
  }

  try {
    const res = await fetch(`${SUPABASE_URL}/functions/v1/mireva-ai-gateway`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
        apikey: SUPABASE_PUBLISHABLE_KEY,
      },
      body: JSON.stringify(payload),
    });

    const json = await res.json().catch(() => ({}));
    return {
      ok: res.ok,
      status: res.status,
      ...json,
    };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      code: 'NETWORK_ERROR',
      error:
        err instanceof Error
          ? `Could not reach MIRÉVA AI Gateway: ${err.message}`
          : 'Network error while connecting to MIRÉVA AI Gateway.',
    };
  }
}
