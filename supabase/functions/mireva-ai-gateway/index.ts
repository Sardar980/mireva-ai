import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
};

const APP_PUBLIC_ORIGIN = "https://mireva-ai.vercel.app";
const PROVIDER_TIMEOUT_MS = 52_000;

interface GarmentComponentSpec {
  slot: string;
  label: string;
  category?: string;
  required: boolean;
  sourceUrl?: string;
  storagePath?: string;
  color?: string;
  print?: string;
  embroidery?: string;
  border?: string;
  isUnstitched?: boolean;
}

interface GatewayPayload {
  action:
    | "health"
    | "virtual_tryon"
    | "fabric_tailoring"
    | "beauty_look"
    | "photoshoot"
    | "prompt_studio"
    | "assistant_chat";
  jobId?: string;
  personCategory?: "men" | "women" | "children";
  sourcePhotoPath?: string | null;
  backdropStoragePath?: string | null;
  backdropImageUrl?: string | null;
  backdropPreset?: string | null;
  garmentManifest?: {
    outfitMode?: string;
    components?: GarmentComponentSpec[];
  };
  tailoringConfig?: Record<string, unknown>;
  fashionCategory?: string;
  occasion?: string;
  lightingStyle?: string;
  cameraComposition?: string;
  variations?: number;
  prompt?: string;
  language?: "en" | "ur" | "roman_ur";
  conversationId?: string;
  messages?: Array<{ role: string; content: string }>;
  userContext?: Record<string, unknown>;
}

interface ReferenceImage {
  role: string;
  label: string;
  bytes: Uint8Array;
  mimeType: string;
  signedUrl?: string;
}

interface GeneratedImageAsset {
  bytes: Uint8Array;
  mimeType: string;
  provider: string;
  model: string;
}

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function getGeminiApiKey(): string {
  return (
    Deno.env.get("GEMINI_API_KEY")?.trim() ||
    Deno.env.get("GOOGLE_API_KEY")?.trim() ||
    Deno.env.get("GOOGLE_GENERATIVE_AI_API_KEY")?.trim() ||
    ""
  );
}

function getKeyDiagnostics() {
  return {
    GEMINI_API_KEY: Boolean(Deno.env.get("GEMINI_API_KEY")?.trim()),
    GOOGLE_API_KEY: Boolean(Deno.env.get("GOOGLE_API_KEY")?.trim()),
    GOOGLE_GENERATIVE_AI_API_KEY: Boolean(Deno.env.get("GOOGLE_GENERATIVE_AI_API_KEY")?.trim()),
    OPENAI_API_KEY: Boolean(Deno.env.get("OPENAI_API_KEY")?.trim()),
    FAL_KEY: Boolean(Deno.env.get("FAL_KEY")?.trim()),
    REPLICATE_API_TOKEN: Boolean(Deno.env.get("REPLICATE_API_TOKEN")?.trim()),
  };
}

function getConfiguredProviders() {
  return {
    gemini: Boolean(getGeminiApiKey()),
    openai: Boolean(Deno.env.get("OPENAI_API_KEY")?.trim()),
    fal: Boolean(Deno.env.get("FAL_KEY")?.trim()),
    replicate: Boolean(Deno.env.get("REPLICATE_API_TOKEN")?.trim()),
  };
}

const DEFAULT_GEMINI_IMAGE_MODELS = [
  "gemini-2.5-flash-image",
  "gemini-3.1-flash-image",
  "gemini-3.1-flash-lite-image",
  "gemini-nano-banana-2.1",
  "gemini-nano-banana-3",
];

function resolveProviders() {
  const providers = getConfiguredProviders();
  const keyDiagnostics = getKeyDiagnostics();
  const preferred = (Deno.env.get("MIREVA_AI_PROVIDER") || "").trim().toLowerCase();

  const pick = (order: Array<keyof typeof providers>) => {
    if (preferred && preferred in providers && providers[preferred as keyof typeof providers]) {
      return preferred;
    }
    for (const p of order) {
      if (providers[p]) return p;
    }
    return "unconfigured";
  };

  const activeChatProvider = pick(["gemini", "openai"]);
  const activeImageProvider = pick(["gemini", "openai", "fal", "replicate"]);
  const activeProvider = activeImageProvider !== "unconfigured" ? activeImageProvider : activeChatProvider;

  const configuredGeminiModel = (Deno.env.get("MIREVA_GEMINI_IMAGE_MODEL") || "").trim();
  const geminiImageModels = configuredGeminiModel
    ? [configuredGeminiModel, ...DEFAULT_GEMINI_IMAGE_MODELS.filter((m) => m !== configuredGeminiModel)]
    : DEFAULT_GEMINI_IMAGE_MODELS;
  const geminiImageModel = geminiImageModels[0];
  const geminiChatModel = (Deno.env.get("MIREVA_GEMINI_CHAT_MODEL") || "gemini-3.5-flash-lite").trim();
  const openaiImageModel = (Deno.env.get("MIREVA_OPENAI_IMAGE_MODEL") || "gpt-image-1").trim();

  const activeImageModel =
    activeImageProvider === "gemini"
      ? geminiImageModel
      : activeImageProvider === "openai"
        ? openaiImageModel
        : activeImageProvider === "fal"
          ? "fal-ai/flux-pro/kontext/max/multi"
          : activeImageProvider === "replicate"
            ? "cuuupid/idm-vton"
            : null;

  return {
    providers,
    keyDiagnostics,
    activeProvider,
    activeChatProvider,
    activeImageProvider,
    activeImageModel,
    geminiImageModel,
    geminiImageModels,
    geminiChatModel,
    openaiImageModel,
  };
}

