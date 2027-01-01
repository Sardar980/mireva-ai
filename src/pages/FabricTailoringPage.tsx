import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import {
  Scissors,
  Upload,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  BookmarkPlus,
  ArrowRight,
  Info,
  ZoomIn,
  Download,
  RefreshCw,
  UserCheck,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import {
  analyzePhotoQuality,
  supabase,
  uploadPrivateImage,
  validateImageFile,
} from '@/lib/supabase';
import { invokeMirevaAI, validateGarmentManifest } from '@/lib/aiGateway';
import { buildCouturePrompt, countWords } from '@/lib/promptBuilder';
import { BeforeAfterSlider } from '@/components/BeforeAfterSlider';
import { ImageZoomModal } from '@/components/ImageZoomModal';
import type { GarmentComponentSpec, PersonCategory, TailoringConfig } from '@/types/mireva';

interface FabricSlotMeta {
  key: string;
  label: string;
  labelUr: string;
  requiredFor: PersonCategory[];
  hint: string;
}

const FABRIC_SLOTS: FabricSlotMeta[] = [
  {
    key: 'shirt',
    label: 'Shirt / Kameez Unstitched Fabric',
    labelUr: 'قمیض / شرٹ کا اَن سٹچڈ کپڑا',
    requiredFor: ['women', 'men', 'children'],
    hint: 'Front/main unstitched shirt length',
  },
  {
    key: 'trouser',
    label: 'Trouser / Shalwar Unstitched Fabric',
    labelUr: 'ٹراؤزر / شلوار کا کپڑا',
    requiredFor: ['women', 'men', 'children'],
    hint: 'Plain or embroidered bottom fabric',
  },
  {
    key: 'dupatta',
    label: 'Dupatta / Shawl Fabric',
    labelUr: 'دوپٹہ / شال کا کپڑا',
    requiredFor: ['women'],
    hint: 'Organza, chiffon, silk, or velvet shawl',
  },
  {
    key: 'waistcoat',
    label: 'Waistcoat / Jacket Fabric',
    labelUr: 'واسکٹ کا کپڑا',
    requiredFor: [],
    hint: 'Jamawar, wool, velvet, or raw silk waistcoat',
  },
  {
    key: 'back_sleeves',
    label: 'Back & Sleeves Fabric',
    labelUr: 'بیک اور آستینوں کا کپڑا',
    requiredFor: [],
    hint: 'Separate back or embroidered sleeve piece',
  },
  {
    key: 'borders_lace',
    label: 'Borders, Lace & Patti',
    labelUr: 'بارڈرز، لیس اور پٹی',
    requiredFor: [],
    hint: 'Daman border, gota, kiran, or organza patti',
  },
  {
    key: 'embroidery_neckline',
    label: 'Embroidery Motifs & Neckline Patch',
    labelUr: 'گلے کا پیچ اور کڑھائی',
    requiredFor: [],
    hint: 'Hand-worked gala patch or appliqué motif',
  },
  {
    key: 'accessories_ref',
    label: 'Additional Fabric & Accessory Reference',
    labelUr: 'اضافی کپڑا یا ایکسیسریز ریفرنس',
    requiredFor: [],
    hint: 'Buttons, lining, shoes, jewellery, or cut inspiration',
  },
];

const AUDIENCE_STYLES: Record<PersonCategory, string[]> = {
  women: [
    'Straight Kameez',
    'A-Line Shirt',
    'Kalidar Anarkali',
    'Frock / Pishwas',
    'Long Tailored Shirt',
    'Short Kurti',
    'Peplum & Sharara',
    'Floor-Length Maxi',
    'Lehenga Choli',
    'Traditional Pakistani 3-Piece',
  ],
  men: [
    'Classic Pakistani Shalwar Kameez',
    'Tailored Straight Kurta & Pajama',
    'Kurta Shalwar + Bespoke Waistcoat',
    'Formal Sherwani Cut',
    'Smart Tailored Shirt & Trousers',
  ],
  children: [
    'Festive Kids Kurta & Pajama',
    'Embroidered Frock & Sharara',
    'Junior Waistcoat Ensemble',
    'Traditional Eid Shalwar Kameez',
  ],
};

const NECKLINES_BY_AUDIENCE: Record<PersonCategory, string[]> = {
  women: [
    'Embroidered V-Slit / Round Gala',
    'Boat Neckline with Silk Piping',
    'Sweetheart Heritage Cut',
    'Ban Collar with Keyhole Placket',
    'Square Couture Neckline',
  ],
  men: [
    'Classic Band / Mandarin Collar (Ban)',
    'Traditional Shirt Collar with Hidden Placket',
    'Embroidered Sherwani Stand Collar',
    'Minimalist V-Slit Kurta Placket',
  ],
  children: [
    'Soft Rounded Band Collar',
    'Comfort Boat Neck with Trim',
    'Classic Festive Placket Collar',
  ],
};

const TROUSERS_BY_AUDIENCE: Record<PersonCategory, string[]> = {
  women: [
    'Cigarette Pants',
    'Classic Pakistani Shalwar',
    'Wide-Leg Palazzo / Culottes',
    'Flared Gharara / Sharara',
    'Tulip Shalwar',
    'Straight Tailored Trousers',
  ],
  men: [
    'Classic Pakistani Shalwar',
    'Straight Tailored Pajama / Trouser',
    'Tapered Modern Kurta Trouser',
    'Pleated Formal Dress Trousers',
  ],
  children: [
    'Comfort Elasticated Shalwar',
    'Straight Festive Pajama',
    'Flared Kids Sharara',
  ],
};

interface UploadedSlotData {
  url: string;
  storagePath?: string;
  fileSizeBytes?: number;
  dimensions?: { width: number; height: number };
}

function formatBytes(bytes?: number): string {
  if (!bytes) return '';
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function FabricTailoringPage() {
  const { user } = useAuth();
  const { language } = useLanguage();
  const navigate = useNavigate();

  const [slots, setSlots] = useState<Record<string, UploadedSlotData>>({});
  const [personalPhoto, setPersonalPhoto] = useState<UploadedSlotData | null>(null);
  const [config, setConfig] = useState<TailoringConfig>({
    audience: 'women',
    shirtStyle: AUDIENCE_STYLES.women[0],
    shirtLength: 'Long (44-46 in)',
    neckline: NECKLINES_BY_AUDIENCE.women[0],
    sleeveStyle: 'Full Fitted with Border',
    cuffs: 'Embroidered Organza Cuff',
    hem: 'Scalloped Border Daman',
    trouserStyle: TROUSERS_BY_AUDIENCE.women[0],
    dupattaStyle: 'Draped Over Left Shoulder · Four-Sided Kiran & Lace',
    waistcoatStyle: 'None',
    embroideryPlacement: 'Front Panel, Neckline & Sleeves',
    borderPlacement: 'Daman, Sleeves & Trouser Hem',
    colorCombination: 'Strictly Preserve Uploaded Fabric Colors & Prints',
    fitPreference: 'Tailored Elegant',
  });
  const [projectName, setProjectName] = useState('');
  const [customPrompt, setCustomPrompt] = useState('');
  const [promptEdited, setPromptEdited] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [outputUrl, setOutputUrl] = useState<string | null>(null);
  const [outputStoragePath, setOutputStoragePath] = useState<string | null>(null);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'warning' | 'info' | 'success';
    title: string;
    detail: string;
    instructions?: string;
  } | null>(null);

  const manifestComponents: GarmentComponentSpec[] = useMemo(
    () =>
      FABRIC_SLOTS.map((s) => ({
        slot: s.key,
        label: s.label,
        category: 'Unstitched Fabric',
        required: s.requiredFor.includes(config.audience),
        isUnstitched: true,
        sourceUrl: slots[s.key]?.url,
        storagePath: slots[s.key]?.storagePath,
        fileSizeBytes: slots[s.key]?.fileSizeBytes,
        dimensions: slots[s.key]?.dimensions,
        status: slots[s.key]?.url ? 'ready' : 'missing',
      })),
    [slots, config.audience]
  );

  const manifest = useMemo(
    () => validateGarmentManifest('unstitched_custom', manifestComponents),
    [manifestComponents]
  );

  const autoComposedPrompt = useMemo(
    () =>
      buildCouturePrompt({
        personCategory: config.audience,
        isUnstitchedMode: true,
        hasPersonalPhoto: Boolean(personalPhoto),
        components: manifestComponents,
        tailoring: config,
        fashionCategory: config.audience === 'men' ? 'Pakistani Menswear Tailoring' : 'Pakistani Unstitched Couture',
        occasion: 'Festive / Formal Bespoke Tailoring',
        backdropName: 'Neutral Venetian Plaster Couture Studio',
        lightingStyle: 'Crisp Daylight Fabric Accuracy Lighting',
      }),
    [config, manifestComponents, personalPhoto]
  );

  useEffect(() => {
    if (!promptEdited) {
      setCustomPrompt(autoComposedPrompt);
    }
  }, [autoComposedPrompt, promptEdited]);

  const handleAudienceChange = (aud: PersonCategory) => {
    setConfig((c) => ({
      ...c,
      audience: aud,
      shirtStyle: AUDIENCE_STYLES[aud][0],
      neckline: NECKLINES_BY_AUDIENCE[aud][0],
      trouserStyle: TROUSERS_BY_AUDIENCE[aud][0],
      dupattaStyle:
        aud === 'men' ? 'None (Menswear)' : 'Draped Over Left Shoulder · Four-Sided Kiran & Lace',
      waistcoatStyle: aud === 'men' ? 'Structured Band-Collar Jamawar Waistcoat' : 'None',
    }));
  };

  const handleUploadSlot = async (key: string, file: File) => {
    const err = validateImageFile(file);
    if (err) {
      toast.error(err);
      return;
    }
    const quality = await analyzePhotoQuality(file);
    const localUrl = URL.createObjectURL(file);
    let storagePath: string | undefined;
    if (user) {
      try {
        const uploaded = await uploadPrivateImage('mireva-garments', user.id, file, `fabric-${key}`);
        storagePath = uploaded.path;
      } catch (e) {
        toast.error(e instanceof Error ? e.message : 'Upload failed');
        return;
      }
    }
    setSlots((prev) => ({
      ...prev,
      [key]: {
        url: localUrl,
        storagePath,
        fileSizeBytes: file.size,
        dimensions: quality.width ? { width: quality.width, height: quality.height } : undefined,
      },
    }));
    toast.success(`Uploaded unstitched fabric reference for ${key}`);
  };

  const handlePersonalPhotoUpload = async (file: File) => {
    const err = validateImageFile(file);
    if (err) {
      toast.error(err);
      return;
    }
    const quality = await analyzePhotoQuality(file);
    const localUrl = URL.createObjectURL(file);
    let storagePath: string | undefined;
    if (user) {
      try {
        const uploaded = await uploadPrivateImage('mireva-user-photos', user.id, file, 'fabric-tryon');
        storagePath = uploaded.path;
      } catch (e) {
        toast.error(e instanceof Error ? e.message : 'Photo upload failed');
        return;
      }
    }
    setPersonalPhoto({
      url: localUrl,
      storagePath,
      fileSizeBytes: file.size,
      dimensions: quality.width ? { width: quality.width, height: quality.height } : undefined,
    });
    toast.success('Personal photo attached for unstitched outfit visualization');
  };

  const handleLoadSampleUnstitched = () => {
    setSlots({
      shirt: { url: '/assets/catalogue/unstitched-fabric.webp' },
      trouser: { url: '/assets/catalogue/unstitched-fabric.webp' },
      dupatta: { url: '/assets/catalogue/unstitched-fabric.webp' },
      embroidery_neckline: { url: '/assets/catalogue/unstitched-fabric.webp' },
    });
    setProjectName('Zamarud Emerald Embroidered 3-Piece Custom Stitch');
    toast.success('Loaded MIRÉVA sample 3-piece unstitched fabric layout');
  };

  const handleHandoffToTryOn = () => {
    try {
      localStorage.setItem(
        'mireva_tryon_draft_v2',
        JSON.stringify({
          personCategory: config.audience,
          outfitMode: 'unstitched_custom',
          tailoring: config,
          stylingPrompt: customPrompt,
          savedAt: new Date().toISOString(),
        })
      );
    } catch {
      // ignore storage errors
    }
    toast.success('Tailoring blueprint carried over to Guided Try-On Studio');
    navigate('/try-on');
  };

  const handleSaveToUnstitchedWardrobe = async () => {
    if (!user) {
      toast.error('Sign in to save this unstitched fabric design to your wardrobe.');
      return;
    }
    const { error } = await supabase.from('mireva_wardrobe_items').insert({
      user_id: user.id,
      section: outputUrl ? 'ai_looks' : 'unstitched',
      name: projectName.trim() || `${config.shirtStyle} Unstitched Fabric Project`,
      category: config.shirtStyle,
      color: config.colorCombination,
      fabric: 'Unstitched Pakistani Suite',
      notes: `Neckline: ${config.neckline} | Sleeves: ${config.sleeveStyle} | Trouser: ${config.trouserStyle} | Dupatta: ${config.dupattaStyle} | Waistcoat: ${config.waistcoatStyle || 'None'}`,
      image_path: outputStoragePath || slots.shirt?.storagePath || null,
      external_image_url:
        !outputStoragePath && slots.shirt?.url?.startsWith('/') ? slots.shirt.url : null,
      metadata: { tailoringConfig: config, manifest },
    });
    if (error) toast.error(error.message);
    else toast.success('Saved to My Digital Wardrobe');
  };

  const handleGenerateTailoringPreview = async () => {
    setStatusMessage(null);
    setOutputUrl(null);
    setOutputStoragePath(null);

    if (manifest.validationStatus !== 'validated') {
      setStatusMessage({
        type: 'warning',
        title: 'Complete Unstitched Fabric Validation Required',
        detail: `Please upload all required unstitched fabric pieces before generating a complete stitched preview. Missing: ${manifest.missingComponents.join(', ')}.`,
      });
      return;
    }
    if (!user) {
      toast.error('Please sign in to generate and store tailoring previews.');
      return;
    }

    setSubmitting(true);
    const { data: jobRow } = await supabase
      .from('mireva_tryon_jobs')
      .insert({
        user_id: user.id,
        job_type: 'fabric_tailoring',
        person_category: config.audience,
        status: 'analyzing_fabric',
        source_photo_path: personalPhoto?.storagePath || null,
        garment_manifest: manifest,
        tailoring_config: config,
        styling_prompt: customPrompt,
      })
      .select('id')
      .single();

    const response = await invokeMirevaAI({
      action: 'fabric_tailoring',
      jobId: jobRow?.id,
      personCategory: config.audience,
      sourcePhotoPath: personalPhoto?.storagePath || null,
      garmentManifest: manifest,
      tailoringConfig: config as unknown as Record<string, unknown>,
      prompt: customPrompt,
      language,
    });

    if (!response.ok) {
      if (jobRow?.id) {
        await supabase
          .from('mireva_tryon_jobs')
          .update({ status: 'failed', error_message: response.error || 'AI provider error' })
          .eq('id', jobRow.id);
      }
      setStatusMessage({
        type: 'warning',
        title:
          response.code === 'AI_PROVIDER_NOT_CONFIGURED'
            ? 'Live AI Tailoring Preview Requires Server Provider Credentials'
            : 'Tailoring Generation Could Not Complete',
        detail:
          response.error ||
          'Your tailoring specification & fabric manifest have been saved to Supabase, but live digital garment rendering requires server AI credentials.',
        instructions: response.setupInstructions,
      });
      setSubmitting(false);
      return;
    }

    if (response.outputImageUrl) {
      setOutputUrl(response.outputImageUrl);
      setOutputStoragePath(response.outputStoragePath || null);
    }
    setStatusMessage({
      type: 'success',
      title: 'Finished Stitched Outfit Generated',
      detail: `Rendered via ${response.provider} (${response.model}) from ${response.referenceCount || Object.keys(slots).length} fabric references and saved to your private storage vault.`,
    });
    setSubmitting(false);
    toast.success('Unstitched fabric transformed into finished outfit!');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#D4AE60]">
            Raw Unstitched Fabric → Tailored Finished Outfit Engine
          </p>
          <h1 className="font-editorial text-3xl font-semibold text-[#FBF7F0] sm:text-4xl">
            {language === 'ur'
              ? 'اَن سٹچڈ کپڑے سے مکمل سلائی اسٹوڈیو'
              : 'Unstitched Fabric Transformation Studio'}
          </h1>
          <p className="mt-1 text-sm text-[#A89E90]">
            Upload photographs of raw unstitched shirt, trouser, dupatta, waistcoat, borders, and embroidery motifs. MIRÉVA AI preserves your exact colors, prints, and borders while digitally tailoring the complete finished outfit.
          </p>
        </div>

        <button
          type="button"
          onClick={handleLoadSampleUnstitched}
          className="btn-outline-gold rounded-xl px-4 py-2 text-xs font-medium cursor-pointer"
        >
          Load Sample 3-Piece Unstitched Set
        </button>
      </div>

      {/* Honest Digital Preview Disclaimer */}
      <div className="flex items-start gap-2.5 rounded-2xl border border-[#D4AE60]/20 bg-[#D4AE60]/[0.05] px-4 py-3 text-xs text-[#E4D7C3]">
        <Info className="h-4 w-4 shrink-0 text-[#D4AE60] mt-0.5" />
        <p>
          <strong>Strict Fabric Fidelity Lock:</strong> Uploaded fabric pieces are explicitly marked as <em>raw unstitched material</em> in the AI pipeline so original colors, prints, borders, lace, and embroidery are preserved rather than replaced with unrelated designs.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Audience, Unstitched Fabric Uploader & Tailoring Blueprint */}
        <div className="lg:col-span-7 space-y-5">
          {/* Audience Switcher + Optional Personal Photo */}
          <div className="atelier-card rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-editorial text-xl font-semibold text-[#FBF7F0]">
                  1. Audience &amp; Optional Personal Photo
                </h2>
                <p className="text-xs text-[#9C9386]">
                  Men&apos;s and women&apos;s tailoring cuts, collar styles, and required pieces adapt automatically.
                </p>
              </div>
              <div className="inline-flex rounded-xl border border-white/10 bg-[#0B0B0D] p-1">
                {(['women', 'men', 'children'] as const).map((aud) => (
                  <button
                    key={aud}
                    type="button"
                    onClick={() => handleAudienceChange(aud)}
                    className={`rounded-lg px-3.5 py-1.5 text-xs capitalize font-medium cursor-pointer transition ${
                      config.audience === aud
                        ? 'bg-[#D4AE60] text-[#0B0B0D]'
                        : 'text-[#C8B9A3] hover:text-white'
                    }`}
                  >
                    {aud}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-center gap-3.5 rounded-xl border border-dashed border-[#D4AE60]/35 bg-[#0B0B0E] p-3.5 cursor-pointer hover:border-[#D4AE60]/65 transition">
              <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-[#15151B] flex items-center justify-center">
                {personalPhoto ? (
                  <img src={personalPhoto.url} alt="Personal photograph" className="h-full w-full object-cover object-top" />
                ) : (
                  <UserCheck className="h-5 w-5 text-[#D4AE60]" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-[#F5EFE6]">
                  {personalPhoto
                    ? 'Personal Photograph Attached (Stitched Outfit Will Be Worn On You)'
                    : 'Optional: Upload Your Photo to Try the Finished Stitched Outfit Directly'}
                </p>
                <p className="text-[11px] text-[#9C9386]">
                  {personalPhoto?.dimensions
                    ? `${personalPhoto.dimensions.width}×${personalPhoto.dimensions.height}px · ${formatBytes(personalPhoto.fileSizeBytes)}`
                    : 'Leave blank for a standalone boutique mannequin/lookbook tailored garment preview.'}
                </p>
              </div>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handlePersonalPhotoUpload(f);
                }}
                className="hidden"
              />
            </label>
          </div>

          {/* Unstitched Fabric Multi-Slot Uploader */}
          <div className="atelier-card rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-editorial text-xl font-semibold text-[#FBF7F0]">
                2. Upload Raw Unstitched Fabric References
              </h2>
              <span
                className={`rounded-full px-3 py-0.5 text-[11px] font-medium ${
                  manifest.validationStatus === 'validated'
                    ? 'bg-emerald-500/15 text-emerald-300'
                    : 'bg-amber-500/15 text-amber-200'
                }`}
              >
                {manifest.validationStatus === 'validated'
                  ? `Complete (${Object.keys(slots).length} fabric refs ready)`
                  : `Missing: ${manifest.missingComponents.join(', ')}`}
              </span>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {FABRIC_SLOTS.map((slot) => {
                const isReq = slot.requiredFor.includes(config.audience);
                const uploaded = slots[slot.key];
                return (
                  <label
                    key={slot.key}
                    className={`flex items-center gap-3 rounded-xl border p-3 cursor-pointer transition ${
                      uploaded
                        ? 'border-emerald-500/35 bg-emerald-500/[0.06]'
                        : isReq
                          ? 'border-[#D4AE60]/35 bg-[#0B0B0E] hover:border-[#D4AE60]/65'
                          : 'border-white/10 bg-[#0B0B0E] hover:border-white/25'
                    }`}
                  >
                    <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-[#16161C] border border-white/10 flex items-center justify-center">
                      {uploaded ? (
                        <img src={uploaded.url} alt={slot.label} className="h-full w-full object-cover" />
                      ) : (
                        <Upload className="h-4 w-4 text-[#D4AE60]" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium text-[#F5EFE6] truncate">
                        {language === 'ur' ? slot.labelUr : slot.label}
                      </p>
                      <p className="text-[10px] text-[#9C9386] truncate">
                        {uploaded
                          ? uploaded.dimensions
                            ? `${uploaded.dimensions.width}×${uploaded.dimensions.height}px · ${formatBytes(uploaded.fileSizeBytes)}`
                            : 'Fabric reference ready'
                          : isReq
                            ? `Required · ${slot.hint}`
                            : `Optional · ${slot.hint}`}
                      </p>
                    </div>
                    {uploaded && <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleUploadSlot(slot.key, f);
                      }}
                      className="hidden"
                    />
                  </label>
                );
              })}
            </div>
          </div>

          {/* Step 3: Gender-Separated Bespoke Tailoring Preferences */}
          <div className="atelier-card rounded-2xl p-5 space-y-4">
            <h2 className="font-editorial text-xl font-semibold text-[#FBF7F0]">
              3. Tailoring Preferences ({config.audience === 'women' ? "Women's" : config.audience === 'men' ? "Men's" : "Children's"} Cut)
            </h2>

            <div>
              <label className="block text-xs text-[#C8B9A3] mb-1">Project / Design Name</label>
              <input
                type="text"
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                placeholder={
                  config.audience === 'men'
                    ? 'e.g., Obsidian Jamawar Waistcoat & Ivory Kurta'
                    : 'e.g., Eid Emerald Raw Silk 3-Piece Straight Suit'
                }
                className="input-atelier w-full rounded-xl px-3.5 py-2 text-sm"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs text-[#C8B9A3] mb-1">Silhouette / Shirt Style</label>
                <select
                  value={config.shirtStyle}
                  onChange={(e) => setConfig({ ...config, shirtStyle: e.target.value })}
                  className="input-atelier w-full rounded-xl px-3 py-2 text-xs"
                >
                  {AUDIENCE_STYLES[config.audience].map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#C8B9A3] mb-1">Shirt Length</label>
                <select
                  value={config.shirtLength}
                  onChange={(e) => setConfig({ ...config, shirtLength: e.target.value })}
                  className="input-atelier w-full rounded-xl px-3 py-2 text-xs"
                >
                  <option>Short (34-36 in)</option>
                  <option>Medium (39-41 in)</option>
                  <option>Long (44-46 in)</option>
                  <option>Floor-Length Maxi (52+ in)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#C8B9A3] mb-1">Neckline &amp; Collar</label>
                <select
                  value={config.neckline}
                  onChange={(e) => setConfig({ ...config, neckline: e.target.value })}
                  className="input-atelier w-full rounded-xl px-3 py-2 text-xs"
                >
                  {NECKLINES_BY_AUDIENCE[config.audience].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#C8B9A3] mb-1">Sleeve Type &amp; Length</label>
                <select
                  value={config.sleeveStyle}
                  onChange={(e) => setConfig({ ...config, sleeveStyle: e.target.value })}
                  className="input-atelier w-full rounded-xl px-3 py-2 text-xs"
                >
                  <option>Full Fitted with Border</option>
                  <option>Churidar / Gathered Sleeves</option>
                  <option>Bell / Flared Sleeves</option>
                  <option>Three-Quarter Tailored</option>
                  <option>Classic Cufflink Kurta Sleeves</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#C8B9A3] mb-1">Cuffs &amp; Borders</label>
                <input
                  type="text"
                  value={config.cuffs}
                  onChange={(e) => setConfig({ ...config, cuffs: e.target.value })}
                  className="input-atelier w-full rounded-xl px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs text-[#C8B9A3] mb-1">Trouser / Shalwar Style</label>
                <select
                  value={config.trouserStyle}
                  onChange={(e) => setConfig({ ...config, trouserStyle: e.target.value })}
                  className="input-atelier w-full rounded-xl px-3 py-2 text-xs"
                >
                  {TROUSERS_BY_AUDIENCE[config.audience].map((tr) => (
                    <option key={tr} value={tr}>
                      {tr}
                    </option>
                  ))}
                </select>
              </div>
              {config.audience !== 'men' && (
                <div>
                  <label className="block text-xs text-[#C8B9A3] mb-1">Dupatta / Shawl Draping</label>
                  <select
                    value={config.dupattaStyle}
                    onChange={(e) => setConfig({ ...config, dupattaStyle: e.target.value })}
                    className="input-atelier w-full rounded-xl px-3 py-2 text-xs"
                  >
                    <option>Draped Over Left Shoulder · Four-Sided Kiran &amp; Lace</option>
                    <option>Flowing Dual-Shoulder Regal Drape · Scalloped Cutwork</option>
                    <option>Head-Draped Bridal / Modest Styling</option>
                    <option>Silk Facing (Palta) with Hand Tassels</option>
                  </select>
                </div>
              )}
              <div>
                <label className="block text-xs text-[#C8B9A3] mb-1">Waistcoat Design</label>
                <select
                  value={config.waistcoatStyle || 'None'}
                  onChange={(e) => setConfig({ ...config, waistcoatStyle: e.target.value })}
                  className="input-atelier w-full rounded-xl px-3 py-2 text-xs"
                >
                  <option>None</option>
                  <option>Structured Band-Collar Jamawar Waistcoat</option>
                  <option>Double-Breasted Antique Brass Button Waistcoat</option>
                  <option>Embroidered Velvet Festive Waistcoat</option>
                  <option>Tailored Minimalist Wool Waistcoat</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#C8B9A3] mb-1">Fitting &amp; Silhouette</label>
                <select
                  value={config.fitPreference}
                  onChange={(e) => setConfig({ ...config, fitPreference: e.target.value })}
                  className="input-atelier w-full rounded-xl px-3 py-2 text-xs"
                >
                  <option>Tailored Elegant</option>
                  <option>Modest Relaxed</option>
                  <option>Structured Slim</option>
                  <option>Traditional Comfort</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#C8B9A3] mb-1">Embroidery Placement</label>
                <input
                  type="text"
                  value={config.embroideryPlacement}
                  onChange={(e) => setConfig({ ...config, embroideryPlacement: e.target.value })}
                  className="input-atelier w-full rounded-xl px-3 py-2 text-xs"
                />
              </div>
            </div>
          </div>

          {/* Auto-Constructed Tailoring Prompt */}
          <div className="atelier-card rounded-2xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-editorial text-lg font-semibold text-[#FBF7F0]">
                4. Auto-Generated Tailoring Prompt
              </h2>
              <div className="flex items-center gap-2">
                <span className="rounded-full border border-[#D4AE60]/30 bg-[#D4AE60]/10 px-2.5 py-0.5 text-[10px] font-mono text-[#F0D9A7]">
                  {countWords(customPrompt)} words
                </span>
                {promptEdited && (
                  <button
                    type="button"
                    onClick={() => {
                      setPromptEdited(false);
                      setCustomPrompt(autoComposedPrompt);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] text-[#D4AE60] hover:underline cursor-pointer"
                  >
                    <RefreshCw className="h-3 w-3" /> Reset Auto
                  </button>
                )}
              </div>
            </div>
            <textarea
              rows={4}
              value={customPrompt}
              onChange={(e) => {
                setPromptEdited(true);
                setCustomPrompt(e.target.value);
              }}
              className="input-atelier w-full rounded-xl px-3.5 py-2.5 text-xs leading-relaxed"
            />
          </div>
        </div>

        {/* Right: Tailoring Dossier, Live Output & Actions */}
        <div className="lg:col-span-5 space-y-5">
          <div className="atelier-card-3d rounded-2xl p-5 space-y-4">
            <div className="flex items-center gap-2 text-[#E2C37E]">
              <Scissors className="h-5 w-5" />
              <h2 className="font-editorial text-xl font-semibold text-[#FBF7F0]">
                Tailoring Dossier &amp; Output
              </h2>
            </div>

            {outputUrl && (
              <div className="space-y-3">
                {personalPhoto ? (
                  <BeforeAfterSlider
                    beforeUrl={personalPhoto.url}
                    afterUrl={outputUrl}
                    beforeLabel="Original Photo"
                    afterLabel="Stitched From Your Fabric"
                  />
                ) : (
                  <img
                    src={outputUrl}
                    alt="Generated Stitched Outfit"
                    className="w-full rounded-2xl border border-[#D4AE60]/30 object-cover"
                  />
                )}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setZoomOpen(true)}
                    className="btn-outline-gold rounded-xl py-2 text-xs flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <ZoomIn className="h-3.5 w-3.5" /> Zoom HD
                  </button>
                  <a
                    href={outputUrl}
                    download="mireva-tailored-outfit.png"
                    className="btn-outline-gold rounded-xl py-2 text-xs flex items-center justify-center gap-1"
                  >
                    <Download className="h-3.5 w-3.5" /> Download
                  </a>
                </div>
              </div>
            )}

            <div className="rounded-xl bg-[#0B0B0D] border border-white/10 p-4 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-[#9C9386]">Audience</span>
                <span className="text-[#F5EFE6] capitalize">{config.audience}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#9C9386]">Silhouette</span>
                <span className="text-[#E2C37E] font-medium">{config.shirtStyle}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#9C9386]">Length / Fit</span>
                <span className="text-[#F5EFE6]">{config.shirtLength} · {config.fitPreference}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#9C9386]">Trouser / Shalwar</span>
                <span className="text-[#F5EFE6]">{config.trouserStyle}</span>
              </div>
              {config.waistcoatStyle && config.waistcoatStyle !== 'None' && (
                <div className="flex justify-between">
                  <span className="text-[#9C9386]">Waistcoat</span>
                  <span className="text-[#F5EFE6]">{config.waistcoatStyle}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-[#9C9386]">Unstitched Fabric Refs</span>
                <span className="text-emerald-300 font-medium">{Object.keys(slots).length} / {FABRIC_SLOTS.length}</span>
              </div>
            </div>

            {statusMessage && (
              <div
                className={`rounded-xl p-4 text-xs space-y-2 border ${
                  statusMessage.type === 'success'
                    ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200'
                    : 'border-amber-500/35 bg-amber-500/10 text-amber-100'
                }`}
              >
                <div className="flex items-start gap-2 font-semibold">
                  {statusMessage.type === 'success' ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-300" />
                  ) : (
                    <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                  )}
                  <span>{statusMessage.title}</span>
                </div>
                <p className="leading-relaxed opacity-90">{statusMessage.detail}</p>
                {statusMessage.instructions && (
                  <p className="font-mono text-[10px] bg-black/30 rounded-lg p-2.5">
                    {statusMessage.instructions}
                  </p>
                )}
              </div>
            )}

            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                disabled={submitting}
                onClick={handleGenerateTailoringPreview}
                className="btn-gold flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm cursor-pointer"
              >
                <Sparkles className="h-4 w-4" />
                {submitting ? 'Transforming Raw Fabric...' : 'Transform Unstitched Fabric to Finished Outfit'}
              </button>

              <button
                type="button"
                onClick={handleHandoffToTryOn}
                className="btn-outline-gold flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-medium cursor-pointer"
              >
                <span>Open in 13-Step Guided Try-On Studio</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                onClick={handleSaveToUnstitchedWardrobe}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/12 bg-white/[0.03] py-2.5 text-xs text-[#E4D7C3] hover:bg-white/[0.07] transition cursor-pointer"
              >
                <BookmarkPlus className="h-3.5 w-3.5 text-[#D4AE60]" />
                Save Blueprint / Result to My Wardrobe
              </button>
            </div>
          </div>
        </div>
      </div>

      {zoomOpen && outputUrl && (
        <ImageZoomModal
          imageUrl={outputUrl}
          title={projectName || `${config.shirtStyle} — Tailored Preview`}
          subtitle={`${config.shirtLength} · ${config.trouserStyle}`}
          onClose={() => setZoomOpen(false)}
        />
      )}
    </div>
  );
}
