import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { z } from 'zod';
import { toast } from 'sonner';
import { Mail, Lock, User, ArrowRight, ShieldCheck, CheckCircle2 } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { isGoogleOAuthConfigured } from '@/lib/supabase';
import { BrandMark } from '@/components/BrandMark';

const authSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
  password: z.string().min(8, 'Password must be at least 8 characters long.'),
});

export function AuthPage() {
  const { signIn, signUp, signInWithGoogle, sendPasswordReset } = useAuth();
  const { language, t } = useLanguage();
  const [mode, setMode] = useState<'signin' | 'signup' | 'forgot'>('signin');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const nextPath = searchParams.get('next') || '/dashboard';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setInfoMessage(null);

    if (mode === 'forgot') {
      const checkEmail = z.string().email().safeParse(email.trim());
      if (!checkEmail.success) {
        setErrorMessage('Please enter a valid account email address.');
        return;
      }
      setSubmitting(true);
      const { error } = await sendPasswordReset(email.trim());
      setSubmitting(false);
      if (error) {
        setErrorMessage(error);
      } else {
        setInfoMessage('Password reset instructions have been sent to your email address.');
        toast.success('Password reset email dispatched');
      }
      return;
    }

    const parsed = authSchema.safeParse({ email, password });
    if (!parsed.success) {
      setErrorMessage(parsed.error.issues[0]?.message || 'Invalid credentials');
      return;
    }

    if (mode === 'signup' && fullName.trim().length < 2) {
      setErrorMessage('Please enter your full name.');
      return;
    }

    setSubmitting(true);
    if (mode === 'signin') {
      const { error } = await signIn(email.trim(), password);
      setSubmitting(false);
      if (error) {
        setErrorMessage(error);
      } else {
        toast.success(language === 'ur' ? 'خوش آمدید! اکاؤنٹ لاگ ان ہو گیا۔' : 'Welcome back to MIRÉVA AI');
        navigate(nextPath);
      }
    } else {
      const { error, needsVerification } = await signUp(email.trim(), password, fullName.trim());
      setSubmitting(false);
      if (error) {
        setErrorMessage(error);
      } else if (needsVerification) {
        setInfoMessage(
          'Your MIRÉVA AI account has been created. Please check your inbox to verify your email address before signing in.'
        );
        toast.success('Verification email sent');
      } else {
        toast.success('Your MIRÉVA AI Atelier account is ready!');
        navigate(nextPath);
      }
    }
  };

  const handleGoogle = async () => {
    if (!isGoogleOAuthConfigured) {
      toast.info(
        'Google OAuth requires enabling the Google provider in Supabase Auth settings and setting VITE_GOOGLE_OAUTH_ENABLED=true.'
      );
      return;
    }
    const { error } = await signInWithGoogle();
    if (error) toast.error(error);
  };

  return (
    <div className="mx-auto max-w-5xl py-4 sm:py-8">
      <div className="grid overflow-hidden rounded-3xl border border-[#D4AE60]/25 bg-[#101014] shadow-2xl lg:grid-cols-2">
        {/* Left Branded Atelier Artwork */}
        <div className="relative hidden lg:flex flex-col justify-between p-8 overflow-hidden bg-[#0A0A0C]">
          <img
            src="/assets/brand/mireva-login-atelier.webp"
            alt="MIRÉVA AI Haute Couture Atelier"
            className="absolute inset-0 h-full w-full object-cover opacity-55"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#09090B] via-[#09090B]/55 to-[#09090B]/40" />

          <div className="relative z-10">
            <BrandMark size="lg" showTagline showCreator />
          </div>

          <div className="relative z-10 space-y-4">
            <h2 className="font-editorial text-3xl font-semibold leading-tight text-[#FBF7F0]">
              {language === 'ur'
                ? 'آپ کا نجی ڈیجیٹل فیشن اٹیلیئر'
                : 'Your Private Digital Couture Atelier'}
            </h2>
            <p className="text-sm leading-relaxed text-[#D8CBB8]">
              {language === 'ur'
                ? 'محفوظ سپابیس اکاؤنٹ، ذاتی وارڈروب، پاکستانی ٹیلرنگ اسٹوڈیو اور مکمل پرائیویسی تحفظ۔'
                : 'Every photograph, unstitched fabric layout, body measurement, and saved outfit belongs exclusively to your authenticated Supabase account.'}
            </p>
            <div className="flex items-center gap-2 text-xs text-[#E2C37E]">
              <ShieldCheck className="h-4 w-4" />
              <span>Row Level Security · Private Signed Storage URLs · GDPR Export</span>
            </div>
          </div>
        </div>

        {/* Right Form */}
        <div className="p-6 sm:p-10 flex flex-col justify-center">
          <div className="mb-6">
            <div className="lg:hidden mb-5">
              <BrandMark size="md" showTagline showCreator />
            </div>
            <div className="inline-flex rounded-xl border border-white/10 bg-[#0B0B0D] p-1">
              {(['signin', 'signup', 'forgot'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => {
                    setMode(tab);
                    setErrorMessage(null);
                    setInfoMessage(null);
                  }}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition cursor-pointer ${
                    mode === tab
                      ? 'bg-[#D4AE60] text-[#0B0B0D]'
                      : 'text-[#C8B9A3] hover:text-white'
                  }`}
                >
                  {tab === 'signin'
                    ? t('signIn')
                    : tab === 'signup'
                      ? t('signUp')
                      : language === 'ur'
                        ? 'پاس ورڈ ری سیٹ'
                        : 'Reset Password'}
                </button>
              ))}
            </div>
          </div>

          <h1 className="font-editorial text-3xl font-semibold text-[#FBF7F0]">
            {mode === 'signin'
              ? language === 'ur'
                ? 'اپنے اٹیلیئر میں سائن ان کریں'
                : 'Sign In to MIRÉVA AI'
              : mode === 'signup'
                ? language === 'ur'
                  ? 'نیا میرِیوا اکاؤنٹ بنائیں'
                  : 'Create Your Atelier Account'
                : language === 'ur'
                  ? 'پاس ورڈ بحال کریں'
                  : 'Recover Account Password'}
          </h1>
          <p className="mt-1.5 text-sm text-[#9C9386]">
            {mode === 'signin'
              ? 'Restore your private digital wardrobe, measurements, and studio history.'
              : mode === 'signup'
                ? 'Creates a real Supabase account with 25 starter credits and private storage.'
                : 'We will email a secure password recovery link to your inbox.'}
          </p>

          {errorMessage && (
            <div
              role="alert"
              className="mt-5 rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-xs text-rose-200"
            >
              {errorMessage}
            </div>
          )}

          {infoMessage && (
            <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-200">
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{infoMessage}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {mode === 'signup' && (
              <div>
                <label htmlFor="auth-fullname" className="block text-xs font-medium text-[#D8CBB8] mb-1.5">
                  {language === 'ur' ? 'پورا نام' : 'Full Name'}
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute top-3 start-3.5 h-4 w-4 text-[#8E8578]" />
                  <input
                    id="auth-fullname"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Ayesha Khan / Sardar Mobeen"
                    className="input-atelier w-full rounded-xl py-2.5 ps-10 pe-4 text-sm"
                  />
                </div>
              </div>
            )}

            <div>
              <label htmlFor="auth-email" className="block text-xs font-medium text-[#D8CBB8] mb-1.5">
                {language === 'ur' ? 'ای میل ایڈریس' : 'Email Address'}
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute top-3 start-3.5 h-4 w-4 text-[#8E8578]" />
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="input-atelier w-full rounded-xl py-2.5 ps-10 pe-4 text-sm"
                />
              </div>
            </div>

            {mode !== 'forgot' && (
              <div>
                <label htmlFor="auth-password" className="block text-xs font-medium text-[#D8CBB8] mb-1.5">
                  {language === 'ur' ? 'پاس ورڈ' : 'Password'}
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute top-3 start-3.5 h-4 w-4 text-[#8E8578]" />
                  <input
                    id="auth-password"
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
                    className="input-atelier w-full rounded-xl py-2.5 ps-10 pe-4 text-sm"
                  />
                </div>
              </div>
            )}

            <button
              id="btn-auth-submit"
              type="submit"
              disabled={submitting}
              className="btn-gold flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm cursor-pointer"
            >
              <span>
                {submitting
                  ? 'Authenticating...'
                  : mode === 'signin'
                    ? t('signIn')
                    : mode === 'signup'
                      ? t('signUp')
                      : 'Send Recovery Link'}
              </span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          {mode !== 'forgot' && (
            <div className="mt-5 pt-5 border-t border-white/[0.07]">
              <button
                type="button"
                onClick={handleGoogle}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/12 bg-white/[0.03] px-4 py-2.5 text-xs font-medium text-[#E4D7C3] hover:bg-white/[0.07] transition cursor-pointer"
              >
                <span>
                  {isGoogleOAuthConfigured
                    ? 'Continue with Google'
                    : 'Google Sign-In (Configure OAuth in Supabase to enable)'}
                </span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