function validateCompleteOutfitManifest(components: GarmentComponentSpec[] = []) {
  const required = components.filter((c) => c.required);
  const missing = required.filter((c) => !c.sourceUrl && !c.storagePath);
  return {
    valid: required.length > 0 && missing.length === 0,
    totalRequired: required.length,
    presentCount: required.length - missing.length,
    missingSlots: missing.map((m) => m.label || m.slot),
  };
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

function detectImageMime(bytes: Uint8Array, fallback = "image/png"): string {
  if (bytes.length >= 4) {
    if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
      return "image/png";
    }
    if (bytes[0] === 0xff && bytes[1] === 0xd8) {
      return "image/jpeg";
    }
    if (
      bytes.length >= 12 &&
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45
    ) {
      return "image/webp";
    }
  }
  return fallback;
}

function mimeToExt(mime: string): string {
  if (mime.includes("jpeg") || mime.includes("jpg")) return "jpg";
  if (mime.includes("webp")) return "webp";
  return "png";
}

function isOwnedStoragePath(userId: string, storagePath: string): boolean {
  const clean = storagePath.replace(/^\/+/, "");
  return clean.startsWith(`${userId}/`) && !clean.includes("..");
}

function resolveAllowlistedPublicAssetUrl(sourceUrl?: string | null): string | null {
  if (!sourceUrl) return null;
  if (sourceUrl.startsWith("/assets/")) {
    return `${APP_PUBLIC_ORIGIN}${sourceUrl}`;
  }
  try {
    const parsed = new URL(sourceUrl);
    if (parsed.origin === APP_PUBLIC_ORIGIN && parsed.pathname.startsWith("/assets/")) {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

async function fetchWithRetry(
  url: string,
  init: RequestInit,
  timeoutMs = PROVIDER_TIMEOUT_MS,
  maxRetries = 1
): Promise<Response> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, { ...init, signal: controller.signal });
      clearTimeout(timer);
      if (attempt < maxRetries && [502, 503, 504].includes(res.status)) {
        await new Promise((r) => setTimeout(r, 1400 * (attempt + 1)));
        continue;
      }
      return res;
    } catch (err) {
      clearTimeout(timer);
      lastErr = err;
      if (attempt < maxRetries) {
        await new Promise((r) => setTimeout(r, 1200 * (attempt + 1)));
        continue;
      }
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error("Upstream provider request timed out");
}

async function downloadPrivateReference(
  adminClient: ReturnType<typeof createClient>,
  bucket: string,
  storagePath: string,
  userId: string,
  role: string,
  label: string,
  includeSignedUrl = false
): Promise<ReferenceImage> {
  if (!isOwnedStoragePath(userId, storagePath)) {
    throw new Error(`Access denied for reference path in ${bucket}`);
  }
  const { data, error } = await adminClient.storage.from(bucket).download(storagePath);
  if (error || !data) {
    throw new Error(`Could not load ${label} from private storage: ${error?.message || "missing object"}`);
  }
  const bytes = new Uint8Array(await data.arrayBuffer());
  if (bytes.byteLength < 512) {
    throw new Error(`Reference image "${label}" appears empty or corrupted.`);
  }
  const mimeType = detectImageMime(bytes, data.type || "image/jpeg");
  let signedUrl: string | undefined;
  if (includeSignedUrl) {
    const { data: signed } = await adminClient.storage.from(bucket).createSignedUrl(storagePath, 600);
    signedUrl = signed?.signedUrl;
  }
  return { role, label, bytes, mimeType, signedUrl };
}

async function downloadAllowlistedPublicReference(
  sourceUrl: string,
  role: string,
  label: string
): Promise<ReferenceImage | null> {
  const safeUrl = resolveAllowlistedPublicAssetUrl(sourceUrl);
  if (!safeUrl) return null;
  const res = await fetchWithRetry(safeUrl, { method: "GET" }, 12_000, 1);
  if (!res.ok) return null;
  const bytes = new Uint8Array(await res.arrayBuffer());
  if (bytes.byteLength < 512) return null;
  const mimeType = detectImageMime(bytes, res.headers.get("content-type") || "image/webp");
  return { role, label, bytes, mimeType, signedUrl: safeUrl };
}

function buildMasterCoutureInstruction(
  payload: GatewayPayload,
  refs: ReferenceImage[]
): string {
  const isUnstitched =
    payload.action === "fabric_tailoring" ||
    payload.garmentManifest?.outfitMode === "unstitched_custom" ||
    Boolean(payload.garmentManifest?.components?.some((c) => c.isUnstitched));

  const lines: string[] = [
    "You are MIRÉVA AI Haute Couture Photorealistic Fashion Renderer.",
    "STRICT IDENTITY & PHOTOGRAPH PRESERVATION:",
    "- Preserve the exact facial identity, facial structure, eyes, nose, lips, skin tone, hair, expression, body proportions, and natural pose of the subject photograph.",
    "- NEVER replace the person's face with a different face or alter their recognizable identity.",
    "- Render photorealistic couture photography with natural fabric physics, realistic seams, shadows, and crisp editorial detail. Zero watermarks, text overlays, or distorted anatomy.",
  ];

  if (payload.personCategory) {
    lines.push(`Subject category: ${payload.personCategory}.`);
  }

  if (isUnstitched) {
    lines.push(
      "UNSTITCHED FABRIC TO FINISHED TAILORED OUTFIT MODE:",
      "- The provided garment reference images show RAW, UNSTITCHED FABRIC pieces (shirt/kameez fabric, trouser/shalwar fabric, dupatta/shawl, waistcoat fabric, borders, lace, or neckline motifs).",
      "- Transform these raw unstitched fabrics into a realistic, expertly tailored, fully stitched complete outfit.",
      "- STRICT FABRIC FIDELITY: Preserve exact original fabric colors, embroidery motifs, print patterns, woven borders, lace edging, texture, and material sheen. Do NOT substitute unrelated invented fabric prints."
    );
  } else if (payload.action === "virtual_tryon") {
    lines.push(
      "COMPLETE OUTFIT VIRTUAL TRY-ON MODE:",
      "- Dress the subject in ALL provided garment components as one cohesive complete outfit.",
      "- Preserve exact colors, embroidery, borders, fabric drape, and silhouette from every uploaded garment reference."
    );
  } else if (payload.action === "photoshoot") {
    lines.push(
      "LUXURY EDITORIAL PHOTOSHOOT BACKGROUND TRANSFORMATION:",
      "- Keep the subject's face, identity, hair, body pose, and existing outfit completely unchanged while integrating them seamlessly into the requested luxury environment with matching natural lighting and shadows."
    );
  }

  const refSummary = refs.map((r, idx) => `Image #${idx + 1} [${r.role}]: ${r.label}`);
  if (refSummary.length > 0) {
    lines.push("ATTACHED REFERENCE IMAGES:", ...refSummary);
  }

  if (payload.garmentManifest?.components?.length) {
    const compDetails = payload.garmentManifest.components
      .filter((c) => c.sourceUrl || c.storagePath)
      .map((c) => {
        const meta = [c.category, c.color, c.print, c.embroidery, c.border].filter(Boolean).join(", ");
        return `- ${c.label}${meta ? ` (${meta})` : ""}`;
      });
    if (compDetails.length > 0) {
      lines.push("GARMENT MANIFEST COMPONENTS:", ...compDetails);
    }
  }

  if (payload.tailoringConfig && Object.keys(payload.tailoringConfig).length > 0) {
    const tailEntries = Object.entries(payload.tailoringConfig)
      .filter(([, v]) => v !== null && v !== undefined && String(v).trim() !== "")
      .map(([k, v]) => `${k}: ${String(v)}`);
    if (tailEntries.length > 0) {
      lines.push("TAILORING SPECIFICATIONS:", tailEntries.join(" | "));
    }
  }

  if (payload.fashionCategory || payload.occasion) {
    lines.push(
      `Fashion Category & Occasion: ${[payload.fashionCategory, payload.occasion].filter(Boolean).join(" — ")}.`
    );
  }

  if (payload.backdropPreset || payload.lightingStyle || payload.cameraComposition) {
    lines.push(
      `Scene, Lighting & Camera: ${[
        payload.backdropPreset ? `Backdrop: ${payload.backdropPreset}` : "",
        payload.lightingStyle ? `Lighting: ${payload.lightingStyle}` : "",
        payload.cameraComposition ? `Framing: ${payload.cameraComposition}` : "",
      ]
        .filter(Boolean)
        .join(" | ")}.`
    );
  }

  if (payload.prompt && payload.prompt.trim()) {
    lines.push(`USER STYLING DIRECTION: ${payload.prompt.trim()}`);
  }

  return lines.join("\n");
}

async function generateWithGemini(
  prompt: string,
  refs: ReferenceImage[],
  models: string[],
  variations: number
): Promise<GeneratedImageAsset[]> {
  const apiKey = getGeminiApiKey();
  const outputs: GeneratedImageAsset[] = [];
  const count = Math.min(Math.max(variations, 1), 2);
  const candidateModels = models.length > 0 ? models : DEFAULT_GEMINI_IMAGE_MODELS;

  for (let v = 0; v < count; v++) {
    const variationHint =
      count > 1
        ? `\nVariation ${v + 1} of ${count}: preserve identical subject face and exact fabric/garment design with subtle editorial lighting nuance.`
        : "";

    const parts: Array<Record<string, unknown>> = [
      {
        text: `GENERATE A NEW PHOTOREALISTIC EDITED FASHION IMAGE (do NOT return the unedited source photo).\n${prompt}${variationHint}`,
      },
    ];
    for (const ref of refs) {
      parts.push({ text: `Reference (${ref.role} — ${ref.label}):` });
      parts.push({
        inlineData: {
          mimeType: ref.mimeType,
          data: bytesToBase64(ref.bytes),
        },
      });
    }

    let foundImg: GeneratedImageAsset | null = null;
    const errors: string[] = [];
    let quotaHitCount = 0;

    for (const model of candidateModels) {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

      const callModel = async (includeImageConfig: boolean) => {
        const generationConfig: Record<string, unknown> = {
          responseModalities: ["IMAGE", "TEXT"],
        };
        if (includeImageConfig) {
          generationConfig.imageConfig = { aspectRatio: "3:4" };
        }
        return fetchWithRetry(endpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": apiKey,
          },
          body: JSON.stringify({
            contents: [{ role: "user", parts }],
            generationConfig,
          }),
        });
      };

      let res = await callModel(true);
      if (res.status === 400) {
        const errBody = await res.text().catch(() => "");
        if (errBody.toLowerCase().includes("imageconfig") || errBody.toLowerCase().includes("aspectratio")) {
          res = await callModel(false);
        } else {
          errors.push(`${model} HTTP 400: ${errBody.slice(0, 180)}`);
          continue;
        }
      }

      if (!res.ok) {
        const errText = await res.text().catch(() => "");
        const compactMsg = errText.replace(/\s+/g, " ").slice(0, 220);
        const summary = `${model} HTTP ${res.status}: ${compactMsg}`;
        if (res.status === 401 || res.status === 403) {
          throw new Error(`PROVIDER_AUTH_FAILED: Gemini API key rejected (${summary})`);
        }
        if (res.status === 429) {
          quotaHitCount++;
        }
        errors.push(summary);
        continue;
      }

      const data = await res.json();
      const candidateParts = data?.candidates?.[0]?.content?.parts || [];
      for (const part of candidateParts) {
        const inline = part?.inlineData || part?.inline_data;
        if (inline?.data) {
          const bytes = base64ToBytes(inline.data);
          const mimeType = detectImageMime(bytes, inline.mimeType || inline.mime_type || "image/png");
          foundImg = { bytes, mimeType, provider: "gemini", model };
          break;
        }
      }

      if (foundImg) break;

      const blockReason =
        data?.candidates?.[0]?.finishReason || data?.promptFeedback?.blockReason || "no_image_returned";
      errors.push(`${model} returned no image (${blockReason})`);
      if (blockReason === "IMAGE_SAFETY" || blockReason === "SAFETY") {
        throw new Error(`Gemini safety filter blocked image generation (${blockReason}).`);
      }
    }

    if (!foundImg) {
      if (quotaHitCount > 0) {
        const modelSummary = errors
          .map((e) => e.split(":")[0]?.trim() || e.slice(0, 60))
          .join(", ");
        throw new Error(
          `PROVIDER_QUOTA_EXCEEDED: Google AI Studio returned HTTP 429 (quota exceeded / limit 0 on free tier) across all Gemini image-generation models [${modelSummary}]. Enable Pay-as-you-go billing on your Google AI Studio project or add OPENAI_API_KEY / FAL_KEY.`
        );
      }
      throw new Error(`Gemini Image API failed across models [${candidateModels.join(", ")}]: ${errors.join(" | ")}`);
    }
    outputs.push(foundImg);
  }

  return outputs;
}

