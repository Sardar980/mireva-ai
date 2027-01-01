import { useMemo, useState } from 'react';
import { Check, Heart, Search, Upload, Sparkles, X } from 'lucide-react';
import { toast } from 'sonner';
import {
  LUXURY_WALLPAPERS,
  WALLPAPER_CATEGORIES,
  type LuxuryWallpaper,
  type WallpaperCategory,
} from '@/data/wallpapers';
import { useLanguage } from '@/contexts/LanguageContext';
import { validateImageFile } from '@/lib/supabase';

const FAVORITES_KEY = 'mireva_favorite_wallpapers_v1';

export interface SelectedBackdrop {
  id: string;
  name: string;
  image: string;
  lighting: string;
  isCustom?: boolean;
  storagePath?: string;
}

interface WallpaperLibraryProps {
  selectedId: string;
  customBackdrop?: { url: string; name: string; storagePath?: string } | null;
  onSelect: (backdrop: SelectedBackdrop) => void;
  onCustomUpload?: (file: File) => Promise<void> | void;
  uploadingCustom?: boolean;
  compact?: boolean;
}

export function WallpaperLibrary({
  selectedId,
  customBackdrop,
  onSelect,
  onCustomUpload,
  uploadingCustom = false,
  compact = false,
}: WallpaperLibraryProps) {
  const { language } = useLanguage();
  const [category, setCategory] = useState<WallpaperCategory>('All');
  const [search, setSearch] = useState('');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(FAVORITES_KEY);
      return raw ? (JSON.parse(raw) as string[]) : ['luxury-fashion-studio', 'pakistani-haveli', 'bridal-editorial'];
    } catch {
      return ['luxury-fashion-studio', 'pakistani-haveli'];
    }
  });

  const toggleFavorite = (id: string) => {
    setFavorites((prev) => {
      const next = prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id];
      try {
        localStorage.setItem(FAVORITES_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return LUXURY_WALLPAPERS.filter((wp) => {
      if (favoritesOnly && !favorites.includes(wp.id)) return false;
      if (category !== 'All' && wp.category !== category) return false;
      if (!q) return true;
      return (
        wp.name.toLowerCase().includes(q) ||
        wp.nameUr.includes(q) ||
        wp.category.toLowerCase().includes(q) ||
        wp.lighting.toLowerCase().includes(q) ||
        wp.mood.toLowerCase().includes(q) ||
        wp.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [category, search, favoritesOnly, favorites]);

  const handleSelectWallpaper = (wp: LuxuryWallpaper) => {
    onSelect({
      id: wp.id,
      name: wp.name,
      image: wp.image,
      lighting: wp.lighting,
      isCustom: false,
    });
  };

  const handleCustomFileChange = async (file: File) => {
    const err = validateImageFile(file);
    if (err) {
      toast.error(err);
      return;
    }
    if (onCustomUpload) {
      await onCustomUpload(file);
    } else {
      const url = URL.createObjectURL(file);
      onSelect({
        id: 'custom-backdrop',
        name: file.name.replace(/\.[^.]+$/, ''),
        image: url,
        lighting: 'Matched to Custom Scene',
        isCustom: true,
      });
    }
  };

  return (
    <div className="space-y-4">
      {/* Search, Favorites & Custom Upload Row */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute top-2.5 start-3 h-4 w-4 text-[#8E8578]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              language === 'ur'
                ? 'اسٹوڈیو، حویلی، شادی، گارڈن تلاش کریں...'
                : 'Search studios, haveli, bridal, runway, hotel, garden...'
            }
            className="input-atelier w-full rounded-xl py-2 ps-9 pe-8 text-xs"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute top-2.5 end-2.5 text-[#8E8578] hover:text-white cursor-pointer"
              aria-label="Clear search"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setFavoritesOnly((v) => !v)}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition cursor-pointer ${
            favoritesOnly
              ? 'border-[#D4AE60] bg-[#D4AE60]/20 text-[#F0D9A7]'
              : 'border-white/10 bg-[#0B0B0E] text-[#C8B9A3] hover:border-[#D4AE60]/40'
          }`}
        >
          <Heart className="h-3.5 w-3.5" fill={favoritesOnly ? 'currentColor' : 'none'} />
          <span>Favorites ({favorites.length})</span>
        </button>

        <label className="btn-outline-gold inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium cursor-pointer">
          <Upload className="h-3.5 w-3.5" />
          <span>{uploadingCustom ? 'Uploading...' : 'Custom Scene'}</span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleCustomFileChange(f);
            }}
            className="hidden"
          />
        </label>
      </div>

      {/* Category Filter Pills */}
      <div className="flex flex-wrap gap-1.5">
        {WALLPAPER_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`rounded-full px-3 py-1 text-[11px] font-medium transition cursor-pointer border ${
              category === cat
                ? 'border-[#D4AE60] bg-[#D4AE60] text-[#0B0B0D]'
                : 'border-white/10 bg-[#0C0C10] text-[#C8B9A3] hover:border-[#D4AE60]/40 hover:text-[#FBF7F0]'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Custom Uploaded Scene Card (if uploaded) */}
      {customBackdrop && (
        <button
          type="button"
          onClick={() =>
            onSelect({
              id: 'custom-backdrop',
              name: customBackdrop.name,
              image: customBackdrop.url,
              lighting: 'Matched to Custom Uploaded Scene',
              isCustom: true,
              storagePath: customBackdrop.storagePath,
            })
          }
          className={`flex w-full items-center gap-3 rounded-2xl border p-3 text-start transition cursor-pointer ${
            selectedId === 'custom-backdrop'
              ? 'border-[#D4AE60] bg-[#D4AE60]/12 ring-2 ring-[#D4AE60]/25'
              : 'border-white/10 bg-[#0C0C10] hover:border-[#D4AE60]/45'
          }`}
        >
          <img
            src={customBackdrop.url}
            alt={customBackdrop.name}
            className="h-14 w-24 rounded-xl object-cover border border-white/10 shrink-0"
          />
          <div className="min-w-0 flex-1">
            <span className="inline-flex items-center gap-1 text-[10px] uppercase tracking-[0.16em] text-[#E2C37E]">
              <Sparkles className="h-3 w-3" /> Custom Uploaded Background
            </span>
            <p className="text-xs font-semibold text-[#FBF7F0] truncate">{customBackdrop.name}</p>
          </div>
          {selectedId === 'custom-backdrop' && (
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#D4AE60] text-[#0B0B0D]">
              <Check className="h-3.5 w-3.5" />
            </span>
          )}
        </button>
      )}

      {/* Scene Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-[#0C0C10] p-8 text-center space-y-2">
          <p className="text-sm font-medium text-[#E4D7C3]">No scenes match your filter.</p>
          <button
            type="button"
            onClick={() => {
              setCategory('All');
              setSearch('');
              setFavoritesOnly(false);
            }}
            className="text-xs text-[#D4AE60] hover:underline cursor-pointer"
          >
            Reset scene filters
          </button>
        </div>
      ) : (
        <div
          className={`grid gap-3 ${
            compact ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
          }`}
        >
          {filtered.map((wp) => {
            const isSelected = selectedId === wp.id;
            const isFav = favorites.includes(wp.id);
            return (
              <div
                key={wp.id}
                onClick={() => handleSelectWallpaper(wp)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleSelectWallpaper(wp);
                  }
                }}
                className={`group relative overflow-hidden rounded-2xl border text-start transition-all cursor-pointer ${
                  isSelected
                    ? 'border-[#D4AE60] ring-2 ring-[#D4AE60]/35 shadow-xl shadow-[#D4AE60]/10 -translate-y-0.5'
                    : 'border-white/10 bg-[#0D0D11] hover:border-[#D4AE60]/45'
                }`}
              >
                <div className={`relative overflow-hidden bg-[#141418] ${compact ? 'h-24' : 'h-32'}`}>
                  <img
                    src={wp.image}
                    alt={wp.name}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0A0A0D]/90 via-transparent to-black/25" />

                  <span className="absolute top-2 start-2 rounded-full bg-black/65 backdrop-blur px-2 py-0.5 text-[9px] font-medium text-[#E4D7C3] border border-white/10">
                    {wp.category}
                  </span>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleFavorite(wp.id);
                    }}
                    aria-label={isFav ? `Remove ${wp.name} from favorites` : `Save ${wp.name} to favorites`}
                    className={`absolute top-2 end-2 flex h-7 w-7 items-center justify-center rounded-full backdrop-blur border transition cursor-pointer ${
                      isFav
                        ? 'border-[#D4AE60]/60 bg-[#D4AE60]/25 text-[#F0D9A7]'
                        : 'border-white/15 bg-black/55 text-[#C8B9A3] hover:text-white'
                    }`}
                  >
                    <Heart className="h-3.5 w-3.5" fill={isFav ? 'currentColor' : 'none'} />
                  </button>

                  {isSelected && (
                    <span className="absolute bottom-2 end-2 inline-flex items-center gap-1 rounded-full bg-[#D4AE60] px-2 py-0.5 text-[10px] font-semibold text-[#0B0B0D] shadow">
                      <Check className="h-3 w-3" /> Selected
                    </span>
                  )}
                </div>

                <div className="p-3 bg-[#0C0C10] space-y-1">
                  <p className="text-xs font-semibold text-[#FBF7F0] line-clamp-1">
                    {language === 'ur' ? wp.nameUr : wp.name}
                  </p>
                  <p className="text-[10px] text-[#D4AE60] line-clamp-1">{wp.lighting}</p>
                  {!compact && (
                    <p className="text-[10px] text-[#9C9386] line-clamp-1">{wp.mood}</p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
