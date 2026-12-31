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
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import {
  analyzePhotoQuality,
  supabase,
  uploadPrivateImage,
  validateImageFile,
} from '@/lib/supabase';
import {
  checkAIGatewayHealth,
  invokeMirevaAI,
  validateGarmentManifest,
  type AIGatewayHealth,
} from '@/lib/aiGateway';
import { OFFLINE_FALLBACK_CATALOGUE } from '@/data/fallbackCatalogue';
import { BeforeAfterSlider } from '@/components/BeforeAfterSlider';
import type {
  CatalogueItem,
  GarmentComponentSpec,
  GarmentManifest,
  JobStatus,
  PersonCategory,
  PhotoQualityReport,
  TryOnJob,
} from '@/types/mireva';

const GARMENT_CATEGORIES = [
  'Shirts',
  'Trousers',
  'Pants',
  'Jeans',
  'Dresses',
  'Jackets',
  'Coats',
  'Skirts',
  'Traditional Outfits',
  'Shalwar Kameez',
  'Kurta',
  'Waistcoat',
  'Lehenga',
  'Saree',
  'Abaya',
  'Hijab',
  'Accessories',
  'Shoes & Bags',
];

const PIPELINE_STEPS: Array<{ key: JobStatus; label: string }> = [
  { key: 'uploading', label: 'Uploading' },
  { key: 'analyzing_fabric', label: 'Analyzing Fabric' },
  { key: 'preparing_outfit', label: 'Preparing Outfit' },
  { key: 'generating', label: 'Generating' },
  { key: 'validating', label: 'Validating' },
  { key: 'completed', label: 'Completed' },
];

function createDefaultSlots(mode: GarmentManifest['outfitMode']): GarmentComponentSpec[] {
  if (mode === 'three_piece_complete') {
    return [
      { slot: 'shirt', label: 'Shirt / Kameez / Top', category: 'Shalwar Kameez', required: true, status: 'missing' },
      { slot: 'trouser', label: 'Trouser / Shalwar / Bottom', category: 'Trousers', required: true, status: 'missing' },
      { slot: 'dupatta', label: 'Dupatta / Shawl / Waistcoat', category: 'Traditional Outfits', required: true, status: 'missing' },
      { slot: 'accessory', label: 'Shoes / Bag / Jewellery (Optional)', category: 'Accessories', required: false, status: 'missing' },
    ];
  }
  if (mode === 'two_piece') {
    return [
      { slot: 'top', label: 'Top / Shirt / Jacket / Kurta', category: 'Shirts', required: true, status: 'missing' },
      { slot: 'bottom', label: 'Trouser / Pants / Jeans / Skirt', category: 'Trousers', required: true, status: 'missing' },
    ];
  }
  return [
    { slot: 'primary', label: 'Primary Garment (Dress / Abaya / Coat / Shirt)', category: 'Dresses', required: true, status: 'missing' },
  ];
}