async function generateWithOpenAI(
  prompt: string,
  refs: ReferenceImage[],
  model: string,
  variations: number
): Promise<GeneratedImageAsset[]> {
  const apiKey = Deno.env.get("OPENAI_API_KEY")!;
  const count = Math.min(Math.max(variations, 1), 2);

  let res: Response;
  if (refs.length > 0) {
    const form = new FormData();
    form.append("model", model);
    form.append("prompt", prompt.slice(0, 32000));
    form.append("size", "1024x1536");
    form.append("quality", "high");
    form.append("n", String(count));
    for (let i = 0; i < refs.length; i++) {
      const ref = refs[i];
      const ext = mimeToExt(ref.mimeType);
      const blob = new Blob([ref.bytes], { type: ref.mimeType });
      form.append("image[]", blob, `ref-${i + 1}-${ref.role}.${ext}`);
    }
    res = await fetchWithRetry("https://api.openai.com/v1/images/edits", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}` },
      body: form,
    });
  } else {
    res = await fetchWithRetry("https://api.openai.com/v1/images/generations", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        prompt: prompt.slice(0, 32000),
        size: "1024x1536",
        quality: "high",
        n: count,
      }),
    });
  }

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`OpenAI Image API returned HTTP ${res.status}: ${errText.slice(0, 260)}`);
  }

  const data = await res.json();
  const items = Array.isArray(data?.data) ? data.data : [];
  const outputs: GeneratedImageAsset[] = [];

  for (const item of items) {
    if (item?.b64_json) {
      const bytes = base64ToBytes(item.b64_json);
      outputs.push({
        bytes,
        mimeType: detectImageMime(bytes, "image/png"),
        provider: "openai",
        model,
      });
    } else if (item?.url) {
      const imgRes = await fetchWithRetry(item.url, { method: "GET" }, 20_000, 1);
      if (imgRes.ok) {
        const bytes = new Uint8Array(await imgRes.arrayBuffer());
        outputs.push({
          bytes,
          mimeType: detectImageMime(bytes, "image/png"),
          provider: "openai",
          model,
        });
      }
    }
  }

  if (outputs.length === 0) {
    throw new Error("OpenAI Image API returned an empty image list.");
  }
  return outputs;
}

async function generateWithFal(
  prompt: string,
  refs: ReferenceImage[],
  variations: number
): Promise<GeneratedImageAsset[]> {
  const falKey = Deno.env.get("FAL_KEY")!;
  const signedUrls = refs.map((r) => r.signedUrl).filter((u): u is string => Boolean(u));
  if (signedUrls.length === 0) {
    throw new Error("fal.ai requires at least one accessible reference image URL.");
  }

  const endpoint = "https://fal.run/fal-ai/flux-pro/kontext/max/multi";
  const res = await fetchWithRetry(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Key ${falKey}`,
    },
    body: JSON.stringify({
      prompt: prompt.slice(0, 4000),
      image_urls: signedUrls.slice(0, 6),
      num_images: Math.min(Math.max(variations, 1), 2),
      aspect_ratio: "3:4",
      output_format: "png",
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`fal.ai API returned HTTP ${res.status}: ${errText.slice(0, 260)}`);
  }

  const data = await res.json();
  const images = Array.isArray(data?.images) ? data.images : data?.image ? [data.image] : [];
  const outputs: GeneratedImageAsset[] = [];

  for (const img of images) {
    const url = typeof img === "string" ? img : img?.url;
    if (!url) continue;
    const dl = await fetchWithRetry(url, { method: "GET" }, 20_000, 1);
    if (dl.ok) {
      const bytes = new Uint8Array(await dl.arrayBuffer());
      outputs.push({
        bytes,
        mimeType: detectImageMime(bytes, "image/png"),
        provider: "fal",
        model: "fal-ai/flux-pro/kontext/max/multi",
      });
    }
  }

  if (outputs.length === 0) {
    throw new Error("fal.ai returned no downloadable image output.");
  }
  return outputs;
}

