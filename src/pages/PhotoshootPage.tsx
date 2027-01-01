import { useState } from 'react';
import { toast } from 'sonner';
import {
  Camera,
  Upload,
  Sparkles,
  ShieldCheck,
  KeyRound,
  ZoomIn,
  Download,
  BookmarkPlus,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { LUXURY_WALLPAPERS } from '@/data/wallpapers';
import { WallpaperLibrary, type SelectedBackdrop } from '@/components/WallpaperLibrary';
import { invokeMirevaAI } from '@/lib/aiGateway';
import { supabase, uploadPrivateImage, validateImageFile } from '@/lib/supabase';
import { BeforeAfterSlider } from '@/components/BeforeAfterSlider';
import { ImageZoomModal } from '@/components/ImageZoomModal';

const FRAMINGS = [
  'Full-Body Editorial (3:4)',
  'Three-Quarter Couture (4:5)',
  'Portrait Close-Up (1:1)',
  'Widescreen Magazine Cover (16:9)',
];
const COMPOSITIONS = [
  'Centered Architectural Symmetry',
  'Rule-of-Thirds Runway Stride',
  'Soft Golden Rim Depth-of-Field',
  'Editorial Magazine High Contrast',
];

export function PhotoshootPage() {
  const { user } = useAuth();
  const { language } = useLanguage();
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
  const [uploadingCustom, setUploadingCustom] = useState(false);

  const [framing, setFraming] = useState(FRAMINGS[0]);
  const [composition, setComposition] = useState(COMPOSITIONS[0]);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [photoStoragePath, setPhotoStoragePath] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [outputUrl, setOutputUrl] = useState<string | null>(null);
  const [outputStoragePath, setOutputStoragePath] = useState<string | null>(null);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [running, setRunning] = useState(false);
  const [notice, setNotice] = useState<{ message: string; instructions?: string } | null>(null);

  const handlePhotoSelect = async (file: File) => {
    const err = validateImageFile(file);
    if (err) {
      toast.error(err);
      return;
    }
    setPhotoPreview(URL.createObjectURL(file));
    setOutputUrl(null);
    setOutputStoragePath(null);

    if (user) {
      try {
        setUploadingPhoto(true);
        const uploaded = await uploadPrivateImage('mireva-user-photos', user.id, file, 'photoshoot');
        setPhotoStoragePath(uploaded.path);
        toast.success('Subject photo uploaded privately');
      } catch (uploadErr) {
        toast.error(uploadErr instanceof Error ? uploadErr.message : 'Private upload failed');
      } finally {
        setUploadingPhoto(false);
      }
    }
  };

  const handleCustomBackdropUpload = async (file: File) => {
    const localUrl = URL.createObjectURL(file);
    let storagePath: string | undefined;
    if (user) {
      try {
        setUploadingCustom(true);
        const up = await uploadPrivateImage('mireva-garments', user.id, file, 'custom-backdrop');
        storagePath = up.path;
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'Custom scene upload failed');
        return;
      } finally {
        setUploadingCustom(false);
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
    toast.success('Custom scene added and selected');
  };

  const handleGenerate = async () => {
    setNotice(null);
    if (!photoPreview) {
      toast.error('Please upload a subject photograph first.');
      return;
    }
    if (!user) {
      toast.error('Sign in to run Luxury Photoshoot generation.');
      return;
    }

    setRunning(true);
    const prompt = `Place subject in ${selectedBackdrop.name} (${selectedBackdrop.lighting}), framing: ${framing}, composition: ${composition}. Strictly preserve face, identity, hair, and clothing without alteration.`;

    const { data: jobRow } = await supabase
      .from('mireva_tryon_jobs')
      .insert({
        user_id: user.id,
        job_type: 'photoshoot',
        person_category: 'women',
        status: 'generating',
        source_photo_path: photoStoragePath,
        backdrop_preset: selectedBackdrop.id,
        styling_prompt: prompt,
      })
      .select('id')
      .single();

    const res = await invokeMirevaAI({
      action: 'photoshoot',
      jobId: jobRow?.id,
      sourcePhotoPath: photoStoragePath,
      backdropPreset: selectedBackdrop.name,
      backdropStoragePath: selectedBackdrop.isCustom ? selectedBackdrop.storagePath || null : null,
      backdropImageUrl: !selectedBackdrop.isCustom ? selectedBackdrop.image : null,
      lightingStyle: selectedBackdrop.lighting,
      cameraComposition: `${framing} · ${composition}`,
      prompt,
      language,
    });

    setRunning(false);
    if (!res.ok) {
      if (jobRow?.id) {
        await supabase
          .from('mireva_tryon_jobs')
          .update({ status: 'failed', error_message: res.error || 'Provider error' })
          .eq('id', jobRow.id);
      }
      setNotice({
        message: res.error || 'Photoshoot background synthesis requires configured server AI credentials.',
        instructions: res.setupInstructions,
      });
      return;
    }
    if (res.outputImageUrl) {
      setOutputUrl(res.outputImageUrl);
      setOutputStoragePath(res.outputStoragePath || null);
      toast.success('Luxury Photoshoot generated and saved privately!');
    }
  };

  const handleSaveToPortfolio = async () => {
    if (!user || !outputUrl) return;
    const { error } = await supabase.from('mireva_wardrobe_items').insert({
      user_id: user.id,
      section: 'ai_looks',
      name: `${selectedBackdrop.name} Photoshoot — ${new Date().toLocaleDateString()}`,
      category: 'Luxury Photoshoot',
      color: selectedBackdrop.lighting,
      fabric: framing,
      notes: `${selectedBackdrop.name} · ${composition}`,
      image_path: outputStoragePath,
      external_image_url: outputStoragePath ? null : outputUrl,
      metadata: { backdrop: selectedBackdrop, framing, composition },
    });
    if (error) toast.error(error.message);
    else toast.success('Saved to My Digital Wardrobe → AI Generated Looks');
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#D4AE60]">
          Editorial Environment Synthesis · 12 Bespoke Luxury Sets + Custom Scenes
        </p>
        <h1 className="font-editorial text-3xl font-semibold text-[#FBF7F0] sm:text-4xl">
          Premium Wallpaper &amp; Luxury Photoshoot Studio
        </h1>
        <p className="mt-1 text-sm text-[#A89E90]">
          Browse couture fashion studios, Pakistani havelis, bridal pavilions, international runways, boutiques, gardens, and luxury hotels—or upload your own custom scene.
        </p>
      </div>

      <div className="flex items-center gap-2 rounded-xl border border-[#D4AE60]/20 bg-[#D4AE60]/[0.06] px-4 py-2.5 text-xs text-[#E4D7C3]">
        <ShieldCheck className="h-4 w-4 text-[#E2C37E] shrink-0" />
        <span>
          Identity Preservation Lock: Background synthesis preserves your face, skin tone, hair, and outfit while matching ambient light and shadows to the chosen environment.
        </span>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 space-y-5">
          <div className="atelier-card rounded-2xl p-5 space-y-4">
            <h2 className="font-editorial text-xl font-semibold text-[#FBF7F0]">
              1. Luxury Wallpaper &amp; Scene Library
            </h2>
            <WallpaperLibrary
              selectedId={selectedBackdrop.id}
              customBackdrop={customBackdrop}
              onSelect={setSelectedBackdrop}
              onCustomUpload={handleCustomBackdropUpload}
              uploadingCustom={uploadingCustom}
            />
          </div>

          <div className="atelier-card rounded-2xl p-5 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs text-[#C8B9A3] mb-1">Framing Ratio</label>
              <select
                value={framing}
                onChange={(e) => setFraming(e.target.value)}
                className="input-atelier w-full rounded-xl px-3 py-2 text-xs"
              >
                {FRAMINGS.map((f) => (
                  <option key={f}>{f}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#C8B9A3] mb-1">Lighting &amp; Composition</label>
              <select
                value={composition}
                onChange={(e) => setComposition(e.target.value)}
                className="input-atelier w-full rounded-xl px-3 py-2 text-xs"
              >
                {COMPOSITIONS.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 atelier-card-3d rounded-2xl p-5 space-y-4 h-fit">
          <div className="flex items-center gap-2 text-[#E2C37E]">
            <Camera className="h-5 w-5" />
            <h2 className="font-editorial text-xl font-semibold text-[#FBF7F0]">
              Subject Upload &amp; Comparison
            </h2>
          </div>

          <label className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#D4AE60]/35 bg-[#0B0B0D] p-5 text-center cursor-pointer hover:border-[#D4AE60]/60 transition">
            <Upload className="h-5 w-5 text-[#D4AE60] mb-1.5" />
            <span className="text-xs font-medium text-[#F5EFE6]">
              {uploadingPhoto ? 'Uploading privately...' : 'Upload Subject Photograph'}
            </span>
            <span className="mt-1 text-[10px] text-[#8E8578]">JPEG, PNG, WebP · Private RLS Storage</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handlePhotoSelect(f);
              }}
              className="hidden"
            />
          </label>

          {photoPreview && outputUrl ? (
            <div className="space-y-3">
              <BeforeAfterSlider
                beforeUrl={photoPreview}
                afterUrl={outputUrl}
                beforeLabel="Original Background"
                afterLabel={selectedBackdrop.name}
              />
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setZoomOpen(true)}
                  className="btn-outline-gold rounded-xl py-2 text-xs flex items-center justify-center gap-1 cursor-pointer"
                >
                  <ZoomIn className="h-3.5 w-3.5" /> Zoom
                </button>
                <a
                  href={outputUrl}
                  download="mireva-photoshoot.png"
                  className="btn-outline-gold rounded-xl py-2 text-xs flex items-center justify-center gap-1"
                >
                  <Download className="h-3.5 w-3.5" /> Download
                </a>
                <button
                  type="button"
                  onClick={handleSaveToPortfolio}
                  className="btn-gold rounded-xl py-2 text-xs flex items-center justify-center gap-1 cursor-pointer"
                >
                  <BookmarkPlus className="h-3.5 w-3.5" /> Save
                </button>
              </div>
            </div>
          ) : photoPreview ? (
            <div className="grid grid-cols-2 gap-2">
              <img src={photoPreview} alt="Uploaded subject" className="h-44 w-full rounded-xl object-cover object-top border border-white/10" />
              <img src={selectedBackdrop.image} alt={selectedBackdrop.name} className="h-44 w-full rounded-xl object-cover border border-[#D4AE60]/30" />
            </div>
          ) : (
            <div className="space-y-2">
              <img
                src={selectedBackdrop.image}
                alt={selectedBackdrop.name}
                className="h-48 w-full rounded-xl object-cover border border-[#D4AE60]/25"
              />
              <p className="text-xs text-[#E2C37E] font-medium">{selectedBackdrop.name}</p>
              <p className="text-[11px] text-[#9C9386]">{selectedBackdrop.lighting}</p>
            </div>
          )}

          {notice && (
            <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-3.5 text-xs text-amber-100 space-y-2">
              <div className="flex items-start gap-2">
                <KeyRound className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{notice.message}</span>
              </div>
              {notice.instructions && (
                <p className="font-mono text-[10px] rounded-lg bg-black/30 p-2 text-amber-200/90">
                  {notice.instructions}
                </p>
              )}
            </div>
          )}

          <button
            type="button"
            disabled={running}
            onClick={handleGenerate}
            className="btn-gold w-full rounded-xl py-3 text-xs inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Sparkles className="h-4 w-4" />
            {running ? 'Rendering Luxury Photoshoot...' : `Generate ${selectedBackdrop.name} Photoshoot`}
          </button>
        </div>
      </div>

      {zoomOpen && outputUrl && (
        <ImageZoomModal
          imageUrl={outputUrl}
          title={selectedBackdrop.name}
          subtitle={`${framing} · ${composition}`}
          onClose={() => setZoomOpen(false)}
        />
      )}
    </div>
  );
}
