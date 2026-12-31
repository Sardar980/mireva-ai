import { useState } from 'react';
import { toast } from 'sonner';
import { Camera, Upload, Sparkles, ShieldCheck, KeyRound } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { PHOTOSHOOT_BACKDROPS } from '@/data/fallbackCatalogue';
import { invokeMirevaAI } from '@/lib/aiGateway';
import { supabase, validateImageFile } from '@/lib/supabase';
import { BeforeAfterSlider } from '@/components/BeforeAfterSlider';

const FRAMINGS = ['Full-Body Editorial (3:4)', 'Three-Quarter Couture (4:5)', 'Portrait Close-Up (1:1)', 'Widescreen Magazine Cover (16:9)'];
const COMPOSITIONS = ['Centered Architectural Symmetry', 'Rule-of-Thirds Runway Stride', 'Soft Golden Rim Depth-of-Field', 'Editorial Magazine High Contrast'];

export function PhotoshootPage() {
  const { user } = useAuth();
  const { language } = useLanguage();
  const [backdropId, setBackdropId] = useState<string>(PHOTOSHOOT_BACKDROPS[0].id);
  const [framing, setFraming] = useState(FRAMINGS[0]);
  const [composition, setComposition] = useState(COMPOSITIONS[0]);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [outputUrl, setOutputUrl] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const activeBackdrop = PHOTOSHOOT_BACKDROPS.find((b) => b.id === backdropId) || PHOTOSHOOT_BACKDROPS[0];

  const handlePhotoSelect = (file: File) => {
    const err = validateImageFile(file);
    if (err) {
      toast.error(err);
      return;
    }
    setPhotoPreview(URL.createObjectURL(file));
    setOutputUrl(null);
  };

  const handleGenerate = async () => {
    setNotice(null);
    if (!photoPreview) {
      toast.error('Please upload a photograph first.');
      return;
    }
    if (!user) {
      toast.error('Sign in to run Luxury Photoshoot generation.');
      return;
    }

    setRunning(true);
    await supabase.from('mireva_tryon_jobs').insert({
      user_id: user.id,
      job_type: 'photoshoot',
      person_category: 'women',
      status: 'preparing_outfit',
      backdrop_preset: activeBackdrop.id,
      styling_prompt: `Place subject in ${activeBackdrop.name} (${activeBackdrop.lighting}), framing: ${framing}, composition: ${composition}. Strictly preserve face, identity, hair, and clothing without alteration.`,
    });

    const res = await invokeMirevaAI({
      action: 'photoshoot',
      backdropPreset: activeBackdrop.id,
      prompt: `Background: ${activeBackdrop.name}. Framing: ${framing}. Composition: ${composition}. Do not modify facial identity.`,
      language,
    });

    setRunning(false);
    if (!res.ok) {
      setNotice(res.error || 'Photoshoot background synthesis requires configured server AI credentials.');
      return;
    }
    if (res.outputImageUrl) setOutputUrl(res.outputImageUrl);
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#D4AE60]">
          Editorial Environment Synthesis · 11 Luxury Sets
        </p>
        <h1 className="font-editorial text-3xl font-semibold text-[#FBF7F0] sm:text-4xl">
          Luxury Photoshoot &amp; Background Studio
        </h1>
        <p className="mt-1 text-sm text-[#A89E90]">
          Transform your backdrop into a Traditional Pakistani Haveli, Luxury Palace, Eid Courtyard, or Editorial Magazine Studio while locking your facial identity.
        </p>
      </div>

      <div className="flex items-center gap-2 rounded-xl border border-[#D4AE60]/20 bg-[#D4AE60]/[0.06] px-4 py-2.5 text-xs text-[#E4D7C3]">
        <ShieldCheck className="h-4 w-4 text-[#E2C37E] shrink-0" />
        <span>Identity Preservation Lock: Background replacement strictly instructs the AI model not to alter your face, skin tone, hair, or outfit.</span>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 space-y-5">
          <div className="atelier-card rounded-2xl p-5 space-y-3">
            <h2 className="font-editorial text-xl font-semibold text-[#FBF7F0]">
              1. Choose Luxury Photoshoot Backdrop
            </h2>
            <div className="grid gap-3 grid-cols-2 sm:grid-cols-3">
              {PHOTOSHOOT_BACKDROPS.map((bg) => (
                <button
                  key={bg.id}
                  type="button"
                  onClick={() => setBackdropId(bg.id)}
                  className={`group overflow-hidden rounded-xl border text-start transition cursor-pointer ${
                    backdropId === bg.id
                      ? 'border-[#D4AE60] ring-2 ring-[#D4AE60]/30'
                      : 'border-white/10 hover:border-white/25'
                  }`}
                >
                  <img src={bg.image} alt={bg.name} className="h-20 w-full object-cover" />
                  <div className="p-2 bg-[#0C0C10]">
                    <p className="text-[11px] font-medium text-[#F5EFE6] line-clamp-1">
                      {language === 'ur' ? bg.nameUr : bg.name}
                    </p>
                    <p className="text-[10px] text-[#9C9386] line-clamp-1">{bg.lighting}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="atelier-card rounded-2xl p-5 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs text-[#C8B9A3] mb-1">Framing Ratio</label>
              <select
                value={framing}
                onChange={(e) => setFraming(e.target.value)}
                className="input-atelier w-full rounded-xl px-3 py-2 text-xs"
              >
                {FRAMINGS.map((f) => <option key={f}>{f}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#C8B9A3] mb-1">Lighting &amp; Composition</label>
              <select
                value={composition}
                onChange={(e) => setComposition(e.target.value)}
                className="input-atelier w-full rounded-xl px-3 py-2 text-xs"
              >
                {COMPOSITIONS.map((c) => <option key={c}>{c}</option>)}
              </select>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 atelier-card-gold rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2 text-[#E2C37E]">
            <Camera className="h-5 w-5" />
            <h2 className="font-editorial text-xl font-semibold text-[#FBF7F0]">
              Subject Upload &amp; Comparison
            </h2>
          </div>

          <label className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#D4AE60]/35 bg-[#0B0B0D] p-5 text-center cursor-pointer hover:border-[#D4AE60]/60">
            <Upload className="h-5 w-5 text-[#D4AE60] mb-1.5" />
            <span className="text-xs text-[#F5EFE6]">Upload Subject Photograph</span>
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
            <BeforeAfterSlider
              beforeUrl={photoPreview}
              afterUrl={outputUrl}
              beforeLabel="Original Background"
              afterLabel={activeBackdrop.name}
            />
          ) : photoPreview ? (
            <div className="grid grid-cols-2 gap-2">
              <img src={photoPreview} alt="Uploaded subject" className="h-44 w-full rounded-xl object-cover" />
              <img src={activeBackdrop.image} alt={activeBackdrop.name} className="h-44 w-full rounded-xl object-cover" />
            </div>
          ) : (
            <img
              src={activeBackdrop.image}
              alt={activeBackdrop.name}
              className="h-44 w-full rounded-xl object-cover border border-white/10"
            />
          )}

          {notice && (
            <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-3.5 text-xs text-amber-100 flex items-start gap-2">
              <KeyRound className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{notice}</span>
            </div>
          )}

          <button
            type="button"
            disabled={running}
            onClick={handleGenerate}
            className="btn-gold w-full rounded-xl py-3 text-xs inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Sparkles className="h-4 w-4" />
            {running ? 'Rendering Photoshoot...' : `Generate ${activeBackdrop.name} Photoshoot`}
          </button>
        </div>
      </div>
    </div>
  );
}