async function generateWithReplicate(
  prompt: string,
  refs: ReferenceImage[]
): Promise<GeneratedImageAsset[]> {
  const token = Deno.env.get("REPLICATE_API_TOKEN")!;
  const humanRef = refs.find((r) => r.role === "subject_person" && r.signedUrl);
  const garmentRef = refs.find((r) => r.role !== "subject_person" && r.signedUrl);
  if (!humanRef?.signedUrl || !garmentRef?.signedUrl) {
    throw new Error("Replicate IDM-VTON requires both a personal photograph and a garment reference image.");
  }

  const res = await fetchWithRetry("https://api.replicate.com/v1/models/cuuupid/idm-vton/predictions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      Prefer: "wait=50",
    },
    body: JSON.stringify({
      input: {
        human_img: humanRef.signedUrl,
        garm_img: garmentRef.signedUrl,
        garment_des: prompt.slice(0, 600),
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Replicate API returned HTTP ${res.status}: ${errText.slice(0, 260)}`);
  }

  const pred = await res.json();
  const outUrl = Array.isArray(pred?.output) ? pred.output[0] : pred?.output;
  if (typeof outUrl !== "string") {
    throw new Error(`Replicate prediction did not complete with an output URL (status: ${pred?.status || "unknown"}).`);
  }

  const dl = await fetchWithRetry(outUrl, { method: "GET" }, 20_000, 1);
  if (!dl.ok) {
    throw new Error(`Failed to download Replicate output image (HTTP ${dl.status}).`);
  }
  const bytes = new Uint8Array(await dl.arrayBuffer());
  return [
    {
      bytes,
      mimeType: detectImageMime(bytes, "image/png"),
      provider: "replicate",
      model: "cuuupid/idm-vton",
    },
  ];
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  const envState = resolveProviders();

  if (req.method === "GET") {
    return jsonResponse({
      service: "MIRÉVA AI Gateway",
      configured: envState.activeProvider !== "unconfigured",
      chatConfigured: envState.activeChatProvider !== "unconfigured",
      imageGenerationConfigured: envState.activeImageProvider !== "unconfigured",
      activeProvider: envState.activeProvider,
      activeImageProvider: envState.activeImageProvider,
      activeImageModel: envState.activeImageModel,
      providers: envState.providers,
      keyDiagnostics: envState.keyDiagnostics,
      maxVariations: envState.activeImageProvider === "replicate" ? 1 : 2,
    });
  }

  const startMs = Date.now();
  let adminClientRef: ReturnType<typeof createClient> | null = null;
  let authUserId: string | null = null;
  let parsedPayload: GatewayPayload | null = null;

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return jsonResponse({ code: "AUTH_REQUIRED", error: "Authentication required" }, 401);
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const {
      data: { user },
      error: authError,
    } = await userClient.auth.getUser();
    if (authError || !user) {
      return jsonResponse({ code: "UNAUTHORIZED", error: "Unauthorized session. Please sign in again." }, 401);
    }
    authUserId = user.id;

    const payload = (await req.json()) as GatewayPayload;
    parsedPayload = payload;

    if (payload.action === "health") {
      return jsonResponse({
        service: "MIRÉVA AI Gateway",
        configured: envState.activeProvider !== "unconfigured",
        chatConfigured: envState.activeChatProvider !== "unconfigured",
        imageGenerationConfigured: envState.activeImageProvider !== "unconfigured",
        activeProvider: envState.activeProvider,
        activeImageProvider: envState.activeImageProvider,
        activeImageModel: envState.activeImageModel,
        providers: envState.providers,
        keyDiagnostics: envState.keyDiagnostics,
        maxVariations: envState.activeImageProvider === "replicate" ? 1 : 2,
      });
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey);
    adminClientRef = adminClient;

    // Rate limit check: max 30 AI requests per user per hour
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    const { count: recentCount } = await adminClient
      .from("mireva_ai_usage_logs")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .gte("created_at", oneHourAgo);

    if ((recentCount ?? 0) >= 30) {
      return jsonResponse(
        {
          code: "RATE_LIMIT_EXCEEDED",
          error: "Hourly AI generation rate limit reached (30 requests/hour). Please try again shortly.",
        },
        429
      );
    }

    // Complete Outfit Manifest Validation for try-on & fabric tailoring
    if (payload.action === "virtual_tryon" || payload.action === "fabric_tailoring") {
      const check = validateCompleteOutfitManifest(payload.garmentManifest?.components || []);
      if (!check.valid) {
        return jsonResponse(
          {
            code: "INCOMPLETE_OUTFIT_MANIFEST",
            status: "needs_correction",
            error: `Complete outfit validation failed. Missing required garment components: ${check.missingSlots.join(", ") || "at least one garment"}.`,
            validationReport: check,
          },
          422
        );
      }
    }

    // Live Assistant Chat via Gemini or OpenAI when configured
    if (payload.action === "assistant_chat") {
      if (envState.activeChatProvider === "unconfigured") {
        await adminClient.from("mireva_ai_usage_logs").insert({
          user_id: user.id,
          feature: "assistant_chat",
          provider: "unconfigured",
          status: "blocked_missing_credentials",
          credits_used: 0,
          latency_ms: Date.now() - startMs,
          error_code: "AI_PROVIDER_NOT_CONFIGURED",
        });

        return jsonResponse(
          {
            code: "AI_PROVIDER_NOT_CONFIGURED",
            configured: false,
            error:
              "Live AI styling chat requires GEMINI_API_KEY or OPENAI_API_KEY in Supabase Edge Function Secrets (project rkqufoovcwnjgltrmooo). MIRÉVA AI never fabricates simulated replies.",
            missingCredentials: ["GEMINI_API_KEY", "OPENAI_API_KEY"],
            setupInstructions:
              "Open Supabase Dashboard → Edge Functions → Secrets and add GEMINI_API_KEY (recommended: powers both chat and image Try-On) or OPENAI_API_KEY.",
          },
          503
        );
      }

      const systemPrompt = `You are MIRÉVA AI Assistant, a luxury fashion stylist & Pakistani tailoring advisor created by Sardar Mobeen (Mobeen Digital Solutions). Respond naturally in ${payload.language === "ur" ? "Urdu (Nastaleeq script)" : "English"}. Never provide medical diagnoses. Give practical, refined fashion, fabric, stitching, and size advice. Context: ${JSON.stringify(payload.userContext || {})}`;

      let replyText = "";
      let modelUsed = "";

      if (envState.activeChatProvider === "gemini") {
        modelUsed = envState.geminiChatModel;
        const geminiRes = await fetchWithRetry(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelUsed)}:generateContent`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-goog-api-key": getGeminiApiKey(),
            },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: systemPrompt }] },
              contents: (payload.messages || []).map((m) => ({
                role: m.role === "assistant" ? "model" : "user",
                parts: [{ text: m.content }],
              })),
            }),
          },
          30_000,
          1
        );
        if (!geminiRes.ok) {
          const errText = await geminiRes.text().catch(() => "");
          throw new Error(`Gemini Chat API (${modelUsed}) returned HTTP ${geminiRes.status}: ${errText.slice(0, 200)}`);
        }
        const data = await geminiRes.json();
        replyText = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
      } else {
        modelUsed = "gpt-4o-mini";
        const oaRes = await fetchWithRetry(
          "https://api.openai.com/v1/chat/completions",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${Deno.env.get("OPENAI_API_KEY")}`,
            },
            body: JSON.stringify({
              model: modelUsed,
              messages: [{ role: "system", content: systemPrompt }, ...(payload.messages || [])],
            }),
          },
          30_000,
          1
        );
        if (!oaRes.ok) {
          const errText = await oaRes.text().catch(() => "");
          throw new Error(`OpenAI Chat API returned HTTP ${oaRes.status}: ${errText.slice(0, 200)}`);
        }
        const data = await oaRes.json();
        replyText = data?.choices?.[0]?.message?.content || "";
      }

      await adminClient.from("mireva_ai_usage_logs").insert({
        user_id: user.id,
        feature: "assistant_chat",
        provider: envState.activeChatProvider,
        model: modelUsed,
        status: "completed",
        credits_used: 1,
        latency_ms: Date.now() - startMs,
      });

      return jsonResponse({
        configured: true,
        provider: envState.activeChatProvider,
        model: modelUsed,
        reply: replyText,
      });
    }

    // =========================================================================
    // REAL SERVER-SIDE AI IMAGE GENERATION & MULTI-REFERENCE EDITING PIPELINE
    // Supports: virtual_tryon, fabric_tailoring, photoshoot, beauty_look, prompt_studio
    // =========================================================================
    if (envState.activeImageProvider === "unconfigured") {
      await adminClient.from("mireva_ai_usage_logs").insert({
        user_id: user.id,
        feature: payload.action,
        provider: "unconfigured",
        status: "blocked_missing_credentials",
        credits_used: 0,
        latency_ms: Date.now() - startMs,
        error_code: "AI_PROVIDER_NOT_CONFIGURED",
      });

      return jsonResponse(
        {
          code: "AI_PROVIDER_NOT_CONFIGURED",
          configured: false,
          error:
            "Live AI image generation requires server-side provider credentials in Supabase Edge Function Secrets (project rkqufoovcwnjgltrmooo). MIRÉVA AI never fabricates generated photographs or simulated AI replies.",
          missingCredentials: ["GEMINI_API_KEY", "OPENAI_API_KEY", "FAL_KEY", "REPLICATE_API_TOKEN"],
          setupInstructions:
            "In Supabase Dashboard → Edge Functions → Secrets, add GEMINI_API_KEY (recommended for multi-reference Try-On & Unstitched Fabric transformation), OPENAI_API_KEY (gpt-image-1), FAL_KEY (Flux Kontext Multi), or REPLICATE_API_TOKEN (IDM-VTON).",
        },
        503
      );
    }

    // Verify user has sufficient AI credits before incurring provider charges
    const requestedVariations = Math.min(Math.max(Number(payload.variations || 1), 1), envState.activeImageProvider === "replicate" ? 1 : 2);
    const creditsRequired = requestedVariations;
    const { data: subRow } = await adminClient
      .from("mireva_subscriptions")
      .select("id, credits_balance")
      .eq("user_id", user.id)
      .maybeSingle();

    if (subRow && typeof subRow.credits_balance === "number" && subRow.credits_balance < creditsRequired) {
      return jsonResponse(
        {
          code: "INSUFFICIENT_CREDITS",
          error: `Insufficient AI credits (${subRow.credits_balance} available, ${creditsRequired} required).`,
          creditsBalance: subRow.credits_balance,
        },
        402
      );
    }

    // Collect real reference images (subject photo + uploaded garment/fabric photos + optional backdrop)
    const needSignedUrls = envState.activeImageProvider === "fal" || envState.activeImageProvider === "replicate";
    const refs: ReferenceImage[] = [];

    if (payload.sourcePhotoPath) {
      const subjectRef = await downloadPrivateReference(
        adminClient,
        "mireva-user-photos",
        payload.sourcePhotoPath,
        user.id,
        "subject_person",
        "User Personal Photograph (Preserve Face, Identity, Pose)",
        needSignedUrls
      );
      refs.push(subjectRef);
    }

    const components = payload.garmentManifest?.components || [];
    const seenSources = new Set<string>();
    for (const comp of components) {
      if (refs.length >= 6) break;
      const role = comp.isUnstitched || payload.action === "fabric_tailoring" ? "unstitched_fabric" : "garment_reference";
      if (comp.storagePath && !seenSources.has(comp.storagePath)) {
        seenSources.add(comp.storagePath);
        const ref = await downloadPrivateReference(
          adminClient,
          "mireva-garments",
          comp.storagePath,
          user.id,
          role,
          `${comp.label}${comp.color ? ` (${comp.color})` : ""}`,
          needSignedUrls
        );
        refs.push(ref);
      } else if (comp.sourceUrl && !seenSources.has(comp.sourceUrl)) {
        seenSources.add(comp.sourceUrl);
        const pubRef = await downloadAllowlistedPublicReference(comp.sourceUrl, role, comp.label);
        if (pubRef) refs.push(pubRef);
      }
    }

    if (payload.backdropStoragePath && refs.length < 7) {
      const bgRef = await downloadPrivateReference(
        adminClient,
        "mireva-garments",
        payload.backdropStoragePath,
        user.id,
        "scene_background",
        payload.backdropPreset || "Custom Background Scene",
        needSignedUrls
      );
      refs.push(bgRef);
    } else if (payload.backdropImageUrl && refs.length < 7) {
      const pubBg = await downloadAllowlistedPublicReference(
        payload.backdropImageUrl,
        "scene_background",
        payload.backdropPreset || "Luxury Scene Backdrop"
      );
      if (pubBg) refs.push(pubBg);
    }

    const masterPrompt = buildMasterCoutureInstruction(payload, refs);

    let generatedAssets: GeneratedImageAsset[];
    if (envState.activeImageProvider === "gemini") {
      generatedAssets = await generateWithGemini(
        masterPrompt,
        refs,
        envState.geminiImageModels,
        requestedVariations
      );
    } else if (envState.activeImageProvider === "openai") {
      generatedAssets = await generateWithOpenAI(
        masterPrompt,
        refs,
        envState.openaiImageModel,
        requestedVariations
      );
    } else if (envState.activeImageProvider === "fal") {
      generatedAssets = await generateWithFal(masterPrompt, refs, requestedVariations);
    } else {
      generatedAssets = await generateWithReplicate(masterPrompt, refs);
    }

    // Validate output bytes and persist every variation to private bucket `mireva-generated-looks`
    const runTag = (payload.jobId || crypto.randomUUID()).replace(/[^a-zA-Z0-9_-]/g, "");
    const storedOutputs: Array<{ storagePath: string; signedUrl: string; mimeType: string; bytes: number }> = [];

    for (let i = 0; i < generatedAssets.length; i++) {
      const asset = generatedAssets[i];
      if (!asset.bytes || asset.bytes.byteLength < 2048) {
        throw new Error("Provider returned an invalid or empty image file.");
      }
      const ext = mimeToExt(asset.mimeType);
      const storagePath = `${user.id}/${payload.action}/${runTag}-v${i + 1}-${Date.now()}.${ext}`;

      const { error: upErr } = await adminClient.storage
        .from("mireva-generated-looks")
        .upload(storagePath, asset.bytes, {
          contentType: asset.mimeType,
          cacheControl: "3600",
          upsert: false,
        });

      if (upErr) {
        throw new Error(`Failed to save generated image to private storage: ${upErr.message}`);
      }

      const { data: signedData, error: signErr } = await adminClient.storage
        .from("mireva-generated-looks")
        .createSignedUrl(storagePath, 3600);

      if (signErr || !signedData?.signedUrl) {
        throw new Error(`Generated image saved, but signed URL creation failed: ${signErr?.message || "unknown"}`);
      }

      storedOutputs.push({
        storagePath,
        signedUrl: signedData.signedUrl,
        mimeType: asset.mimeType,
        bytes: asset.bytes.byteLength,
      });
    }

    const primary = storedOutputs[0];
    const usedProvider = generatedAssets[0].provider;
    const usedModel = generatedAssets[0].model;
    const creditsCharged = storedOutputs.length;

    // Deduct credits only after verified output persistence
    if (subRow && typeof subRow.credits_balance === "number") {
      const nextBalance = Math.max(0, subRow.credits_balance - creditsCharged);
      await adminClient
        .from("mireva_subscriptions")
        .update({ credits_balance: nextBalance, updated_at: new Date().toISOString() })
        .eq("id", subRow.id);
    }

    // Update persistent job record if jobId provided
    if (payload.jobId) {
      await adminClient
        .from("mireva_tryon_jobs")
        .update({
          status: "completed",
          provider_used: `${usedProvider}:${usedModel}`,
          output_image_path: primary.storagePath,
          credits_charged: creditsCharged,
          validation_report: {
            referenceCount: refs.length,
            variationPaths: storedOutputs.map((o) => o.storagePath),
            model: usedModel,
            provider: usedProvider,
            latencyMs: Date.now() - startMs,
            persistedToPrivateBucket: "mireva-generated-looks",
          },
          error_message: null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", payload.jobId)
        .eq("user_id", user.id);
    }

    await adminClient.from("mireva_ai_usage_logs").insert({
      user_id: user.id,
      feature: payload.action,
      provider: usedProvider,
      model: usedModel,
      status: "completed",
      credits_used: creditsCharged,
      latency_ms: Date.now() - startMs,
    });

    return jsonResponse({
      configured: true,
      provider: usedProvider,
      model: usedModel,
      outputImageUrl: primary.signedUrl,
      outputStoragePath: primary.storagePath,
      variations: storedOutputs,
      referenceCount: refs.length,
      creditsCharged,
      latencyMs: Date.now() - startMs,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "AI gateway request failed";
    const isQuota = message.startsWith("PROVIDER_QUOTA_EXCEEDED");
    const isAuth = message.startsWith("PROVIDER_AUTH_FAILED");
    const isTimeout = message.toLowerCase().includes("abort") || message.toLowerCase().includes("timed out");
    const errorCode = isQuota
      ? "PROVIDER_QUOTA_EXCEEDED"
      : isAuth
        ? "PROVIDER_AUTH_FAILED"
        : isTimeout
          ? "PROVIDER_TIMEOUT"
          : "GATEWAY_ERROR";

    if (adminClientRef && authUserId && parsedPayload) {
      try {
        if (parsedPayload.jobId) {
          await adminClientRef
            .from("mireva_tryon_jobs")
            .update({
              status: "failed",
              provider_used: envState.activeImageProvider,
              error_message: message.slice(0, 1000),
              credits_charged: 0,
              updated_at: new Date().toISOString(),
            })
            .eq("id", parsedPayload.jobId)
            .eq("user_id", authUserId);
        }
        await adminClientRef.from("mireva_ai_usage_logs").insert({
          user_id: authUserId,
          feature: parsedPayload.action,
          provider: parsedPayload.action === "assistant_chat" ? envState.activeChatProvider : envState.activeImageProvider,
          model: parsedPayload.action === "assistant_chat" ? envState.geminiChatModel : envState.activeImageModel,
          status: isQuota ? "quota_exceeded" : "failed",
          credits_used: 0,
          latency_ms: Date.now() - startMs,
          error_code: errorCode,
        });
      } catch {
        // Non-blocking audit persistence
      }
    }

    return jsonResponse(
      {
        code: errorCode,
        error: message,
        setupInstructions: isQuota
          ? "Enable Pay-as-you-go billing on your Google AI Studio project (https://aistudio.google.com/apikey) so Gemini native image-generation models have non-zero quota, or configure OPENAI_API_KEY / FAL_KEY in Supabase Edge Function Secrets."
          : isAuth
            ? "Verify your GEMINI_API_KEY in Supabase Dashboard → Project rkqufoovcwnjgltrmooo → Edge Functions → Secrets."
            : undefined,
      },
      isQuota ? 429 : isAuth ? 502 : isTimeout ? 504 : 500
    );
  }
});
