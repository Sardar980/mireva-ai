import type { GarmentComponentSpec, GarmentManifest, JobType, PersonCategory } from '@/types/mireva';
import {
  isSupabaseConfigured,
  supabase,
  SUPABASE_PUBLISHABLE_KEY,
  SUPABASE_URL,
} from './supabase';

export interface AIGatewayHealth {
  configured: boolean;
  activeProvider: string;
  providers: {
    gemini: boolean;
    openai: boolean;
    fal: boolean;
    replicate: boolean;
  };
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
    const { data, error } = await supabase.functions.invoke('mireva-ai-gateway', {
      body: { action: 'health' },
    });
    if (!error && data && typeof data.configured === 'boolean') {
      return data as AIGatewayHealth;
    }
  } catch {
    // Fallback to Vercel /api/health
  }

  try {
    const res = await fetch('/api/health');
    if (res.ok) {
      const json = await res.json();
      return {
        configured: Boolean(json.aiConfigured),
        activeProvider: json.aiConfigured ? 'configured' : 'unconfigured',
        providers: json.providers || { gemini: false, openai: false, fal: false, replicate: false },
      };
    }
  } catch {
    // Offline
  }

  return {
    configured: false,
    activeProvider: 'unconfigured',
    providers: { gemini: false, openai: false, fal: false, replicate: false },
  };
}

export async function invokeMirevaAI(payload: {
  action: JobType | 'assistant_chat';
  personCategory?: PersonCategory;
  sourcePhotoPath?: string | null;
  garmentManifest?: GarmentManifest;
  tailoringConfig?: Record<string, unknown>;
  backdropPreset?: string | null;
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
