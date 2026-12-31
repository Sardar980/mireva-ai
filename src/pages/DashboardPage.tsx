import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Sparkles,
  Shirt,
  Wand2,
  MessageSquareHeart,
  BookOpen,
  Package,
  Crown,
  Bell,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import type { TryOnJob } from '@/types/mireva';

const PAGE_SIZE = 6;

export function DashboardPage() {
  const { user, profile, subscription } = useAuth();
  const [counts, setCounts] = useState({
    wardrobe: 0,
    jobs: 0,
    prompts: 0,
    chats: 0,
    savedArticles: 0,
    orders: 0,
  });
  const [jobs, setJobs] = useState<TryOnJob[]>([]);
  const [notifications, setNotifications] = useState<Array<{ id: string; title: string; body: string; created_at: string }>>([]);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    setLoading(true);
    Promise.all([
      supabase.from('mireva_wardrobe_items').select('id', { count: 'exact', head: true }).eq('user_id', user.id),
      supabase.from('mireva_tryon_jobs').select('id', { count: 'exact', head: true }).eq('user_id', user.id),
      supabase.from('mireva_prompts').select('id', { count: 'exact', head: true }).eq('user_id', user.id),
      supabase.from('mireva_assistant_conversations').select('id', { count: 'exact', head: true }).eq('user_id', user.id),
      supabase.from('mireva_saved_articles').select('id', { count: 'exact', head: true }).eq('user_id', user.id),
      supabase.from('mireva_orders').select('id', { count: 'exact', head: true }).eq('user_id', user.id),
      supabase
        .from('mireva_tryon_jobs')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .range(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE - 1),
      supabase
        .from('mireva_notifications')
        .select('id, title, body, created_at')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(5),
    ]).then(([w, j, p, c, a, o, jobRows, notifs]) => {
      setCounts({
        wardrobe: w.count || 0,
        jobs: j.count || 0,
        prompts: p.count || 0,
        chats: c.count || 0,
        savedArticles: a.count || 0,
        orders: o.count || 0,
      });
      if (jobRows.data) setJobs(jobRows.data as TryOnJob[]);
      if (notifs.data) setNotifications(notifs.data);
      setLoading(false);
    });
  }, [user, page]);

  const totalPages = Math.max(1, Math.ceil(counts.jobs / PAGE_SIZE));

  const statCards = [
    { label: 'Digital Wardrobe', value: counts.wardrobe, to: '/wardrobe', icon: Shirt },
    { label: 'AI Studio Jobs', value: counts.jobs, to: '/try-on', icon: Sparkles },
    { label: 'Saved Prompts', value: counts.prompts, to: '/prompt-studio', icon: Wand2 },
    { label: 'AI Consultations', value: counts.chats, to: '/assistant', icon: MessageSquareHeart },
    { label: 'Saved Articles', value: counts.savedArticles, to: '/editorial', icon: BookOpen },
    { label: 'Orders', value: counts.orders, to: '/marketplace', icon: Package },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#D4AE60]">
            Personal Atelier Account
          </p>
          <h1 className="font-editorial text-3xl font-semibold text-[#FBF7F0] sm:text-4xl">
            Welcome, {profile?.display_name || user?.email?.split('@')[0]}
          </h1>
          <p className="mt-1 text-sm text-[#A89E90]">
            Your private wardrobe, AI studio history, prompts, consultations, and membership status.
          </p>
        </div>

        <Link
          to="/subscriptions"
          className="atelier-card-gold rounded-2xl px-4 py-3 flex items-center gap-3 hover:border-[#D4AE60]/50"
        >
          <Crown className="h-5 w-5 text-[#E2C37E]" />
          <div>
            <p className="text-[10px] uppercase tracking-wider text-[#C8B9A3]">
              {(subscription?.plan_tier || 'free').toUpperCase()} PLAN
            </p>
            <p className="text-sm font-semibold text-[#FBF7F0]">
              {subscription?.credits_balance ?? 25} AI Credits
            </p>
          </div>
        </Link>
      </div>

      {/* Live DB Counters */}
      <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 lg:grid-cols-6">
        {statCards.map((c) => {
          const Icon = c.icon;
          return (
            <Link key={c.label} to={c.to} className="atelier-card rounded-2xl p-4 space-y-2 hover:-translate-y-0.5">
              <Icon className="h-4 w-4 text-[#D4AE60]" />
              <p className="font-editorial text-3xl font-semibold text-[#FBF7F0]">{c.value}</p>
              <p className="text-[11px] text-[#9C9386]">{c.label}</p>
            </Link>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Paginated AI Studio History */}
        <div className="lg:col-span-8 atelier-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-editorial text-2xl font-semibold text-[#FBF7F0]">
              Recent AI Studio History
            </h2>
            <div className="flex items-center gap-2 text-xs text-[#C8B9A3]">
              <button
                type="button"
                disabled={page === 0}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                className="rounded-lg border border-white/10 p-1 disabled:opacity-40 cursor-pointer"
                aria-label="Previous page"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span>
                Page {page + 1} / {totalPages}
              </span>
              <button
                type="button"
                disabled={page + 1 >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="rounded-lg border border-white/10 p-1 disabled:opacity-40 cursor-pointer"
                aria-label="Next page"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          {loading ? (
            <div className="h-48 rounded-xl skeleton-luxury" />
          ) : jobs.length === 0 ? (
            <div className="rounded-xl bg-[#0B0B0D] border border-white/10 p-8 text-center space-y-2">
              <p className="text-sm text-[#C8B9A3]">No studio generations recorded yet.</p>
              <Link to="/try-on" className="btn-gold inline-block rounded-xl px-4 py-2 text-xs">
                Open Virtual Try-On Studio
              </Link>
            </div>
          ) : (
            <div className="space-y-2.5">
              {jobs.map((job) => (
                <div
                  key={job.id}
                  className="rounded-xl border border-white/[0.07] bg-[#0B0B0E] p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-[#F5EFE6] capitalize">
                      {job.job_type.replace('_', ' ')} · {job.person_category}
                    </p>
                    <p className="text-[11px] text-[#8E8578] truncate max-w-md">
                      {job.styling_prompt || job.error_message || 'Studio session logged'}
                    </p>
                  </div>
                  <div className="text-end">
                    <span className="rounded-full bg-[#D4AE60]/15 px-2.5 py-0.5 text-[10px] uppercase text-[#E2C37E]">
                      {job.status}
                    </span>
                    <p className="text-[10px] text-[#776F64] mt-0.5">
                      {new Date(job.created_at).toLocaleString()}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Notifications & Quick Actions */}
        <div className="lg:col-span-4 space-y-5">
          <div className="atelier-card-gold rounded-2xl p-5 space-y-3">
            <h2 className="font-editorial text-xl font-semibold text-[#FBF7F0] flex items-center gap-2">
              <Bell className="h-4 w-4 text-[#D4AE60]" /> Notifications
            </h2>
            {notifications.length === 0 ? (
              <p className="text-xs text-[#9C9386]">You are all caught up.</p>
            ) : (
              <div className="space-y-2">
                {notifications.map((n) => (
                  <div key={n.id} className="rounded-xl bg-black/30 p-3 text-xs">
                    <p className="font-medium text-[#F5EFE6]">{n.title}</p>
                    <p className="text-[11px] text-[#A89E90]">{n.body}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="atelier-card rounded-2xl p-5 space-y-2 text-xs">
            <p className="font-semibold text-[#D4AE60]">Quick Account Links</p>
            <Link to="/body-profile" className="block rounded-lg px-3 py-2 bg-[#0B0B0E] hover:bg-white/5">
              Body &amp; Size Measurements →
            </Link>
            <Link to="/fabric-studio" className="block rounded-lg px-3 py-2 bg-[#0B0B0E] hover:bg-white/5">
              Unstitched Fabric Tailoring Studio →
            </Link>
            <Link to="/settings" className="block rounded-lg px-3 py-2 bg-[#0B0B0E] hover:bg-white/5">
              Privacy, Data Export &amp; Account Settings →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
