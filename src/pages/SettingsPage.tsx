import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import {
  User,
  Upload,
  Lock,
  Download,
  Trash2,
  ShieldCheck,
  Save,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { getPrivateSignedUrl, uploadPrivateImage } from '@/lib/supabase';
import type { Language } from '@/types/mireva';

export function SettingsPage() {
  const { user, profile, updateProfile, updatePassword, exportUserData, deleteAccount } = useAuth();
  const { setLanguage } = useLanguage();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState(profile?.full_name || '');
  const [displayName, setDisplayName] = useState(profile?.display_name || '');
  const [prefLang, setPrefLang] = useState<Language>(profile?.language || 'en');
  const [notificationsEnabled, setNotificationsEnabled] = useState(profile?.notifications_enabled ?? true);
  const [emailDigest, setEmailDigest] = useState(profile?.email_digest ?? false);
  const [retentionDays, setRetentionDays] = useState<7 | 30 | 90 | 365>(profile?.ai_retention_days || 30);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [newPassword, setNewPassword] = useState('');
  const [deleteConfirm, setDeleteConfirm] = useState('');
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setFullName(profile.full_name || '');
    setDisplayName(profile.display_name || '');
    setPrefLang(profile.language || 'en');
    setNotificationsEnabled(profile.notifications_enabled);
    setEmailDigest(profile.email_digest);
    setRetentionDays(profile.ai_retention_days || 30);
    if (profile.avatar_path) {
      getPrivateSignedUrl('mireva-avatars', profile.avatar_path)
        .then(setAvatarUrl)
        .catch(() => setAvatarUrl(null));
    }
  }, [profile]);

  const handleAvatarUpload = async (file: File) => {
    if (!user) return;
    try {
      const up = await uploadPrivateImage('mireva-avatars', user.id, file, 'avatar');
      const { error } = await updateProfile({ avatar_path: up.path });
      if (error) throw new Error(error);
      setAvatarUrl(up.signedUrl);
      toast.success('Profile photograph updated privately');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Avatar upload failed');
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const { error } = await updateProfile({
      full_name: fullName.trim(),
      display_name: displayName.trim() || fullName.trim(),
      language: prefLang,
      notifications_enabled: notificationsEnabled,
      email_digest: emailDigest,
      ai_retention_days: retentionDays,
    });
    setSaving(false);
    if (error) {
      toast.error(error);
    } else {
      setLanguage(prefLang);
      toast.success('Account settings saved');
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      toast.error('Password must be at least 8 characters long.');
      return;
    }
    const { error } = await updatePassword(newPassword);
    if (error) toast.error(error);
    else {
      setNewPassword('');
      toast.success('Password updated securely');
    }
  };

  const handleExport = async () => {
    try {
      const data = await exportUserData();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `mireva-ai-export-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Your complete MIRÉVA AI data export has been downloaded');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Export failed');
    }
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirm !== 'DELETE MY ACCOUNT') {
      toast.error('Type DELETE MY ACCOUNT exactly to confirm permanent deletion.');
      return;
    }
    setDeleting(true);
    const { error } = await deleteAccount();
    setDeleting(false);
    if (error) toast.error(error);
    else {
      toast.success('Your MIRÉVA AI account and private files have been permanently deleted.');
      navigate('/');
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#D4AE60]">
          Account, Security &amp; Privacy Controls
        </p>
        <h1 className="font-editorial text-3xl font-semibold text-[#FBF7F0] sm:text-4xl">
          Profile &amp; Settings
        </h1>
      </div>

      {/* Profile & Preferences */}
      <form onSubmit={handleSaveProfile} className="atelier-card rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-center gap-4">
          <div className="h-16 w-16 overflow-hidden rounded-2xl border border-[#D4AE60]/35 bg-[#0B0B0D] flex items-center justify-center">
            {avatarUrl ? (
              <img src={avatarUrl} alt="Profile avatar" className="h-full w-full object-cover" />
            ) : (
              <User className="h-7 w-7 text-[#D4AE60]" />
            )}
          </div>
          <div className="space-y-1">
            <p className="text-sm font-semibold text-[#FBF7F0]">{user?.email}</p>
            <label className="btn-outline-gold inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs cursor-pointer">
              <Upload className="h-3.5 w-3.5" /> Upload Profile Photo
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleAvatarUpload(f);
                }}
                className="hidden"
              />
            </label>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs text-[#C8B9A3] mb-1">Full Name</label>
            <input
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="input-atelier w-full rounded-xl px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs text-[#C8B9A3] mb-1">Display Name</label>
            <input
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="input-atelier w-full rounded-xl px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs text-[#C8B9A3] mb-1">Preferred Language</label>
            <select
              value={prefLang}
              onChange={(e) => setPrefLang(e.target.value as Language)}
              className="input-atelier w-full rounded-xl px-3.5 py-2 text-sm"
            >
              <option value="en">English (LTR)</option>
              <option value="ur">اردو — Urdu (RTL)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-[#C8B9A3] mb-1">AI Image Retention Window</label>
            <select
              value={retentionDays}
              onChange={(e) => setRetentionDays(Number(e.target.value) as 7 | 30 | 90 | 365)}
              className="input-atelier w-full rounded-xl px-3.5 py-2 text-sm"
            >
              <option value={7}>7 Days</option>
              <option value={30}>30 Days (Default)</option>
              <option value={90}>90 Days</option>
              <option value={365}>365 Days</option>
            </select>
          </div>
        </div>

        <div className="space-y-2 text-xs text-[#D8CBB8]">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={notificationsEnabled}
              onChange={(e) => setNotificationsEnabled(e.target.checked)}
              className="accent-[#D4AE60]"
            />
            <span>Enable in-app atelier &amp; studio notifications</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={emailDigest}
              onChange={(e) => setEmailDigest(e.target.checked)}
              className="accent-[#D4AE60]"
            />
            <span>Receive curated seasonal fashion journal digest</span>
          </label>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="btn-gold inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs cursor-pointer"
        >
          <Save className="h-4 w-4" />
          {saving ? 'Saving...' : 'Save Account Preferences'}
        </button>
      </form>

      {/* Password & Security */}
      <form onSubmit={handlePasswordChange} className="atelier-card rounded-2xl p-6 space-y-4">
        <h2 className="font-editorial text-xl font-semibold text-[#FBF7F0] flex items-center gap-2">
          <Lock className="h-4 w-4 text-[#D4AE60]" /> Password &amp; Security
        </h2>
        <div className="flex flex-wrap gap-3">
          <input
            type="password"
            minLength={8}
            required
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="New password (minimum 8 characters)"
            className="input-atelier flex-1 min-w-[220px] rounded-xl px-4 py-2 text-sm"
          />
          <button type="submit" className="btn-outline-gold rounded-xl px-5 py-2 text-xs font-medium cursor-pointer">
            Update Password
          </button>
        </div>
      </form>

      {/* GDPR Data Export & Permanent Account Deletion */}
      <div className="grid gap-5 md:grid-cols-2">
        <div className="atelier-card rounded-2xl p-6 space-y-3">
          <h2 className="font-editorial text-xl font-semibold text-[#FBF7F0] flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#D4AE60]" /> Export My Data
          </h2>
          <p className="text-xs text-[#9C9386]">
            Download a full JSON archive of your profile, measurements, wardrobe items, prompts, studio jobs, orders, and saved articles.
          </p>
          <button
            type="button"
            onClick={handleExport}
            className="btn-outline-gold inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-medium cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" /> Download JSON Archive
          </button>
        </div>

        <div className="atelier-card rounded-2xl p-6 space-y-3 border-rose-500/25">
          <h2 className="font-editorial text-xl font-semibold text-rose-200 flex items-center gap-2">
            <Trash2 className="h-4 w-4 text-rose-400" /> Permanent Account Deletion
          </h2>
          <p className="text-xs text-[#C8B9A3]">
            Permanently deletes your Supabase account, all private photos in storage buckets, wardrobe records, and measurements.
          </p>
          <input
            value={deleteConfirm}
            onChange={(e) => setDeleteConfirm(e.target.value)}
            placeholder='Type "DELETE MY ACCOUNT"'
            className="input-atelier w-full rounded-xl px-3 py-2 text-xs"
          />
          <button
            type="button"
            disabled={deleting}
            onClick={handleDeleteAccount}
            className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-2 text-xs font-medium text-rose-200 hover:bg-rose-500/25 cursor-pointer"
          >
            {deleting ? 'Deleting Account...' : 'Permanently Delete Account'}
          </button>
        </div>
      </div>
    </div>
  );
}
