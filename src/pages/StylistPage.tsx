import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Palette, Sparkles, Sun, CloudRain, Snowflake, Compass, Info } from 'lucide-react';
import { OFFLINE_FALLBACK_CATALOGUE } from '@/data/fallbackCatalogue';

const UNDERTONE_PALETTES = {
  warm: {
    label: 'Warm Golden Undertone',
    colors: ['#D4AE60', '#0F4C3A', '#8B1E24', '#F5EFE6', '#C18C5D'],
    names: ['Champagne Gold', 'Emerald Green', 'Crimson Velvet', 'Warm Ivory', 'Camel'],
    metals: 'Antique Gold & Warm Brass Jewellery',
    tip: 'Rich jewel greens, warm ivories, rust, and antique gold zardozi naturally harmonize with warm golden tones.',
  },
  cool: {
    label: 'Cool Rosé / Porcelain Undertone',
    colors: ['#1E3A5F', '#7B1E3B', '#2C2C34', '#E5E7EB', '#8C6D8A'],
    names: ['Royal Sapphire', 'Deep Berry', 'Charcoal Silk', 'Crisp Pearl', 'Dusty Mauve'],
    metals: 'Silver, Platinum, Polki & Pearl Jewellery',
    tip: 'Jewel blues, crisp pearl whites, berry wine, and cool silver-thread embroidery provide luminous contrast.',
  },
  neutral: {
    label: 'Neutral Balanced Undertone',
    colors: ['#D8B46A', '#9E8C7A', '#1A1A1F', '#E8DDD0', '#5E7461'],
    names: ['Soft Champagne', 'Warm Taupe', 'Obsidian Black', 'Alabaster Beige', 'Powder Sage'],
    metals: 'Brushed Gold, Rose Gold & Champagne Pearls',
    tip: 'Neutral undertones wear both warm champagne silk and obsidian monochrome effortlessly.',
  },
  olive: {
    label: 'Warm Olive / Wheatish Undertone',
    colors: ['#0B3D2E', '#B5893B', '#6E1423', '#EFE6D5', '#3B2F2F'],
    names: ['Midnight Emerald', 'Burnished Gold', 'Maroon', 'Cream Silk', 'Espresso'],
    metals: 'Kundan Gold & Emerald Stone Accents',
    tip: 'Deep forest emerald, burnished gold, maroon bridal velvet, and soft cream elevate olive skin tones beautifully.',
  },
};