export function VirtualTryOnPage() {
  const { user } = useAuth();
  const { language, t } = useLanguage();

  const [personCategory, setPersonCategory] = useState<PersonCategory>('women');
  const [outfitMode, setOutfitMode] = useState<GarmentManifest['outfitMode']>('three_piece_complete');
  const [components, setComponents] = useState<GarmentComponentSpec[]>(() =>
    createDefaultSlots('three_piece_complete')
  );
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>('All');
  const [catalogue, setCatalogue] = useState<CatalogueItem[]>(OFFLINE_FALLBACK_CATALOGUE);
  const [stylingPrompt, setStylingPrompt] = useState('');

  // Personal photo state
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [photoStoragePath, setPhotoStoragePath] = useState<string | null>(null);
  const [qualityReport, setQualityReport] = useState<PhotoQualityReport | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  // Generation & gateway state
  const [aiHealth, setAiHealth] = useState<AIGatewayHealth | null>(null);
  const [jobStatus, setJobStatus] = useState<JobStatus | null>(null);
  const [running, setRunning] = useState(false);
  const [gatewayNotice, setGatewayNotice] = useState<{
    code?: string;
    message: string;
    instructions?: string;
    missingCredentials?: string[];
  } | null>(null);
  const [generatedOutputUrl, setGeneratedOutputUrl] = useState<string | null>(null);
  const [recentJobs, setRecentJobs] = useState<TryOnJob[]>([]);

  useEffect(() => {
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
      .from('mireva_tryon_jobs')
      .select('*')
      .eq('user_id', user.id)
      .eq('job_type', 'virtual_tryon')
      .order('created_at', { ascending: false })
      .limit(8)
      .then(({ data }) => {
        if (data) setRecentJobs(data as TryOnJob[]);
      });
  }, [user]);

  const manifest = useMemo(
    () => validateGarmentManifest(outfitMode, components),
    [outfitMode, components]
  );

  const handleModeChange = (nextMode: GarmentManifest['outfitMode']) => {
    setOutfitMode(nextMode);
    setComponents(createDefaultSlots(nextMode));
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
    const localUrl = URL.createObjectURL(file);
    setPhotoPreview(localUrl);

    if (user) {
      try {
        setUploadingPhoto(true);
        const uploaded = await uploadPrivateImage('mireva-user-photos', user.id, file, 'tryon');
        setPhotoStoragePath(uploaded.path);
        toast.success('Photograph securely uploaded to your private MIRÉVA vault');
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
        c.slot === slot ? { ...c, sourceUrl: localUrl, storagePath, status: 'ready' } : c
      )
    );
    toast.success(`Added garment image for ${slot}`);
  };

  const handleApplyCatalogueOutfit = (item: CatalogueItem) => {
    const pieceCount = item.garment_components?.length || 1;
    const nextMode: GarmentManifest['outfitMode'] =
      pieceCount >= 3 ? 'three_piece_complete' : pieceCount === 2 ? 'two_piece' : 'single';
    setOutfitMode(nextMode);
    const nextComponents: GarmentComponentSpec[] = (
      item.garment_components?.length ? item.garment_components : [item.sub_category || item.category]
    ).map((comp, idx) => ({
      slot: `piece-${idx + 1}`,
      label: comp,
      category: item.category,
      required: true,
      sourceUrl: item.image_url,
      color: item.colors?.[0] || '',
      print: item.fabric,
      status: 'ready',
    }));
    setComponents(nextComponents);
    setStylingPrompt(
      `Fit complete ${item.name} (${item.fabric}, ${item.garment_components.join(' + ')}) preserving original face, hair, and pose.`
    );
    toast.success(`Loaded complete ${nextComponents.length}-piece manifest from ${item.name}`);
  };

  const handleRunTryOn = async () => {
    setGatewayNotice(null);
    setGeneratedOutputUrl(null);

    if (!photoPreview) {
      toast.error('Please upload your personal photograph first.');
      return;
    }

    if (manifest.validationStatus !== 'validated') {
      setJobStatus('needs_correction');
      setGatewayNotice({
        code: 'INCOMPLETE_OUTFIT_MANIFEST',
        message: `Complete outfit validation failed. Missing required components: ${manifest.missingComponents.join(', ')}. MIRÉVA AI will not generate a partial outfit and label it complete.`,
      });
      toast.error('Missing required garment pieces in outfit manifest.');
      return;
    }

    if (!user) {
      toast.error('Please sign in to run Virtual Try-On and save results.');
      return;
    }

    setRunning(true);
    setJobStatus('uploading');

    // Create real persistent job record in Supabase
    const { data: createdJob, error: jobInsertErr } = await supabase
      .from('mireva_tryon_jobs')
      .insert({
        user_id: user.id,
        job_type: 'virtual_tryon',
        person_category: personCategory,
        status: 'preparing_outfit',
        source_photo_path: photoStoragePath,
        garment_manifest: manifest,
        styling_prompt: stylingPrompt,
        validation_report: {
          photoQuality: qualityReport,
          completeOutfitValidated: true,
          requiredCount: manifest.components.filter((c) => c.required).length,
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

    setJobStatus('generating');
    const result = await invokeMirevaAI({
      action: 'virtual_tryon',
      personCategory,
      sourcePhotoPath: photoStoragePath,
      garmentManifest: manifest,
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
          error_message: result.error || 'Provider unconfigured',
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

    setJobStatus('completed');
    if (result.outputImageUrl) {
      setGeneratedOutputUrl(result.outputImageUrl);
    }
    await supabase
      .from('mireva_tryon_jobs')
      .update({
        status: 'completed',
        provider_used: result.provider || 'configured',
        output_image_path: result.outputImageUrl || null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', createdJob.id);
    setRunning(false);
    toast.success('Virtual Try-On completed!');
  };

  const handleSaveLookToWardrobe = async () => {
    if (!user) return;
    const { error } = await supabase.from('mireva_wardrobe_items').insert({
      user_id: user.id,
      section: 'ai_looks',
      name: `Try-On Look (${personCategory}) — ${new Date().toLocaleDateString()}`,
      category: manifest.components[0]?.category || 'Complete Outfit',
      color: manifest.components[0]?.color || 'Custom',
      fabric: manifest.components[0]?.print || '',
      notes: stylingPrompt,
      external_image_url: generatedOutputUrl || manifest.components[0]?.sourceUrl || null,
      metadata: { manifest },
    });
    if (error) toast.error(error.message);
    else toast.success('Saved to My Digital Wardrobe → AI Generated Looks');
  };

  const handleShareResult = async () => {
    const shareText = `MIRÉVA AI Virtual Try-On Look — ${stylingPrompt || 'Bespoke Couture Preview'}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: 'MIRÉVA AI Look', text: shareText, url: window.location.href });
      } catch {
        // user cancelled
      }
    } else {
      await navigator.clipboard?.writeText(window.location.href);
      toast.success('Studio link copied to clipboard');
    }
  };

  const filteredCatalogue = useMemo(() => {
    return catalogue.filter((c) => {
      const genderOk =
        c.gender === 'unisex' ||
        c.gender === personCategory;
      const catOk =
        selectedCategoryFilter === 'All' ||
        c.category.toLowerCase().includes(selectedCategoryFilter.toLowerCase()) ||
        c.sub_category.toLowerCase().includes(selectedCategoryFilter.toLowerCase());
      return genderOk && catOk;
    });
  }, [catalogue, personCategory, selectedCategoryFilter]);

  return (
    <div className="space-y-6">
      {/* Studio Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#D4AE60]">
            Core Flagship Engine · Identity Guardrail Active
          </p>
          <h1 className="font-editorial text-3xl font-semibold text-[#FBF7F0] sm:text-4xl">
            {t('navTryOn')} Studio
          </h1>
          <p className="mt-1 text-sm text-[#A89E90]">
            Upload your clear photograph, build a validated complete outfit manifest, and run photorealistic virtual try-on.
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#121216] px-3.5 py-2 text-xs">
          <span
            className={`h-2 w-2 rounded-full ${
              aiHealth?.configured ? 'bg-emerald-400' : 'bg-amber-400'
            }`}
          />
          <span className="text-[#D8CBB8]">
            AI Gateway:{' '}
            <strong className={aiHealth?.configured ? 'text-emerald-300' : 'text-amber-300'}>
              {aiHealth?.configured ? `Live (${aiHealth.activeProvider})` : 'Awaiting Server API Key'}
            </strong>
          </span>
        </div>
      </div>

      {/* Identity Preservation Notice */}
      <div className="flex items-start gap-3 rounded-2xl border border-[#D4AE60]/25 bg-[#D4AE60]/[0.06] px-4 py-3 text-xs text-[#E4D7C3]">
        <ShieldCheck className="h-4 w-4 shrink-0 text-[#E2C37E] mt-0.5" />
        <p>{t('identityNotice')}</p>
      </div>

      {/* Main 2-Column Studio Workspace */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Person Photo & Outfit Manifest Controls */}
        <div className="lg:col-span-7 space-y-6">
          {/* Step 1: Person Category & Photo Upload */}
          <div className="atelier-card rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-editorial text-xl font-semibold text-[#FBF7F0]">
                1. Personal Photograph &amp; Category
              </h2>
              <div className="inline-flex rounded-xl border border-white/10 bg-[#0B0B0D] p-1">
                {(['women', 'men', 'children'] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setPersonCategory(cat)}
                    className={`rounded-lg px-3 py-1 text-xs font-medium capitalize transition cursor-pointer ${
                      personCategory === cat
                        ? 'bg-[#D4AE60] text-[#0B0B0D]'
                        : 'text-[#C8B9A3] hover:text-white'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#D4AE60]/35 bg-[#0B0B0D]/80 p-6 text-center cursor-pointer hover:border-[#D4AE60]/65 transition">
                <Upload className="h-6 w-6 text-[#D4AE60] mb-2" />
                <span className="text-xs font-medium text-[#F5EFE6]">
                  {uploadingPhoto ? 'Uploading privately...' : 'Upload Clear Portrait / Full-Body Photo'}
                </span>
                <span className="mt-1 text-[11px] text-[#8E8578]">
                  JPEG, PNG, WebP · Max 10 MB · Private RLS Vault
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handlePersonalPhotoSelect}
                  className="hidden"
                />
              </label>

              <div className="rounded-2xl border border-white/10 bg-[#09090B] overflow-hidden flex items-center justify-center min-h-[180px]">
                {photoPreview ? (
                  <img
                    src={photoPreview}
                    alt="Uploaded personal photograph"
                    className="h-52 w-full object-cover object-top"
                  />
                ) : (
                  <p className="text-xs text-[#776F64] px-4 text-center">
                    Your uploaded photograph preview appears here. Never shared publicly.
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
                <div className="flex items-center gap-2 font-medium">
                  {qualityReport.suitable ? (
                    <CheckCircle2 className="h-4 w-4" />
                  ) : (
                    <AlertTriangle className="h-4 w-4" />
                  )}
                  <span>
                    Photo Quality Check ({qualityReport.width}×{qualityReport.height}px · Luminance{' '}
                    {qualityReport.avgBrightness}/255)
                  </span>
                </div>
                {qualityReport.warnings.map((w, idx) => (
                  <p key={idx} className="text-[11px] opacity-90">
                    • {w}
                  </p>
                ))}
              </div>
            )}
          </div>

          {/* Step 2: Complete Outfit Manifest Builder */}
          <div className="atelier-card rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-editorial text-xl font-semibold text-[#FBF7F0]">
                  2. Complete Outfit Garment Manifest
                </h2>
                <p className="text-xs text-[#9C9386]">
                  All required pieces must be attached before complete-outfit generation is permitted.
                </p>
              </div>
              <div className="inline-flex rounded-xl border border-white/10 bg-[#0B0B0D] p-1">
                {(
                  [
                    ['three_piece_complete', '3-Piece Suit'],
                    ['two_piece', '2-Piece'],
                    ['single', 'Single Piece'],
                  ] as const
                ).map(([m, label]) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => handleModeChange(m)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition cursor-pointer ${
                      outfitMode === m
                        ? 'bg-[#D4AE60] text-[#0B0B0D]'
                        : 'text-[#C8B9A3] hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Manifest Component Cards */}
            <div className="space-y-3">
              {manifest.components.map((comp) => (
                <div
                  key={comp.slot}
                  className="rounded-xl border border-white/10 bg-[#0C0C10] p-3.5 flex flex-col sm:flex-row sm:items-center gap-3"
                >
                  <div className="h-14 w-14 shrink-0 rounded-lg border border-white/10 bg-[#15151B] overflow-hidden flex items-center justify-center">
                    {comp.sourceUrl ? (
                      <img src={comp.sourceUrl} alt={comp.label} className="h-full w-full object-cover" />
                    ) : (
                      <Layers className="h-5 w-5 text-[#6D655B]" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0 space-y-1.5">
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
                        {comp.status === 'ready'
                          ? 'Attached'
                          : comp.required
                            ? 'Required — Missing'
                            : 'Optional'}
                      </span>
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
                          <option key={gc} value={gc}>
                            {gc}
                          </option>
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
                    Upload Piece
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

            {/* Manifest Validation Status Pill */}
            <div
              className={`rounded-xl px-4 py-2.5 text-xs flex items-center justify-between gap-2 border ${
                manifest.validationStatus === 'validated'
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
                  : 'border-amber-500/30 bg-amber-500/10 text-amber-200'
              }`}
            >
              <span>
                {manifest.validationStatus === 'validated'
                  ? `Complete Outfit Manifest Validated (${manifest.components.filter((c) => c.status === 'ready').length} components ready)`
                  : `Incomplete Manifest — Missing: ${manifest.missingComponents.join(', ')}`}
              </span>
              <span className="font-mono text-[10px] uppercase">{manifest.validationStatus}</span>
            </div>

            {/* Quick Pick from Built-in Catalogue */}
            <div className="pt-2 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-medium text-[#D8CBB8]">
                  Or Select a Complete Ensemble from MIRÉVA Catalogue:
                </p>
                <select
                  value={selectedCategoryFilter}
                  onChange={(e) => setSelectedCategoryFilter(e.target.value)}
                  className="input-atelier rounded-lg px-2.5 py-1 text-[11px]"
                >
                  <option value="All">All Categories</option>
                  <option value="Pakistani">Pakistani Fashion</option>
                  <option value="Bridal">Bridal</option>
                  <option value="Eid">Eid Collections</option>
                  <option value="Modest">Modest / Abaya</option>
                  <option value="Western">Western</option>
                </select>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-56 overflow-y-auto pe-1">
                {filteredCatalogue.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleApplyCatalogueOutfit(item)}
                    className="group rounded-xl border border-white/10 bg-[#0B0B0E] p-2 text-start hover:border-[#D4AE60]/50 transition cursor-pointer"
                  >
                    <img
                      src={item.image_url}
                      alt={item.name}
                      className="h-24 w-full rounded-lg object-cover mb-1.5"
                    />
                    <p className="text-[11px] font-medium text-[#F5EFE6] line-clamp-1">{item.name}</p>
                    <p className="text-[10px] text-[#D4AE60]">
                      {item.garment_components?.join(' + ') || item.category}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Step 3: Natural Language Styling Prompt */}
          <div className="atelier-card rounded-2xl p-5 space-y-3">
            <h2 className="font-editorial text-xl font-semibold text-[#FBF7F0]">
              3. Styling &amp; Fit Prompt (English / اردو / Roman Urdu)
            </h2>
            <textarea
              rows={3}
              value={stylingPrompt}
              onChange={(e) => setStylingPrompt(e.target.value)}
              placeholder='Example: "Drape the emerald embroidered dupatta over the left shoulder with tailored straight shirt fit, keeping my natural face and lighting unchanged."'
              className="input-atelier w-full rounded-xl px-4 py-3 text-sm"
            />
            <button
              id="btn-generate-tryon"
              type="button"
              disabled={running}
              onClick={handleRunTryOn}
              className="btn-gold flex w-full items-center justify-center gap-2 rounded-xl py-3.5 text-sm cursor-pointer"
            >
              <Sparkles className="h-4 w-4" />
              {running ? 'Running Complete-Outfit Pipeline...' : 'Generate Realistic Virtual Try-On'}
            </button>
          </div>
        </div>

        {/* Right: Live Pipeline Status, Honest Result Display & History */}
        <div className="lg:col-span-5 space-y-6">
          {/* Pipeline Status */}
          <div className="atelier-card-gold rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-editorial text-xl font-semibold text-[#FBF7F0]">
                Studio Output &amp; Validation
              </h2>
              {jobStatus && (
                <span className="rounded-full border border-[#D4AE60]/35 bg-[#D4AE60]/15 px-3 py-0.5 text-[11px] font-medium uppercase text-[#F0D9A7]">
                  {jobStatus.replace('_', ' ')}
                </span>
              )}
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {PIPELINE_STEPS.map((st) => {
                const active = jobStatus === st.key;
                return (
                  <div
                    key={st.key}
                    className={`rounded-lg px-2 py-1.5 text-center text-[10px] border ${
                      active
                        ? 'border-[#D4AE60] bg-[#D4AE60]/20 text-[#FBF7F0] font-semibold'
                        : 'border-white/5 bg-[#0B0B0D] text-[#8E8578]'
                    }`}
                  >
                    {st.label}
                  </div>
                );
              })}
            </div>

            {/* Output Area */}
            {generatedOutputUrl && photoPreview ? (
              <div className="space-y-3">
                <BeforeAfterSlider
                  beforeUrl={photoPreview}
                  afterUrl={generatedOutputUrl}
                  beforeLabel="Original Photo"
                  afterLabel="MIRÉVA AI Try-On"
                />
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <button
                    type="button"
                    onClick={handleSaveLookToWardrobe}
                    className="btn-gold rounded-xl py-2 text-xs flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <BookmarkPlus className="h-3.5 w-3.5" /> Save
                  </button>
                  <a
                    href={generatedOutputUrl}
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
            ) : gatewayNotice ? (
              <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-5 space-y-3">
                <div className="flex items-start gap-2.5 text-amber-200">
                  <KeyRound className="h-5 w-5 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-semibold">
                      {gatewayNotice.code === 'INCOMPLETE_OUTFIT_MANIFEST'
                        ? 'Correction Required — Incomplete Outfit'
                        : t('aiKeyNoticeTitle')}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-amber-100/90">
                      {gatewayNotice.message}
                    </p>
                  </div>
                </div>
                {gatewayNotice.instructions && (
                  <p className="text-[11px] text-[#E4D7C3] bg-black/30 rounded-xl p-3 font-mono">
                    {gatewayNotice.instructions}
                  </p>
                )}
                {gatewayNotice.missingCredentials && (
                  <div className="flex flex-wrap gap-1.5">
                    {gatewayNotice.missingCredentials.map((cred) => (
                      <span
                        key={cred}
                        className="rounded-md border border-amber-400/30 bg-black/40 px-2 py-0.5 font-mono text-[10px] text-amber-200"
                      >
                        {cred}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-2xl border border-white/10 bg-[#0A0A0D] p-8 text-center space-y-3">
                <Sparkles className="h-8 w-8 text-[#D4AE60]/70 mx-auto" />
                <p className="font-editorial text-lg text-[#F5EFE6]">
                  Ready for Authentic Virtual Try-On
                </p>
                <p className="text-xs text-[#9C9386] leading-relaxed">
                  Upload your portrait and attach all required garment pieces. Your job manifest, validation status, and private media paths are logged to Supabase PostgreSQL.
                </p>
              </div>
            )}
          </div>

          {/* Recent Persistent Jobs */}
          <div className="atelier-card rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-editorial text-lg font-semibold text-[#FBF7F0] flex items-center gap-2">
                <Clock className="h-4 w-4 text-[#D4AE60]" />
                Recent Try-On Sessions
              </h3>
              <span className="text-[11px] text-[#8E8578]">{recentJobs.length} saved</span>
            </div>
            {recentJobs.length === 0 ? (
              <p className="text-xs text-[#8E8578]">
                No try-on jobs recorded yet for your account.
              </p>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {recentJobs.map((job) => (
                  <div
                    key={job.id}
                    className="rounded-xl border border-white/[0.07] bg-[#0B0B0E] px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-[#F5EFE6] capitalize">
                        {job.person_category} · {job.garment_manifest?.outfitMode?.replace(/_/g, ' ') || 'Outfit'}
                      </p>
                      <p className="truncate text-[11px] text-[#8E8578]">
                        {job.error_message || job.styling_prompt || new Date(job.created_at).toLocaleString()}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-white/[0.06] px-2 py-0.5 text-[10px] uppercase text-[#E2C37E]">
                      {job.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
