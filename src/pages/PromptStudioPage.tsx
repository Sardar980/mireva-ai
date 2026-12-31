import React, { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Wand2, Bookmark, Sparkles, Clock, Trash2, KeyRound } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import { invokeMirevaAI } from '@/lib/aiGateway';

interface PromptRecord {
  id: string;
  prompt_text: string;
  language: 'en' | 'ur' | 'roman_ur';
  structured_spec: Record<string, string>;
  is_saved: boolean;
  created_at: string;
}

const EXAMPLE_PROMPTS: Array<{ lang: 'ur' | 'en' | 'roman_ur'; text: string }> = [
  {
    lang: 'ur',
    text: 'مجھے اس کپڑے سے ایک خوبصورت مکمل پاکستانی سوٹ بنا کر پہناؤ۔',
  },
  {
    lang: 'en',
    text: 'Create a black formal suit with matching trousers and a premium waistcoat.',
  },
  {
    lang: 'roman_ur',
    text: 'Emerald green raw silk ka long straight kameez, cigarette trouser aur golden gota organza dupatta Eid ke liye design karein.',
  },
];

export function PromptStudioPage() {
  const { user } = useAuth();
  const [promptLang, setPromptLang] = useState<'en' | 'ur' | 'roman_ur'>('en');
  const [promptText, setPromptText] = useState('');
  const [spec, setSpec] = useState({
    outfit: '3-Piece Pakistani Shalwar Kameez',
    fabric: 'Raw Silk & Organza',
    color: 'Ivory & Champagne Gold',
    design: 'Intricate Chikankari & Zardozi',
    stitching: 'Straight Long Shirt + Cigarette Pants',
    fit: 'Tailored Elegant',
    background: 'Traditional Pakistani Haveli',
    occasion: 'Eid / Wedding Formal',
    accessories: 'Antique Kundan Earrings & Khussa',
  });
  const [history, setHistory] = useState<PromptRecord[]>([]);
  const [running, setRunning] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    supabase
      .from('mireva_prompts')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(20)
      .then(({ data }) => {
        if (data) setHistory(data as PromptRecord[]);
      });
  }, [user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!promptText.trim()) {
      toast.error('Please describe your desired outfit.');
      return;
    }
    setNotice(null);

    if (user) {
      const { data: inserted } = await supabase
        .from('mireva_prompts')
        .insert({
          user_id: user.id,
          prompt_text: promptText.trim(),
          language: promptLang,
          structured_spec: spec,
          is_saved: false,
        })
        .select('*')
        .single();
      if (inserted) {
        setHistory((prev) => [inserted as PromptRecord, ...prev]);
        toast.success('Prompt saved to your persistent history');
      }
    }

    setRunning(true);
    const res = await invokeMirevaAI({
      action: 'prompt_studio',
      prompt: `${promptText.trim()} | Spec: ${JSON.stringify(spec)}`,
      language: promptLang,
    });
    setRunning(false);
    if (!res.ok) {
      setNotice(res.error || 'Prompt image generation requires configured server AI keys.');
    }
  };

  const toggleSave = async (row: PromptRecord) => {
    const next = !row.is_saved;
    await supabase.from('mireva_prompts').update({ is_saved: next }).eq('id', row.id);
    setHistory((prev) => prev.map((p) => (p.id === row.id ? { ...p, is_saved: next } : p)));
  };

  const deletePrompt = async (id: string) => {
    await supabase.from('mireva_prompts').delete().eq('id', id);
    setHistory((prev) => prev.filter((p) => p.id !== id));
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#D4AE60]">
          English · اردو · Roman Urdu Couture Prompts
        </p>
        <h1 className="font-editorial text-3xl font-semibold text-[#FBF7F0] sm:text-4xl">
          Natural Language Prompt Studio
        </h1>
        <p className="mt-1 text-sm text-[#A89E90]">
          Describe any outfit, fabric, embroidery, stitching cut, occasion, and backdrop in your own words.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <form onSubmit={handleSubmit} className="lg:col-span-7 atelier-card rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs font-semibold text-[#F5EFE6]">Prompt Language</label>
            <div className="inline-flex rounded-xl border border-white/10 bg-[#0B0B0D] p-1">
              {(
                [
                  ['en', 'English'],
                  ['ur', 'اردو'],
                  ['roman_ur', 'Roman Urdu'],
                ] as const
              ).map(([code, label]) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setPromptLang(code)}
                  className={`rounded-lg px-3 py-1 text-xs cursor-pointer ${
                    promptLang === code ? 'bg-[#D4AE60] text-[#0B0B0D] font-semibold' : 'text-[#C8B9A3]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <textarea
            rows={4}
            dir={promptLang === 'ur' ? 'rtl' : 'ltr'}
            value={promptText}
            onChange={(e) => setPromptText(e.target.value)}
            placeholder={
              promptLang === 'ur'
                ? 'مجھے اس کپڑے سے ایک خوبصورت مکمل پاکستانی سوٹ بنا کر پہناؤ۔'
                : 'Describe your desired outfit, stitching, colors, and occasion...'
            }
            className={`input-atelier w-full rounded-xl px-4 py-3 text-sm ${promptLang === 'ur' ? 'font-urdu' : ''}`}
          />

          <div className="space-y-1.5">
            <p className="text-[11px] text-[#9C9386]">Quick Couture Examples:</p>
            <div className="flex flex-wrap gap-2">
              {EXAMPLE_PROMPTS.map((ex, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => {
                    setPromptLang(ex.lang);
                    setPromptText(ex.text);
                  }}
                  className="rounded-lg border border-white/10 bg-[#0B0B0E] px-3 py-1.5 text-[11px] text-[#E4D7C3] hover:border-[#D4AE60]/45 text-start cursor-pointer"
                >
                  {ex.text}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3 pt-2">
            {(Object.keys(spec) as Array<keyof typeof spec>).map((field) => (
              <div key={field}>
                <label className="block text-[11px] capitalize text-[#9C9386] mb-1">{field}</label>
                <input
                  value={spec[field]}
                  onChange={(e) => setSpec({ ...spec, [field]: e.target.value })}
                  className="input-atelier w-full rounded-lg px-2.5 py-1.5 text-xs"
                />
              </div>
            ))}
          </div>

          {notice && (
            <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-3.5 text-xs text-amber-100 flex items-start gap-2">
              <KeyRound className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{notice}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={running}
            className="btn-gold w-full rounded-xl py-3 text-xs inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Sparkles className="h-4 w-4" />
            {running ? 'Submitting Couture Prompt...' : 'Save & Run Couture Prompt'}
          </button>
        </form>

        {/* Prompt History & Saved Prompts */}
        <div className="lg:col-span-5 atelier-card-gold rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-editorial text-xl font-semibold text-[#FBF7F0] flex items-center gap-2">
              <Clock className="h-4 w-4 text-[#D4AE60]" />
              Prompt History &amp; Saved Prompts
            </h2>
            <span className="text-[11px] text-[#9C9386]">{history.length} total</span>
          </div>

          {history.length === 0 ? (
            <div className="rounded-xl bg-[#0B0B0D] border border-white/10 p-6 text-center space-y-2">
              <Wand2 className="h-6 w-6 text-[#D4AE60]/60 mx-auto" />
              <p className="text-xs text-[#9C9386]">Your prompts will be saved here across sessions.</p>
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[520px] overflow-y-auto">
              {history.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-white/10 bg-[#0B0B0E] p-3.5 space-y-2"
                >
                  <p
                    dir={item.language === 'ur' ? 'rtl' : 'ltr'}
                    className={`text-xs text-[#F5EFE6] ${item.language === 'ur' ? 'font-urdu' : ''}`}
                  >
                    {item.prompt_text}
                  </p>
                  <div className="flex items-center justify-between text-[10px] text-[#8E8578]">
                    <span className="uppercase">{item.language} · {new Date(item.created_at).toLocaleDateString()}</span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setPromptText(item.prompt_text)}
                        className="text-[#E2C37E] hover:underline cursor-pointer"
                      >
                        Reuse
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleSave(item)}
                        className={`cursor-pointer ${item.is_saved ? 'text-[#E2C37E]' : 'text-[#8E8578]'}`}
                        aria-label="Bookmark prompt"
                      >
                        <Bookmark className="h-3.5 w-3.5" fill={item.is_saved ? 'currentColor' : 'none'} />
                      </button>
                      <button
                        type="button"
                        onClick={() => deletePrompt(item.id)}
                        className="text-rose-400/80 hover:text-rose-300 cursor-pointer"
                        aria-label="Delete prompt"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
