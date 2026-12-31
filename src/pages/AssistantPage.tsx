import React, { useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
  MessageSquareHeart,
  Send,
  Mic,
  MicOff,
  Plus,
  KeyRound,
  ShieldCheck,
  Search,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { supabase } from '@/lib/supabase';
import { invokeMirevaAI } from '@/lib/aiGateway';
import { OFFLINE_FALLBACK_CATALOGUE } from '@/data/fallbackCatalogue';

interface ConversationRow {
  id: string;
  title: string;
  language: 'en' | 'ur';
  consent_use_preferences: boolean;
  updated_at: string;
}

interface MessageRow {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  provider?: string | null;
  created_at: string;
}

export function AssistantPage() {
  const { user, profile } = useAuth();
  const { language } = useLanguage();
  const [conversations, setConversations] = useState<ConversationRow[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<MessageRow[]>([]);
  const [input, setInput] = useState('');
  const [consentPrefs, setConsentPrefs] = useState(true);
  const [sending, setSending] = useState(false);
  const [listening, setListening] = useState(false);
  const [configAlert, setConfigAlert] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    supabase
      .from('mireva_assistant_conversations')
      .select('*')
      .eq('user_id', user.id)
      .order('updated_at', { ascending: false })
      .then(({ data }) => {
        if (data && data.length > 0) {
          setConversations(data as ConversationRow[]);
          setActiveConvId(data[0].id);
        }
      });
  }, [user]);

  useEffect(() => {
    if (!activeConvId) {
      setMessages([]);
      return;
    }
    supabase
      .from('mireva_assistant_messages')
      .select('*')
      .eq('conversation_id', activeConvId)
      .order('created_at', { ascending: true })
      .then(({ data }) => {
        if (data) setMessages(data as MessageRow[]);
      });
  }, [activeConvId]);

  const startNewConversation = async () => {
    if (!user) return;
    const { data, error } = await supabase
      .from('mireva_assistant_conversations')
      .insert({
        user_id: user.id,
        title: language === 'ur' ? 'نئی فیشن مشاورت' : 'New Couture Consultation',
        language,
        consent_use_preferences: consentPrefs,
      })
      .select('*')
      .single();
    if (error) {
      toast.error(error.message);
      return;
    }
    setConversations((prev) => [data as ConversationRow, ...prev]);
    setActiveConvId(data.id);
    setMessages([]);
    setConfigAlert(null);
  };

  const toggleVoiceInput = () => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;
    if (!SpeechRec) {
      toast.info('Voice recognition is not supported by this browser.');
      return;
    }
    if (listening) {
      setListening(false);
      return;
    }
    const recognition = new SpeechRec() as {
      lang: string;
      interimResults: boolean;
      onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
      onerror: () => void;
      onend: () => void;
      start: () => void;
    };
    recognition.lang = language === 'ur' ? 'ur-PK' : 'en-US';
    recognition.interimResults = false;
    recognition.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript || '';
      if (transcript) setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);
    setListening(true);
    recognition.start();
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = input.trim();
    if (!text) return;
    if (!user) {
      toast.error('Please sign in to chat with MIRÉVA AI Assistant.');
      return;
    }

    setConfigAlert(null);
    setSending(true);

    let convId = activeConvId;
    if (!convId) {
      const { data: created } = await supabase
        .from('mireva_assistant_conversations')
        .insert({
          user_id: user.id,
          title: text.slice(0, 48),
          language,
          consent_use_preferences: consentPrefs,
        })
        .select('*')
        .single();
      if (created) {
        convId = created.id;
        setConversations((prev) => [created as ConversationRow, ...prev]);
        setActiveConvId(created.id);
      }
    }

    if (!convId) {
      setSending(false);
      return;
    }

    const { data: savedUserMsg } = await supabase
      .from('mireva_assistant_messages')
      .insert({
        conversation_id: convId,
        user_id: user.id,
        role: 'user',
        content: text,
      })
      .select('*')
      .single();

    const nextMessages = [...messages, ...(savedUserMsg ? [savedUserMsg as MessageRow] : [])];
    setMessages(nextMessages);
    setInput('');

    // Real catalogue matches for transparent local search context
    const keywords = text.toLowerCase().split(/\s+/).filter((w) => w.length > 2);
    const catalogueMatches = OFFLINE_FALLBACK_CATALOGUE.filter((item) =>
      keywords.some(
        (kw) =>
          item.name.toLowerCase().includes(kw) ||
          item.category.toLowerCase().includes(kw) ||
          item.fabric.toLowerCase().includes(kw) ||
          item.occasion.toLowerCase().includes(kw)
      )
    ).slice(0, 3);

    const res = await invokeMirevaAI({
      action: 'assistant_chat',
      conversationId: convId,
      language,
      messages: nextMessages.map((m) => ({ role: m.role, content: m.content })),
      userContext: consentPrefs
        ? {
            stylePreferences: profile?.style_preferences || {},
            catalogueMatches: catalogueMatches.map((m) => ({
              name: m.name,
              category: m.category,
              price_pkr: m.price_pkr,
            })),
          }
        : {},
    });

    if (!res.ok) {
      setConfigAlert(
        res.error ||
          'Live AI Assistant requires GEMINI_API_KEY or OPENAI_API_KEY configured on the server. MIRÉVA AI does not fabricate AI conversation responses.'
      );
      setSending(false);
      return;
    }

    const replyContent = res.reply || '';
    if (replyContent) {
      const { data: savedReply } = await supabase
        .from('mireva_assistant_messages')
        .insert({
          conversation_id: convId,
          user_id: user.id,
          role: 'assistant',
          content: replyContent,
          provider: res.provider || 'configured',
        })
        .select('*')
        .single();
      if (savedReply) {
        setMessages((prev) => [...prev, savedReply as MessageRow]);
      }
    }
    setSending(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#D4AE60]">
            Bilingual Fashion Concierge · English &amp; اردو
          </p>
          <h1 className="font-editorial text-3xl font-semibold text-[#FBF7F0] sm:text-4xl">
            MIRÉVA AI Assistant
          </h1>
          <p className="mt-1 text-sm text-[#A89E90]">
            Ask about Pakistani stitching styles, fabric pairings, Eid &amp; wedding looks, size guides, or catalogue curation.
          </p>
        </div>

        <label className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-[#121216] px-3.5 py-2 text-xs text-[#D8CBB8] cursor-pointer">
          <input
            type="checkbox"
            checked={consentPrefs}
            onChange={(e) => setConsentPrefs(e.target.checked)}
            className="accent-[#D4AE60]"
          />
          <ShieldCheck className="h-3.5 w-3.5 text-[#D4AE60]" />
          <span>Use my saved fashion preferences (with consent)</span>
        </label>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Conversation History Sidebar */}
        <div className="lg:col-span-4 atelier-card rounded-2xl p-4 space-y-3">
          <button
            type="button"
            onClick={startNewConversation}
            className="btn-gold w-full rounded-xl py-2.5 text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            {language === 'ur' ? 'نئی گفتگو شروع کریں' : 'New Consultation'}
          </button>

          <div className="space-y-1.5 max-h-[460px] overflow-y-auto">
            {conversations.length === 0 ? (
              <p className="text-xs text-[#8E8578] p-3 text-center">
                No saved conversations yet. Send a message to start.
              </p>
            ) : (
              conversations.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setActiveConvId(c.id)}
                  className={`w-full rounded-xl px-3 py-2.5 text-start text-xs transition cursor-pointer ${
                    activeConvId === c.id
                      ? 'bg-[#D4AE60]/15 border border-[#D4AE60]/35 text-[#F0D9A7]'
                      : 'border border-transparent bg-[#0B0B0E] text-[#C8B9A3] hover:bg-white/[0.04]'
                  }`}
                >
                  <p className="truncate font-medium">{c.title}</p>
                  <p className="text-[10px] text-[#8E8578] mt-0.5">
                    {c.language.toUpperCase()} · {new Date(c.updated_at).toLocaleDateString()}
                  </p>
                </button>
              ))
            )}
          </div>
        </div>

        {/* Active Chat Panel */}
        <div className="lg:col-span-8 atelier-card-gold rounded-2xl flex flex-col min-h-[540px] overflow-hidden">
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {messages.length === 0 && (
              <div className="py-10 text-center space-y-4">
                <MessageSquareHeart className="h-10 w-10 text-[#D4AE60] mx-auto" />
                <h2 className="font-editorial text-2xl text-[#FBF7F0]">
                  {language === 'ur' ? 'میرِیوا اے آئی اسسٹنٹ میں خوش آمدید' : 'Welcome to MIRÉVA AI Concierge'}
                </h2>
                <p className="text-xs text-[#C8B9A3] max-w-md mx-auto">
                  Ask in English or Urdu for unstitched tailoring suggestions, seasonal outfit planning, size guides, or catalogue searches.
                </p>
                <div className="flex flex-wrap justify-center gap-2">
                  {[
                    'Suggest a luxury Eid outfit for warm weather in ivory & gold',
                    'موسمِ گرما کے لان سوٹ کے لیے بہترین گلے اور آستین کا ڈیزائن بتائیں',
                    'Explain how to measure shoulder & kameez length accurately',
                  ].map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => setInput(q)}
                      className="rounded-xl border border-white/10 bg-black/30 px-3 py-1.5 text-[11px] text-[#E4D7C3] hover:border-[#D4AE60]/45 cursor-pointer"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-xs leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-[#D4AE60] text-[#0B0B0D] font-medium'
                      : 'border border-white/10 bg-[#121218] text-[#F5EFE6]'
                  }`}
                >
                  <p className="whitespace-pre-wrap">{m.content}</p>
                </div>
              </div>
            ))}

            {configAlert && (
              <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-4 text-xs text-amber-100 space-y-2">
                <div className="flex items-start gap-2 font-semibold">
                  <KeyRound className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>Live AI Assistant Credentials Required</span>
                </div>
                <p>{configAlert}</p>
                <p className="text-[11px] text-[#E4D7C3] flex items-center gap-1.5">
                  <Search className="h-3.5 w-3.5 text-[#D4AE60]" />
                  Your question has been persisted to your conversation history. Once GEMINI_API_KEY or OPENAI_API_KEY is configured in Supabase Edge Function secrets, live bilingual replies activate automatically.
                </p>
              </div>
            )}
          </div>

          <form onSubmit={handleSend} className="border-t border-white/[0.08] bg-[#0B0B0E] p-3.5 flex items-center gap-2">
            <button
              type="button"
              onClick={toggleVoiceInput}
              className={`rounded-xl border p-2.5 cursor-pointer transition ${
                listening
                  ? 'border-rose-400 bg-rose-500/20 text-rose-200'
                  : 'border-white/10 bg-white/[0.03] text-[#C8B9A3] hover:text-white'
              }`}
              title="Voice Input (English / Urdu)"
              aria-label="Toggle voice input"
            >
              {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </button>
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                language === 'ur'
                  ? 'اردو یا انگلش میں فیشن کا سوال پوچھیں...'
                  : 'Ask MIRÉVA AI in English or Urdu...'
              }
              className="input-atelier flex-1 rounded-xl px-4 py-2.5 text-sm"
            />
            <button
              type="submit"
              disabled={sending}
              className="btn-gold rounded-xl px-4 py-2.5 text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Send className="h-3.5 w-3.5" />
              <span>{sending ? '...' : 'Send'}</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
