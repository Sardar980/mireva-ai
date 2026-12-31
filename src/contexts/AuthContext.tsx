import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import type { MirevaProfile, SubscriptionRecord } from '@/types/mireva';

interface AuthContextValue {
  user: User | null;
  session: Session | null;
  profile: MirevaProfile | null;
  subscription: SubscriptionRecord | null;
  loading: boolean;
  isAdmin: boolean;
  signUp: (email: string, password: string, fullName: string) => Promise<{ error: string | null; needsVerification: boolean }>;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signInWithGoogle: () => Promise<{ error: string | null }>;
  sendPasswordReset: (email: string) => Promise<{ error: string | null }>;
  updatePassword: (newPassword: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  updateProfile: (patch: Partial<MirevaProfile>) => Promise<{ error: string | null }>;
  exportUserData: () => Promise<Record<string, unknown>>;
  deleteAccount: () => Promise<{ error: string | null }>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<MirevaProfile | null>(null);
  const [subscription, setSubscription] = useState<SubscriptionRecord | null>(null);
  const [loading, setLoading] = useState(true);

  const ensureProfileAndSubscription = useCallback(async (authUser: User) => {
    const { data: existing } = await supabase
      .from('mireva_profiles')
      .select('*')
      .eq('id', authUser.id)
      .maybeSingle();

    if (existing) {
      setProfile(existing as MirevaProfile);
    } else {
      const fullName =
        (authUser.user_metadata?.full_name as string) ||
        authUser.email?.split('@')[0] ||
        'Atelier Member';
      const { data: created } = await supabase
        .from('mireva_profiles')
        .insert({
          id: authUser.id,
          email: authUser.email || '',
          full_name: fullName,
          display_name: fullName,
          role: 'user',
          language: 'en',
        })
        .select('*')
        .single();
      if (created) setProfile(created as MirevaProfile);
    }

    const { data: subExisting } = await supabase
      .from('mireva_subscriptions')
      .select('*')
      .eq('user_id', authUser.id)
      .maybeSingle();

    if (subExisting) {
      setSubscription(subExisting as SubscriptionRecord);
    } else {
      const { data: subCreated } = await supabase
        .from('mireva_subscriptions')
        .insert({
          user_id: authUser.id,
          plan_tier: 'free',
          status: 'active',
          credits_balance: 25,
          monthly_credit_allowance: 25,
        })
        .select('*')
        .single();
      if (subCreated) setSubscription(subCreated as SubscriptionRecord);
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!user) return;
    await ensureProfileAndSubscription(user);
  }, [user, ensureProfileAndSubscription]);

  useEffect(() => {
    let active = true;

    supabase.auth.getSession().then(async ({ data }) => {
      if (!active) return;
      setSession(data.session);
      setUser(data.session?.user ?? null);
      if (data.session?.user) {
        await ensureProfileAndSubscription(data.session.user);
      }
      if (active) setLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange(async (_event, nextSession) => {
      setSession(nextSession);
      setUser(nextSession?.user ?? null);
      if (nextSession?.user) {
        await ensureProfileAndSubscription(nextSession.user);
      } else {
        setProfile(null);
        setSubscription(null);
      }
      setLoading(false);
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, [ensureProfileAndSubscription]);

  const signUp = async (email: string, password: string, fullName: string) => {
    const redirectTo = `${window.location.origin}/auth`;
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: redirectTo,
        data: { full_name: fullName },
      },
    });
    if (error) return { error: error.message, needsVerification: false };
    const needsVerification = Boolean(data.user && !data.session);
    if (data.session?.user) {
      await ensureProfileAndSubscription(data.session.user);
    }
    return { error: null, needsVerification };
  };

  const signIn = async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return { error: error.message };
    if (data.user) {
      await ensureProfileAndSubscription(data.user);
    }
    return { error: null };
  };

  const signInWithGoogle = async () => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/dashboard` },
    });
    return { error: error ? error.message : null };
  };

  const sendPasswordReset = async (email: string) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    return { error: error ? error.message : null };
  };

  const updatePassword = async (newPassword: string) => {
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    return { error: error ? error.message : null };
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setProfile(null);
    setSubscription(null);
  };

  const updateProfile = async (patch: Partial<MirevaProfile>) => {
    if (!user) return { error: 'Not signed in' };
    const safePatch = { ...patch };
    delete (safePatch as Partial<MirevaProfile>).role;
    delete (safePatch as Partial<MirevaProfile>).id;

    const { data, error } = await supabase
      .from('mireva_profiles')
      .update({ ...safePatch, updated_at: new Date().toISOString() })
      .eq('id', user.id)
      .select('*')
      .single();

    if (error) return { error: error.message };
    setProfile(data as MirevaProfile);
    return { error: null };
  };

  const exportUserData = async () => {
    if (!user) throw new Error('Sign in required');
    const [prof, body, wardrobe, jobs, prompts, convs, orders, sub, savedArts] =
      await Promise.all([
        supabase.from('mireva_profiles').select('*').eq('id', user.id).maybeSingle(),
        supabase.from('mireva_body_profiles').select('*').eq('user_id', user.id).maybeSingle(),
        supabase.from('mireva_wardrobe_items').select('*').eq('user_id', user.id),
        supabase.from('mireva_tryon_jobs').select('*').eq('user_id', user.id),
        supabase.from('mireva_prompts').select('*').eq('user_id', user.id),
        supabase.from('mireva_assistant_conversations').select('*').eq('user_id', user.id),
        supabase.from('mireva_orders').select('*').eq('user_id', user.id),
        supabase.from('mireva_subscriptions').select('*').eq('user_id', user.id).maybeSingle(),
        supabase.from('mireva_saved_articles').select('*').eq('user_id', user.id),
      ]);

    return {
      exportedAt: new Date().toISOString(),
      platform: 'MIRÉVA AI — Mobeen Digital Solutions',
      userId: user.id,
      email: user.email,
      profile: prof.data,
      bodyProfile: body.data,
      wardrobe: wardrobe.data || [],
      tryOnJobs: jobs.data || [],
      prompts: prompts.data || [],
      assistantConversations: convs.data || [],
      orders: orders.data || [],
      subscription: sub.data,
      savedArticles: savedArts.data || [],
    };
  };

  const deleteAccount = async () => {
    if (!session?.access_token) return { error: 'Not signed in' };
    const { data, error } = await supabase.functions.invoke('mireva-delete-account', {
      body: {},
    });
    if (error || data?.error) {
      return { error: error?.message || data?.error || 'Account deletion failed' };
    }
    await supabase.auth.signOut();
    return { error: null };
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        profile,
        subscription,
        loading,
        isAdmin: profile?.role === 'admin',
        signUp,
        signIn,
        signInWithGoogle,
        sendPasswordReset,
        updatePassword,
        signOut,
        refreshProfile,
        updateProfile,
        exportUserData,
        deleteAccount,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
