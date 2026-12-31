import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Sparkles,
  Scissors,
  Shirt,
  Palette,
  Camera,
  Wand2,
  MessageSquareHeart,
  Store,
  ArrowUpRight,
  ShieldCheck,
  Ruler,
  BookOpen,
} from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import { OFFLINE_FALLBACK_CATALOGUE } from '@/data/fallbackCatalogue';
import type { CatalogueItem } from '@/types/mireva';

export function HomePage() {
  const { language, t } = useLanguage();
  const { user } = useAuth();
  const [featured, setFeatured] = useState<CatalogueItem[]>(OFFLINE_FALLBACK_CATALOGUE.slice(0, 4));

  useEffect(() => {
    supabase
      .from('mireva_catalogue_items')
      .select('*')
      .eq('is_published', true)
      .eq('is_featured', true)
      .limit(4)
      .then(({ data }) => {
        if (data && data.length > 0) setFeatured(data as CatalogueItem[]);
      });
  }, []);

  const studios = [
    {
      to: '/try-on',
      icon: Sparkles,
      title: t('navTryOn'),
      desc:
        language === 'ur'
          ? 'اپنی تصویر پر مکمل ملبوسات ٹرائی کریں — شناخت کے تحفظ اور مکمل سوٹ ویلیڈیشن کے ساتھ۔'
          : 'Try complete outfits on your own photograph with multi-piece garment manifest validation and facial identity guardrails.',
      tag: 'Core Studio',
    },
    {
      to: '/fabric-studio',
      icon: Scissors,
      title: t('navFabric'),
      desc:
        language === 'ur'
          ? 'دکان سے خریدے گئے اَن سٹچڈ کپڑے، بارڈر، لیس اور کڑھائی کو سلائی شدہ ڈیزائن میں دیکھیں۔'
          : 'Upload front, back, sleeve, trouser, dupatta, border, and neckline fabrics for bespoke Pakistani tailoring previews.',
      tag: 'Pakistani Atelier',
    },
    {
      to: '/wardrobe',
      icon: Shirt,
      title: t('navWardrobe'),
      desc:
        language === 'ur'
          ? 'سلائی شدہ، اَن سٹچڈ، محفوظ لکس اور موسمی کلیکشن کو ایک ذاتی ڈیجیٹل الماری میں منظم کریں۔'
          : 'Organize stitched garments, unstitched fabrics, saved outfits, AI looks, and seasonal pieces across 9 cloud-synced sections.',
      tag: 'Private Cloud',
    },
    {
      to: '/assistant',
      icon: MessageSquareHeart,
      title: t('navAssistant'),
      desc:
        language === 'ur'
          ? 'اردو اور انگلش میں فیشن، کپڑے، سلائی اور سائز کے لیے ذاتی اے آئی مشیر۔'
          : 'Bilingual Urdu & English fashion advisor connected to your wardrobe, body size guide, and luxury catalogue.',
      tag: 'Urdu + English',
    },
    {
      to: '/stylist',
      icon: Palette,
      title: t('navStylist'),
      desc:
        language === 'ur'
          ? 'جلد کی رنگت، موسم، تقریب اور بجٹ کے مطابق لباس اور میچنگ ایکسیسریز کے مشورے۔'
          : 'Non-medical undertone palettes, occasion dressing, weather-smart pairings, and travel capsule curation.',
      tag: 'Personal Styling',
    },
    {
      to: '/photoshoot',
      icon: Camera,
      title: t('navPhotoshoot'),
      desc:
        language === 'ur'
          ? 'پاکستانی حویلی، شاہی محل، عید سیٹنگ یا ایڈیٹوریل میگزین بیک گراؤنڈز منتخب کریں۔'
          : 'Place your look in a Pakistani Haveli, Luxury Palace, Eid Courtyard, or Editorial Magazine Studio with before/after comparison.',
      tag: '11 Luxury Sets',
    },
    {
      to: '/prompt-studio',
      icon: Wand2,
      title: t('navPrompts'),
      desc:
        language === 'ur'
          ? 'اردو، رومن اردو یا انگلش میں اپنا مطلوبہ لباس بیان کریں اور پرامپٹ ہسٹری محفوظ رکھیں۔'
          : 'Describe outfits in English, Urdu, or Roman Urdu with structured tailoring tags and persistent prompt history.',
      tag: 'Multilingual',
    },
    {
      to: '/body-profile',
      icon: Ruler,
      title: t('navBodyProfile'),
      desc:
        language === 'ur'
          ? 'اپنے درست ناپ محفوظ کریں (سم/انچ) تاکہ فٹنگ اور سائز کی درست رہنمائی مل سکے۔'
          : 'Store private cm/inch measurements for accurate Pakistani and international size guidance without guessing from photos.',
      tag: 'Private Fit',
    },
  ];

  return (
    <div className="space-y-10">
      {/* Editorial Hero */}
      <section className="relative overflow-hidden rounded-3xl border border-[#D4AE60]/25 bg-[#0E0E12] shadow-2xl">
        <img
          src="/assets/brand/mireva-hero-editorial.webp"
          alt="MIRÉVA AI Luxury Fashion Atelier"
          className="absolute inset-0 h-full w-full object-cover opacity-40"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0B0B0D] via-[#0B0B0D]/85 to-[#0B0B0D]/35" />

        <div className="relative z-10 grid gap-8 p-6 sm:p-10 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-8 space-y-5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.26em] text-[#E2C37E]">
              MIRÉVA AI · {t('tagline')}
            </p>
            <h1 className="font-editorial text-4xl font-semibold leading-[1.12] tracking-tight text-[#FBF7F0] sm:text-5xl lg:text-[54px]">
              {t('heroTitle')}
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed text-[#D7C9B4] sm:text-base">
              {t('heroSubtitle')}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                id="cta-hero-tryon"
                to="/try-on"
                className="btn-gold inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm"
              >
                <Sparkles className="h-4 w-4" />
                {t('ctaStartTryOn')}
              </Link>
              <Link
                id="cta-hero-fabric"
                to="/fabric-studio"
                className="btn-outline-gold inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm"
              >
                <Scissors className="h-4 w-4" />
                {t('ctaStartFabric')}
              </Link>
              {!user && (
                <Link
                  to="/auth"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.04] px-5 py-3 text-sm text-[#F5EFE6] hover:bg-white/[0.08] transition"
                >
                  {t('signUp')}
                  <ArrowUpRight className="h-4 w-4" />
                </Link>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-3 text-xs text-[#A89E90]">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-[#D4AE60]" />
                Private Signed Storage &amp; RLS
              </span>
              <span>·</span>
              <span>English &amp; اردو RTL</span>
              <span>·</span>
              <span>{t('createdBy')} • {t('studioName')}</span>
            </div>
          </div>

          <div className="hidden lg:block lg:col-span-4">
            <div className="atelier-card-gold rounded-2xl p-4 space-y-3">
              <img
                src="/assets/catalogue/unstitched-fabric.webp"
                alt="Pakistani Unstitched Couture Flat-lay"
                className="h-48 w-full rounded-xl object-cover"
              />
              <div className="space-y-1">
                <p className="text-[11px] uppercase tracking-[0.2em] text-[#D4AE60]">
                  Pakistani Tailoring Engine
                </p>
                <p className="font-editorial text-xl text-[#FBF7F0]">
                  Unstitched Fabric → Stitched Preview
                </p>
                <p className="text-xs text-[#C8B9A3]">
                  Map front, back, sleeve, trouser, dupatta, borders &amp; neckline motifs with complete 3-piece validation.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Functional Studio Directory */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[11px] uppercase tracking-[0.22em] text-[#D4AE60]">
              {language === 'ur' ? 'مکمل فیشن ایکو سسٹم' : 'Complete Ecosystem'}
            </p>
            <h2 className="font-editorial text-3xl font-semibold text-[#FBF7F0]">
              {language === 'ur' ? 'اپنا اسٹوڈیو منتخب کریں' : 'Enter Your Couture Studios'}
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <Link to="/editorial" className="btn-outline-gold inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs">
              <BookOpen className="h-3.5 w-3.5" />
              {t('navEditorial')}
            </Link>
            <Link to="/marketplace" className="btn-outline-gold inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs">
              <Store className="h-3.5 w-3.5" />
              {t('navMarketplace')}
            </Link>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {studios.map((s) => {
            const Icon = s.icon;
            return (
              <Link
                key={s.to}
                to={s.to}
                className="atelier-card group flex flex-col justify-between rounded-2xl p-5 hover:-translate-y-0.5"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#D4AE60]/30 bg-[#D4AE60]/10 text-[#E2C37E]">
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-[10px] font-medium text-[#C8B9A3]">
                      {s.tag}
                    </span>
                  </div>
                  <h3 className="font-editorial text-xl font-semibold text-[#FBF7F0] group-hover:text-[#F0D9A7] transition">
                    {s.title}
                  </h3>
                  <p className="text-xs leading-relaxed text-[#A89E90]">{s.desc}</p>
                </div>
                <div className="mt-4 flex items-center gap-1 text-xs font-medium text-[#D4AE60]">
                  <span>{language === 'ur' ? 'اسٹوڈیو کھولیں' : 'Open Studio'}</span>
                  <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Featured Couture Catalogue */}
      <section className="space-y-4">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-[11px] uppercase tracking-[0.22em] text-[#D4AE60]">
              MIRÉVA Curated Atelier
            </p>
            <h2 className="font-editorial text-3xl font-semibold text-[#FBF7F0]">
              {language === 'ur' ? 'منتخب لگژری کلیکشن' : 'Featured Couture Collection'}
            </h2>
          </div>
          <Link to="/catalogue" className="text-xs font-medium text-[#E2C37E] hover:underline">
            {t('ctaExploreCatalogue')} →
          </Link>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {featured.map((item) => (
            <Link
              key={item.id}
              to={`/catalogue?item=${item.slug}`}
              className="atelier-card group overflow-hidden rounded-2xl flex flex-col"
            >
              <div className="relative aspect-[3/4] overflow-hidden bg-[#141418]">
                <img
                  src={item.image_url}
                  alt={item.name}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <span className="absolute top-3 start-3 rounded-full bg-black/70 px-2.5 py-1 text-[10px] font-medium text-[#F0D9A7] backdrop-blur">
                  {item.category}
                </span>
              </div>
              <div className="p-4 flex-1 flex flex-col justify-between space-y-2">
                <div>
                  <p className="text-[11px] text-[#9C9386]">{item.brand}</p>
                  <h3 className="font-editorial text-lg font-semibold text-[#FBF7F0] line-clamp-1">
                    {language === 'ur' && item.name_ur ? item.name_ur : item.name}
                  </h3>
                </div>
                <div className="flex items-center justify-between pt-1">
                  <span className="text-xs font-semibold text-[#E2C37E]">
                    PKR {Number(item.price_pkr).toLocaleString()}
                  </span>
                  <span className="text-[11px] text-[#C8B9A3]">
                    {item.garment_components?.length || 1} pcs
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
