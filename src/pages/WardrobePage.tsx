import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  Shirt,
  Plus,
  Search,
  Heart,
  Trash2,
  Edit3,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { supabase, uploadPrivateImage } from '@/lib/supabase';
import type { WardrobeItem, WardrobeSection } from '@/types/mireva';

const SECTIONS: Array<{ key: WardrobeSection | 'all'; label: string; labelUr: string }> = [
  { key: 'all', label: 'All Wardrobe', labelUr: 'مکمل وارڈروب' },
  { key: 'stitched', label: 'Stitched Wardrobe', labelUr: 'سلائی شدہ لباس' },
  { key: 'unstitched', label: 'Unstitched Fabrics', labelUr: 'اَن سٹچڈ کپڑے' },
  { key: 'saved_outfits', label: 'Saved Outfits', labelUr: 'محفوظ سوٹس' },
  { key: 'ai_looks', label: 'AI Generated Looks', labelUr: 'اے آئی لکس' },
  { key: 'favorites', label: 'Favorites', labelUr: 'پسندیدہ' },
  { key: 'recently_tried', label: 'Recently Tried', labelUr: 'حالیہ ٹرائی' },
  { key: 'purchased', label: 'Purchased Clothing', labelUr: 'خریدے گئے کپڑے' },
  { key: 'custom_designs', label: 'Custom Designs', labelUr: 'کسٹم ڈیزائن' },
  { key: 'seasonal', label: 'Seasonal Collections', labelUr: 'موسمی کلیکشن' },
];

const CACHE_KEY = 'mireva_wardrobe_offline_cache';

const emptyForm = {
  section: 'stitched' as WardrobeSection,
  name: '',
  category: 'Shalwar Kameez',
  color: '',
  fabric: '',
  brand: '',
  size: 'M',
  purchase_price: '',
  purchase_date: '',
  occasion: 'Formal',
  season: 'All-Season',
  notes: '',
};

