import { useState } from 'react';
import { Check, Database, KeyRound, Loader2, ShieldCheck } from 'lucide-react';
import { isSupabaseConfigured } from '../../lib/supabaseClient';
import { getCampaignService } from '../../services';
import type { AdminSession } from '../../types/campaign';

interface AccountSettingsTabProps {
  session: AdminSession;
  onSessionUpdated: (session: AdminSession) => void;
}

export function AccountSettingsTab({ session, onSessionUpdated }: AccountSettingsTabProps) {
  const service = getCampaignService();
  const [newEmail, setNewEmail] = useState(session.email);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const supabaseReady = isSupabaseConfigured();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (newPassword && newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }

    setSaving(true);
    try {
      const updated = await service.updateAdminCredentials({
        currentPassword,
        newEmail: newEmail.trim(),
        newPassword: newPassword || undefined,
      });
      onSessionUpdated(updated);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setSuccess('Administrator credentials updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update credentials.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-6 rounded-2xl border border-emerald-950/10 bg-white p-6 shadow-2xs space-y-5">
        <div>
          <h2 className="font-display text-lg font-extrabold text-[#053B2C]">Admin Account Settings</h2>
          <p className="text-xs sm:text-sm text-[#476256]">
            Update your admin email or password. Backed by Supabase Auth once connected.
          </p>
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
            {error}
          </div>
        )}
        {success && (
          <div className="flex items-center gap-2 rounded-xl border border-lime-300 bg-lime-50 px-4 py-3 text-sm font-bold text-[#053B2C]">
            <Check className="h-4 w-4 text-[#15803D]" />
            {success}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1">
            <label className="block text-xs font-bold text-[#053B2C]">Admin Email</label>
            <input
              type="email"
              required
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              className="w-full rounded-xl border border-emerald-950/15 px-3.5 py-2.5 text-sm focus:border-[#053B2C] focus:outline-none"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-bold text-[#053B2C]">Current Password</label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Required to authorize update"
              className="w-full rounded-xl border border-emerald-950/15 px-3.5 py-2.5 text-sm focus:border-[#053B2C] focus:outline-none"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-bold text-[#053B2C]">
              New Password (leave blank to keep current)
            </label>
            <input
              type="password"
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              className="w-full rounded-xl border border-emerald-950/15 px-3.5 py-2.5 text-sm focus:border-[#053B2C] focus:outline-none"
            />
          </div>

          {newPassword && (
            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#053B2C]">Confirm New Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full rounded-xl border border-emerald-950/15 px-3.5 py-2.5 text-sm focus:border-[#053B2C] focus:outline-none"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-[#053B2C] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#064E3B] disabled:opacity-60 cursor-pointer"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin text-[#A3E635]" /> : <KeyRound className="h-4 w-4 text-[#A3E635]" />}
            {saving ? 'Updating...' : 'Save Credentials'}
          </button>
        </form>
      </div>

      {/* Modular Supabase Readiness Overview */}
      <div className="lg:col-span-6 rounded-2xl border border-emerald-950/10 bg-white p-6 shadow-2xs space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#053B2C] text-[#A3E635]">
              <Database className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-base font-extrabold text-[#053B2C]">
                Supabase Integration Readiness
              </h3>
              <p className="text-xs text-[#476256]">Modular service adapter architecture</p>
            </div>
          </div>
          <span
            className={`rounded-full px-3 py-1 text-xs font-bold ${
              supabaseReady
                ? 'bg-lime-100 text-[#053B2C] border border-lime-300'
                : 'bg-slate-100 text-slate-700 border border-slate-200'
            }`}
          >
            {supabaseReady ? 'Connected' : 'Preview Adapter Active'}
          </span>
        </div>

        <div className="rounded-2xl bg-[#F5F9F6] border border-emerald-950/10 p-4 space-y-2.5 text-xs text-[#335243]">
          <div className="flex items-center gap-2 font-bold text-[#053B2C]">
            <ShieldCheck className="h-4 w-4 text-[#15803D]" />
            Prepared Schema, Buckets &amp; Edge Functions
          </div>
          <ul className="list-disc pl-5 space-y-1">
            <li>Tables: <code className="font-mono-code">admin_users</code>, <code className="font-mono-code">site_settings</code>, <code className="font-mono-code">questions</code>, <code className="font-mono-code">registrations</code></li>
            <li>Storage: <code className="font-mono-code">campaign-assets</code> (public), <code className="font-mono-code">registrations-photos</code> (private), <code className="font-mono-code">registrations-posters</code> (private)</li>
            <li>Env Keys: <code className="font-mono-code">VITE_SUPABASE_URL</code>, <code className="font-mono-code">VITE_SUPABASE_PUBLISHABLE_KEY</code></li>
          </ul>
        </div>
      </div>
    </div>
  );
}
