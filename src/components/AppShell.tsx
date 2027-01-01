import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Sparkles,
  Scissors,
  ShoppingBag,
  Shirt,
  Palette,
  Camera,
  Wand2,
  MessageSquareHeart,
  BookOpen,
  Store,
  LayoutDashboard,
  Ruler,
  Crown,
  Settings,
  ShieldCheck,
  Home,
  Menu,
  X,
  Wifi,
  WifiOff,
  Globe,
  LogOut,
  LogIn,
} from 'lucide-react';
import { BrandMark } from './BrandMark';
import { CreatorSignature } from './CreatorSignature';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, profile, subscription, isAdmin, signOut } = useAuth();
  const { language, setLanguage, t } = useLanguage();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Native Capacitor Android back button & status bar lifecycle
  useEffect(() => {
    let removeListener: (() => void) | undefined;
    import('@capacitor/app')
      .then(({ App }) => {
        App.addListener('backButton', ({ canGoBack }) => {
          if (canGoBack && window.location.pathname !== '/') {
            navigate(-1);
          } else {
            App.exitApp();
          }
        }).then((handle) => {
          removeListener = () => handle.remove();
        });
      })
      .catch(() => undefined);

    import('@capacitor/status-bar')
      .then(({ StatusBar, Style }) => {
        StatusBar.setStyle({ style: Style.Dark }).catch(() => undefined);
        StatusBar.setBackgroundColor({ color: '#0B0B0D' }).catch(() => undefined);
      })
      .catch(() => undefined);

    return () => {
      removeListener?.();
    };
  }, [navigate]);

  const navGroups = [
    {
      label: language === 'ur' ? 'اٹیلیئر اسٹوڈیوز' : 'AI Couture Studios',
      items: [
        { to: '/', label: t('navHome'), icon: Home },
        { to: '/try-on', label: t('navTryOn'), icon: Sparkles },
        { to: '/fabric-studio', label: t('navFabric'), icon: Scissors },
        { to: '/prompt-studio', label: t('navPrompts'), icon: Wand2 },
        { to: '/assistant', label: t('navAssistant'), icon: MessageSquareHeart },
        { to: '/stylist', label: t('navStylist'), icon: Palette },
        { to: '/beauty-studio', label: t('navBeauty'), icon: Sparkles },
        { to: '/photoshoot', label: t('navPhotoshoot'), icon: Camera },
      ],
    },
    {
      label: language === 'ur' ? 'ذاتی وارڈروب اور دریافت' : 'Wardrobe & Discovery',
      items: [
        { to: '/wardrobe', label: t('navWardrobe'), icon: Shirt },
        { to: '/catalogue', label: t('navCatalogue'), icon: ShoppingBag },
        { to: '/editorial', label: t('navEditorial'), icon: BookOpen },
        { to: '/marketplace', label: t('navMarketplace'), icon: Store },
      ],
    },
    {
      label: language === 'ur' ? 'میرا اکاؤنٹ' : 'Personal Account',
      items: [
        { to: '/dashboard', label: t('navDashboard'), icon: LayoutDashboard },
        { to: '/body-profile', label: t('navBodyProfile'), icon: Ruler },
        { to: '/subscriptions', label: t('navSubscriptions'), icon: Crown },
        { to: '/settings', label: t('navSettings'), icon: Settings },
        ...(isAdmin ? [{ to: '/admin', label: t('navAdmin'), icon: ShieldCheck }] : []),
      ],
    },
  ];

  const handleToggleLanguage = () => {
    setLanguage(language === 'en' ? 'ur' : 'en');
  };

  return (
    <div className="flex min-h-screen bg-[#0B0B0D] text-[#F5EFE6]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-72 lg:flex-col lg:fixed lg:inset-y-0 border-e border-white/[0.07] bg-[#0D0D10]/95 backdrop-blur-xl z-30">
        <div className="flex items-center justify-between px-5 py-5 border-b border-white/[0.06]">
          <Link to="/" aria-label="MIRÉVA AI Home">
            <BrandMark size="md" showTagline />
          </Link>
        </div>

        <nav className="flex-1 overflow-y-auto px-3.5 py-4 space-y-5" aria-label="Main navigation">
          {navGroups.map((group) => (
            <div key={group.label}>
              <p className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#8E8578]">
                {group.label}
              </p>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.to === '/'}
                      className={({ isActive }) =>
                        `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-all ${
                          isActive
                            ? 'bg-[#D4AE60]/15 text-[#F0D9A7] border border-[#D4AE60]/30 font-medium shadow-sm'
                            : 'text-[#C8B9A3] hover:bg-white/[0.04] hover:text-[#FBF7F0] border border-transparent'
                        }`
                      }
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </NavLink>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="border-t border-white/[0.07] p-4 space-y-3">
          {user ? (
            <div className="rounded-xl border border-[#D4AE60]/20 bg-[#141418] p-3">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-[#FBF7F0]">
                    {profile?.display_name || user.email}
                  </p>
                  <p className="text-[11px] text-[#D4AE60]">
                    {(subscription?.plan_tier || 'free').toUpperCase()} · {subscription?.credits_balance ?? 25} Credits
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => signOut()}
                  className="rounded-lg p-1.5 text-[#9C9386] hover:bg-white/5 hover:text-rose-300 transition"
                  title={t('signOut')}
                  aria-label={t('signOut')}
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            </div>
          ) : (
            <Link
              to="/auth"
              className="btn-gold flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs"
            >
              <LogIn className="h-3.5 w-3.5" />
              {t('signIn')} / {t('signUp')}
            </Link>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 lg:ps-72">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 atelier-glass border-b border-white/[0.07]">
          <div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="lg:hidden rounded-xl border border-white/10 p-2 text-[#E4D7C3] hover:bg-white/5"
                aria-label="Open menu"
              >
                <Menu className="h-5 w-5" />
              </button>
              <Link to="/" className="lg:hidden">
                <BrandMark size="sm" />
              </Link>
              <div className="hidden lg:flex items-center gap-2 text-xs text-[#9C9386]">
                <span className="font-editorial text-sm tracking-[0.14em] text-[#D4AE60] uppercase">
                  MIRÉVA AI
                </span>
                <span>·</span>
                <span>{t('tagline')}</span>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-3">
              {/* Connectivity badge */}
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium border ${
                  isOnline
                    ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-300'
                    : 'border-amber-500/35 bg-amber-500/15 text-amber-200'
                }`}
              >
                {isOnline ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
                <span className="hidden sm:inline">{isOnline ? t('onlineStatus') : t('offlineStatus')}</span>
              </span>

              {/* Language Switcher */}
              <button
                id="btn-language-toggle"
                type="button"
                onClick={handleToggleLanguage}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#D4AE60]/30 bg-[#D4AE60]/10 px-3 py-1.5 text-xs font-medium text-[#F0D9A7] hover:bg-[#D4AE60]/20 transition cursor-pointer"
                aria-label="Switch language between English and Urdu"
              >
                <Globe className="h-3.5 w-3.5" />
                <span>{language === 'en' ? 'اردو' : 'English'}</span>
              </button>

              {!user && (
                <Link
                  to="/auth"
                  className="hidden sm:inline-flex btn-gold rounded-xl px-3.5 py-1.5 text-xs"
                >
                  {t('signIn')}
                </Link>
              )}
            </div>
          </div>

          {!isOnline && (
            <div className="border-t border-amber-500/25 bg-amber-500/10 px-4 py-2 text-xs text-amber-200 flex items-center justify-between gap-2">
              <span>{t('offlineBanner')}</span>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="shrink-0 underline font-medium"
              >
                Retry
              </button>
            </div>
          )}
        </header>

        {/* Page Body */}
        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 pb-24 lg:pb-10 max-w-7xl w-full mx-auto">
          {children}
        </main>

        {/* Full Luxury Editorial Footer + Centered Designer Signature */}
        <footer className="border-t border-[#D4AE60]/15 bg-gradient-to-b from-[#0C0C10] to-[#070709] px-5 pt-10 pb-24 lg:px-8 lg:pb-10 text-xs text-[#9C9386]">
          <div className="max-w-7xl mx-auto">
            <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
              <div className="space-y-3">
                <BrandMark size="sm" showTagline />
                <p className="text-[11px] leading-relaxed text-[#8E8578]">
                  International luxury AI fashion atelier built for photorealistic virtual try-on, Pakistani unstitched fabric tailoring, private digital wardrobes, and editorial styling.
                </p>
              </div>

              <div className="space-y-2.5">
                <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#D4AE60]">
                  Couture Studios
                </p>
                <ul className="space-y-1.5 text-[11px]">
                  <li><Link to="/try-on" className="hover:text-[#F0D9A7] transition">Guided Virtual Try-On</Link></li>
                  <li><Link to="/fabric-studio" className="hover:text-[#F0D9A7] transition">Unstitched Fabric Studio</Link></li>
                  <li><Link to="/photoshoot" className="hover:text-[#F0D9A7] transition">Wallpaper &amp; Photoshoot Studio</Link></li>
                  <li><Link to="/prompt-studio" className="hover:text-[#F0D9A7] transition">AI Prompt Builder</Link></li>
                </ul>
              </div>

              <div className="space-y-2.5">
                <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#D4AE60]">
                  Atelier Ecosystem
                </p>
                <ul className="space-y-1.5 text-[11px]">
                  <li><Link to="/wardrobe" className="hover:text-[#F0D9A7] transition">My Digital Wardrobe</Link></li>
                  <li><Link to="/stylist" className="hover:text-[#F0D9A7] transition">AI Personal Stylist</Link></li>
                  <li><Link to="/catalogue" className="hover:text-[#F0D9A7] transition">Luxury Fashion Catalogue</Link></li>
                  <li><Link to="/editorial" className="hover:text-[#F0D9A7] transition">Editorial &amp; Style Guides</Link></li>
                </ul>
              </div>

              <div className="space-y-2.5">
                <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#D4AE60]">
                  Privacy &amp; Security
                </p>
                <p className="text-[11px] leading-relaxed text-[#8E8578]">
                  Personal photographs, unstitched fabrics, and AI outputs are stored in private Row-Level-Security buckets with time-limited signed URLs. Never fabricated, never shared publicly without consent.
                </p>
              </div>
            </div>

            {/* Absolute Bottom Center Couture Designer Signature */}
            <CreatorSignature />
          </div>
        </footer>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-[#0D0D10] border-e border-[#D4AE60]/20 h-full">
            <div className="flex items-center justify-between px-4 py-4 border-b border-white/[0.07]">
              <BrandMark size="sm" showTagline />
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg p-1.5 text-[#C8B9A3] hover:bg-white/5"
                aria-label="Close navigation"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
              {navGroups.map((group) => (
                <div key={group.label}>
                  <p className="px-3 mb-1.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#8E8578]">
                    {group.label}
                  </p>
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    return (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        end={item.to === '/'}
                        className={({ isActive }) =>
                          `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm ${
                            isActive
                              ? 'bg-[#D4AE60]/15 text-[#F0D9A7] font-medium'
                              : 'text-[#C8B9A3] hover:bg-white/[0.04]'
                          }`
                        }
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        <span>{item.label}</span>
                      </NavLink>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile quick navigation"
        className="fixed bottom-0 inset-x-0 z-30 lg:hidden atelier-glass border-t border-white/[0.08] px-2 py-1.5"
      >
        <div className="grid grid-cols-5 gap-1">
          {[
            { to: '/', label: t('navHome'), icon: Home },
            { to: '/try-on', label: t('navTryOn'), icon: Sparkles },
            { to: '/fabric-studio', label: t('navFabric'), icon: Scissors },
            { to: '/wardrobe', label: t('navWardrobe'), icon: Shirt },
            { to: '/assistant', label: t('navAssistant'), icon: MessageSquareHeart },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `flex flex-col items-center justify-center rounded-xl py-1.5 text-[10px] transition ${
                    isActive ? 'text-[#E2C37E] bg-[#D4AE60]/10' : 'text-[#9C9386]'
                  }`
                }
              >
                <Icon className="h-4 w-4 mb-0.5" />
                <span className="truncate max-w-full px-1">{item.label}</span>
              </NavLink>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
