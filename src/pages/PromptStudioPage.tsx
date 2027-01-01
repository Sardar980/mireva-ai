import React, { useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
  Wand2,
  Bookmark,
  Sparkles,
  Clock,
  Trash2,
  KeyRound,
  RefreshCw,
  ZoomIn,
  Download,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import { invokeMirevaAI } from '@/lib/aiGateway';
import { countWords } from '@/lib/promptBuilder';
import { ImageZoomModal } from '@/components/ImageZoomModal';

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
  const [spec, setSpec] = useState({
    outfit: '3-Piece Pakistani Shalwar Kameez',
    fabric: 'Raw Silk & Scalloped Organza',
    color: 'Warm Ivory & Champagne Gold',
    design: 'Intricate Chikankari & Hand Zardozi',
    stitching: 'Straight Long Shirt + Cigarette Pants',
    fit: 'Tailored Elegant',
    background: 'Traditional Pakistani Haveli',
    occasion: 'Eid / Wedding Formal',
    accessories: 'Antique Kundan Earrings & Bridal Khussa',
    lighting: 'Golden Hour Editorial Rim Light',
    camera: 'Full-Body 85mm Luxury Portrait',
  });
  const [promptText, setPromptText] = useState('');
  const [history, setHistory] = useState<PromptRecord[]>([]);
  const [running, setRunning] = useState(false);
  const [outputUrl, setOutputUrl] = useState<string | null>(null);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [notice, setNotice] = useState<{ message: string; instructions?: string } | null>(null);

  const composeFromSpec = (s = spec) => {
    const composed = `Create a photorealistic luxury ${s.outfit} crafted in ${s.fabric} in ${s.color}, featuring ${s.design} with ${s.stitching} (${s.fit} fit), styled for ${s.occasion} and paired with ${s.accessories}. Set in ${s.background} with ${s.lighting}, captured as a ${s.camera}.`;
    setPromptText(composed);
  };

  useEffect(() => {
    composeFromSpec();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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

  const wordCount = countWords(promptText);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const finalPrompt = promptText.trim();
    if (!finalPrompt) {
      toast.error('Please describe your desired outfit or click Auto-Compose.');
      return;
    }
    setNotice(null);
    setOutputUrl(null);

    if (user) {
      const { data: inserted } = await supabase
        .from('mireva_prompts')
        .insert({
          user_id: user.id,
          prompt_text: finalPrompt,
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
      prompt: `${finalPrompt} | Structured Atelier Spec: ${JSON.stringify(spec)}`,
      backdropPreset: spec.background,
      occasion: spec.occasion,
      lightingStyle: spec.lighting,
      cameraComposition: spec.camera,
      language: promptLang,
    });
    setRunning(false);
    if (!res.ok) {
      setNotice({
        message: res.error || 'Prompt image generation requires configured server AI keys.',
        instructions: res.setupInstructions,
      });
      return;
    }
    if (res.outputImageUrl) {
      setOutputUrl(res.outputImageUrl);
      toast.success('Couture concept rendered and saved privately!');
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
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#D4AE60]">
            Intelligent Auto-Compose · English · اردو · Roman Urdu
          </p>
          <h1 className="font-editorial text-3xl font-semibold text-[#FBF7F0] sm:text-4xl">
            Advanced AI Prompt Builder &amp; Studio
          </h1>
          <p className="mt-1 text-sm text-[#A89E90]">
            Auto-build refined couture prompts from structured tailoring, fabric, lighting, and camera controls—or write freely in English, Urdu, or Roman Urdu.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            composeFromSpec();
            toast.success('Prompt auto-composed from structured atelier selections');
          }}
          className="btn-outline-gold inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-medium cursor-pointer"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Auto-Compose from Fields
        </button>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <form onSubmit={handleSubmit} className="lg:col-span-7 atelier-card rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <label className="text-xs font-semibold text-[#F5EFE6]">Prompt Language</label>
              <span className="rounded-full border border-[#D4AE60]/30 bg-[#D4AE60]/10 px-2.5 py-0.5 text-[10px] font-mono text-[#F0D9A7]">
                {wordCount} {wordCount === 1 ? 'word' : 'words'} · {promptText.length} chars
              </span>
            </div>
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
                : 'Describe your desired outfit, stitching, colors, lighting, and occasion...'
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
                  onChange={(e) => {
                    const next = { ...spec, [field]: e.target.value };
                    setSpec(next);
                  }}
                  className="input-atelier w-full rounded-lg px-2.5 py-1.5 text-xs"
                />
              </div>
            ))}
          </div>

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

          {outputUrl && (
            <div className="rounded-2xl border border-[#D4AE60]/30 bg-[#0B0B0E] p-3 space-y-3">
              <img
                src={outputUrl}
                alt="Generated Couture Prompt Concept"
                className="w-full max-h-[420px] rounded-xl object-contain bg-black"
              />
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setZoomOpen(true)}
                  className="btn-outline-gold inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs cursor-pointer"
                >
                  <ZoomIn className="h-3.5 w-3.5" /> Zoom
                </button>
                <a
                  href={outputUrl}
                  download="mireva-prompt-concept.png"
                  className="btn-gold inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs"
                >
                  <Download className="h-3.5 w-3.5" /> Download
                </a>
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={running}
            className="btn-gold w-full rounded-xl py-3 text-xs inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Sparkles className="h-4 w-4" />
            {running ? 'Rendering Couture Prompt...' : 'Save & Run Couture Prompt'}
          </button>
        </form>

        {/* Prompt History & Saved Prompts */}
        <div className="lg:col-span-5 atelier-card-3d rounded-2xl p-5 space-y-4">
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
            <div className="space-y-2.5 max-h-[540px] overflow-y-auto">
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
                    <span className="uppercase">
                      {item.language} · {countWords(item.prompt_text)}w · {new Date(item.created_at).toLocaleDateString()}
                    </span>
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

      {zoomOpen && outputUrl && (
        <ImageZoomModal
          imageUrl={outputUrl}
          title="MIRÉVA AI Prompt Studio Output"
          subtitle={promptText.slice(0, 100)}
          onClose={() => setZoomOpen(false)}
        />
      )}
    </div>
  );
}
