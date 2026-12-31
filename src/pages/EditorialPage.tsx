import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  BookOpen,
  RefreshCw,
  Bookmark,
  ExternalLink,
  Search,
  AlertCircle,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { supabase } from '@/lib/supabase';
import { OFFLINE_FALLBACK_ARTICLES } from '@/data/fallbackCatalogue';
import type { ContentFeed, EditorialArticle } from '@/types/mireva';

const ARTICLE_CACHE_KEY = 'mireva_editorial_offline_archive';

export function EditorialPage() {
  const { user } = useAuth();
  const { language } = useLanguage();
  const [articles, setArticles] = useState<EditorialArticle[]>(OFFLINE_FALLBACK_ARTICLES);
  const [feeds, setFeeds] = useState<ContentFeed[]>([]);
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [category, setCategory] = useState('All');
  const [query, setQuery] = useState('');
  const [selectedArticle, setSelectedArticle] = useState<EditorialArticle | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const loadContent = useCallback(async () => {
    try {
      const [{ data: arts }, { data: feedRows }] = await Promise.all([
        supabase
          .from('mireva_editorial_articles')
          .select('*')
          .eq('is_published', true)
          .order('published_at', { ascending: false })
          .limit(40),
        supabase.from('mireva_content_feeds').select('*').order('name'),
      ]);
      if (arts && arts.length > 0) {
        setArticles(arts as EditorialArticle[]);
        localStorage.setItem(ARTICLE_CACHE_KEY, JSON.stringify(arts));
      }
      if (feedRows) setFeeds(feedRows as ContentFeed[]);
    } catch {
      const cached = localStorage.getItem(ARTICLE_CACHE_KEY);
      if (cached) setArticles(JSON.parse(cached));
    }
  }, []);

  useEffect(() => {
    loadContent();
  }, [loadContent]);

  useEffect(() => {
    if (!user) return;
    supabase
      .from('mireva_saved_articles')
      .select('article_id')
      .eq('user_id', user.id)
      .then(({ data }) => {
        if (data) setSavedIds(new Set(data.map((d) => d.article_id)));
      });
  }, [user]);

  const handleRefreshFeeds = async () => {
    if (!user) {
      toast.info('Sign in to trigger a live editorial RSS feed refresh.');
      return;
    }
    setRefreshing(true);
    try {
      const { data, error } = await supabase.functions.invoke('mireva-content-refresh', {
        body: {},
      });
      if (error) throw error;
      const okCount = (data?.results || []).filter((r: { status: string }) => r.status === 'ok').length;
      const failCount = (data?.results || []).filter((r: { status: string }) => r.status !== 'ok').length;
      toast.success(`Feed refresh complete (${okCount} succeeded, ${failCount} failed/unavailable).`);
      await loadContent();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to refresh live feeds right now.');
    } finally {
      setRefreshing(false);
    }
  };

  const toggleSaveArticle = async (article: EditorialArticle) => {
    if (!user) {
      toast.info('Sign in to bookmark articles.');
      return;
    }
    if (article.id.startsWith('offline-')) return;
    const isSaved = savedIds.has(article.id);
    if (isSaved) {
      await supabase
        .from('mireva_saved_articles')
        .delete()
        .eq('user_id', user.id)
        .eq('article_id', article.id);
      setSavedIds((prev) => {
        const next = new Set(prev);
        next.delete(article.id);
        return next;
      });
    } else {
      await supabase
        .from('mireva_saved_articles')
        .insert({ user_id: user.id, article_id: article.id });
      setSavedIds((prev) => new Set(prev).add(article.id));
      toast.success('Article saved to your reading archive');
    }
  };

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(articles.map((a) => a.category)))],
    [articles]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return articles.filter((a) => {
      const catOk = category === 'All' || a.category === category;
      const qOk =
        !q ||
        a.title.toLowerCase().includes(q) ||
        a.summary.toLowerCase().includes(q) ||
        a.source_name.toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [articles, category, query]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#D4AE60]">
            Supabase Editorial Archive · Offline Readable
          </p>
          <h1 className="font-editorial text-3xl font-semibold text-[#FBF7F0] sm:text-4xl">
            MIRÉVA Fashion Journal &amp; Live Feeds
          </h1>
          <p className="mt-1 text-sm text-[#A89E90]">
            Curated Pakistani fabric guides, seasonal trend reports, and configured public RSS feeds with source attribution.
          </p>
        </div>

        <button
          type="button"
          disabled={refreshing}
          onClick={handleRefreshFeeds}
          className="btn-outline-gold inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-medium cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          {refreshing ? 'Refreshing Feeds...' : 'Refresh Configured Feeds'}
        </button>
      </div>

      {/* Configured Feed Status Bar (Honest Attribution & Error Reporting) */}
      {feeds.length > 0 && (
        <div className="atelier-card rounded-2xl p-4 space-y-2">
          <p className="text-xs font-semibold text-[#D4AE60]">Configured Live Feed Sources</p>
          <div className="grid gap-2 sm:grid-cols-3">
            {feeds.map((f) => (
              <div
                key={f.id}
                className="rounded-xl border border-white/10 bg-[#0B0B0E] px-3 py-2 text-[11px] flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-[#F5EFE6]">{f.name}</p>
                  <p className="text-[10px] text-[#8E8578] flex items-center gap-1">
                    <Clock className="h-2.5 w-2.5" />
                    {f.last_fetched_at ? new Date(f.last_fetched_at).toLocaleString() : 'Not fetched yet'}
                  </p>
                </div>
                {f.last_status === 'failed' ? (
                  <span title={f.last_error || 'Failed'} className="text-rose-300 inline-flex items-center gap-1">
                    <AlertCircle className="h-3.5 w-3.5" /> Error
                  </span>
                ) : (
                  <span className="text-emerald-300 inline-flex items-center gap-1">
                    <CheckCircle2 className="h-3.5 w-3.5" /> {f.last_status}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Search & Categories */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <Search className="pointer-events-none absolute top-2.5 start-3.5 h-4 w-4 text-[#8E8578]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search articles, fabric guides, designers..."
            className="input-atelier w-full rounded-xl py-2 ps-10 pe-4 text-xs"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`rounded-lg px-3 py-1.5 text-xs cursor-pointer ${
                category === cat
                  ? 'bg-[#D4AE60] text-[#0B0B0D] font-semibold'
                  : 'border border-white/10 bg-[#121216] text-[#C8B9A3]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Articles Grid */}
      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {filtered.map((art) => {
          const isSaved = savedIds.has(art.id);
          return (
            <article key={art.id} className="atelier-card rounded-2xl overflow-hidden flex flex-col">
              <img src={art.image_url} alt={art.title} className="h-44 w-full object-cover" />
              <div className="p-5 flex-1 flex flex-col justify-between space-y-3">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-[10px]">
                    <span className="rounded-full bg-[#D4AE60]/15 text-[#E2C37E] px-2.5 py-0.5 font-medium">
                      {art.category}
                    </span>
                    <span className="text-[#8E8578]">
                      {new Date(art.published_at).toLocaleDateString()}
                    </span>
                  </div>
                  <h2 className="font-editorial text-xl font-semibold text-[#FBF7F0] leading-snug">
                    {language === 'ur' && art.title_ur ? art.title_ur : art.title}
                  </h2>
                  <p className="text-xs text-[#A89E90] line-clamp-3">
                    {language === 'ur' && art.summary_ur ? art.summary_ur : art.summary}
                  </p>
                </div>

                <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between gap-2 text-[11px]">
                  <span className="text-[#8E8578] truncate">Source: {art.source_name}</span>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => toggleSaveArticle(art)}
                      className={`cursor-pointer ${isSaved ? 'text-[#E2C37E]' : 'text-[#8E8578] hover:text-white'}`}
                      aria-label="Save article"
                    >
                      <Bookmark className="h-4 w-4" fill={isSaved ? 'currentColor' : 'none'} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedArticle(art)}
                      className="text-[#D4AE60] font-medium hover:underline cursor-pointer"
                    >
                      Read →
                    </button>
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* Reader Modal */}
      {selectedArticle && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="atelier-card-gold w-full max-w-2xl max-h-[88vh] overflow-y-auto rounded-3xl p-6 space-y-4">
            <div className="flex items-center justify-between text-xs text-[#D4AE60]">
              <span className="inline-flex items-center gap-1.5">
                <BookOpen className="h-3.5 w-3.5" /> {selectedArticle.category} · {selectedArticle.source_name}
              </span>
              <button
                type="button"
                onClick={() => setSelectedArticle(null)}
                className="text-[#C8B9A3] hover:text-white cursor-pointer"
              >
                Close ✕
              </button>
            </div>
            <img
              src={selectedArticle.image_url}
              alt={selectedArticle.title}
              className="h-56 w-full rounded-2xl object-cover"
            />
            <h2 className="font-editorial text-3xl font-semibold text-[#FBF7F0]">
              {language === 'ur' && selectedArticle.title_ur ? selectedArticle.title_ur : selectedArticle.title}
            </h2>
            <p className="text-sm leading-relaxed text-[#E4D7C3] whitespace-pre-wrap">
              {selectedArticle.content}
            </p>
            {selectedArticle.source_url && (
              <a
                href={selectedArticle.source_url}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-outline-gold inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs"
              >
                Read Original Source <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
