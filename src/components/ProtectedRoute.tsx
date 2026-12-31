import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Lock, ShieldAlert } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';

export function ProtectedRoute({
  children,
  requireAdmin = false,
}: {
  children: React.ReactNode;
  requireAdmin?: boolean;
}) {
  const { user, isAdmin, loading } = useAuth();
  const { t } = useLanguage();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-[55vh] flex-col items-center justify-center gap-4">
        <div className="h-12 w-12 rounded-full border-2 border-[#D4AE60]/25 border-t-[#D4AE60] animate-spin" />
        <p className="text-sm text-[#C8B9A3]">{t('loading')}</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-lg py-16">
        <div className="atelier-card-gold rounded-3xl p-8 text-center space-y-5">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[#D4AE60]/35 bg-[#D4AE60]/10 text-[#E2C37E]">
            <Lock className="h-6 w-6" />
          </div>
          <h1 className="font-editorial text-2xl font-semibold text-[#FBF7F0]">
            {t('protectedRouteTitle')}
          </h1>
          <p className="text-sm leading-relaxed text-[#C8B9A3]">
            {t('protectedRouteDesc')}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              to={`/auth?next=${encodeURIComponent(location.pathname)}`}
              className="btn-gold rounded-xl px-6 py-2.5 text-sm"
            >
              {t('signIn')} / {t('signUp')}
            </Link>
            <Link to="/catalogue" className="btn-outline-gold rounded-xl px-5 py-2.5 text-sm">
              {t('ctaExploreCatalogue')}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (requireAdmin && !isAdmin) {
    return (
      <div className="mx-auto max-w-lg py-16">
        <div className="atelier-card rounded-3xl p-8 text-center space-y-4 border-rose-500/25">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-rose-500/30 bg-rose-500/10 text-rose-300">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="font-editorial text-2xl font-semibold text-[#FBF7F0]">
            Admin Role Authorization Required
          </h1>
          <p className="text-sm text-[#C8B9A3]">
            The MIRÉVA AI Control Center is enforced via PostgreSQL Row Level Security and restricted to verified platform administrators.
          </p>
          <Link to="/dashboard" className="btn-outline-gold inline-block rounded-xl px-5 py-2.5 text-sm">
            Return to My Dashboard
          </Link>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
