import { useMemo, useState } from 'react';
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
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { supabase, uploadPrivateImage, validateImageFile } from '@/lib/supabase';
import { invokeMirevaAI, validateGarmentManifest } from '@/lib/aiGateway';
import type { GarmentComponentSpec, PersonCategory, TailoringConfig } from '@/types/mireva';

const FABRIC_SLOTS: Array<{ key: string; label: string; labelUr: string; required: boolean }> = [
  { key: 'front', label: 'Front Shirt Fabric', labelUr: 'قمیض کا فرنٹ کپڑا', required: true },
  { key: 'trouser', label: 'Trouser / Shalwar Fabric', labelUr: 'ٹراؤزر / شلوار کا کپڑا', required: true },
  { key: 'dupatta', label: 'Dupatta / Shawl Fabric', labelUr: 'دوپٹہ / شال کا کپڑا', required: true },
  { key: 'back', label: 'Back Fabric', labelUr: 'بیک سائیڈ کپڑا', required: false },
  { key: 'sleeves', label: 'Sleeves Fabric', labelUr: 'آستینوں کا کپڑا', required: false },
  { key: 'borders', label: 'Embroidered Borders / Patti', labelUr: 'بارڈرز اور پٹی', required: false },
  { key: 'lace', label: 'Lace / Gota / Finishing', labelUr: 'لیس اور گوٹا', required: false },
  { key: 'embroidery', label: 'Embroidery Motifs', labelUr: 'کڑھائی کے پھول / پیچ', required: false },
  { key: 'neckline', label: 'Neckline Piece / Gala Patch', labelUr: 'گلے کا پیچ', required: false },
  { key: 'design_ref', label: 'Additional Design Reference', labelUr: 'اضافی ڈیزائن ریفرنس', required: false },
];

const AUDIENCE_STYLES: Record<PersonCategory, string[]> = {
  women: [
    'Straight Shirt',
    'A-Line',
    'Frock',
    'Anarkali',
    'Long Shirt',
    'Short Shirt',
    'Peplum',
    'Maxi',
    'Lehenga',
    'Traditional Pakistani Suit',
  ],
  men: [
    'Shalwar Kameez',
    'Kurta',
    'Waistcoat + Kurta',
    'Formal Suit',
    'Casual Shirt & Trousers',
  ],
  children: [
    'Festive Kurta & Pajama',
    'Embroidered Frock & Sharara',
    'Kids Waistcoat Suit',
    'Traditional Eid Shalwar Kameez',
  ],
};

