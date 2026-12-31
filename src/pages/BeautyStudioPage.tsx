import { useState } from 'react';
import { toast } from 'sonner';
import { Sparkles, Upload, KeyRound, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { invokeMirevaAI } from '@/lib/aiGateway';
import { validateImageFile } from '@/lib/supabase';

const BEAUTY_MODULES = {
  hairstyle: ['Soft Hollywood Waves', 'Sleek Low Chignon', 'Textured Bridal Bun', 'Classic Side-Part Volume', 'Executive Tapered Cut'],
  hairColor: ['Natural Espresso', 'Warm Chestnut Balayage', 'Honey Champagne Highlights', 'Deep Jet Black', 'Soft Caramel'],
  makeup: ['Luminous Dewy Nude', 'Pakistani Soft Bridal Glam', 'Classic Champagne Smokey', 'Minimalist Everyday Glow'],
  lipstick: [
    { name: 'Velvet Rose Nude', hex: '#A76363' },
    { name: 'Royal Crimson', hex: '#8A1C26' },
    { name: 'Champagne Peach', hex: '#C78A71' },
    { name: 'Deep Berry Plum', hex: '#5D2036' },
    { name: 'Warm Terracotta', hex: '#A6523B' },
  ],
  eyeMakeup: ['Champagne Shimmer Wing', 'Antique Gold Cut-Crease', 'Soft Kohled Liner', 'Natural Tightline'],
  hijabAbaya: ['Flowing Turkish Chiffon Drape', 'Pinned Modest Silk Wrap', 'Champagne Open Abaya Layering', 'Formal Embellished Dupatta Drape'],
  glasses: ['Gold Rimless Aviator', 'Tortoiseshell Cat-Eye', 'Obsidian Architectural Square', 'Minimalist Round Titanium'],
  jewellery: ['Antique Kundan Choker & Jhumkas', 'Champagne Pearl Studs', 'Polki Bridal Matha Patti', 'Minimalist Gold Cuff & Watch'],
};

export function BeautyStudioPage() {
  const { user } = useAuth();
  const [portraitPreview, setPortraitPreview] = useState<string | null>(null);
  const [selected, setSelected] = useState({
    hairstyle: BEAUTY_MODULES.hairstyle[0],
    hairColor: BEAUTY_MODULES.hairColor[0],
    makeup: BEAUTY_MODULES.makeup[0],
    lipstick: BEAUTY_MODULES.lipstick[0].name,
    eyeMakeup: BEAUTY_MODULES.eyeMakeup[0],
    hijabAbaya: BEAUTY_MODULES.hijabAbaya[0],
    glasses: BEAUTY_MODULES.glasses[0],
    jewellery: BEAUTY_MODULES.jewellery[0],
  });
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const handlePortrait = (file: File) => {
    const err = validateImageFile(file);
    if (err) {
      toast.error(err);
      return;
    }
    setPortraitPreview(URL.createObjectURL(file));
  };

  const handlePreviewBeauty = async () => {
    setNotice(null);
    if (!portraitPreview) {
      toast.error('Upload a close-up portrait first.');
      return;
    }
    if (!user) {
      toast.error('Sign in to generate Beauty & Look previews.');
      return;
    }
    setBusy(true);
    const res = await invokeMirevaAI({
      action: 'beauty_look',
      prompt: `Beauty look styling (separate from garment try-on): Hairstyle=${selected.hairstyle}, HairColor=${selected.hairColor}, Makeup=${selected.makeup}, Lipstick=${selected.lipstick}, Eye=${selected.eyeMakeup}, Hijab/Abaya=${selected.hijabAbaya}, Eyewear=${selected.glasses}, Jewellery=${selected.jewellery}. Preserve natural facial structure.`,
    });
    setBusy(false);
    if (!res.ok) {
      setNotice(res.error || 'Beauty look synthesis requires configured server AI credentials.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#D4AE60]">
          Dedicated Beauty Pipeline · Independent of Garment Try-On
        </p>
        <h1 className="font-editorial text-3xl font-semibold text-[#FBF7F0] sm:text-4xl">
          Beauty &amp; Personal Look Studio
        </h1>
        <p className="mt-1 text-sm text-[#A89E90]">
          Explore hairstyles, hair tones, makeup, lipstick shades, hijab &amp; abaya draping, eyewear, and kundan jewellery matching.
        </p>
      </div>

      <div className="flex items-center gap-2 rounded-xl border border-[#D4AE60]/20 bg-[#D4AE60]/[0.06] px-4 py-2.5 text-xs text-[#E4D7C3]">
        <ShieldCheck className="h-4 w-4 text-[#E2C37E] shrink-0" />
        <span>Isolated Beauty Pipeline: Facial identity &amp; structure guardrails apply independently from clothing try-on.</span>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 atelier-card rounded-2xl p-5 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs text-[#C8B9A3] mb-1">Hairstyle Preview</label>
              <select
                value={selected.hairstyle}
                onChange={(e) => setSelected({ ...selected, hairstyle: e.target.value })}
                className="input-atelier w-full rounded-xl px-3 py-2 text-xs"
              >
                {BEAUTY_MODULES.hairstyle.map((v) => <option key={v}>{v}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#C8B9A3] mb-1">Hair Color Preview</label>
              <select
                value={selected.hairColor}
                onChange={(e) => setSelected({ ...selected, hairColor: e.target.value })}
                className="input-atelier w-full rounded-xl px-3 py-2 text-xs"
              >
                {BEAUTY_MODULES.hairColor.map((v) => <option key={v}>{v}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#C8B9A3] mb-1">Makeup Look</label>
              <select
                value={selected.makeup}
                onChange={(e) => setSelected({ ...selected, makeup: e.target.value })}
                className="input-atelier w-full rounded-xl px-3 py-2 text-xs"
              >
                {BEAUTY_MODULES.makeup.map((v) => <option key={v}>{v}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#C8B9A3] mb-1">Eye Makeup</label>
              <select
                value={selected.eyeMakeup}
                onChange={(e) => setSelected({ ...selected, eyeMakeup: e.target.value })}
                className="input-atelier w-full rounded-xl px-3 py-2 text-xs"
              >
                {BEAUTY_MODULES.eyeMakeup.map((v) => <option key={v}>{v}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#C8B9A3] mb-1">Hijab &amp; Abaya Styling</label>
              <select
                value={selected.hijabAbaya}
                onChange={(e) => setSelected({ ...selected, hijabAbaya: e.target.value })}
                className="input-atelier w-full rounded-xl px-3 py-2 text-xs"
              >
                {BEAUTY_MODULES.hijabAbaya.map((v) => <option key={v}>{v}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#C8B9A3] mb-1">Glasses / Eyewear</label>
              <select
                value={selected.glasses}
                onChange={(e) => setSelected({ ...selected, glasses: e.target.value })}
                className="input-atelier w-full rounded-xl px-3 py-2 text-xs"
              >
                {BEAUTY_MODULES.glasses.map((v) => <option key={v}>{v}</option>)}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs text-[#C8B9A3] mb-2">Lipstick Shade Palette</label>
            <div className="flex flex-wrap gap-2">
              {BEAUTY_MODULES.lipstick.map((lip) => (
                <button
                  key={lip.name}
                  type="button"
                  onClick={() => setSelected({ ...selected, lipstick: lip.name })}
                  className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs cursor-pointer ${
                    selected.lipstick === lip.name
                      ? 'border-[#D4AE60] bg-[#D4AE60]/15 text-[#F0D9A7]'
                      : 'border-white/10 bg-[#0B0B0D] text-[#C8B9A3]'
                  }`}
                >
                  <span className="h-3.5 w-3.5 rounded-full border border-white/25" style={{ backgroundColor: lip.hex }} />
                  <span>{lip.name}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs text-[#C8B9A3] mb-1">Jewellery &amp; Accessories Matching</label>
            <select
              value={selected.jewellery}
              onChange={(e) => setSelected({ ...selected, jewellery: e.target.value })}
              className="input-atelier w-full rounded-xl px-3 py-2 text-xs"
            >
              {BEAUTY_MODULES.jewellery.map((v) => <option key={v}>{v}</option>)}
            </select>
          </div>
        </div>

        <div className="lg:col-span-5 atelier-card-gold rounded-2xl p-5 space-y-4">
          <h2 className="font-editorial text-xl font-semibold text-[#FBF7F0]">
            Portrait &amp; Look Preview
          </h2>
          <label className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#D4AE60]/35 bg-[#0B0B0D] p-5 text-center cursor-pointer hover:border-[#D4AE60]/60">
            <Upload className="h-5 w-5 text-[#D4AE60] mb-1.5" />
            <span className="text-xs text-[#F5EFE6]">Upload Front-Facing Portrait</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handlePortrait(f);
              }}
              className="hidden"
            />
          </label>

          {portraitPreview && (
            <img
              src={portraitPreview}
              alt="Beauty portrait upload"
              className="h-56 w-full rounded-xl object-cover object-top border border-white/10"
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
            disabled={busy}
            onClick={handlePreviewBeauty}
            className="btn-gold w-full rounded-xl py-3 text-xs inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Sparkles className="h-4 w-4" />
            {busy ? 'Generating Beauty Look...' : 'Generate Beauty & Accessories Preview'}
          </button>
        </div>
      </div>
    </div>
  );
}
