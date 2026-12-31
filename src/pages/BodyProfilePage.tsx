import React, { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Ruler, ShieldCheck, Trash2, Save, CheckCircle2 } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import type { BodyProfile } from '@/types/mireva';

const CM_PER_INCH = 2.54;
const LBS_PER_KG = 2.20462;

const defaultProfile: BodyProfile = {
  age: null,
  height_cm: null,
  weight_kg: null,
  shoulder_cm: null,
  chest_cm: null,
  waist_cm: null,
  hip_cm: null,
  sleeve_cm: null,
  shirt_length_cm: null,
  trouser_length_cm: null,
  inseam_cm: null,
  preferred_fit: 'tailored',
  preferred_size: 'M',
  unit_system: 'metric',
  notes: '',
};

export function BodyProfilePage() {
  const { user } = useAuth();
  const [form, setForm] = useState<BodyProfile>(defaultProfile);
  const [exists, setExists] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user) return;
    supabase
      .from('mireva_body_profiles')
      .select('*')
      .eq('user_id', user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (data) {
          setForm(data as BodyProfile);
          setExists(true);
        }
        setLoading(false);
      });
  }, [user]);

  const isImperial = form.unit_system === 'imperial';

  const toDisplayLen = (cm: number | null) => {
    if (cm == null) return '';
    return isImperial ? String(Number((cm / CM_PER_INCH).toFixed(1))) : String(cm);
  };

  const fromDisplayLen = (val: string): number | null => {
    if (!val.trim()) return null;
    const n = Number(val);
    if (Number.isNaN(n) || n <= 0) return null;
    return isImperial ? Number((n * CM_PER_INCH).toFixed(2)) : n;
  };

  const toDisplayWeight = (kg: number | null) => {
    if (kg == null) return '';
    return isImperial ? String(Number((kg * LBS_PER_KG).toFixed(1))) : String(kg);
  };

  const fromDisplayWeight = (val: string): number | null => {
    if (!val.trim()) return null;
    const n = Number(val);
    if (Number.isNaN(n) || n <= 0) return null;
    return isImperial ? Number((n / LBS_PER_KG).toFixed(2)) : n;
  };

  // Measurement-based size & fit guidance (never inferred from photographs!)
  const fitGuidance = useMemo(() => {
    if (!form.chest_cm && !form.waist_cm) {
      return {
        recommendedSize: form.preferred_size || 'Not Calculated Yet',
        note: 'Enter your optional chest and/or waist measurement for tailored Pakistani & international size guidance.',
      };
    }
    const chest = form.chest_cm ?? 92;
    let size = 'M';
    if (chest < 84) size = 'XS';
    else if (chest < 90) size = 'S';
    else if (chest < 98) size = 'M';
    else if (chest < 106) size = 'L';
    else if (chest < 114) size = 'XL';
    else size = 'XXL';

    const ease =
      form.preferred_fit === 'modest_loose'
        ? '+4 cm ease recommended for fluid modest drape.'
        : form.preferred_fit === 'slim'
          ? 'Close tailored ease (+1.5 cm).'
          : 'Balanced couture tailoring ease (+2.5 cm).';

    return {
      recommendedSize: size,
      note: `Calculated strictly from your self-entered measurements (${form.chest_cm ? `Chest ${form.chest_cm} cm` : ''}${form.waist_cm ? ` · Waist ${form.waist_cm} cm` : ''}). ${ease}`,
    };
  }, [form]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    const payload = {
      user_id: user.id,
      age: form.age,
      height_cm: form.height_cm,
      weight_kg: form.weight_kg,
      shoulder_cm: form.shoulder_cm,
      chest_cm: form.chest_cm,
      waist_cm: form.waist_cm,
      hip_cm: form.hip_cm,
      sleeve_cm: form.sleeve_cm,
      shirt_length_cm: form.shirt_length_cm,
      trouser_length_cm: form.trouser_length_cm,
      inseam_cm: form.inseam_cm,
      preferred_fit: form.preferred_fit,
      preferred_size: form.preferred_size,
      unit_system: form.unit_system,
      notes: form.notes,
      updated_at: new Date().toISOString(),
    };
    const { error } = await supabase
      .from('mireva_body_profiles')
      .upsert(payload, { onConflict: 'user_id' });
    setSaving(false);
    if (error) toast.error(error.message);
    else {
      setExists(true);
      toast.success('Private measurement profile saved');
    }
  };

  const handleDelete = async () => {
    if (!user) return;
    const { error } = await supabase.from('mireva_body_profiles').delete().eq('user_id', user.id);
    if (error) toast.error(error.message);
    else {
      setForm(defaultProfile);
      setExists(false);
      toast.success('Measurement profile permanently deleted');
    }
  };

  if (loading) {
    return <div className="h-64 rounded-3xl skeleton-luxury" />;
  }

  const lenFields: Array<{ key: keyof BodyProfile; label: string }> = [
    { key: 'height_cm', label: `Height (${isImperial ? 'in' : 'cm'})` },
    { key: 'shoulder_cm', label: `Shoulder Width (${isImperial ? 'in' : 'cm'})` },
    { key: 'chest_cm', label: `Chest / Bust (${isImperial ? 'in' : 'cm'})` },
    { key: 'waist_cm', label: `Waist (${isImperial ? 'in' : 'cm'})` },
    { key: 'hip_cm', label: `Hip (${isImperial ? 'in' : 'cm'})` },
    { key: 'sleeve_cm', label: `Sleeve Length (${isImperial ? 'in' : 'cm'})` },
    { key: 'shirt_length_cm', label: `Shirt / Kameez Length (${isImperial ? 'in' : 'cm'})` },
    { key: 'trouser_length_cm', label: `Trouser / Shalwar Length (${isImperial ? 'in' : 'cm'})` },
    { key: 'inseam_cm', label: `Inseam (${isImperial ? 'in' : 'cm'})` },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#D4AE60]">
            Optional &amp; Strictly Private · Owner-Only RLS
          </p>
          <h1 className="font-editorial text-3xl font-semibold text-[#FBF7F0] sm:text-4xl">
            Personal Body &amp; Size Profile
          </h1>
          <p className="mt-1 text-sm text-[#A89E90]">
            Every field is optional. Skip anything you prefer not to record. MIRÉVA AI never guesses exact body measurements from photographs.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-white/10 bg-[#121216] p-1">
          {(['metric', 'imperial'] as const).map((unit) => (
            <button
              key={unit}
              type="button"
              onClick={() => setForm({ ...form, unit_system: unit })}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer ${
                form.unit_system === unit
                  ? 'bg-[#D4AE60] text-[#0B0B0D]'
                  : 'text-[#C8B9A3] hover:text-white'
              }`}
            >
              {unit === 'metric' ? 'cm / kg' : 'inches / lbs'}
            </button>
          ))}
        </div>
      </div>

      {/* Privacy & Accuracy Notice */}
      <div className="flex items-start gap-3 rounded-2xl border border-[#D4AE60]/25 bg-[#D4AE60]/[0.06] px-4 py-3 text-xs text-[#E4D7C3]">
        <ShieldCheck className="h-4 w-4 shrink-0 text-[#E2C37E] mt-0.5" />
        <p>
          Protected by owner-only PostgreSQL Row Level Security. Neither other users nor public marketplace sellers can read your personal measurement dossier.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <form onSubmit={handleSave} className="lg:col-span-8 atelier-card rounded-2xl p-6 space-y-5">
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs text-[#C8B9A3] mb-1">Age (Optional)</label>
              <input
                type="number"
                min={2}
                max={120}
                value={form.age ?? ''}
                onChange={(e) => setForm({ ...form, age: e.target.value ? Number(e.target.value) : null })}
                placeholder="Skip if preferred"
                className="input-atelier w-full rounded-xl px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs text-[#C8B9A3] mb-1">
                Weight ({isImperial ? 'lbs' : 'kg'})
              </label>
              <input
                type="number"
                step="0.1"
                value={toDisplayWeight(form.weight_kg)}
                onChange={(e) => setForm({ ...form, weight_kg: fromDisplayWeight(e.target.value) })}
                placeholder="Optional"
                className="input-atelier w-full rounded-xl px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs text-[#C8B9A3] mb-1">Preferred Clothing Size</label>
              <select
                value={form.preferred_size}
                onChange={(e) => setForm({ ...form, preferred_size: e.target.value })}
                className="input-atelier w-full rounded-xl px-3 py-2 text-xs"
              >
                {['XS', 'S', 'M', 'L', 'XL', 'XXL', 'Custom'].map((sz) => (
                  <option key={sz}>{sz}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            {lenFields.map((field) => (
              <div key={field.key}>
                <label className="block text-xs text-[#C8B9A3] mb-1">{field.label}</label>
                <input
                  type="number"
                  step="0.1"
                  value={toDisplayLen(form[field.key] as number | null)}
                  onChange={(e) =>
                    setForm({ ...form, [field.key]: fromDisplayLen(e.target.value) })
                  }
                  placeholder="Optional"
                  className="input-atelier w-full rounded-xl px-3 py-2 text-xs"
                />
              </div>
            ))}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs text-[#C8B9A3] mb-1">Preferred Fit</label>
              <select
                value={form.preferred_fit}
                onChange={(e) =>
                  setForm({ ...form, preferred_fit: e.target.value as BodyProfile['preferred_fit'] })
                }
                className="input-atelier w-full rounded-xl px-3 py-2 text-xs"
              >
                <option value="slim">Structured Slim</option>
                <option value="tailored">Tailored Couture</option>
                <option value="regular">Classic Regular</option>
                <option value="relaxed">Relaxed Comfort</option>
                <option value="modest_loose">Modest Flowing Loose</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#C8B9A3] mb-1">Tailor Notes (Optional)</label>
              <input
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="e.g., Prefer slightly longer sleeves"
                className="input-atelier w-full rounded-xl px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            {exists ? (
              <button
                type="button"
                onClick={handleDelete}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-xs text-rose-200 hover:bg-rose-500/20 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" /> Delete My Measurements
              </button>
            ) : (
              <span />
            )}

            <button
              type="submit"
              disabled={saving}
              className="btn-gold inline-flex items-center gap-2 rounded-xl px-6 py-2.5 text-xs cursor-pointer"
            >
              <Save className="h-4 w-4" />
              {saving ? 'Saving...' : 'Save Private Profile'}
            </button>
          </div>
        </form>

        {/* Fit Recommendation Card */}
        <div className="lg:col-span-4 space-y-4">
          <div className="atelier-card-gold rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-2 text-[#E2C37E]">
              <Ruler className="h-5 w-5" />
              <h2 className="font-editorial text-xl font-semibold text-[#FBF7F0]">
                Size &amp; Fit Guidance
              </h2>
            </div>
            <div className="rounded-xl bg-[#0B0B0D] border border-[#D4AE60]/25 p-4 text-center">
              <p className="text-[11px] uppercase tracking-[0.2em] text-[#9C9386]">
                Measurement-Based Fit
              </p>
              <p className="mt-1 font-editorial text-4xl font-semibold text-[#E2C37E]">
                {fitGuidance.recommendedSize}
              </p>
            </div>
            <p className="text-xs leading-relaxed text-[#D8CBB8]">{fitGuidance.note}</p>
            <div className="flex items-center gap-2 text-[11px] text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>Only uses your self-verified measurements</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