export function FabricTailoringPage() {
  const { user } = useAuth();
  const { language } = useLanguage();
  const navigate = useNavigate();

  const [slots, setSlots] = useState<Record<string, { url: string; storagePath?: string }>>({});
  const [config, setConfig] = useState<TailoringConfig>({
    audience: 'women',
    shirtStyle: 'Straight Shirt',
    shirtLength: 'Long (44-46 in)',
    neckline: 'Embroidered V-Slit / Round Gala',
    sleeveStyle: 'Full Fitted with Border',
    cuffs: 'Embroidered Organza Cuff',
    hem: 'Scalloped Border Daman',
    trouserStyle: 'Cigarette Pants',
    dupattaStyle: 'Four-Sided Kiran & Lace Border',
    embroideryPlacement: 'Front Panel, Neckline & Sleeves',
    borderPlacement: 'Daman, Sleeves & Trouser Hem',
    colorCombination: 'Preserve Original Fabric Palette',
    fitPreference: 'Tailored Elegant',
  });
  const [projectName, setProjectName] = useState('');
  const [submitting, setSubmitting] = useState(false);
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
        required: s.required && !(config.audience === 'men' && s.key === 'dupatta'),
        sourceUrl: slots[s.key]?.url,
        storagePath: slots[s.key]?.storagePath,
        status: slots[s.key]?.url ? 'ready' : 'missing',
      })),
    [slots, config.audience]
  );

  const manifest = useMemo(
    () => validateGarmentManifest('unstitched_custom', manifestComponents),
    [manifestComponents]
  );

  const handleUploadSlot = async (key: string, file: File) => {
    const err = validateImageFile(file);
    if (err) {
      toast.error(err);
      return;
    }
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
    setSlots((prev) => ({ ...prev, [key]: { url: localUrl, storagePath } }));
    toast.success(`Uploaded ${key} fabric photo`);
  };

  const handleLoadSampleUnstitched = () => {
    setSlots({
      front: { url: '/assets/catalogue/unstitched-fabric.webp' },
      trouser: { url: '/assets/catalogue/unstitched-fabric.webp' },
      dupatta: { url: '/assets/catalogue/unstitched-fabric.webp' },
      neckline: { url: '/assets/catalogue/unstitched-fabric.webp' },
    });
    setProjectName('Zamarud Emerald Embroidered 3-Piece Custom Stitch');
    toast.success('Loaded MIRÉVA sample 3-piece unstitched fabric layout');
  };

  const handleSaveToUnstitchedWardrobe = async () => {
    if (!user) {
      toast.error('Sign in to save this unstitched fabric design to your wardrobe.');
      return;
    }
    const { error } = await supabase.from('mireva_wardrobe_items').insert({
      user_id: user.id,
      section: 'unstitched',
      name: projectName.trim() || `${config.shirtStyle} Unstitched Fabric Project`,
      category: config.shirtStyle,
      color: config.colorCombination,
      fabric: 'Unstitched Pakistani Suite',
      notes: `Neckline: ${config.neckline} | Sleeves: ${config.sleeveStyle} | Trouser: ${config.trouserStyle} | Dupatta: ${config.dupattaStyle}`,
      image_path: slots.front?.storagePath || null,
      external_image_url: slots.front?.url?.startsWith('/') ? slots.front.url : null,
      metadata: { tailoringConfig: config, manifest },
    });
    if (error) toast.error(error.message);
    else toast.success('Saved to My Digital Wardrobe → Unstitched Fabric Collection');
  };

  const handleGenerateTailoringPreview = async () => {
    setStatusMessage(null);
    if (manifest.validationStatus !== 'validated') {
      setStatusMessage({
        type: 'warning',
        title: 'Complete Unstitched Fabric Validation Failed',
        detail: `Please upload all required fabric pieces before generating a complete stitched preview. Missing: ${manifest.missingComponents.join(', ')}.`,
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
        garment_manifest: manifest,
        tailoring_config: config,
        styling_prompt: `Digitally stitch ${config.shirtStyle} (${config.shirtLength}), ${config.neckline}, ${config.sleeveStyle}, ${config.trouserStyle}, ${config.dupattaStyle}. Preserve original print, embroidery, borders, and color palette.`,
      })
      .select('id')
      .single();

    const response = await invokeMirevaAI({
      action: 'fabric_tailoring',
      personCategory: config.audience,
      garmentManifest: manifest,
      tailoringConfig: config as unknown as Record<string, unknown>,
      language,
    });

    if (!response.ok) {
      if (jobRow?.id) {
        await supabase
          .from('mireva_tryon_jobs')
          .update({ status: 'failed', error_message: response.error || 'AI provider unconfigured' })
          .eq('id', jobRow.id);
      }
      setStatusMessage({
        type: 'warning',
        title: 'Live AI Tailoring Preview Requires Provider Configuration',
        detail:
          response.error ||
          'Your tailoring specification & fabric manifest have been saved to Supabase, but live digital garment rendering requires server AI credentials.',
        instructions: response.setupInstructions,
      });
      setSubmitting(false);
      return;
    }

    setStatusMessage({
      type: 'success',
      title: 'Digital Tailoring Preview Generated',
      detail: 'Your stitched preview is ready. Proceed to Virtual Try-On to wear this complete ensemble on your photograph.',
    });
    setSubmitting(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#D4AE60]">
            Pakistani Unstitched Fabric Atelier
          </p>
          <h1 className="font-editorial text-3xl font-semibold text-[#FBF7F0] sm:text-4xl">
            {language === 'ur'
              ? 'اَن سٹچڈ کپڑے سے مکمل سلائی اسٹوڈیو'
              : 'Unstitched Fabric → Stitched Outfit Studio'}
          </h1>
          <p className="mt-1 text-sm text-[#A89E90]">
            Photograph your newly purchased fabrics, borders, laces, and neckline motifs to design and preview a complete tailored ensemble before cutting a single yard.
          </p>
        </div>

        <button
          type="button"
          onClick={handleLoadSampleUnstitched}
          className="btn-outline-gold rounded-xl px-4 py-2 text-xs font-medium cursor-pointer"
        >
          Load Sample 3-Piece Fabric Set
        </button>
      </div>

      {/* Honest Digital Preview Disclaimer */}
      <div className="flex items-start gap-2.5 rounded-2xl border border-white/10 bg-[#121217] px-4 py-3 text-xs text-[#C8B9A3]">
        <Info className="h-4 w-4 shrink-0 text-[#D4AE60] mt-0.5" />
        <p>
          <strong>Digital Tailoring Preview:</strong> This studio creates a digital tailoring specification and AI preview to guide your tailor. It does not dispatch physical stitching unless an external tailoring partner is connected.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Multi-Slot Fabric Photography Uploader */}
        <div className="lg:col-span-7 space-y-5">
          <div className="atelier-card rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-editorial text-xl font-semibold text-[#FBF7F0]">
                1. Upload Unstitched Fabric Pieces (Up to 10 Slots)
              </h2>
              <span
                className={`rounded-full px-3 py-0.5 text-[11px] font-medium ${
                  manifest.validationStatus === 'validated'
                    ? 'bg-emerald-500/15 text-emerald-300'
                    : 'bg-amber-500/15 text-amber-200'
                }`}
              >
                {manifest.validationStatus === 'validated'
                  ? 'All Required Pieces Attached'
                  : `Missing: ${manifest.missingComponents.join(', ')}`}
              </span>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {FABRIC_SLOTS.map((slot) => {
                const isReq = slot.required && !(config.audience === 'men' && slot.key === 'dupatta');
                const uploaded = slots[slot.key];
                return (
                  <label
                    key={slot.key}
                    className={`flex items-center gap-3 rounded-xl border p-3 cursor-pointer transition ${
                      uploaded
                        ? 'border-emerald-500/35 bg-emerald-500/[0.06]'
                        : isReq
                          ? 'border-[#D4AE60]/30 bg-[#0B0B0E] hover:border-[#D4AE60]/60'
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
                      <p className="text-[10px] text-[#9C9386]">
                        {uploaded ? 'Photo ready' : isReq ? 'Required for complete outfit' : 'Optional detail'}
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

          {/* Step 2: Bespoke Stitching & Design Configuration */}
          <div className="atelier-card rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-editorial text-xl font-semibold text-[#FBF7F0]">
                2. Tailoring Blueprint &amp; Cut Selection
              </h2>
              <div className="inline-flex rounded-xl border border-white/10 bg-[#0B0B0D] p-1">
                {(['women', 'men', 'children'] as const).map((aud) => (
                  <button
                    key={aud}
                    type="button"
                    onClick={() =>
                      setConfig((c) => ({
                        ...c,
                        audience: aud,
                        shirtStyle: AUDIENCE_STYLES[aud][0],
                      }))
                    }
                    className={`rounded-lg px-3 py-1 text-xs capitalize font-medium cursor-pointer ${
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

            <div>
              <label className="block text-xs text-[#C8B9A3] mb-1">Project Title</label>
              <input
                type="text"
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                placeholder="e.g., Eid Emerald Silk 3-Piece Anarkali"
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
                <label className="block text-xs text-[#C8B9A3] mb-1">Neckline</label>
                <select
                  value={config.neckline}
                  onChange={(e) => setConfig({ ...config, neckline: e.target.value })}
                  className="input-atelier w-full rounded-xl px-3 py-2 text-xs"
                >
                  <option>Embroidered V-Slit / Round Gala</option>
                  <option>Ban / Mandarin Collar</option>
                  <option>Boat Neckline with Piping</option>
                  <option>Sweetheart Heritage Cut</option>
                  <option>Classic Menswear Sherwani Collar</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#C8B9A3] mb-1">Sleeve Style</label>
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
                <label className="block text-xs text-[#C8B9A3] mb-1">Cuffs &amp; Hem (Daman)</label>
                <input
                  type="text"
                  value={`${config.cuffs} · ${config.hem}`}
                  onChange={(e) => setConfig({ ...config, hem: e.target.value })}
                  className="input-atelier w-full rounded-xl px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs text-[#C8B9A3] mb-1">Trouser / Shalwar Design</label>
                <select
                  value={config.trouserStyle}
                  onChange={(e) => setConfig({ ...config, trouserStyle: e.target.value })}
                  className="input-atelier w-full rounded-xl px-3 py-2 text-xs"
                >
                  <option>Cigarette Pants</option>
                  <option>Classic Pakistani Shalwar</option>
                  <option>Wide-Leg Culottes / Palazzo</option>
                  <option>Gharara / Sharara</option>
                  <option>Tulip Shalwar</option>
                  <option>Straight Tailored Trousers</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#C8B9A3] mb-1">Dupatta Finishing</label>
                <select
                  value={config.dupattaStyle}
                  onChange={(e) => setConfig({ ...config, dupattaStyle: e.target.value })}
                  className="input-atelier w-full rounded-xl px-3 py-2 text-xs"
                >
                  <option>Four-Sided Kiran &amp; Lace Border</option>
                  <option>Scalloped Cutwork Organza</option>
                  <option>Silk Facing (Palta) with Tassels</option>
                  <option>None (Menswear / 2-Piece)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#C8B9A3] mb-1">Fit Preference</label>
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
              <div>
                <label className="block text-xs text-[#C8B9A3] mb-1">Border Placement</label>
                <input
                  type="text"
                  value={config.borderPlacement}
                  onChange={(e) => setConfig({ ...config, borderPlacement: e.target.value })}
                  className="input-atelier w-full rounded-xl px-3 py-2 text-xs"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Right: Digital Tailoring Summary & Actions */}
        <div className="lg:col-span-5 space-y-5">
          <div className="atelier-card-gold rounded-2xl p-5 space-y-4">
            <div className="flex items-center gap-2 text-[#E2C37E]">
              <Scissors className="h-5 w-5" />
              <h2 className="font-editorial text-xl font-semibold text-[#FBF7F0]">
                Tailoring Dossier &amp; Preview
              </h2>
            </div>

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
                <span className="text-[#9C9386]">Trouser / Bottom</span>
                <span className="text-[#F5EFE6]">{config.trouserStyle}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#9C9386]">Dupatta</span>
                <span className="text-[#F5EFE6]">{config.dupattaStyle}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#9C9386]">Fabric Pieces Uploaded</span>
                <span className="text-emerald-300 font-medium">{Object.keys(slots).length} / 10</span>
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
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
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
                {submitting ? 'Validating & Submitting...' : '1. Generate Digital Tailoring Preview'}
              </button>

              <button
                type="button"
                onClick={() => navigate('/try-on')}
                className="btn-outline-gold flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-medium cursor-pointer"
              >
                <span>2. Proceed to Virtual Try-On Studio</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                onClick={handleSaveToUnstitchedWardrobe}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/12 bg-white/[0.03] py-2.5 text-xs text-[#E4D7C3] hover:bg-white/[0.07] transition cursor-pointer"
              >
                <BookmarkPlus className="h-3.5 w-3.5 text-[#D4AE60]" />
                Save Unstitched Blueprint to My Wardrobe
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
