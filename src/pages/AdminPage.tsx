import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { ShieldCheck, Users, ShoppingBag, BookOpen, Store, Activity, FileText } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import type { CatalogueItem, MirevaProfile, OrderRecord, SellerProfile } from '@/types/mireva';

export function AdminPage() {
  const [tab, setTab] = useState<'users' | 'catalogue' | 'sellers' | 'orders' | 'content' | 'audit'>('users');
  const [users, setUsers] = useState<MirevaProfile[]>([]);
  const [catalogue, setCatalogue] = useState<CatalogueItem[]>([]);
  const [sellers, setSellers] = useState<SellerProfile[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<Array<{ id: string; action: string; entity_type: string; created_at: string }>>([]);

  // Admin publish article form
  const [articleTitle, setArticleTitle] = useState('');
  const [articleCategory, setArticleCategory] = useState('Fashion News');
  const [articleSummary, setArticleSummary] = useState('');

  const loadAll = useCallback(async () => {
    const [u, c, s, o, a] = await Promise.all([
      supabase.from('mireva_profiles').select('*').order('created_at', { ascending: false }).limit(50),
      supabase.from('mireva_catalogue_items').select('*').order('created_at', { ascending: false }).limit(50),
      supabase.from('mireva_sellers').select('*').order('created_at', { ascending: false }).limit(50),
      supabase.from('mireva_orders').select('*').order('created_at', { ascending: false }).limit(50),
      supabase.from('mireva_audit_logs').select('id, action, entity_type, created_at').order('created_at', { ascending: false }).limit(50),
    ]);
    if (u.data) setUsers(u.data as MirevaProfile[]);
    if (c.data) setCatalogue(c.data as CatalogueItem[]);
    if (s.data) setSellers(s.data as SellerProfile[]);
    if (o.data) setOrders(o.data as OrderRecord[]);
    if (a.data) setAuditLogs(a.data);
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSellerStatus = async (sellerId: string, status: SellerProfile['verification_status']) => {
    const { error } = await supabase
      .from('mireva_sellers')
      .update({
        verification_status: status,
        verified_at: status === 'approved' ? new Date().toISOString() : null,
      })
      .eq('id', sellerId);
    if (error) toast.error(error.message);
    else {
      await supabase.from('mireva_audit_logs').insert({
        action: `seller_${status}`,
        entity_type: 'mireva_sellers',
        entity_id: sellerId,
      });
      toast.success(`Seller updated to ${status}`);
      await loadAll();
    }
  };

  const handlePublishArticle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!articleTitle.trim()) return;
    const slug = `editorial-${Date.now().toString(36)}`;
    const { error } = await supabase.from('mireva_editorial_articles').insert({
      slug,
      title: articleTitle.trim(),
      summary: articleSummary.trim(),
      content: articleSummary.trim(),
      category: articleCategory,
      source_name: 'MIRÉVA Admin Editorial',
      is_published: true,
    });
    if (error) toast.error(error.message);
    else {
      setArticleTitle('');
      setArticleSummary('');
      toast.success('Editorial article published live');
    }
  };

  const tabs = [
    { id: 'users', label: `Users (${users.length})`, icon: Users },
    { id: 'catalogue', label: `Catalogue (${catalogue.length})`, icon: ShoppingBag },
    { id: 'sellers', label: `Sellers (${sellers.length})`, icon: Store },
    { id: 'orders', label: `Orders (${orders.length})`, icon: Activity },
    { id: 'content', label: 'Publish Editorial', icon: BookOpen },
    { id: 'audit', label: `Audit Logs (${auditLogs.length})`, icon: FileText },
  ] as const;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#D4AE60] flex items-center gap-1.5">
          <ShieldCheck className="h-3.5 w-3.5" /> Role-Based PostgreSQL RLS Control Center
        </p>
        <h1 className="font-editorial text-3xl font-semibold text-[#FBF7F0] sm:text-4xl">
          MIRÉVA Admin Control Center
        </h1>
      </div>

      <div className="flex flex-wrap gap-2">
        {tabs.map((tItem) => {
          const Icon = tItem.icon;
          return (
            <button
              key={tItem.id}
              type="button"
              onClick={() => setTab(tItem.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium cursor-pointer ${
                tab === tItem.id
                  ? 'bg-[#D4AE60] text-[#0B0B0D]'
                  : 'border border-white/10 bg-[#121216] text-[#C8B9A3]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {tItem.label}
            </button>
          );
        })}
      </div>

      <div className="atelier-card rounded-2xl p-5">
        {tab === 'users' && (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-start">
              <thead className="border-b border-white/10 text-[#9C9386]">
                <tr>
                  <th className="py-2 text-start">Name</th>
                  <th className="py-2 text-start">Email</th>
                  <th className="py-2 text-start">Role</th>
                  <th className="py-2 text-start">Lang</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="py-2 text-[#F5EFE6]">{u.full_name || '—'}</td>
                    <td className="py-2 text-[#C8B9A3]">{u.email}</td>
                    <td className="py-2 uppercase text-[#E2C37E]">{u.role}</td>
                    <td className="py-2 uppercase">{u.language}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'catalogue' && (
          <div className="space-y-2 text-xs">
            {catalogue.map((c) => (
              <div key={c.id} className="flex items-center justify-between rounded-xl bg-[#0B0B0E] p-3">
                <div>
                  <p className="font-medium text-[#F5EFE6]">{c.name}</p>
                  <p className="text-[11px] text-[#8E8578]">{c.category} · PKR {Number(c.price_pkr).toLocaleString()}</p>
                </div>
                <span className="text-[10px] uppercase text-emerald-300">
                  {c.is_published ? 'Published' : 'Draft'}
                </span>
              </div>
            ))}
          </div>
        )}

        {tab === 'sellers' && (
          <div className="space-y-3 text-xs">
            {sellers.length === 0 ? (
              <p className="text-[#8E8578]">No seller applications yet.</p>
            ) : (
              sellers.map((s) => (
                <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#0B0B0E] p-4">
                  <div>
                    <p className="font-semibold text-[#F5EFE6]">{s.brand_name}</p>
                    <p className="text-[#9C9386]">{s.business_type} · {s.city} · Status: {s.verification_status}</p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => handleSellerStatus(s.id, 'approved')}
                      className="rounded-lg bg-emerald-500/20 px-3 py-1 text-emerald-200 cursor-pointer"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSellerStatus(s.id, 'rejected')}
                      className="rounded-lg bg-rose-500/20 px-3 py-1 text-rose-200 cursor-pointer"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'orders' && (
          <div className="space-y-2 text-xs">
            {orders.length === 0 ? (
              <p className="text-[#8E8578]">No orders recorded yet.</p>
            ) : (
              orders.map((o) => (
                <div key={o.id} className="flex items-center justify-between rounded-xl bg-[#0B0B0E] p-3">
                  <span>{o.order_number} · PKR {Number(o.total_pkr).toLocaleString()}</span>
                  <span className="text-[#E2C37E]">{o.status}</span>
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'content' && (
          <form onSubmit={handlePublishArticle} className="space-y-3 max-w-xl">
            <input
              required
              value={articleTitle}
              onChange={(e) => setArticleTitle(e.target.value)}
              placeholder="Article headline"
              className="input-atelier w-full rounded-xl px-3.5 py-2 text-sm"
            />
            <input
              value={articleCategory}
              onChange={(e) => setArticleCategory(e.target.value)}
              placeholder="Category (Fashion News / Style Guides / Fabric Guides)"
              className="input-atelier w-full rounded-xl px-3.5 py-2 text-xs"
            />
            <textarea
              rows={4}
              required
              value={articleSummary}
              onChange={(e) => setArticleSummary(e.target.value)}
              placeholder="Full article content..."
              className="input-atelier w-full rounded-xl px-3.5 py-2 text-xs"
            />
            <button type="submit" className="btn-gold rounded-xl px-5 py-2 text-xs cursor-pointer">
              Publish to Fashion Journal
            </button>
          </form>
        )}

        {tab === 'audit' && (
          <div className="space-y-2 text-xs">
            {auditLogs.length === 0 ? (
              <p className="text-[#8E8578]">No audit entries logged yet.</p>
            ) : (
              auditLogs.map((l) => (
                <div key={l.id} className="flex justify-between rounded-xl bg-[#0B0B0E] p-3">
                  <span>{l.action} ({l.entity_type})</span>
                  <span className="text-[#8E8578]">{new Date(l.created_at).toLocaleString()}</span>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