export function StylistPage() {
  const [undertone, setUndertone] = useState<keyof typeof UNDERTONE_PALETTES>('warm');
  const [occasion, setOccasion] = useState('Wedding');
  const [weather, setWeather] = useState<'warm' | 'mild' | 'cold'>('mild');
  const [budget, setBudget] = useState<'accessible' | 'luxury' | 'couture'>('luxury');
  const [travelDays, setTravelDays] = useState(5);

  const palette = UNDERTONE_PALETTES[undertone];

  const recommendations = useMemo(() => {
    return OFFLINE_FALLBACK_CATALOGUE.filter((item) => {
      const budgetMatch =
        budget === 'accessible'
          ? item.price_pkr <= 25000
          : budget === 'luxury'
            ? item.price_pkr <= 60000
            : true;
      return budgetMatch;
    }).slice(0, 4);
  }, [budget]);

  const weatherAdvice =
    weather === 'warm'
      ? 'Choose breathable Swiss lawn, Egyptian cotton-silk, and whisper-light chiffon dupattas.'
      : weather === 'cold'
        ? 'Layer 9000 micro-velvet shawls, raw silk, camel cashmere overshirts, and lined jamawar waistcoats.'
        : 'Raw silk 3-piece ensembles, Korean silk crepe abayas, and lightweight wool-silk blazers adapt smoothly from day to evening.';

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#D4AE60]">
          Personalized Styling Intelligence
        </p>
        <h1 className="font-editorial text-3xl font-semibold text-[#FBF7F0] sm:text-4xl">
          AI Personal Stylist
        </h1>
        <p className="mt-1 text-sm text-[#A89E90]">
          Curate occasion looks, color harmonies, weather-smart layering, accessories, and travel capsules tailored to your preferences.
        </p>
      </div>

      {/* Explicit Non-Medical Disclaimer */}
      <div className="flex items-start gap-2.5 rounded-2xl border border-white/10 bg-[#121217] px-4 py-3 text-xs text-[#C8B9A3]">
        <Info className="h-4 w-4 shrink-0 text-[#D4AE60] mt-0.5" />
        <p>
          <strong>Visual Styling Guidance Only:</strong> Undertone and color analysis in MIRÉVA AI is strictly non-medical fashion styling guidance and is never a dermatological or medical assessment.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Controls */}
        <div className="lg:col-span-5 atelier-card rounded-2xl p-5 space-y-5">
          <div>
            <label className="block text-xs font-medium text-[#D8CBB8] mb-2">
              1. Visual Skin Undertone Palette
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(Object.keys(UNDERTONE_PALETTES) as Array<keyof typeof UNDERTONE_PALETTES>).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setUndertone(key)}
                  className={`rounded-xl px-3 py-2 text-xs capitalize font-medium border cursor-pointer ${
                    undertone === key
                      ? 'border-[#D4AE60] bg-[#D4AE60]/15 text-[#F0D9A7]'
                      : 'border-white/10 bg-[#0B0B0D] text-[#C8B9A3]'
                  }`}
                >
                  {key}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#D8CBB8] mb-2">2. Occasion Styling</label>
            <div className="flex flex-wrap gap-1.5">
              {['Wedding', 'Eid', 'Office', 'Daily Casual', 'Evening Formal', 'Travel'].map((occ) => (
                <button
                  key={occ}
                  type="button"
                  onClick={() => setOccasion(occ)}
                  className={`rounded-lg px-3 py-1.5 text-xs cursor-pointer ${
                    occasion === occ
                      ? 'bg-[#D4AE60] text-[#0B0B0D] font-semibold'
                      : 'border border-white/10 bg-[#0B0B0D] text-[#C8B9A3]'
                  }`}
                >
                  {occ}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#D8CBB8] mb-2">3. Weather &amp; Season</label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'warm', label: 'Warm / Summer', icon: Sun },
                { id: 'mild', label: 'Spring / Mild', icon: CloudRain },
                { id: 'cold', label: 'Cold / Winter', icon: Snowflake },
              ].map((w) => {
                const Icon = w.icon;
                return (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => setWeather(w.id as 'warm' | 'mild' | 'cold')}
                    className={`rounded-xl p-2.5 text-[11px] flex flex-col items-center gap-1 border cursor-pointer ${
                      weather === w.id
                        ? 'border-[#D4AE60] bg-[#D4AE60]/15 text-[#F0D9A7]'
                        : 'border-white/10 bg-[#0B0B0D] text-[#C8B9A3]'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{w.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#D8CBB8] mb-2">4. Budget Tier</label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'accessible', label: 'Under 25K PKR' },
                { id: 'luxury', label: '25K–60K PKR' },
                { id: 'couture', label: 'Haute Couture' },
              ].map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setBudget(b.id as 'accessible' | 'luxury' | 'couture')}
                  className={`rounded-xl py-2 px-2 text-[11px] border cursor-pointer ${
                    budget === b.id
                      ? 'border-[#D4AE60] bg-[#D4AE60]/15 text-[#F0D9A7]'
                      : 'border-white/10 bg-[#0B0B0D] text-[#C8B9A3]'
                  }`}
                >
                  {b.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#D8CBB8] mb-1">
              5. Travel Wardrobe Planner ({travelDays} Days)
            </label>
            <input
              type="range"
              min={2}
              max={14}
              value={travelDays}
              onChange={(e) => setTravelDays(Number(e.target.value))}
              className="w-full accent-[#D4AE60]"
            />
            <p className="mt-1 text-[11px] text-[#9C9386]">
              Capsule formula: {Math.ceil(travelDays * 0.6)} tops/kurtas · {Math.max(2, Math.ceil(travelDays * 0.35))} trousers · {Math.max(1, Math.ceil(travelDays / 4))} formal statement outfit(s) · 2 versatile footwear pairs.
            </p>
          </div>
        </div>

        {/* Recommendations Output */}
        <div className="lg:col-span-7 space-y-5">
          <div className="atelier-card-gold rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-2 text-[#E2C37E]">
              <Palette className="h-5 w-5" />
              <h2 className="font-editorial text-2xl font-semibold text-[#FBF7F0]">
                {palette.label} · {occasion} Capsule
              </h2>
            </div>

            <div className="grid grid-cols-5 gap-2">
              {palette.colors.map((hex, i) => (
                <div key={hex} className="space-y-1 text-center">
                  <div
                    className="h-12 w-full rounded-xl border border-white/15 shadow-inner"
                    style={{ backgroundColor: hex }}
                  />
                  <p className="text-[10px] text-[#D8CBB8]">{palette.names[i]}</p>
                </div>
              ))}
            </div>

            <div className="space-y-2 text-xs text-[#E4D7C3]">
              <p>
                <strong className="text-[#E2C37E]">Color Harmony:</strong> {palette.tip}
              </p>
              <p>
                <strong className="text-[#E2C37E]">Fabric &amp; Weather Guidance:</strong> {weatherAdvice}
              </p>
              <p>
                <strong className="text-[#E2C37E]">Matching Jewellery &amp; Metals:</strong> {palette.metals}
              </p>
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              <Link to="/try-on" className="btn-gold rounded-xl px-4 py-2 text-xs inline-flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5" /> Try Recommended Look
              </Link>
              <Link to="/assistant" className="btn-outline-gold rounded-xl px-4 py-2 text-xs inline-flex items-center gap-1.5">
                <Compass className="h-3.5 w-3.5" /> Ask MIRÉVA AI Stylist
              </Link>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {recommendations.map((item) => (
              <Link
                key={item.id}
                to={`/catalogue?item=${item.slug}`}
                className="atelier-card rounded-2xl p-3 flex gap-3 hover:border-[#D4AE60]/40"
              >
                <img src={item.image_url} alt={item.name} className="h-24 w-20 rounded-xl object-cover shrink-0" />
                <div className="min-w-0 flex flex-col justify-between">
                  <div>
                    <p className="text-[10px] text-[#D4AE60]">{item.category}</p>
                    <h3 className="font-editorial text-base font-semibold text-[#FBF7F0] line-clamp-1">
                      {item.name}
                    </h3>
                    <p className="text-[11px] text-[#9C9386] line-clamp-2">{item.fabric}</p>
                  </div>
                  <p className="text-xs font-semibold text-[#E2C37E]">
                    PKR {Number(item.price_pkr).toLocaleString()}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
