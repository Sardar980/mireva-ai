import React, { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  Upload,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  RefreshCw,
  Download,
  Share2,
  BookmarkPlus,
  Layers,
  Clock,
  KeyRound,
  ChevronLeft,
  ChevronRight,
  Save,
  ZoomIn,
  Scissors,
  Shirt,
  Image as ImageIcon,
  Check,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import {
  analyzePhotoQuality,
  getPrivateSignedUrl,
  supabase,
  uploadPrivateImage,
  validateImageFile,
} from '@/lib/supabase';
import {
  checkAIGatewayHealth,
  invokeMirevaAI,
  validateGarmentManifest,
  type AIGatewayHealth,
  type GeneratedVariation,
} from '@/lib/aiGateway';
import { buildCouturePrompt, countWords } from '@/lib/promptBuilder';
import { OFFLINE_FALLBACK_CATALOGUE } from '@/data/fallbackCatalogue';
import { LUXURY_WALLPAPERS } from '@/data/wallpapers';
import { WallpaperLibrary, type SelectedBackdrop } from '@/components/WallpaperLibrary';
import { BeforeAfterSlider } from '@/components/BeforeAfterSlider';
import { ImageZoomModal } from '@/components/ImageZoomModal';
import type {
  BodyProfile,
  CatalogueItem,
  GarmentComponentSpec,
  GarmentManifest,
  JobStatus,
  PersonCategory,
  PhotoQualityReport,
  TailoringConfig,
  TryOnJob,
  WardrobeItem,
} from '@/types/mireva';

const DRAFT_STORAGE_KEY = 'mireva_tryon_draft_v2';

const GUIDED_STEPS = [
  { id: 1, short: 'Photo', title: '1. Personal Photography' },
  { id: 2, short: 'Model', title: '2. Gender & Model Preferences' },
  { id: 3, short: 'Garments', title: '3. Garment Selection' },
  { id: 4, short: 'Fabrics', title: '4. Fabric Upload & Review' },
  { id: 5, short: 'Tailoring', title: '5. Tailoring & Measurements' },
  { id: 6, short: 'Outfit', title: '6. Complete Outfit Builder' },
  { id: 7, short: 'Occasion', title: '7. Category & Occasion' },
  { id: 8, short: 'Prompt', title: '8. AI Prompt Builder' },
  { id: 9, short: 'Backdrop', title: '9. Wallpaper & Scene' },
  { id: 10, short: 'Review', title: '10. Complete Outfit Review' },
  { id: 11, short: 'Credits', title: '11. Readiness & Credits' },
  { id: 12, short: 'Generate', title: '12. Real AI Generation' },
  { id: 13, short: 'Gallery', title: '13. Results & Gallery' },
] as const;

const GARMENT_CATEGORIES = [
  'Shalwar Kameez',
  'Unstitched Fabric',
  'Kurta',
  'Waistcoat',
  'Lehenga',
  'Saree',
  'Abaya',
  'Hijab',
  'Shirts',
  'Trousers',
  'Pants',
  'Jeans',
  'Dresses',
  'Jackets',
  'Coats',
  'Skirts',
  'Shoes & Bags',
  'Jewellery & Accessories',
];

const FASHION_CATEGORIES = [
  'Pakistani Couture',
  'South Asian Heritage',
  'Bridal & Wedding',
  'Festive & Eid',
  'International Luxury',
  'Modest Fashion',
  'Business & Executive Formal',
  'Smart Casual',
];

const OCCASIONS = [
  'Wedding / Walima / Nikah',
  'Eid & Festive Gathering',
  'Formal Evening Gala',
  'Executive / Business',
  'Editorial Photoshoot',
  'Daily Luxury Casual',
];

const ACCESSORIES_PRESETS = [
  'Antique Kundan Jewellery',
  'Handcrafted Bridal Khussa',
  'Obsidian Gold-Clasp Clutch',
  'Luxury Dress Watch',
  'Pearl Drop Earrings',
  'Minimalist Leather Loafers',
  'Designer Sunglasses',
  'Embroidered Potli Bag',
];

const LIGHTING_PRESETS = [
  'Golden Hour Editorial Rim Light',
  'Softbox Couture Studio Daylight',
  'Warm Chandelier Evening Glow',
  'Natural Architectural Skylight',
  'High-Contrast Fashion Runway Spot',
];

const CAMERA_PRESETS = [
  'Full-Body 85mm Editorial Portrait (3:4)',
  'Three-Quarter Couture Framing (4:5)',
  'Runway Full-Length Stride (2:3)',
  'Upper-Body Tailoring Detail Focus (1:1)',
];

const PIPELINE_STAGES: Array<{ key: JobStatus; label: string }> = [
  { key: 'uploading', label: 'Uploading' },
  { key: 'analyzing_fabric', label: 'Analyzing Fabrics' },
  { key: 'preparing_outfit', label: 'Preparing Outfit' },
  { key: 'generating', label: 'Generating' },
  { key: 'validating', label: 'Validating' },
  { key: 'completed', label: 'Completed' },
];

function formatBytes(bytes?: number): string {
  if (!bytes) return '';
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function createSlotsForMode(
  mode: GarmentManifest['outfitMode'],
  category: PersonCategory
): GarmentComponentSpec[] {
  if (mode === 'unstitched_custom') {
    return [
      {
        slot: 'shirt',
        label: 'Shirt / Kameez Unstitched Fabric',
        category: 'Unstitched Fabric',
        required: true,
        isUnstitched: true,
        status: 'missing',
      },
      {
        slot: 'trouser',
        label: 'Trouser / Shalwar Unstitched Fabric',
        category: 'Unstitched Fabric',
        required: true,
        isUnstitched: true,
        status: 'missing',
      },
      {
        slot: 'dupatta',
        label: 'Dupatta / Shawl Unstitched Fabric',
        category: 'Unstitched Fabric',
        required: category === 'women',
        isUnstitched: true,
        status: 'missing',
      },
      {
        slot: 'waistcoat',
        label: 'Waistcoat Unstitched Fabric (Optional)',
        category: 'Waistcoat',
        required: false,
        isUnstitched: true,
        status: 'missing',
      },
      {
        slot: 'borders',
        label: 'Borders / Lace / Neckline Patch (Optional)',
        category: 'Unstitched Fabric',
        required: false,
        isUnstitched: true,
        status: 'missing',
      },
    ];
  }
  if (mode === 'three_piece_complete') {
    return [
      {
        slot: 'shirt',
        label: category === 'men' ? 'Kurta / Kameez / Shirt' : 'Shirt / Kameez / Choli',
        category: 'Shalwar Kameez',
        required: true,
        status: 'missing',
      },
      {
        slot: 'trouser',
        label: 'Trouser / Shalwar / Bottom',
        category: 'Trousers',
        required: true,
        status: 'missing',
      },
      {
        slot: 'dupatta',
        label: category === 'men' ? 'Waistcoat / Shawl / Jacket' : 'Dupatta / Shawl',
        category: category === 'men' ? 'Waistcoat' : 'Shalwar Kameez',
        required: true,
        status: 'missing',
      },
      {
        slot: 'accessory',
        label: 'Shoes / Bag / Jewellery (Optional)',
        category: 'Jewellery & Accessories',
        required: false,
        status: 'missing',
      },
    ];
  }
  if (mode === 'two_piece') {
    return [
      {
        slot: 'top',
        label: 'Top / Shirt / Kurta / Blazer',
        category: 'Shirts',
        required: true,
        status: 'missing',
      },
      {
        slot: 'bottom',
        label: 'Trouser / Shalwar / Pants / Skirt',
        category: 'Trousers',
        required: true,
        status: 'missing',
      },
      {
        slot: 'accessory',
        label: 'Shoes / Bag / Accessories (Optional)',
        category: 'Shoes & Bags',
        required: false,
        status: 'missing',
      },
    ];
  }
  return [
    {
      slot: 'primary',
      label: 'Primary Garment (Dress / Abaya / Sherwani / Coat)',
      category: 'Dresses',
      required: true,
      status: 'missing',
    },
    {
      slot: 'accessory',
      label: 'Accessories / Footwear (Optional)',
      category: 'Jewellery & Accessories',
      required: false,
      status: 'missing',
    },
  ];
}

export function VirtualTryOnPage() {
  const { user, subscription } = useAuth();
  const { language, t } = useLanguage();

  const [step, setStep] = useState<number>(1);
  const [personCategory, setPersonCategory] = useState<PersonCategory>('women');
  const [modelPosture, setModelPosture] = useState('Natural confident upright editorial stance');
  const [outfitMode, setOutfitMode] = useState<GarmentManifest['outfitMode']>('three_piece_complete');
  const [components, setComponents] = useState<GarmentComponentSpec[]>(() =>
    createSlotsForMode('three_piece_complete', 'women')
  );
  const [tailoring, setTailoring] = useState<TailoringConfig>({
    audience: 'women',
    shirtStyle: 'Straight Kameez',
    shirtLength: 'Long (44-46 in)',
    neckline: 'Embroidered V-Slit / Round Gala',
    sleeveStyle: 'Full Fitted with Border',
    cuffs: 'Embroidered Organza Cuff',
    hem: 'Scalloped Border Daman',
    trouserStyle: 'Cigarette Pants',
    dupattaStyle: 'Draped Over Left Shoulder · Four-Sided Kiran & Lace',
    waistcoatStyle: 'None',
    embroideryPlacement: 'Front Panel, Neckline & Sleeves',
    borderPlacement: 'Daman, Sleeves & Trouser Hem',
    colorCombination: 'Preserve Original Fabric Colors & Motifs',
    fitPreference: 'Tailored Elegant',
  });

  const [selectedAccessories, setSelectedAccessories] = useState<string[]>([]);
  const [fashionCategory, setFashionCategory] = useState<string>(FASHION_CATEGORIES[0]);
  const [occasion, setOccasion] = useState<string>(OCCASIONS[1]);
  const [lightingStyle, setLightingStyle] = useState<string>(LIGHTING_PRESETS[0]);
  const [cameraComposition, setCameraComposition] = useState<string>(CAMERA_PRESETS[0]);

  const [selectedBackdrop, setSelectedBackdrop] = useState<SelectedBackdrop>({
    id: LUXURY_WALLPAPERS[0].id,
    name: LUXURY_WALLPAPERS[0].name,
    image: LUXURY_WALLPAPERS[0].image,
    lighting: LUXURY_WALLPAPERS[0].lighting,
  });
  const [customBackdrop, setCustomBackdrop] = useState<{
    url: string;
    name: string;
    storagePath?: string;
  } | null>(null);
  const [uploadingCustomBg, setUploadingCustomBg] = useState(false);

  const [stylingPrompt, setStylingPrompt] = useState('');
  const [promptEditedManually, setPromptEditedManually] = useState(false);
  const [variationsCount, setVariationsCount] = useState<number>(1);

  // Catalogue, Wardrobe & Body Profile
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>('All');
  const [catalogue, setCatalogue] = useState<CatalogueItem[]>(OFFLINE_FALLBACK_CATALOGUE);
  const [wardrobeItems, setWardrobeItems] = useState<WardrobeItem[]>([]);
  const [bodyProfile, setBodyProfile] = useState<BodyProfile | null>(null);

  // Personal photo state
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [photoStoragePath, setPhotoStoragePath] = useState<string | null>(null);
  const [photoFileSize, setPhotoFileSize] = useState<number | undefined>(undefined);
  const [qualityReport, setQualityReport] = useState<PhotoQualityReport | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  // Gateway, generation & history state
  const [aiHealth, setAiHealth] = useState<AIGatewayHealth | null>(null);
  const [jobStatus, setJobStatus] = useState<JobStatus | null>(null);
  const [running, setRunning] = useState(false);
  const [gatewayNotice, setGatewayNotice] = useState<{
    code?: string;
    message: string;
    instructions?: string;
    missingCredentials?: string[];
  } | null>(null);
  const [generatedVariations, setGeneratedVariations] = useState<GeneratedVariation[]>([]);
  const [activeVariationIdx, setActiveVariationIdx] = useState<number>(0);
  const [zoomImageUrl, setZoomImageUrl] = useState<string | null>(null);
  const [recentJobs, setRecentJobs] = useState<Array<TryOnJob & { signedOutputUrl?: string }>>([]);
  const [hasSavedDraft, setHasSavedDraft] = useState(false);

  const activeOutputUrl = generatedVariations[activeVariationIdx]?.signedUrl || null;
  const activeOutputStoragePath = generatedVariations[activeVariationIdx]?.storagePath || null;

  useEffect(() => {
    try {
      setHasSavedDraft(Boolean(localStorage.getItem(DRAFT_STORAGE_KEY)));
    } catch {
      setHasSavedDraft(false);
    }

    checkAIGatewayHealth().then(setAiHealth);

    supabase
      .from('mireva_catalogue_items')
      .select('*')
      .eq('is_published', true)
      .then(({ data }) => {
        if (data && data.length > 0) setCatalogue(data as CatalogueItem[]);
      });
  }, []);

  useEffect(() => {
    if (!user) return;

    supabase
      .from('mireva_body_profiles')
      .select('*')
      .eq('user_id', user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (data) setBodyProfile(data as BodyProfile);
      });

    supabase
      .from('mireva_wardrobe_items')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(12)
      .then(({ data }) => {
        if (data) setWardrobeItems(data as WardrobeItem[]);
      });

    supabase
      .from('mireva_tryon_jobs')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(8)
      .then(async ({ data }) => {
        if (!data) return;
        const rows = data as TryOnJob[];
        const hydrated = await Promise.all(
          rows.map(async (job) => {
            if (job.output_image_path && !job.output_image_path.startsWith('http')) {
              try {
                const signed = await getPrivateSignedUrl('mireva-generated-looks', job.output_image_path, 3600);
                return { ...job, signedOutputUrl: signed };
              } catch {
                return job;
              }
            }
            return { ...job, signedOutputUrl: job.output_image_path || undefined };
          })
        );
        setRecentJobs(hydrated);
      });
  }, [user]);

  const manifest = useMemo(
    () => validateGarmentManifest(outfitMode, components),
    [outfitMode, components]
  );

  const autoPrompt = useMemo(
    () =>
      buildCouturePrompt({
        personCategory,
        modelPosture,
        isUnstitchedMode: outfitMode === 'unstitched_custom',
        hasPersonalPhoto: Boolean(photoPreview),
        components,
        accessories: selectedAccessories,
        tailoring,
        bodyProfile,
        fashionCategory,
        occasion,
        backdropName: selectedBackdrop.name,
        backdropLighting: selectedBackdrop.lighting,
        lightingStyle,
        cameraComposition,
        language,
      }),
    [
      personCategory,
      modelPosture,
      outfitMode,
      photoPreview,
      components,
      selectedAccessories,
      tailoring,
      bodyProfile,
      fashionCategory,
      occasion,
      selectedBackdrop,
      lightingStyle,
      cameraComposition,
      language,
    ]
  );

  useEffect(() => {
    if (!promptEditedManually) {
      setStylingPrompt(autoPrompt);
    }
  }, [autoPrompt, promptEditedManually]);

  const readyGarmentCount = manifest.components.filter((c) => c.status === 'ready').length;
  const wordCount = countWords(stylingPrompt);

  const handleSaveDraft = () => {
    try {
      localStorage.setItem(
        DRAFT_STORAGE_KEY,
        JSON.stringify({
          step,
          personCategory,
          modelPosture,
          outfitMode,
          tailoring,
          selectedAccessories,
          fashionCategory,
          occasion,
          lightingStyle,
          cameraComposition,
          selectedBackdrop,
          stylingPrompt,
          savedAt: new Date().toISOString(),
        })
      );
      setHasSavedDraft(true);
      toast.success('Studio draft saved locally');
    } catch {
      toast.error('Could not save draft in browser storage');
    }
  };

  const handleRestoreDraft = () => {
    try {
      const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
      if (!raw) return;
      const draft = JSON.parse(raw);
      if (draft.personCategory) setPersonCategory(draft.personCategory);
      if (draft.modelPosture) setModelPosture(draft.modelPosture);
      if (draft.outfitMode) {
        setOutfitMode(draft.outfitMode);
        setComponents(createSlotsForMode(draft.outfitMode, draft.personCategory || personCategory));
      }
      if (draft.tailoring) setTailoring((t0) => ({ ...t0, ...draft.tailoring }));
      if (Array.isArray(draft.selectedAccessories)) setSelectedAccessories(draft.selectedAccessories);
      if (draft.fashionCategory) setFashionCategory(draft.fashionCategory);
      if (draft.occasion) setOccasion(draft.occasion);
      if (draft.lightingStyle) setLightingStyle(draft.lightingStyle);
      if (draft.cameraComposition) setCameraComposition(draft.cameraComposition);
      if (draft.selectedBackdrop) setSelectedBackdrop(draft.selectedBackdrop);
      if (draft.stylingPrompt) {
        setStylingPrompt(draft.stylingPrompt);
        setPromptEditedManually(true);
      }
      toast.success('Draft selections restored');
    } catch {
      toast.error('Saved draft could not be restored');
    }
  };

  const handleCategoryChange = (cat: PersonCategory) => {
    setPersonCategory(cat);
    setTailoring((prev) => ({
      ...prev,
      audience: cat,
      shirtStyle: cat === 'men' ? 'Classic Shalwar Kameez' : cat === 'children' ? 'Festive Kids Suit' : 'Straight Kameez',
      dupattaStyle: cat === 'men' ? 'None (Menswear)' : prev.dupattaStyle,
      waistcoatStyle: cat === 'men' ? 'Structured Jamawar Waistcoat' : prev.waistcoatStyle,
    }));
    setComponents((prev) =>
      prev.map((c) =>
        c.slot === 'dupatta' && outfitMode === 'unstitched_custom'
          ? { ...c, required: cat === 'women' }
          : c
      )
    );
  };

  const handleModeChange = (nextMode: GarmentManifest['outfitMode']) => {
    setOutfitMode(nextMode);
    setComponents(createSlotsForMode(nextMode, personCategory));
    setGatewayNotice(null);
  };

  const handlePersonalPhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const validationErr = validateImageFile(file);
    if (validationErr) {
      toast.error(validationErr);
      return;
    }

    const report = await analyzePhotoQuality(file);
    setQualityReport(report);
    setPhotoFileSize(file.size);
    const localUrl = URL.createObjectURL(file);
    setPhotoPreview(localUrl);

    if (user) {
      try {
        setUploadingPhoto(true);
        const uploaded = await uploadPrivateImage('mireva-user-photos', user.id, file, 'tryon');
        setPhotoStoragePath(uploaded.path);
        toast.success('Personal photograph uploaded to your private MIRÉVA vault');
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'Private upload failed');
      } finally {
        setUploadingPhoto(false);
      }
    }
  };

  const handleComponentUpload = async (slot: string, file: File) => {
    const err = validateImageFile(file);
    if (err) {
      toast.error(err);
      return;
    }
    const report = await analyzePhotoQuality(file);
    const localUrl = URL.createObjectURL(file);
    let storagePath: string | undefined;
    if (user) {
      try {
        const up = await uploadPrivateImage('mireva-garments', user.id, file, `garment-${slot}`);
        storagePath = up.path;
      } catch (uploadErr) {
        toast.error(uploadErr instanceof Error ? uploadErr.message : 'Garment upload failed');
        return;
      }
    }
    setComponents((prev) =>
      prev.map((c) =>
        c.slot === slot
          ? {
              ...c,
              sourceUrl: localUrl,
              storagePath,
              fileSizeBytes: file.size,
              dimensions: report.width ? { width: report.width, height: report.height } : undefined,
              status: 'ready',
            }
          : c
      )
    );
    toast.success(`Uploaded reference image for ${slot}`);
  };

  const handleApplyCatalogueOutfit = (item: CatalogueItem) => {
    const isUnstitched = item.sub_category.toLowerCase().includes('unstitched');
    const pieceCount = item.garment_components?.length || 1;
    const nextMode: GarmentManifest['outfitMode'] = isUnstitched
      ? 'unstitched_custom'
      : pieceCount >= 3
        ? 'three_piece_complete'
        : pieceCount === 2
          ? 'two_piece'
          : 'single';
    setOutfitMode(nextMode);
    const nextComponents: GarmentComponentSpec[] = (
      item.garment_components?.length ? item.garment_components : [item.sub_category || item.category]
    ).map((comp, idx) => ({
      slot: `piece-${idx + 1}`,
      label: comp,
      category: item.category,
      required: true,
      isUnstitched,
      sourceUrl: item.image_url,
      color: item.colors?.[0] || '',
      print: item.fabric,
      status: 'ready',
    }));
    setComponents(nextComponents);
    setPromptEditedManually(false);
    toast.success(`Loaded complete ${nextComponents.length}-piece outfit from ${item.name}`);
  };

  const handleCustomBackdropUpload = async (file: File) => {
    const localUrl = URL.createObjectURL(file);
    let storagePath: string | undefined;
    if (user) {
      try {
        setUploadingCustomBg(true);
        const up = await uploadPrivateImage('mireva-garments', user.id, file, 'tryon-backdrop');
        storagePath = up.path;
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'Backdrop upload failed');
        return;
      } finally {
        setUploadingCustomBg(false);
      }
    }
    const label = file.name.replace(/\.[^.]+$/, '');
    setCustomBackdrop({ url: localUrl, name: label, storagePath });
    setSelectedBackdrop({
      id: 'custom-backdrop',
      name: label,
      image: localUrl,
      lighting: 'Matched to Custom Uploaded Scene',
      isCustom: true,
      storagePath,
    });
    toast.success('Custom scene uploaded and selected');
  };

  const handleRunTryOn = async () => {
    setGatewayNotice(null);
    setGeneratedVariations([]);
    setActiveVariationIdx(0);

    if (!photoPreview) {
      toast.error('Please upload your personal photograph in Step 1 first.');
      setStep(1);
      return;
    }

    if (manifest.validationStatus !== 'validated') {
      setJobStatus('needs_correction');
      setGatewayNotice({
        code: 'INCOMPLETE_OUTFIT_MANIFEST',
        message: `Complete outfit validation failed. Missing required components: ${manifest.missingComponents.join(', ')}. Attach all required garment/fabric pieces before generating.`,
      });
      toast.error('Missing required garment pieces in outfit manifest.');
      setStep(4);
      return;
    }

    if (!user) {
      toast.error('Please sign in to run Virtual Try-On and save results.');
      return;
    }

    setStep(12);
    setRunning(true);
    setJobStatus('uploading');

    const actionType = outfitMode === 'unstitched_custom' ? 'fabric_tailoring' : 'virtual_tryon';

    const { data: createdJob, error: jobInsertErr } = await supabase
      .from('mireva_tryon_jobs')
      .insert({
        user_id: user.id,
        job_type: actionType,
        person_category: personCategory,
        status: 'preparing_outfit',
        source_photo_path: photoStoragePath,
        garment_manifest: manifest,
        tailoring_config: tailoring,
        backdrop_preset: selectedBackdrop.id,
        styling_prompt: stylingPrompt,
        validation_report: {
          photoQuality: qualityReport,
          completeOutfitValidated: true,
          requiredCount: manifest.components.filter((c) => c.required).length,
          accessoriesCount: selectedAccessories.length,
        },
      })
      .select('*')
      .single();

    if (jobInsertErr) {
      setRunning(false);
      setJobStatus('failed');
      toast.error(jobInsertErr.message);
      return;
    }

    setJobStatus('analyzing_fabric');
    await new Promise((r) => setTimeout(r, 250));
    setJobStatus('generating');

    const result = await invokeMirevaAI({
      action: actionType,
      jobId: createdJob.id,
      personCategory,
      sourcePhotoPath: photoStoragePath,
      backdropPreset: selectedBackdrop.name,
      backdropStoragePath: selectedBackdrop.isCustom ? selectedBackdrop.storagePath || null : null,
      backdropImageUrl: !selectedBackdrop.isCustom ? selectedBackdrop.image : null,
      garmentManifest: manifest,
      tailoringConfig: tailoring as unknown as Record<string, unknown>,
      fashionCategory,
      occasion,
      lightingStyle,
      cameraComposition,
      variations: variationsCount,
      prompt: stylingPrompt,
      language,
    });

    if (!result.ok) {
      const nextStatus: JobStatus =
        result.code === 'INCOMPLETE_OUTFIT_MANIFEST' ? 'needs_correction' : 'failed';
      setJobStatus(nextStatus);
      setGatewayNotice({
        code: result.code,
        message: result.error || 'AI generation could not complete.',
        instructions: result.setupInstructions,
        missingCredentials: result.missingCredentials,
      });
      await supabase
        .from('mireva_tryon_jobs')
        .update({
          status: nextStatus,
          error_message: result.error || 'Provider error',
          updated_at: new Date().toISOString(),
        })
        .eq('id', createdJob.id);

      setRecentJobs((prev) => [
        { ...(createdJob as TryOnJob), status: nextStatus, error_message: result.error || null },
        ...prev,
      ]);
      setRunning(false);
      return;
    }

    setJobStatus('validating');
    const variations: GeneratedVariation[] =
      result.variations && result.variations.length > 0
        ? result.variations
        : result.outputImageUrl
          ? [
              {
                storagePath: result.outputStoragePath || '',
                signedUrl: result.outputImageUrl,
                mimeType: 'image/png',
                bytes: 0,
              },
            ]
          : [];

    setGeneratedVariations(variations);
    setJobStatus('completed');
    setRecentJobs((prev) => [
      {
        ...(createdJob as TryOnJob),
        status: 'completed',
        provider_used: result.provider || 'configured',
        output_image_path: result.outputStoragePath || null,
        signedOutputUrl: result.outputImageUrl,
      },
      ...prev,
    ]);
    setRunning(false);
    setStep(13);
    toast.success('Virtual Try-On completed and saved privately!');
  };

  const handleSaveLookToWardrobe = async () => {
    if (!user) return;
    const { error } = await supabase.from('mireva_wardrobe_items').insert({
      user_id: user.id,
      section: 'ai_looks',
      name: `${fashionCategory} Look (${personCategory}) — ${new Date().toLocaleDateString()}`,
      category: manifest.components[0]?.category || 'Complete Outfit',
      color: manifest.components[0]?.color || 'Custom',
      fabric: manifest.components[0]?.print || '',
      occasion,
      notes: stylingPrompt,
      image_path: activeOutputStoragePath,
      external_image_url: activeOutputStoragePath ? null : activeOutputUrl || manifest.components[0]?.sourceUrl || null,
      metadata: { manifest, tailoring, backdrop: selectedBackdrop.name, accessories: selectedAccessories },
    });
    if (error) toast.error(error.message);
    else toast.success('Saved to My Digital Wardrobe → AI Generated Looks');
  };

  const handleShareResult = async () => {
    const shareText = `MIRÉVA AI Couture Look (${fashionCategory} · ${occasion}) — Created on MIRÉVA AI`;
    if (navigator.share) {
      try {
        await navigator.share({ title: 'MIRÉVA AI Look', text: shareText, url: window.location.origin });
      } catch {
        // user cancelled
      }
    } else {
      await navigator.clipboard?.writeText(window.location.origin);
      toast.success('Studio link copied (your private photograph remains private)');
    }
  };

  const filteredCatalogue = useMemo(() => {
    return catalogue.filter((c) => {
      const genderOk = c.gender === 'unisex' || c.gender === personCategory;
      const catOk =
        selectedCategoryFilter === 'All' ||
        c.category.toLowerCase().includes(selectedCategoryFilter.toLowerCase()) ||
        c.sub_category.toLowerCase().includes(selectedCategoryFilter.toLowerCase());
      return genderOk && catOk;
    });
  }, [catalogue, personCategory, selectedCategoryFilter]);

  const progressPct = Math.round((step / GUIDED_STEPS.length) * 100);

  return (
    <div className="space-y-6">
      {/* Studio Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#D4AE60]">
            13-Step Guided Luxury Fashion Workflow · Identity Guardrail Active
          </p>
          <h1 className="font-editorial text-3xl font-semibold text-[#FBF7F0] sm:text-4xl">
            {t('navTryOn')} Studio
          </h1>
          <p className="mt-1 text-sm text-[#A89E90]">
            Guided couture workflow for stitched try-on, raw unstitched fabric transformation, tailoring, intelligent prompt building, and editorial backdrops.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleSaveDraft}
            className="btn-outline-gold inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs cursor-pointer"
          >
            <Save className="h-3.5 w-3.5" />
            Save Draft
          </button>
          {hasSavedDraft && (
            <button
              type="button"
              onClick={handleRestoreDraft}
              className="rounded-xl border border-white/15 bg-white/[0.04] px-3 py-2 text-xs text-[#E4D7C3] hover:bg-white/[0.08] cursor-pointer"
            >
              Restore Draft
            </button>
          )}
          <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#121216] px-3.5 py-2 text-xs">
            <span
              className={`h-2 w-2 rounded-full ${
                aiHealth?.imageGenerationConfigured ? 'bg-emerald-400' : 'bg-amber-400'
              }`}
            />
            <span className="text-[#D8CBB8]">
              AI Image Engine:{' '}
              <strong className={aiHealth?.imageGenerationConfigured ? 'text-emerald-300' : 'text-amber-300'}>
                {aiHealth?.imageGenerationConfigured
                  ? `Live (${aiHealth.activeImageProvider})`
                  : 'Awaiting Server API Key'}
              </strong>
            </span>
          </div>
        </div>
      </div>

      {/* Progress Bar & Clickable 13-Step Luxury Rail */}
      <div className="atelier-card rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-[#F0D9A7]">
            {GUIDED_STEPS[step - 1].title}
          </span>
          <div className="flex items-center gap-3 text-[11px] text-[#9C9386]">
            <span>Garments: <strong className="text-[#F5EFE6]">{readyGarmentCount}</strong></span>
            <span>Accessories: <strong className="text-[#F5EFE6]">{selectedAccessories.length}</strong></span>
            <span>Progress: <strong className="text-[#D4AE60]">{progressPct}%</strong></span>
          </div>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.07]">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#B38A3E] via-[#E2C37E] to-[#F4E0B0] transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {GUIDED_STEPS.map((s) => {
            const isActive = step === s.id;
            const isCompleted = step > s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setStep(s.id)}
                className={`shrink-0 inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[11px] font-medium border transition cursor-pointer ${
                  isActive
                    ? 'border-[#D4AE60] bg-[#D4AE60] text-[#0B0B0D]'
                    : isCompleted
                      ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
                      : 'border-white/10 bg-[#0B0B0E] text-[#9C9386] hover:border-[#D4AE60]/40 hover:text-[#F5EFE6]'
                }`}
              >
                <span className="font-mono text-[10px]">
                  {isCompleted ? <Check className="h-3 w-3" /> : s.id}
                </span>
                <span>{s.short}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Guided Stage + Live Summary Sidebar */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8 space-y-5">
          {/* STEP 1: Personal Photography */}
          {step === 1 && (
            <div className="atelier-card rounded-2xl p-6 space-y-5">
              <div>
                <h2 className="font-editorial text-2xl font-semibold text-[#FBF7F0]">
                  1. Upload Personal Photograph <span className="text-xs font-sans text-[#D4AE60]">* Required</span>
                </h2>
                <p className="mt-1 text-xs text-[#A89E90]">
                  Use a clear, evenly lit vertical portrait or full-body photo. Stored in your private RLS vault—never shared publicly.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#D4AE60]/40 bg-[#0B0B0D]/80 p-7 text-center cursor-pointer hover:border-[#D4AE60]/70 transition">
                  <Upload className="h-7 w-7 text-[#D4AE60] mb-2" />
                  <span className="text-xs font-semibold text-[#F5EFE6]">
                    {uploadingPhoto ? 'Uploading privately...' : 'Upload Portrait / Full-Body Photograph'}
                  </span>
                  <span className="mt-1 text-[11px] text-[#8E8578]">
                    JPEG, PNG, WebP · Max 10 MB · Private Signed URL
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handlePersonalPhotoSelect}
                    className="hidden"
                  />
                </label>

                <div className="rounded-2xl border border-white/10 bg-[#09090B] overflow-hidden flex flex-col items-center justify-center min-h-[210px]">
                  {photoPreview ? (
                    <img
                      src={photoPreview}
                      alt="Uploaded personal photograph"
                      className="h-60 w-full object-cover object-top"
                    />
                  ) : (
                    <p className="text-xs text-[#776F64] px-5 text-center">
                      Your private photograph preview, dimensions, and lighting quality score appear here.
                    </p>
                  )}
                </div>
              </div>

              {qualityReport && (
                <div
                  className={`rounded-xl px-4 py-3 text-xs space-y-1.5 border ${
                    qualityReport.suitable
                      ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
                      : 'border-amber-500/35 bg-amber-500/10 text-amber-200'
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-2 font-medium">
                    {qualityReport.suitable ? <CheckCircle2 className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
                    <span>
                      Dimensions: {qualityReport.width}×{qualityReport.height}px · Size: {formatBytes(photoFileSize)} · Luminance: {qualityReport.avgBrightness}/255
                    </span>
                  </div>
                  {qualityReport.warnings.map((w, idx) => (
                    <p key={idx} className="text-[11px] opacity-90">• {w}</p>
                  ))}
                </div>
              )}

              <div className="flex items-start gap-2.5 rounded-xl border border-[#D4AE60]/20 bg-[#D4AE60]/[0.05] px-4 py-3 text-xs text-[#E4D7C3]">
                <ShieldCheck className="h-4 w-4 shrink-0 text-[#E2C37E] mt-0.5" />
                <p>{t('identityNotice')}</p>
              </div>
            </div>
          )}

          {/* STEP 2: Gender & Model Preferences */}
          {step === 2 && (
            <div className="atelier-card rounded-2xl p-6 space-y-5">
              <h2 className="font-editorial text-2xl font-semibold text-[#FBF7F0]">
                2. Gender &amp; Model Preferences
              </h2>
              <div className="grid gap-3 sm:grid-cols-3">
                {(['women', 'men', 'children'] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => handleCategoryChange(cat)}
                    className={`rounded-2xl border p-4 text-start transition cursor-pointer ${
                      personCategory === cat
                        ? 'border-[#D4AE60] bg-[#D4AE60]/15 text-[#FBF7F0]'
                        : 'border-white/10 bg-[#0B0B0E] text-[#C8B9A3] hover:border-[#D4AE60]/40'
                    }`}
                  >
                    <p className="text-sm font-semibold capitalize">{cat}</p>
                    <p className="mt-1 text-[11px] text-[#9C9386]">
                      {cat === 'women'
                        ? '3-Piece Suites, Lehenga, Anarkali, Abaya & Western Couture'
                        : cat === 'men'
                          ? 'Shalwar Kameez, Kurta, Jamawar Waistcoat, Sherwani & Suits'
                          : 'Festive Eid Kurta, Kids Waistcoat & Comfort Sharara'}
                    </p>
                  </button>
                ))}
              </div>

              <div>
                <label className="block text-xs text-[#C8B9A3] mb-1.5">Pose &amp; Presentation Preference</label>
                <input
                  type="text"
                  value={modelPosture}
                  onChange={(e) => setModelPosture(e.target.value)}
                  className="input-atelier w-full rounded-xl px-3.5 py-2.5 text-sm"
                />
              </div>

              {bodyProfile && (
                <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/[0.06] px-4 py-3 text-xs text-emerald-200">
                  Synced Body Profile: Size <strong>{bodyProfile.preferred_size || 'Custom'}</strong> · Fit{' '}
                  <strong className="capitalize">{bodyProfile.preferred_fit?.replace('_', ' ') || 'Tailored'}</strong>
                </div>
              )}
            </div>
          )}

          {/* STEP 3: Garment Selection */}
          {step === 3 && (
            <div className="atelier-card rounded-2xl p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-editorial text-2xl font-semibold text-[#FBF7F0]">
                    3. Garment Mode &amp; Catalogue / Wardrobe Selection
                  </h2>
                  <p className="text-xs text-[#9C9386]">
                    Choose stitched outfits or raw unstitched fabric transformation, or pick directly from our 16-piece luxury catalogue.
                  </p>
                </div>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                {(
                  [
                    ['three_piece_complete', '3-Piece Complete', 'Shirt + Trouser + Dupatta/Waistcoat'],
                    ['unstitched_custom', 'Unstitched Fabric', 'Raw fabric → stitched finished outfit'],
                    ['two_piece', '2-Piece Ensemble', 'Top/Kurta + Trouser/Bottom'],
                    ['single', 'Single Statement', 'Abaya, Dress, Sherwani or Coat'],
                  ] as const
                ).map(([m, label, desc]) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => handleModeChange(m)}
                    className={`rounded-xl border p-3 text-start transition cursor-pointer ${
                      outfitMode === m
                        ? 'border-[#D4AE60] bg-[#D4AE60]/15 text-[#FBF7F0]'
                        : 'border-white/10 bg-[#0B0B0E] text-[#C8B9A3] hover:border-[#D4AE60]/40'
                    }`}
                  >
                    <p className="text-xs font-semibold">{label}</p>
                    <p className="mt-0.5 text-[10px] text-[#9C9386]">{desc}</p>
                  </button>
                ))}
              </div>

              {/* Built-in Catalogue Quick Picker */}
              <div className="space-y-3 pt-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-[#E4D7C3]">
                    Quick Select Complete Outfit from MIRÉVA Catalogue ({filteredCatalogue.length}):
                  </p>
                  <select
                    value={selectedCategoryFilter}
                    onChange={(e) => setSelectedCategoryFilter(e.target.value)}
                    className="input-atelier rounded-lg px-2.5 py-1 text-xs"
                  >
                    <option value="All">All Categories</option>
                    <option value="Pakistani">Pakistani Fashion</option>
                    <option value="Bridal">Bridal Wear</option>
                    <option value="Eid">Eid Collections</option>
                    <option value="Modest">Modest / Abaya</option>
                    <option value="Western">Western Fashion</option>
                    <option value="Luxury">Luxury Wear</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-h-72 overflow-y-auto pe-1">
                  {filteredCatalogue.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleApplyCatalogueOutfit(item)}
                      className="group rounded-xl border border-white/10 bg-[#0B0B0E] p-2 text-start hover:border-[#D4AE60]/55 transition cursor-pointer"
                    >
                      <img
                        src={item.image_url}
                        alt={item.name}
                        className="h-28 w-full rounded-lg object-cover mb-1.5"
                      />
                      <p className="text-[11px] font-semibold text-[#F5EFE6] line-clamp-1">{item.name}</p>
                      <p className="text-[10px] text-[#D4AE60] line-clamp-1">
                        {item.garment_components?.join(' + ') || item.category}
                      </p>
                    </button>
                  ))}
                </div>
              </div>

              {wardrobeItems.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-white/[0.07]">
                  <p className="text-xs font-semibold text-[#E4D7C3] flex items-center gap-1.5">
                    <Shirt className="h-3.5 w-3.5 text-[#D4AE60]" />
                    Or Attach From Your Digital Wardrobe ({wardrobeItems.length})
                  </p>
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {wardrobeItems.map((wi) => (
                      <button
                        key={wi.id}
                        type="button"
                        onClick={() => {
                          setComponents((prev) =>
                            prev.map((c, idx) =>
                              idx === 0
                                ? {
                                    ...c,
                                    label: wi.name,
                                    color: wi.color,
                                    print: wi.fabric,
                                    sourceUrl: wi.external_image_url || c.sourceUrl,
                                    storagePath: wi.image_path || c.storagePath,
                                    status: wi.external_image_url || wi.image_path ? 'ready' : c.status,
                                  }
                                : c
                            )
                          );
                          toast.success(`Applied wardrobe reference: ${wi.name}`);
                        }}
                        className="shrink-0 rounded-xl border border-white/10 bg-[#0C0C10] px-3 py-2 text-start hover:border-[#D4AE60]/45 cursor-pointer"
                      >
                        <p className="text-[11px] font-medium text-[#F5EFE6]">{wi.name}</p>
                        <p className="text-[10px] text-[#9C9386]">{wi.category} · {wi.color}</p>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* STEP 4: Fabric Upload & Reference Review */}
          {step === 4 && (
            <div className="atelier-card rounded-2xl p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-editorial text-2xl font-semibold text-[#FBF7F0]">
                    4. Fabric &amp; Garment Reference Upload Review
                  </h2>
                  <p className="text-xs text-[#9C9386]">
                    Upload individual piece photos or review catalogue pieces loaded in Step 3.
                  </p>
                </div>
                <span
                  className={`rounded-full px-3 py-1 text-[11px] font-medium ${
                    manifest.validationStatus === 'validated'
                      ? 'bg-emerald-500/15 text-emerald-300'
                      : 'bg-amber-500/15 text-amber-200'
                  }`}
                >
                  {manifest.validationStatus === 'validated'
                    ? `Manifest Validated (${readyGarmentCount} ready)`
                    : `Missing: ${manifest.missingComponents.join(', ')}`}
                </span>
              </div>

              <div className="space-y-3">
                {manifest.components.map((comp) => (
                  <div
                    key={comp.slot}
                    className="rounded-xl border border-white/10 bg-[#0C0C10] p-3.5 flex flex-col sm:flex-row sm:items-center gap-3"
                  >
                    <div className="h-16 w-16 shrink-0 rounded-lg border border-white/10 bg-[#15151B] overflow-hidden flex items-center justify-center">
                      {comp.sourceUrl ? (
                        <img src={comp.sourceUrl} alt={comp.label} className="h-full w-full object-cover" />
                      ) : (
                        <Layers className="h-5 w-5 text-[#6D655B]" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold text-[#F5EFE6]">{comp.label}</span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                            comp.status === 'ready'
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : comp.required
                                ? 'bg-amber-500/15 text-amber-200'
                                : 'bg-white/5 text-[#9C9386]'
                          }`}
                        >
                          {comp.status === 'ready' ? 'Attached' : comp.required ? 'Required' : 'Optional'}
                        </span>
                        {comp.dimensions && (
                          <span className="text-[10px] text-[#8E8578] font-mono">
                            {comp.dimensions.width}×{comp.dimensions.height}px · {formatBytes(comp.fileSizeBytes)}
                          </span>
                        )}
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        <select
                          value={comp.category}
                          onChange={(e) =>
                            setComponents((prev) =>
                              prev.map((c) => (c.slot === comp.slot ? { ...c, category: e.target.value } : c))
                            )
                          }
                          className="input-atelier rounded-lg px-2 py-1 text-[11px]"
                        >
                          {GARMENT_CATEGORIES.map((gc) => (
                            <option key={gc} value={gc}>{gc}</option>
                          ))}
                        </select>
                        <input
                          type="text"
                          value={comp.color || ''}
                          onChange={(e) =>
                            setComponents((prev) =>
                              prev.map((c) => (c.slot === comp.slot ? { ...c, color: e.target.value } : c))
                            )
                          }
                          placeholder="Color / tone"
                          className="input-atelier rounded-lg px-2.5 py-1 text-[11px]"
                        />
                        <input
                          type="text"
                          value={comp.embroidery || ''}
                          onChange={(e) =>
                            setComponents((prev) =>
                              prev.map((c) => (c.slot === comp.slot ? { ...c, embroidery: e.target.value } : c))
                            )
                          }
                          placeholder="Embroidery / border"
                          className="input-atelier rounded-lg px-2.5 py-1 text-[11px] col-span-2 sm:col-span-1"
                        />
                      </div>
                    </div>
                    <label className="btn-outline-gold shrink-0 rounded-lg px-3 py-1.5 text-[11px] font-medium cursor-pointer text-center">
                      Upload Image
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleComponentUpload(comp.slot, f);
                        }}
                        className="hidden"
                      />
                    </label>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* STEP 5: Tailoring & Measurements */}
          {step === 5 && (
            <div className="atelier-card rounded-2xl p-6 space-y-4">
              <div className="flex items-center gap-2 text-[#E2C37E]">
                <Scissors className="h-5 w-5" />
                <h2 className="font-editorial text-2xl font-semibold text-[#FBF7F0]">
                  5. Tailoring Specifications &amp; Measurements
                </h2>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs text-[#C8B9A3] mb-1">Silhouette / Shirt Cut</label>
                  <input
                    value={tailoring.shirtStyle}
                    onChange={(e) => setTailoring({ ...tailoring, shirtStyle: e.target.value })}
                    className="input-atelier w-full rounded-xl px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#C8B9A3] mb-1">Shirt Length</label>
                  <input
                    value={tailoring.shirtLength}
                    onChange={(e) => setTailoring({ ...tailoring, shirtLength: e.target.value })}
                    className="input-atelier w-full rounded-xl px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#C8B9A3] mb-1">Neckline / Collar</label>
                  <input
                    value={tailoring.neckline}
                    onChange={(e) => setTailoring({ ...tailoring, neckline: e.target.value })}
                    className="input-atelier w-full rounded-xl px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#C8B9A3] mb-1">Sleeves &amp; Cuffs</label>
                  <input
                    value={tailoring.sleeveStyle}
                    onChange={(e) => setTailoring({ ...tailoring, sleeveStyle: e.target.value })}
                    className="input-atelier w-full rounded-xl px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#C8B9A3] mb-1">Trouser / Shalwar Style</label>
                  <input
                    value={tailoring.trouserStyle}
                    onChange={(e) => setTailoring({ ...tailoring, trouserStyle: e.target.value })}
                    className="input-atelier w-full rounded-xl px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#C8B9A3] mb-1">Fit Preference</label>
                  <select
                    value={tailoring.fitPreference}
                    onChange={(e) => setTailoring({ ...tailoring, fitPreference: e.target.value })}
                    className="input-atelier w-full rounded-xl px-3 py-2 text-xs"
                  >
                    <option>Tailored Elegant</option>
                    <option>Modest Relaxed</option>
                    <option>Structured Slim</option>
                    <option>Traditional Comfort</option>
                  </select>
                </div>
                {personCategory !== 'men' && (
                  <div>
                    <label className="block text-xs text-[#C8B9A3] mb-1">Dupatta Draping</label>
                    <input
                      value={tailoring.dupattaStyle}
                      onChange={(e) => setTailoring({ ...tailoring, dupattaStyle: e.target.value })}
                      className="input-atelier w-full rounded-xl px-3 py-2 text-xs"
                    />
                  </div>
                )}
                <div>
                  <label className="block text-xs text-[#C8B9A3] mb-1">Waistcoat Design</label>
                  <input
                    value={tailoring.waistcoatStyle || 'None'}
                    onChange={(e) => setTailoring({ ...tailoring, waistcoatStyle: e.target.value })}
                    className="input-atelier w-full rounded-xl px-3 py-2 text-xs"
                  />
                </div>
              </div>
            </div>
          )}

          {/* STEP 6: Complete Outfit Builder (Accessories & Finishing) */}
          {step === 6 && (
            <div className="atelier-card rounded-2xl p-6 space-y-4">
              <h2 className="font-editorial text-2xl font-semibold text-[#FBF7F0]">
                6. Complete Outfit Builder — Shoes, Bags &amp; Accessories
              </h2>
              <p className="text-xs text-[#9C9386]">
                Select finishing accessories to coordinate with your complete look ({selectedAccessories.length} selected).
              </p>
              <div className="flex flex-wrap gap-2">
                {ACCESSORIES_PRESETS.map((acc) => {
                  const active = selectedAccessories.includes(acc);
                  return (
                    <button
                      key={acc}
                      type="button"
                      onClick={() =>
                        setSelectedAccessories((prev) =>
                          prev.includes(acc) ? prev.filter((x) => x !== acc) : [...prev, acc]
                        )
                      }
                      className={`rounded-xl border px-3.5 py-2 text-xs font-medium transition cursor-pointer ${
                        active
                          ? 'border-[#D4AE60] bg-[#D4AE60]/20 text-[#F0D9A7]'
                          : 'border-white/10 bg-[#0B0B0E] text-[#C8B9A3] hover:border-[#D4AE60]/40'
                      }`}
                    >
                      {active ? '✓ ' : '+ '}
                      {acc}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP 7: Fashion Category & Occasion */}
          {step === 7 && (
            <div className="atelier-card rounded-2xl p-6 space-y-5">
              <h2 className="font-editorial text-2xl font-semibold text-[#FBF7F0]">
                7. Fashion Category &amp; Occasion
              </h2>
              <div className="space-y-2">
                <label className="text-xs font-medium text-[#D8CBB8]">Fashion Category</label>
                <div className="flex flex-wrap gap-2">
                  {FASHION_CATEGORIES.map((fc) => (
                    <button
                      key={fc}
                      type="button"
                      onClick={() => setFashionCategory(fc)}
                      className={`rounded-xl border px-3 py-1.5 text-xs transition cursor-pointer ${
                        fashionCategory === fc
                          ? 'border-[#D4AE60] bg-[#D4AE60] text-[#0B0B0D] font-semibold'
                          : 'border-white/10 bg-[#0B0B0E] text-[#C8B9A3]'
                      }`}
                    >
                      {fc}
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-xs font-medium text-[#D8CBB8]">Occasion</label>
                <div className="flex flex-wrap gap-2">
                  {OCCASIONS.map((occ) => (
                    <button
                      key={occ}
                      type="button"
                      onClick={() => setOccasion(occ)}
                      className={`rounded-xl border px-3 py-1.5 text-xs transition cursor-pointer ${
                        occasion === occ
                          ? 'border-[#D4AE60] bg-[#D4AE60] text-[#0B0B0D] font-semibold'
                          : 'border-white/10 bg-[#0B0B0E] text-[#C8B9A3]'
                      }`}
                    >
                      {occ}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* STEP 8: Advanced AI Prompt Builder */}
          {step === 8 && (
            <div className="atelier-card rounded-2xl p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-editorial text-2xl font-semibold text-[#FBF7F0]">
                    8. Intelligent AI Prompt Builder
                  </h2>
                  <p className="text-xs text-[#9C9386]">
                    Automatically composed from Steps 1–7. Edit freely or regenerate automatically anytime.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded-full border border-[#D4AE60]/30 bg-[#D4AE60]/10 px-2.5 py-0.5 text-[11px] font-mono text-[#F0D9A7]">
                    {wordCount} words
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setPromptEditedManually(false);
                      setStylingPrompt(autoPrompt);
                      toast.success('Prompt synchronized with all studio selections');
                    }}
                    className="btn-outline-gold inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] cursor-pointer"
                  >
                    <RefreshCw className="h-3 w-3" /> Auto-Compose
                  </button>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs text-[#C8B9A3] mb-1">Lighting Style</label>
                  <select
                    value={lightingStyle}
                    onChange={(e) => setLightingStyle(e.target.value)}
                    className="input-atelier w-full rounded-xl px-3 py-2 text-xs"
                  >
                    {LIGHTING_PRESETS.map((l) => <option key={l}>{l}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-[#C8B9A3] mb-1">Camera &amp; Composition</label>
                  <select
                    value={cameraComposition}
                    onChange={(e) => setCameraComposition(e.target.value)}
                    className="input-atelier w-full rounded-xl px-3 py-2 text-xs"
                  >
                    {CAMERA_PRESETS.map((c) => <option key={c}>{c}</option>)}
                  </select>
                </div>
              </div>

              <textarea
                rows={6}
                value={stylingPrompt}
                onChange={(e) => {
                  setPromptEditedManually(true);
                  setStylingPrompt(e.target.value);
                }}
                className="input-atelier w-full rounded-xl px-4 py-3 text-sm leading-relaxed"
              />
            </div>
          )}

          {/* STEP 9: Background & Wallpaper Selection */}
          {step === 9 && (
            <div className="atelier-card rounded-2xl p-6 space-y-4">
              <div>
                <h2 className="font-editorial text-2xl font-semibold text-[#FBF7F0]">
                  9. Luxury Wallpaper &amp; Background Selection
                </h2>
                <p className="text-xs text-[#9C9386]">
                  Choose from 12 bespoke editorial scenes or upload your own custom background.
                </p>
              </div>
              <WallpaperLibrary
                selectedId={selectedBackdrop.id}
                customBackdrop={customBackdrop}
                onSelect={setSelectedBackdrop}
                onCustomUpload={handleCustomBackdropUpload}
                uploadingCustom={uploadingCustomBg}
                compact
              />
            </div>
          )}

          {/* STEP 10: Complete Outfit Review */}
          {step === 10 && (
            <div className="atelier-card rounded-2xl p-6 space-y-5">
              <h2 className="font-editorial text-2xl font-semibold text-[#FBF7F0]">
                10. Complete Outfit Dossier Review
              </h2>
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="rounded-xl border border-white/10 bg-[#0B0B0E] p-3 space-y-2">
                  <p className="text-[10px] uppercase tracking-[0.18em] text-[#D4AE60]">Subject Photo</p>
                  {photoPreview ? (
                    <img src={photoPreview} alt="Subject" className="h-36 w-full rounded-lg object-cover object-top" />
                  ) : (
                    <p className="text-xs text-amber-300">Missing — return to Step 1</p>
                  )}
                  <p className="text-[11px] text-[#C8B9A3] capitalize">{personCategory}</p>
                </div>
                <div className="rounded-xl border border-white/10 bg-[#0B0B0E] p-3 space-y-2">
                  <p className="text-[10px] uppercase tracking-[0.18em] text-[#D4AE60]">
                    Garments ({readyGarmentCount})
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {manifest.components
                      .filter((c) => c.sourceUrl)
                      .slice(0, 4)
                      .map((c) => (
                        <img
                          key={c.slot}
                          src={c.sourceUrl}
                          alt={c.label}
                          className="h-16 w-full rounded-md object-cover border border-white/10"
                        />
                      ))}
                  </div>
                  <p className="text-[11px] text-[#C8B9A3]">
                    {outfitMode === 'unstitched_custom' ? 'Raw Unstitched → Stitched' : outfitMode.replace(/_/g, ' ')}
                  </p>
                </div>
                <div className="rounded-xl border border-white/10 bg-[#0B0B0E] p-3 space-y-2">
                  <p className="text-[10px] uppercase tracking-[0.18em] text-[#D4AE60]">Selected Scene</p>
                  <img
                    src={selectedBackdrop.image}
                    alt={selectedBackdrop.name}
                    className="h-36 w-full rounded-lg object-cover"
                  />
                  <p className="text-[11px] text-[#C8B9A3] line-clamp-1">{selectedBackdrop.name}</p>
                </div>
              </div>
              <div className="rounded-xl border border-white/10 bg-[#0B0B0E] p-4 text-xs text-[#D8CBB8] space-y-1.5">
                <p><strong className="text-[#F0D9A7]">Category / Occasion:</strong> {fashionCategory} · {occasion}</p>
                <p><strong className="text-[#F0D9A7]">Tailoring:</strong> {tailoring.shirtStyle} · {tailoring.neckline} · {tailoring.trouserStyle} · {tailoring.fitPreference}</p>
                <p><strong className="text-[#F0D9A7]">Prompt ({wordCount} words):</strong> {stylingPrompt}</p>
              </div>
            </div>
          )}

          {/* STEP 11: Generation Readiness & Credits */}
          {step === 11 && (
            <div className="atelier-card rounded-2xl p-6 space-y-5">
              <h2 className="font-editorial text-2xl font-semibold text-[#FBF7F0]">
                11. AI Provider Readiness &amp; Credits
              </h2>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-white/10 bg-[#0B0B0E] p-4 space-y-1">
                  <p className="text-[11px] text-[#9C9386]">Server Image Provider</p>
                  <p className="text-sm font-semibold text-[#FBF7F0]">
                    {aiHealth?.imageGenerationConfigured
                      ? `${aiHealth.activeImageProvider?.toUpperCase()} (${aiHealth.activeImageModel || 'active'})`
                      : 'Not Configured in Supabase Secrets'}
                  </p>
                </div>
                <div className="rounded-xl border border-white/10 bg-[#0B0B0E] p-4 space-y-1">
                  <p className="text-[11px] text-[#9C9386]">Your Account AI Credits</p>
                  <p className="text-sm font-semibold text-[#E2C37E]">
                    {subscription?.credits_balance ?? 25} Credits ({(subscription?.plan_tier || 'free').toUpperCase()})
                  </p>
                  <p className="text-[10px] text-[#8E8578]">
                    1 credit per variation · External provider billing depends on your configured API key tier.
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-medium text-[#D8CBB8]">Result Variations</label>
                <div className="inline-flex rounded-xl border border-white/10 bg-[#0B0B0D] p-1">
                  {[1, 2].map((n) => (
                    <button
                      key={n}
                      type="button"
                      disabled={n > (aiHealth?.maxVariations || 2)}
                      onClick={() => setVariationsCount(n)}
                      className={`rounded-lg px-4 py-1.5 text-xs font-medium cursor-pointer ${
                        variationsCount === n ? 'bg-[#D4AE60] text-[#0B0B0D]' : 'text-[#C8B9A3]'
                      }`}
                    >
                      {n} {n === 1 ? 'Variation' : 'Variations'}
                    </button>
                  ))}
                </div>
              </div>

              <button
                id="btn-generate-tryon"
                type="button"
                disabled={running}
                onClick={handleRunTryOn}
                className="btn-gold flex w-full items-center justify-center gap-2 rounded-xl py-3.5 text-sm cursor-pointer"
              >
                <Sparkles className="h-4 w-4" />
                {running ? 'Running Real AI Couture Engine...' : 'Launch Real AI Virtual Try-On'}
              </button>
            </div>
          )}

          {/* STEP 12: Live AI Generation */}
          {step === 12 && (
            <div className="atelier-card-3d rounded-2xl p-6 space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="font-editorial text-2xl font-semibold text-[#FBF7F0]">
                  12. Real AI Image Generation Pipeline
                </h2>
                {jobStatus && (
                  <span className="rounded-full border border-[#D4AE60]/35 bg-[#D4AE60]/15 px-3 py-0.5 text-[11px] font-medium uppercase text-[#F0D9A7]">
                    {jobStatus.replace('_', ' ')}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                {PIPELINE_STAGES.map((st) => (
                  <div
                    key={st.key}
                    className={`rounded-xl px-2 py-2 text-center text-[10px] border ${
                      jobStatus === st.key
                        ? 'border-[#D4AE60] bg-[#D4AE60]/20 text-[#FBF7F0] font-semibold'
                        : 'border-white/10 bg-[#0B0B0D] text-[#8E8578]'
                    }`}
                  >
                    {st.label}
                  </div>
                ))}
              </div>

              {running ? (
                <div className="flex flex-col items-center justify-center py-12 space-y-4 text-center">
                  <div className="h-14 w-14 rounded-full couture-loader-ring" />
                  <p className="font-editorial text-xl text-[#F0D9A7]">
                    Tailoring &amp; Rendering Your Bespoke Couture Look…
                  </p>
                  <p className="text-xs text-[#9C9386] max-w-md">
                    Sending private subject and garment references securely to the MIRÉVA AI server gateway. Output will be saved directly to private Supabase Storage.
                  </p>
                </div>
              ) : gatewayNotice ? (
                <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-5 space-y-3">
                  <div className="flex items-start gap-2.5 text-amber-200">
                    <KeyRound className="h-5 w-5 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-sm font-semibold">
                        {gatewayNotice.code === 'AI_PROVIDER_NOT_CONFIGURED'
                          ? 'Server-Side AI Provider Secret Required'
                          : 'Generation Could Not Complete'}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-amber-100/90">
                        {gatewayNotice.message}
                      </p>
                    </div>
                  </div>
                  {gatewayNotice.instructions && (
                    <p className="font-mono text-[11px] rounded-xl bg-black/35 p-3 text-amber-200/90">
                      {gatewayNotice.instructions}
                    </p>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handleRunTryOn}
                      className="btn-gold inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs cursor-pointer"
                    >
                      <RefreshCw className="h-3.5 w-3.5" /> Retry Generation
                    </button>
                    <button
                      type="button"
                      onClick={() => setStep(10)}
                      className="btn-outline-gold rounded-xl px-4 py-2 text-xs cursor-pointer"
                    >
                      Review Outfit Dossier
                    </button>
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl border border-white/10 bg-[#0B0B0D] p-8 text-center space-y-3">
                  <Sparkles className="h-7 w-7 text-[#D4AE60] mx-auto" />
                  <p className="text-sm text-[#E4D7C3]">Ready to launch real server-side AI generation.</p>
                  <button
                    type="button"
                    onClick={handleRunTryOn}
                    className="btn-gold inline-flex items-center gap-2 rounded-xl px-6 py-2.5 text-xs cursor-pointer"
                  >
                    <Sparkles className="h-4 w-4" /> Generate Now
                  </button>
                </div>
              )}
            </div>
          )}

          {/* STEP 13: Results, Comparison, Zoom & Gallery */}
          {step === 13 && (
            <div className="atelier-card-3d rounded-2xl p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-editorial text-2xl font-semibold text-[#FBF7F0]">
                  13. Results, Comparison &amp; Private Gallery
                </h2>
                {generatedVariations.length > 1 && (
                  <div className="inline-flex rounded-xl border border-white/10 bg-[#0B0B0D] p-1">
                    {generatedVariations.map((_, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setActiveVariationIdx(idx)}
                        className={`rounded-lg px-3 py-1 text-xs cursor-pointer ${
                          activeVariationIdx === idx ? 'bg-[#D4AE60] text-[#0B0B0D] font-semibold' : 'text-[#C8B9A3]'
                        }`}
                      >
                        Variation {idx + 1}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {activeOutputUrl && photoPreview ? (
                <div className="space-y-4">
                  <BeforeAfterSlider
                    beforeUrl={photoPreview}
                    afterUrl={activeOutputUrl}
                    beforeLabel="Original Photo"
                    afterLabel="MIRÉVA AI Couture Output"
                  />
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    <button
                      type="button"
                      onClick={() => setZoomImageUrl(activeOutputUrl)}
                      className="btn-outline-gold rounded-xl py-2 text-xs flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <ZoomIn className="h-3.5 w-3.5" /> Zoom HD
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveLookToWardrobe}
                      className="btn-gold rounded-xl py-2 text-xs flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <BookmarkPlus className="h-3.5 w-3.5" /> Save
                    </button>
                    <a
                      href={activeOutputUrl}
                      download="mireva-tryon-look.png"
                      className="btn-outline-gold rounded-xl py-2 text-xs flex items-center justify-center gap-1"
                    >
                      <Download className="h-3.5 w-3.5" /> Download
                    </a>
                    <button
                      type="button"
                      onClick={handleRunTryOn}
                      className="btn-outline-gold rounded-xl py-2 text-xs flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <RefreshCw className="h-3.5 w-3.5" /> Retry
                    </button>
                    <button
                      type="button"
                      onClick={handleShareResult}
                      className="btn-outline-gold rounded-xl py-2 text-xs flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Share2 className="h-3.5 w-3.5" /> Share
                    </button>
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl border border-white/10 bg-[#0B0B0D] p-8 text-center space-y-2">
                  <ImageIcon className="h-7 w-7 text-[#D4AE60]/60 mx-auto" />
                  <p className="text-sm text-[#E4D7C3]">No generated output in this session yet.</p>
                  <p className="text-xs text-[#8E8578]">
                    Complete Steps 1–11 and launch Real AI Generation in Step 12 to view high-resolution before/after comparisons.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Previous / Next Guided Navigation Bar */}
          <div className="flex items-center justify-between gap-3 pt-1">
            <button
              type="button"
              disabled={step === 1}
              onClick={() => setStep((s) => Math.max(1, s - 1))}
              className="btn-outline-gold inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-medium disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" /> Previous Step
            </button>

            <span className="text-xs text-[#9C9386]">
              Step <strong className="text-[#F0D9A7]">{step}</strong> of {GUIDED_STEPS.length}
            </span>

            {step < 11 ? (
              <button
                type="button"
                onClick={() => setStep((s) => Math.min(GUIDED_STEPS.length, s + 1))}
                className="btn-gold inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-xs cursor-pointer"
              >
                Next Step <ChevronRight className="h-4 w-4" />
              </button>
            ) : step === 11 ? (
              <button
                type="button"
                disabled={running}
                onClick={handleRunTryOn}
                className="btn-gold inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-xs cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5" /> Generate Now
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setStep(13)}
                className="btn-outline-gold inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs cursor-pointer"
              >
                View Gallery <ChevronRight className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* Right Sticky Dossier & Persistent History */}
        <div className="lg:col-span-4 space-y-5">
          <div className="atelier-card-gold rounded-2xl p-5 space-y-4">
            <h3 className="font-editorial text-lg font-semibold text-[#FBF7F0]">
              Live Outfit Dossier
            </h3>
            <div className="space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-[#9C9386]">Personal Photo</span>
                <span className={photoPreview ? 'text-emerald-300 font-medium' : 'text-amber-300'}>
                  {photoPreview ? 'Uploaded ✓' : 'Required'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#9C9386]">Category</span>
                <span className="text-[#F5EFE6] capitalize">{personCategory}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#9C9386]">Outfit Mode</span>
                <span className="text-[#E2C37E]">
                  {outfitMode === 'unstitched_custom' ? 'Unstitched Fabric' : outfitMode.replace(/_/g, ' ')}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#9C9386]">Garment Pieces</span>
                <span className={manifest.validationStatus === 'validated' ? 'text-emerald-300' : 'text-amber-200'}>
                  {readyGarmentCount} attached ({manifest.validationStatus})
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#9C9386]">Accessories</span>
                <span className="text-[#F5EFE6]">{selectedAccessories.length} selected</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#9C9386]">Scene</span>
                <span className="text-[#F5EFE6] truncate max-w-[160px]">{selectedBackdrop.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#9C9386]">Prompt Words</span>
                <span className="text-[#F0D9A7] font-mono">{wordCount}</span>
              </div>
            </div>
          </div>

          {/* Persistent Recent Jobs & Saved Gallery */}
          <div className="atelier-card rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-editorial text-lg font-semibold text-[#FBF7F0] flex items-center gap-2">
                <Clock className="h-4 w-4 text-[#D4AE60]" />
                Recent Try-On Sessions
              </h3>
              <span className="text-[11px] text-[#8E8578]">{recentJobs.length}</span>
            </div>
            {recentJobs.length === 0 ? (
              <p className="text-xs text-[#8E8578]">
                Your persisted generation history and private outputs appear here once signed in.
              </p>
            ) : (
              <div className="space-y-2.5 max-h-80 overflow-y-auto">
                {recentJobs.map((job) => (
                  <div
                    key={job.id}
                    className="rounded-xl border border-white/10 bg-[#0C0C10] p-3 flex items-center gap-3"
                  >
                    {job.signedOutputUrl ? (
                      <button
                        type="button"
                        onClick={() => setZoomImageUrl(job.signedOutputUrl!)}
                        className="h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-[#D4AE60]/30 cursor-pointer"
                      >
                        <img src={job.signedOutputUrl} alt="Saved output" className="h-full w-full object-cover" />
                      </button>
                    ) : (
                      <div className="h-12 w-12 shrink-0 rounded-lg bg-[#16161C] border border-white/10 flex items-center justify-center">
                        <Sparkles className="h-4 w-4 text-[#6E665C]" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-[#F5EFE6] capitalize truncate">
                          {job.job_type.replace('_', ' ')} · {job.person_category}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[9px] uppercase font-semibold ${
                            job.status === 'completed'
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : 'bg-amber-500/15 text-amber-200'
                          }`}
                        >
                          {job.status}
                        </span>
                      </div>
                      <p className="text-[10px] text-[#9C9386] line-clamp-1 mt-0.5">
                        {job.error_message || job.styling_prompt || 'Studio session'}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {zoomImageUrl && (
        <ImageZoomModal
          imageUrl={zoomImageUrl}
          title="MIRÉVA AI Virtual Try-On Output"
          subtitle={`${fashionCategory} · ${occasion} · ${selectedBackdrop.name}`}
          onClose={() => setZoomImageUrl(null)}
        />
      )}
    </div>
  );
}
