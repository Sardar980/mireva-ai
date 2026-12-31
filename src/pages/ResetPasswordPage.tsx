import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Lock } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';

export function ResetPasswordPage() {
  const { updatePassword } = useAuth();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [saving, setSaving] = useState(false);
  const navigate = useNavigate();

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) {
      toast.error('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirm) {
      toast.error('Passwords do not match.');
      return;
    }
    setSaving(true);
    const { error } = await updatePassword(password);
    setSaving(false);
    if (error) {
      toast.error(error);
    } else {
      toast.success('Your password has been updated.');
      navigate('/dashboard');
    }
  };

  return (
    <div className="mx-auto max-w-md py-12">
      <div className="atelier-card-gold rounded-3xl p-8 space-y-5">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#D4AE60]/15 text-[#E2C37E]">
          <Lock className="h-5 w-5" />
        </div>
        <h1 className="font-editorial text-2xl font-semibold text-[#FBF7F0]">
          Set New Atelier Password
        </h1>
        <form onSubmit={handleReset} className="space-y-4">
          <input
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="New password (min 8 characters)"
            className="input-atelier w-full rounded-xl px-4 py-2.5 text-sm"
          />
          <input
            type="password"
            required
            minLength={8}
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            placeholder="Confirm new password"
            className="input-atelier w-full rounded-xl px-4 py-2.5 text-sm"
          />
          <button
            type="submit"
            disabled={saving}
            className="btn-gold w-full rounded-xl py-2.5 text-sm cursor-pointer"
          >
            {saving ? 'Updating...' : 'Update Password'}
          </button>
        </form>
      </div>
    </div>
  );
}
