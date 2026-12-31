import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import {
  Search,
  Heart,
  ShoppingBag,
  Sparkles,
  X,
  Star,
  Clock,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { supabase } from '@/lib/supabase';
import { CATALOGUE_CATEGORIES, OFFLINE_FALLBACK_CATALOGUE } from '@/data/fallbackCatalogue';
import type { CatalogueItem } from '@/types/mireva';

export function CataloguePage() {
  const { user } = useAuth();
  const { language, t } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();

  const [items, setItems] = useState<CatalogueItem[]>(OFFLINE_FALLBACK_CATALOGUE);
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());
  const [recentIds, setRecentIds] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string>('All');
  const [gender, setGender] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'featured' | 'price_asc' | 'price_desc'>('featured');
  const [activeItem, setActiveItem] = useState<CatalogueItem | null>(null);
  const [selectedColor, setSelectedColor] = useState('');
  const [selectedSize, setSelectedSize] = useState('');

  useEffect(() => {
    supabase
      .from('mireva_catalogue_items')
      .select('*')
      .eq('is_published', true)
      .order('is_featured', { ascending: false })
      .then(({ data }) => {
        if (data && data.length > 0) {
          const rows = data as CatalogueItem[];
          setItems(rows);
          const slug = searchParams.get('item');
          if (slug) {
            const match = rows.find((r) => r.slug === slug);
            if (match) openItemDetail(match);
          }
        }
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!user) return;
    supabase
      .from('mireva_user_favorites')
      .select('catalogue_item_id')
      .eq('user_id', user.id)
      .then(({ data }) => {
        if (data) setFavoriteIds(new Set(data.map((d) => d.catalogue_item_id)));
      });

    supabase
      .from('mireva_recently_viewed')
      .select('catalogue_item_id')
      .eq('user_id', user.id)
      .order('viewed_at', { ascending: false })
      .limit(6)
      .then(({ data }) => {
        if (data) setRecentIds(data.map((d) => d.catalogue_item_id));
      });
  }, [user]);

  const openItemDetail = (item: CatalogueItem) => {
    setActiveItem(item);
    setSelectedColor(item.colors?.[0] || 'Default');
    setSelectedSize(item.sizes?.[0] || 'M');
    setSearchParams({ item: item.slug });

    if (user && !item.id.startsWith('offline-')) {
      supabase
        .from('mireva_recently_viewed')
        .upsert(
          { user_id: user.id, catalogue_item_id: item.id, viewed_at: new Date().toISOString() },
          { onConflict: 'user_id,catalogue_item_id' }
        )
        .then(() => {
          setRecentIds((prev) => [item.id, ...prev.filter((id) => id !== item.id)].slice(0, 6));
        });
    }
  };

  const toggleFavorite = async (item: CatalogueItem) => {
    if (!user) {
      toast.info('Sign in to save favorites across devices.');
      return;
    }
    if (item.id.startsWith('offline-')) return;
    const isFav = favoriteIds.has(item.id);
    if (isFav) {
      await supabase
        .from('mireva_user_favorites')
        .delete()
        .eq('user_id', user.id)
        .eq('catalogue_item_id', item.id);
      setFavoriteIds((prev) => {
        const next = new Set(prev);
        next.delete(item.id);
        return next;
      });
    } else {
      await supabase
        .from('mireva_user_favorites')
        .insert({ user_id: user.id, catalogue_item_id: item.id });
      setFavoriteIds((prev) => new Set(prev).add(item.id));
      toast.success('Added to favorites');
    }
  };

  const addToCart = async (item: CatalogueItem) => {
    if (!user) {
      toast.info('Sign in to add items to your Marketplace shopping bag.');
      return;
    }
    if (item.id.startsWith('offline-')) return;
    const { error } = await supabase.from('mireva_cart_items').upsert(
      {
        user_id: user.id,
        catalogue_item_id: item.id,
        selected_color: selectedColor || item.colors?.[0] || 'Default',
        selected_size: selectedSize || item.sizes?.[0] || 'M',
        quantity: 1,
      },
      { onConflict: 'user_id,catalogue_item_id,selected_color,selected_size' }
    );
    if (error) toast.error(error.message);
    else toast.success(`Added "${item.name}" to your shopping bag`);
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = items.filter((item) => {
      const catOk = category === 'All' || item.category === category;
      const genderOk = gender === 'all' || item.gender === gender || item.gender === 'unisex';
      const qOk =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.name_ur.includes(q) ||
        item.brand.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.fabric.toLowerCase().includes(q) ||
        item.occasion.toLowerCase().includes(q);
      return catOk && genderOk && qOk;
    });

    if (sortBy === 'price_asc') return [...list].sort((a, b) => a.price_pkr - b.price_pkr);
    if (sortBy === 'price_desc') return [...list].sort((a, b) => b.price_pkr - a.price_pkr);
    return list;
  }, [items, category, gender, query, sortBy]);

  const recentlyViewedItems = useMemo(
    () => recentIds.map((id) => items.find((i) => i.id === id)).filter(Boolean) as CatalogueItem[],
    [recentIds, items]
  );

  const relatedItems = useMemo(() => {
    if (!activeItem) return [];
    return items
      .filter((i) => i.id !== activeItem.id && (i.category === activeItem.category || i.gender === activeItem.gender))
      .slice(0, 3);
  }, [activeItem, items]);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#D4AE60]">
          Original MIRÉVA Curated Fashion House · 20 Categories
        </p>
        <h1 className="font-editorial text-3xl font-semibold text-[#FBF7F0] sm:text-4xl">
          {t('navCatalogue')}
        </h1>
        <p className="mt-1 text-sm text-[#A89E90]">
          Pakistani couture, South Asian heritage, Western tailoring, modest wear, children’s festive outfits, and accessories.
        </p>
      </div>

      {/* Filters Bar */}
      <div className="atelier-card rounded-2xl p-4 space-y-3">
        <div className="grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-6">
            <Search className="pointer-events-none absolute top-2.5 start-3.5 h-4 w-4 text-[#8E8578]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('searchPlaceholder')}
              className="input-atelier w-full rounded-xl py-2 ps-10 pe-4 text-sm"
            />
          </div>
          <div className="md:col-span-3">
            <select
              value={gender}
              onChange={(e) => setGender(e.target.value)}
              className="input-atelier w-full rounded-xl px-3 py-2 text-xs"
            >
              <option value="all">All Audiences</option>
              <option value="women">Women</option>
              <option value="men">Men</option>
              <option value="children">Children</option>
            </select>
          </div>
          <div className="md:col-span-3">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'featured' | 'price_asc' | 'price_desc')}
              className="input-atelier w-full rounded-xl px-3 py-2 text-xs"
            >
              <option value="featured">Sort: Featured</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
          {CATALOGUE_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`rounded-lg px-2.5 py-1 text-[11px] transition cursor-pointer ${
                category === cat
                  ? 'bg-[#D4AE60] text-[#0B0B0D] font-semibold'
                  : 'border border-white/10 bg-[#0B0B0E] text-[#C8B9A3] hover:text-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Recently Viewed Strip */}
      {recentlyViewedItems.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-medium text-[#D4AE60] flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5" /> Recently Viewed
          </p>
          <div className="flex gap-3 overflow-x-auto pb-1">
            {recentlyViewedItems.map((rv) => (
              <button
                key={rv.id}
                type="button"
                onClick={() => openItemDetail(rv)}
                className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-[#121216] p-2 pr-3 shrink-0 hover:border-[#D4AE60]/40 cursor-pointer"
              >
                <img src={rv.image_url} alt={rv.name} className="h-10 w-10 rounded-lg object-cover" />
                <div className="text-start">
                  <p className="text-[11px] font-medium text-[#F5EFE6] max-w-[140px] truncate">{rv.name}</p>
                  <p className="text-[10px] text-[#E2C37E]">PKR {Number(rv.price_pkr).toLocaleString()}</p>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Product Grid */}
      {filtered.length === 0 ? (
        <div className="atelier-card rounded-2xl p-10 text-center text-sm text-[#9C9386]">
          {t('noResults')}
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {filtered.map((item) => {
            const isFav = favoriteIds.has(item.id);
            return (
              <div key={item.id} className="atelier-card group overflow-hidden rounded-2xl flex flex-col">
                <div className="relative aspect-[3/4] overflow-hidden bg-[#121216]">
                  <button
                    type="button"
                    onClick={() => openItemDetail(item)}
                    className="h-full w-full block cursor-pointer"
                  >
                    <img
                      src={item.image_url}
                      alt={item.name}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  </button>
                  <span className="absolute top-2.5 start-2.5 rounded-full bg-black/75 px-2.5 py-0.5 text-[10px] text-[#F0D9A7] backdrop-blur">
                    {item.category}
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleFavorite(item)}
                    className={`absolute top-2.5 end-2.5 rounded-full p-1.5 backdrop-blur cursor-pointer ${
                      isFav ? 'bg-rose-500/85 text-white' : 'bg-black/60 text-[#F5EFE6]'
                    }`}
                    aria-label="Favorite item"
                  >
                    <Heart className="h-3.5 w-3.5" fill={isFav ? 'currentColor' : 'none'} />
                  </button>
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between space-y-2.5">
                  <div>
                    <p className="text-[11px] text-[#9C9386]">{item.brand} · {item.season}</p>
                    <button
                      type="button"
                      onClick={() => openItemDetail(item)}
                      className="text-start font-editorial text-lg font-semibold text-[#FBF7F0] hover:text-[#E2C37E] transition line-clamp-1 cursor-pointer"
                    >
                      {language === 'ur' && item.name_ur ? item.name_ur : item.name}
                    </button>
                    <p className="text-[11px] text-[#9C9386] line-clamp-1">{item.fabric}</p>
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <span className="text-xs font-semibold text-[#E2C37E]">
                      PKR {Number(item.price_pkr).toLocaleString()}
                    </span>
                    <button
                      type="button"
                      onClick={() => openItemDetail(item)}
                      className="text-[11px] font-medium text-[#D4AE60] hover:underline cursor-pointer"
                    >
                      View Details →
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Product Detail Modal */}
      {activeItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="atelier-card-gold w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-3xl p-6 space-y-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[11px] uppercase tracking-[0.2em] text-[#D4AE60]">
                  {activeItem.brand} · {activeItem.category}
                </p>
                <h2 className="font-editorial text-3xl font-semibold text-[#FBF7F0]">
                  {language === 'ur' && activeItem.name_ur ? activeItem.name_ur : activeItem.name}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setActiveItem(null);
                  setSearchParams({});
                }}
                className="rounded-xl p-2 text-[#C8B9A3] hover:bg-white/10 cursor-pointer"
                aria-label="Close product details"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid gap-6 md:grid-cols-2">
              <img
                src={activeItem.image_url}
                alt={activeItem.name}
                className="w-full aspect-[3/4] rounded-2xl object-cover border border-white/10"
              />
              <div className="space-y-4">
                <p className="text-2xl font-semibold text-[#E2C37E]">
                  PKR {Number(activeItem.price_pkr).toLocaleString()}
                </p>
                <p className="text-sm leading-relaxed text-[#D8CBB8]">
                  {language === 'ur' && activeItem.description_ur
                    ? activeItem.description_ur
                    : activeItem.description}
                </p>

                <div className="rounded-xl border border-white/10 bg-[#0B0B0E] p-3.5 text-xs space-y-1.5">
                  <p><span className="text-[#9C9386]">Fabric:</span> {activeItem.fabric}</p>
                  <p><span className="text-[#9C9386]">Occasion &amp; Season:</span> {activeItem.occasion} · {activeItem.season}</p>
                  <p><span className="text-[#9C9386]">Complete Components:</span> {activeItem.garment_components?.join(' + ') || 'Single Piece'}</p>
                </div>

                {activeItem.colors?.length > 0 && (
                  <div>
                    <p className="text-xs text-[#C8B9A3] mb-1.5">Color Option</p>
                    <div className="flex flex-wrap gap-2">
                      {activeItem.colors.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setSelectedColor(c)}
                          className={`rounded-lg px-3 py-1 text-xs border cursor-pointer ${
                            selectedColor === c
                              ? 'border-[#D4AE60] bg-[#D4AE60]/15 text-[#F0D9A7]'
                              : 'border-white/10 bg-[#0B0B0D] text-[#C8B9A3]'
                          }`}
                        >
                          {c}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {activeItem.sizes?.length > 0 && (
                  <div>
                    <p className="text-xs text-[#C8B9A3] mb-1.5">Size Option</p>
                    <div className="flex flex-wrap gap-2">
                      {activeItem.sizes.map((sz) => (
                        <button
                          key={sz}
                          type="button"
                          onClick={() => setSelectedSize(sz)}
                          className={`rounded-lg px-3 py-1 text-xs border cursor-pointer ${
                            selectedSize === sz
                              ? 'border-[#D4AE60] bg-[#D4AE60]/15 text-[#F0D9A7]'
                              : 'border-white/10 bg-[#0B0B0D] text-[#C8B9A3]'
                          }`}
                        >
                          {sz}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => addToCart(activeItem)}
                    className="btn-gold flex-1 rounded-xl py-3 text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <ShoppingBag className="h-4 w-4" /> Add to Bag
                  </button>
                  <Link
                    to="/try-on"
                    className="btn-outline-gold flex-1 rounded-xl py-3 text-xs inline-flex items-center justify-center gap-1.5"
                  >
                    <Sparkles className="h-4 w-4" /> Try Virtually
                  </Link>
                </div>

                {relatedItems.length > 0 && (
                  <div className="pt-3 border-t border-white/[0.08] space-y-2">
                    <p className="text-xs font-semibold text-[#D4AE60] flex items-center gap-1">
                      <Star className="h-3.5 w-3.5" /> Related Outfit Recommendations
                    </p>
                    <div className="grid grid-cols-3 gap-2">
                      {relatedItems.map((rel) => (
                        <button
                          key={rel.id}
                          type="button"
                          onClick={() => openItemDetail(rel)}
                          className="rounded-xl border border-white/10 bg-[#0B0B0E] p-1.5 text-start hover:border-[#D4AE60]/45 cursor-pointer"
                        >
                          <img src={rel.image_url} alt={rel.name} className="h-16 w-full rounded-lg object-cover mb-1" />
                          <p className="text-[10px] text-[#F5EFE6] truncate">{rel.name}</p>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
