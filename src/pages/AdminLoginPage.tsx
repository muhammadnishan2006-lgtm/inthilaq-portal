import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff, Loader2, Lock, Shield, Sparkles } from 'lucide-react';
import { InthilaqLogo } from '../components/brand/InthilaqLogo';
import { getCampaignService } from '../services';
import type { AdminSession } from '../types/campaign';

interface AdminLoginPageProps {
  onSuccess: (session: AdminSession) => Promise<void>;
}

export function AdminLoginPage({ onSuccess }: AdminLoginPageProps) {
  const service = getCampaignService();
  const isPreviewMode = service.backendMode === 'sample_preview';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const session = await service.signInAdmin(email, password);
      await onSuccess(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed. Please verify your credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleFillPreview = () => {
    setEmail('admin@inthilaq.msf');
    setPassword('Inthilaq@2026');
    setError(null);
  };

  return (
    <div className="min-h-screen bg-[#F5F9F6] flex flex-col justify-center items-center px-4 py-10">
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center gap-3">
          <InthilaqLogo />
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#053B2C] px-3.5 py-1 text-xs font-bold text-[#A3E635] shadow-2xs">
            <Shield className="h-3.5 w-3.5" />
            Protected Campaign Admin Console
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="rounded-3xl border border-emerald-950/10 bg-white p-6 sm:p-8 shadow-md space-y-5"
        >
          <div>
            <h1 className="font-display text-2xl font-black text-[#053B2C]">Admin Sign In</h1>
            <p className="mt-1 text-xs sm:text-sm text-[#476256]">
              Sign in with your committee administrator credentials to manage registrations, questions, and poster templates.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700"
            >
              {error}
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="admin-email" className="block text-sm font-bold text-[#053B2C]">
              Admin Email
            </label>
            <input
              id="admin-email"
              type="email"
              required
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@inthilaq.org"
              className="w-full rounded-xl border border-emerald-950/15 bg-white px-3.5 py-2.5 text-sm text-[#0B1F16] focus:border-[#053B2C] focus:outline-none focus:ring-2 focus:ring-[#A3E635]/40"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="admin-password" className="block text-sm font-bold text-[#053B2C]">
              Password
            </label>
            <div className="relative">
              <input
                id="admin-password"
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="w-full rounded-xl border border-emerald-950/15 bg-white px-3.5 py-2.5 pr-10 text-sm text-[#0B1F16] focus:border-[#053B2C] focus:outline-none focus:ring-2 focus:ring-[#A3E635]/40"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:text-[#053B2C] cursor-pointer"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#053B2C] px-5 py-3.5 text-sm font-extrabold text-white shadow-md transition hover:bg-[#064E3B] disabled:opacity-60 cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin text-[#A3E635]" />
                Signing In...
              </>
            ) : (
              <>
                <Lock className="h-4 w-4 text-[#A3E635]" />
                Sign In to Admin Console
              </>
            )}
          </button>

          {isPreviewMode && (
            <div className="rounded-2xl border border-lime-300 bg-lime-50/70 p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#053B2C]">
                  <Sparkles className="h-3.5 w-3.5 text-[#15803D]" />
                  Visual Preview Mode (Pre-Supabase)
                </span>
                <button
                  type="button"
                  onClick={handleFillPreview}
                  className="rounded-lg bg-[#053B2C] px-2.5 py-1 text-[11px] font-bold text-[#A3E635] hover:bg-[#064E3B] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Fill Preview Login
                </button>
              </div>
              <p className="text-[11px] text-[#335243]">
                Preview Email: <code className="font-mono-code font-bold">admin@inthilaq.msf</code> • Password:{' '}
                <code className="font-mono-code font-bold">Inthilaq@2026</code>
              </p>
            </div>
          )}
        </form>

        <div className="text-center">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-sm font-bold text-[#335243] hover:text-[#053B2C]"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Public Campaign Portal
          </Link>
        </div>
      </div>
    </div>
  );
}