export function WardrobePage() {
  const { user } = useAuth();
  const { language } = useLanguage();
  const [items, setItems] = useState<WardrobeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeSection, setActiveSection] = useState<WardrobeSection | 'all'>('all');
  const [query, setQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  const loadWardrobe = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('mireva_wardrobe_items')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });
      if (error) throw error;
      const rows = (data || []) as WardrobeItem[];
      setItems(rows);
      localStorage.setItem(`${CACHE_KEY}_${user.id}`, JSON.stringify(rows));
    } catch {
      const cached = localStorage.getItem(`${CACHE_KEY}_${user.id}`);
      if (cached) {
        setItems(JSON.parse(cached));
        toast.info('Showing offline cached wardrobe metadata');
      }
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadWardrobe();
  }, [loadWardrobe]);

  const filtered = useMemo(() => {
    return items.filter((item) => {
      const secOk =
        activeSection === 'all' ||
        (activeSection === 'favorites' ? item.is_favorite || item.section === 'favorites' : item.section === activeSection);
      const q = query.trim().toLowerCase();
      const qOk =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.color.toLowerCase().includes(q) ||
        item.fabric.toLowerCase().includes(q) ||
        item.brand.toLowerCase().includes(q) ||
        item.occasion.toLowerCase().includes(q);
      return secOk && qOk;
    });
  }, [items, activeSection, query]);

  // Deterministic wardrobe-based outfit pairings
  const wardrobeSuggestions = useMemo(() => {
    if (items.length === 0) return [];
    const unstitchedCount = items.filter((i) => i.section === 'unstitched').length;
    const formalCount = items.filter((i) => i.occasion.toLowerCase().includes('formal') || i.occasion.toLowerCase().includes('wedding')).length;
    const suggestions: string[] = [];
    if (unstitchedCount > 0) {
      suggestions.push(`You have ${unstitchedCount} unstitched fabric piece(s) ready to visualize in the Pakistani Fabric Tailoring Studio.`);
    }
    if (formalCount > 0) {
      suggestions.push(`Pair your ${formalCount} formal/wedding pieces with antique gold accessories or a neutral champagne dupatta for effortless versatility.`);
    }
    const seasons = Array.from(new Set(items.map((i) => i.season).filter(Boolean)));
    suggestions.push(`Your digital closet covers ${seasons.join(', ') || 'All-Season'} capsules across ${items.length} curated item(s).`);
    return suggestions;
  }, [items]);

  const openAdd = () => {
    setEditingId(null);
    setForm(emptyForm);
    setPhotoFile(null);
    setModalOpen(true);
  };

  const openEdit = (item: WardrobeItem) => {
    setEditingId(item.id);
    setForm({
      section: item.section,
      name: item.name,
      category: item.category,
      color: item.color,
      fabric: item.fabric,
      brand: item.brand,
      size: item.size,
      purchase_price: item.purchase_price != null ? String(item.purchase_price) : '',
      purchase_date: item.purchase_date || '',
      occasion: item.occasion,
      season: item.season,
      notes: item.notes,
    });
    setPhotoFile(null);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !form.name.trim()) return;
    setSaving(true);
    try {
      let image_path: string | undefined;
      if (photoFile) {
        const up = await uploadPrivateImage('mireva-garments', user.id, photoFile, 'wardrobe');
        image_path = up.path;
      }

      const payload = {
        user_id: user.id,
        section: form.section,
        name: form.name.trim(),
        category: form.category.trim() || 'Garment',
        color: form.color.trim(),
        fabric: form.fabric.trim(),
        brand: form.brand.trim(),
        size: form.size.trim(),
        purchase_price: form.purchase_price ? Number(form.purchase_price) : null,
        purchase_date: form.purchase_date || null,
        occasion: form.occasion.trim(),
        season: form.season,
        notes: form.notes.trim(),
        ...(image_path ? { image_path } : {}),
        updated_at: new Date().toISOString(),
      };

      if (editingId) {
        const { error } = await supabase
          .from('mireva_wardrobe_items')
          .update(payload)
          .eq('id', editingId)
          .eq('user_id', user.id);
        if (error) throw error;
        toast.success('Wardrobe item updated');
      } else {
        const { error } = await supabase.from('mireva_wardrobe_items').insert(payload);
        if (error) throw error;
        toast.success('Added to your private Digital Wardrobe');
      }

      setModalOpen(false);
      await loadWardrobe();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleFavorite = async (item: WardrobeItem) => {
    const next = !item.is_favorite;
    const { error } = await supabase
      .from('mireva_wardrobe_items')
      .update({ is_favorite: next })
      .eq('id', item.id)
      .eq('user_id', user!.id);
    if (!error) {
      setItems((prev) => prev.map((i) => (i.id === item.id ? { ...i, is_favorite: next } : i)));
    }
  };

  const handleDelete = async (id: string) => {
    const { error } = await supabase
      .from('mireva_wardrobe_items')
      .delete()
      .eq('id', id)
      .eq('user_id', user!.id);
    if (error) toast.error(error.message);
    else {
      setItems((prev) => prev.filter((i) => i.id !== id));
      toast.success('Removed from wardrobe');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#D4AE60]">
            Private Cloud Closet · Offline Cached
          </p>
          <h1 className="font-editorial text-3xl font-semibold text-[#FBF7F0] sm:text-4xl">
            {language === 'ur' ? 'میری ڈیجیٹل وارڈروب' : 'My Digital Wardrobe'}
          </h1>
          <p className="mt-1 text-sm text-[#A89E90]">
            Organize stitched outfits, unstitched Pakistani fabrics, AI looks, favorites, and seasonal collections.
          </p>
        </div>

        <button
          id="btn-add-wardrobe"
          type="button"
          onClick={openAdd}
          className="btn-gold inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          {language === 'ur' ? 'نیا لباس شامل کریں' : 'Add Wardrobe Item'}
        </button>
      </div>

      {/* Wardrobe Intelligence Insights */}
      {wardrobeSuggestions.length > 0 && (
        <div className="atelier-card-gold rounded-2xl p-4 space-y-1.5">
          <p className="text-xs font-semibold text-[#E2C37E] flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5" />
            Wardrobe-Based Styling Guidance
          </p>
          {wardrobeSuggestions.map((s, idx) => (
            <p key={idx} className="text-xs text-[#E4D7C3]">
              • {s}
            </p>
          ))}
        </div>
      )}

      {/* Search & Section Filter Pills */}
      <div className="space-y-3">
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute top-2.5 start-3.5 h-4 w-4 text-[#8E8578]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by garment, color, fabric, brand, occasion..."
            className="input-atelier w-full rounded-xl py-2 ps-10 pe-4 text-sm"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {SECTIONS.map((sec) => (
            <button
              key={sec.key}
              type="button"
              onClick={() => setActiveSection(sec.key)}
              className={`rounded-xl px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                activeSection === sec.key
                  ? 'bg-[#D4AE60] text-[#0B0B0D]'
                  : 'border border-white/10 bg-[#121216] text-[#C8B9A3] hover:text-white'
              }`}
            >
              {language === 'ur' ? sec.labelUr : sec.label}
            </button>
          ))}
        </div>
      </div>

      {/* Items Grid */}
      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((k) => (
            <div key={k} className="h-60 rounded-2xl skeleton-luxury border border-white/5" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="atelier-card rounded-3xl p-10 text-center space-y-3">
          <Shirt className="h-10 w-10 text-[#D4AE60]/60 mx-auto" />
          <h2 className="font-editorial text-2xl text-[#FBF7F0]">Your Wardrobe Section Is Empty</h2>
          <p className="text-xs text-[#9C9386] max-w-md mx-auto">
            Add your stitched suits, unstitched fabric purchases, shoes, bags, or save looks directly from the Virtual Try-On and Tailoring studios.
          </p>
          <button
            type="button"
            onClick={openAdd}
            className="btn-gold inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs cursor-pointer"
          >
            <Plus className="h-4 w-4" /> Add First Garment
          </button>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => (
            <div key={item.id} className="atelier-card rounded-2xl overflow-hidden flex flex-col">
              <div className="relative h-44 bg-[#0A0A0D] flex items-center justify-center overflow-hidden">
                {item.external_image_url ? (
                  <img src={item.external_image_url} alt={item.name} className="h-full w-full object-cover" />
                ) : (
                  <div className="text-center p-4">
                    <Shirt className="h-8 w-8 text-[#D4AE60]/50 mx-auto mb-1" />
                    <span className="text-[10px] uppercase tracking-wider text-[#8E8578]">
                      {item.image_path ? 'Private Vault Image Stored' : item.category}
                    </span>
                  </div>
                )}
                <span className="absolute top-2.5 start-2.5 rounded-full bg-black/75 px-2.5 py-0.5 text-[10px] text-[#F0D9A7] capitalize">
                  {item.section.replace('_', ' ')}
                </span>
                <button
                  type="button"
                  onClick={() => handleToggleFavorite(item)}
                  className={`absolute top-2.5 end-2.5 rounded-full p-1.5 backdrop-blur cursor-pointer ${
                    item.is_favorite ? 'bg-rose-500/80 text-white' : 'bg-black/60 text-[#E4D7C3]'
                  }`}
                  aria-label="Toggle favorite"
                >
                  <Heart className="h-3.5 w-3.5" fill={item.is_favorite ? 'currentColor' : 'none'} />
                </button>
              </div>
              <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                <div>
                  <h3 className="font-editorial text-xl font-semibold text-[#FBF7F0]">{item.name}</h3>
                  <p className="text-xs text-[#C8B9A3]">
                    {[item.category, item.fabric, item.color].filter(Boolean).join(' · ')}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5 text-[10px] text-[#9C9386]">
                    {item.brand && <span className="rounded-md bg-white/5 px-2 py-0.5">{item.brand}</span>}
                    {item.size && <span className="rounded-md bg-white/5 px-2 py-0.5">Size {item.size}</span>}
                    {item.season && <span className="rounded-md bg-white/5 px-2 py-0.5">{item.season}</span>}
                    {item.occasion && <span className="rounded-md bg-white/5 px-2 py-0.5">{item.occasion}</span>}
                    {item.purchase_price != null && (
                      <span className="rounded-md bg-[#D4AE60]/10 text-[#E2C37E] px-2 py-0.5">
                        {item.currency} {Number(item.purchase_price).toLocaleString()}
                      </span>
                    )}
                  </div>
                  {item.notes && <p className="mt-2 text-[11px] text-[#9C9386] line-clamp-2">{item.notes}</p>}
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/[0.06]">
                  <button
                    type="button"
                    onClick={() => openEdit(item)}
                    className="rounded-lg border border-white/10 px-2.5 py-1 text-[11px] text-[#E4D7C3] hover:bg-white/5 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Edit3 className="h-3 w-3" /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(item.id)}
                    className="rounded-lg border border-rose-500/25 px-2.5 py-1 text-[11px] text-rose-300 hover:bg-rose-500/10 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" /> Delete
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="atelier-card-gold w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-3xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-editorial text-2xl font-semibold text-[#FBF7F0]">
                {editingId ? 'Edit Wardrobe Item' : 'Add to Digital Wardrobe'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-[#9C9386] hover:bg-white/10 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs text-[#C8B9A3] mb-1">Item Name *</label>
                  <input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Ivory Eid Chikankari Suit"
                    className="input-atelier w-full rounded-xl px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#C8B9A3] mb-1">Wardrobe Section</label>
                  <select
                    value={form.section}
                    onChange={(e) => setForm({ ...form, section: e.target.value as WardrobeSection })}
                    className="input-atelier w-full rounded-xl px-3 py-2 text-xs"
                  >
                    {SECTIONS.filter((s) => s.key !== 'all').map((s) => (
                      <option key={s.key} value={s.key}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-[#C8B9A3] mb-1">Category</label>
                  <input
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    placeholder="Shalwar Kameez / Kurta / Blazer"
                    className="input-atelier w-full rounded-xl px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#C8B9A3] mb-1">Color</label>
                  <input
                    value={form.color}
                    onChange={(e) => setForm({ ...form, color: e.target.value })}
                    placeholder="Emerald / Champagne Gold"
                    className="input-atelier w-full rounded-xl px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#C8B9A3] mb-1">Fabric</label>
                  <input
                    value={form.fabric}
                    onChange={(e) => setForm({ ...form, fabric: e.target.value })}
                    placeholder="Raw Silk / Lawn / Velvet"
                    className="input-atelier w-full rounded-xl px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#C8B9A3] mb-1">Brand</label>
                  <input
                    value={form.brand}
                    onChange={(e) => setForm({ ...form, brand: e.target.value })}
                    placeholder="Brand or Tailor Name"
                    className="input-atelier w-full rounded-xl px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#C8B9A3] mb-1">Size</label>
                  <input
                    value={form.size}
                    onChange={(e) => setForm({ ...form, size: e.target.value })}
                    placeholder="S / M / L / Custom"
                    className="input-atelier w-full rounded-xl px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#C8B9A3] mb-1">Purchase Price (PKR)</label>
                  <input
                    type="number"
                    min="0"
                    value={form.purchase_price}
                    onChange={(e) => setForm({ ...form, purchase_price: e.target.value })}
                    placeholder="14500"
                    className="input-atelier w-full rounded-xl px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#C8B9A3] mb-1">Purchase Date</label>
                  <input
                    type="date"
                    value={form.purchase_date}
                    onChange={(e) => setForm({ ...form, purchase_date: e.target.value })}
                    className="input-atelier w-full rounded-xl px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#C8B9A3] mb-1">Season &amp; Occasion</label>
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={form.season}
                      onChange={(e) => setForm({ ...form, season: e.target.value })}
                      className="input-atelier rounded-xl px-2 py-2 text-xs"
                    >
                      <option>All-Season</option>
                      <option>Summer</option>
                      <option>Winter</option>
                      <option>Spring</option>
                      <option>Autumn</option>
                    </select>
                    <input
                      value={form.occasion}
                      onChange={(e) => setForm({ ...form, occasion: e.target.value })}
                      placeholder="Eid / Office"
                      className="input-atelier rounded-xl px-2 py-2 text-xs"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs text-[#C8B9A3] mb-1">Garment Photograph (Optional)</label>
                <label className="flex items-center gap-2 rounded-xl border border-dashed border-[#D4AE60]/35 px-4 py-2.5 text-xs text-[#D8CBB8] cursor-pointer hover:border-[#D4AE60]/60">
                  <Upload className="h-4 w-4 text-[#D4AE60]" />
                  <span>{photoFile ? photoFile.name : 'Upload private garment photo (JPEG/PNG/WebP)'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => setPhotoFile(e.target.files?.[0] || null)}
                    className="hidden"
                  />
                </label>
              </div>

              <div>
                <label className="block text-xs text-[#C8B9A3] mb-1">Styling / Tailoring Notes</label>
                <textarea
                  rows={2}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  className="input-atelier w-full rounded-xl px-3 py-2 text-xs"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-white/10 px-4 py-2 text-xs text-[#C8B9A3] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="btn-gold rounded-xl px-5 py-2 text-xs cursor-pointer"
                >
                  {saving ? 'Saving...' : 'Save Item'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
