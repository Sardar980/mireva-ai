import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Crown, Check, AlertTriangle, Activity } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import { SUBSCRIPTION_PLANS } from '@/data/fallbackCatalogue';

interface UsageRow {
  id: string;
  feature: string;
  provider: string;
  status: string;
  credits_used: number;
  created_at: string;
}

export function SubscriptionsPage() {
  const { user, subscription, refreshProfile } = useAuth();
  const [usageLogs, setUsageLogs] = useState<UsageRow[]>([]);

  useEffect(() => {
    if (!user) return;
    supabase
      .from('mireva_ai_usage_logs')
      .select('id, feature, provider, status, credits_used, created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(15)
      .then(({ data }) => {
        if (data) setUsageLogs(data as UsageRow[]);
      });
  }, [user]);

  const handleSelectPlan = (tier: 'free' | 'premium' | 'professional') => {
    if (tier === 'free') {
      toast.info('You already have access to the Atelier Free tier.');
      return;
    }
    toast.info(
      'Paid plan upgrades require a verified payment provider (Stripe / JazzCash / Easypaisa / PayFast). MIRÉVA AI never charges users without live payment verification.'
    );
  };

  const handleCancelPlan = async () => {
    if (!user) return;
    const { error } = await supabase
      .from('mireva_subscriptions')
      .update({
        status: 'cancelled',
        plan_tier: 'free',
        cancelled_at: new Date().toISOString(),
      })
      .eq('user_id', user.id);
    if (error) toast.error(error.message);
    else {
      toast.success('Subscription set to Free tier / Cancelled status.');
      await refreshProfile();
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#D4AE60]">
          Membership &amp; AI Credit Governance
        </p>
        <h1 className="font-editorial text-3xl font-semibold text-[#FBF7F0] sm:text-4xl">
          Subscriptions &amp; Usage
        </h1>
        <p className="mt-1 text-sm text-[#A89E90]">
          Transparent AI credit balances, generation logs, and configurable membership plans.
        </p>
      </div>

      {/* Active Subscription Summary */}
      <div className="atelier-card-gold rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#D4AE60]/15 text-[#E2C37E]">
            <Crown className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xs text-[#C8B9A3]">Active Plan</p>
            <h2 className="font-editorial text-2xl font-semibold text-[#FBF7F0] uppercase">
              {subscription?.plan_tier || 'free'} · {subscription?.status || 'active'}
            </h2>
          </div>
        </div>

        <div className="flex items-center gap-5">
          <div>
            <p className="text-xs text-[#9C9386]">Available AI Credits</p>
            <p className="font-editorial text-3xl font-semibold text-[#E2C37E]">
              {subscription?.credits_balance ?? 25}{' '}
              <span className="text-xs font-sans text-[#9C9386]">
                / {subscription?.monthly_credit_allowance ?? 25}
              </span>
            </p>
          </div>
          {subscription && subscription.status === 'active' && subscription.plan_tier !== 'free' && (
            <button
              type="button"
              onClick={handleCancelPlan}
              className="rounded-xl border border-rose-500/30 px-3.5 py-2 text-xs text-rose-200 hover:bg-rose-500/10 cursor-pointer"
            >
              Cancel Subscription
            </button>
          )}
        </div>
      </div>

      <div className="flex items-start gap-2.5 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-100">
        <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
        <p>
          No payment is collected until a verified payment provider is configured in server environment variables.
        </p>
      </div>

      {/* Plans Grid */}
      <div className="grid gap-5 md:grid-cols-3">
        {SUBSCRIPTION_PLANS.map((plan) => {
          const isCurrent = (subscription?.plan_tier || 'free') === plan.tier;
          return (
            <div
              key={plan.tier}
              className={`rounded-2xl p-6 flex flex-col justify-between space-y-5 ${
                plan.tier === 'premium' ? 'atelier-card-gold' : 'atelier-card'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#D4AE60]">
                    {plan.badge}
                  </span>
                  {isCurrent && (
                    <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] text-emerald-300">
                      Current
                    </span>
                  )}
                </div>
                <h3 className="font-editorial text-2xl font-semibold text-[#FBF7F0]">{plan.name}</h3>
                <p className="text-2xl font-semibold text-[#E2C37E]">
                  {plan.pricePkr === 0 ? 'Free' : `PKR ${plan.pricePkr.toLocaleString()}/mo`}
                </p>
                <ul className="space-y-2 pt-2">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2 text-xs text-[#D8CBB8]">
                      <Check className="h-3.5 w-3.5 text-[#D4AE60] shrink-0 mt-0.5" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                disabled={isCurrent}
                onClick={() => handleSelectPlan(plan.tier)}
                className={
                  isCurrent
                    ? 'rounded-xl border border-white/10 py-2.5 text-xs text-[#8E8578] cursor-not-allowed'
                    : 'btn-gold rounded-xl py-2.5 text-xs cursor-pointer'
                }
              >
                {isCurrent ? 'Active Plan' : 'Configure Payment to Upgrade'}
              </button>
            </div>
          );
        })}
      </div>

      {/* Usage History */}
      <div className="atelier-card rounded-2xl p-5 space-y-3">
        <h2 className="font-editorial text-xl font-semibold text-[#FBF7F0] flex items-center gap-2">
          <Activity className="h-4 w-4 text-[#D4AE60]" /> AI Usage &amp; Credit History
        </h2>
        {usageLogs.length === 0 ? (
          <p className="text-xs text-[#8E8578]">No AI generation events logged yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-start">
              <thead className="border-b border-white/10 text-[#9C9386]">
                <tr>
                  <th className="py-2 text-start">Feature</th>
                  <th className="py-2 text-start">Provider</th>
                  <th className="py-2 text-start">Status</th>
                  <th className="py-2 text-start">Credits</th>
                  <th className="py-2 text-start">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {usageLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="py-2 text-[#F5EFE6]">{log.feature}</td>
                    <td className="py-2 text-[#C8B9A3]">{log.provider}</td>
                    <td className="py-2 text-[#E2C37E]">{log.status}</td>
                    <td className="py-2">{log.credits_used}</td>
                    <td className="py-2 text-[#8E8578]">{new Date(log.created_at).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
