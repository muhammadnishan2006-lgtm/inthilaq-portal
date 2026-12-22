import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Download,
  RefreshCw,
  Share2,
  Sparkles,
} from 'lucide-react';
import { Navbar } from '../components/public/Navbar';
import { useCampaignConfig } from '../context/CampaignContext';
import { sanitizeFilenameSegment } from '../lib/sanitize';
import type { QuestionRecord, RegistrationItem } from '../types/campaign';
import { LAST_SUCCESS_STORAGE_KEY } from './PublicLandingPage';

interface SuccessStatePayload {
  registration: RegistrationItem;
  posterDataUrl: string;
  questions: QuestionRecord[];
}

export function RegistrationSuccessPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { publicConfig } = useCampaignConfig();
  const [copied, setCopied] = useState(false);
  const [shareNote, setShareNote] = useState<string | null>(null);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  const payload = useMemo<SuccessStatePayload | null>(() => {
    const fromState = location.state as SuccessStatePayload | null;
    if (fromState?.registration && fromState?.posterDataUrl) {
      return fromState;
    }
    try {
      const raw = sessionStorage.getItem(LAST_SUCCESS_STORAGE_KEY);
      if (!raw) return null;
      return JSON.parse(raw) as SuccessStatePayload;
    } catch {
      return null;
    }
  }, [location.state]);

  const handleDownloadPoster = () => {
    if (!payload) return;
    const { registration, posterDataUrl } = payload;
    const link = document.createElement('a');
    link.href = posterDataUrl;
    link.download = `${registration.reg_code}-${sanitizeFilenameSegment(registration.name)}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleCopyCode = async () => {
    if (!payload) return;
    try {
      await navigator.clipboard.writeText(payload.registration.reg_code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  const handleShare = async () => {
    if (!payload) return;
    const text = `I registered for ${publicConfig?.campaignInfo.campaignName ?? 'Inthilaq'} (${payload.registration.position} — ${payload.registration.unit})! Registration ID: ${payload.registration.reg_code}`;
    try {
      if (navigator.share) {
        const res = await fetch(payload.posterDataUrl);
        const blob = await res.blob();
        const file = new File([blob], `${payload.registration.reg_code}.png`, { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({ title: 'My Inthilaq Campaign Poster', text, files: [file] });
          return;
        }
        await navigator.share({ title: 'My Inthilaq Campaign Poster', text, url: window.location.origin });
        return;
      }
      await navigator.clipboard.writeText(text);
      setShareNote('Campaign summary copied to clipboard.');
      setTimeout(() => setShareNote(null), 2500);
    } catch {
      // User dismissed share
    }
  };

  if (!payload) {
    return (
      <div className="min-h-screen flex flex-col bg-[#F5F9F6]">
        <Navbar backendMode={publicConfig?.backendMode} />
        <main className="flex-1 flex items-center justify-center p-4">
          <div className="max-w-md w-full rounded-3xl border border-emerald-950/10 bg-white p-8 text-center shadow-sm space-y-4">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-[#053B2C]">
              <Sparkles className="h-7 w-7" />
            </div>
            <h1 className="font-display text-xl font-extrabold text-[#053B2C]">
              No Recent Poster Submission Found
            </h1>
            <p className="text-sm text-[#476256]">
              Submit the campaign registration form to generate and download your personalized Inthilaq poster.
            </p>
            <Link
              to="/"
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#053B2C] px-5 py-3 text-sm font-extrabold text-white hover:bg-[#064E3B]"
            >
              <ArrowLeft className="h-4 w-4 text-[#A3E635]" />
              Go to Registration Form
            </Link>
          </div>
        </main>
      </div>
    );
  }

  const { registration, posterDataUrl, questions } = payload;
  const customQuestions = questions.filter(
    (q) => !['name', 'unit', 'phone', 'position', 'photo'].includes(q.field_key)
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F9F6]">
      <Navbar backendMode={publicConfig?.backendMode} />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6">
        <div className="overflow-hidden rounded-3xl border border-emerald-950/10 bg-white shadow-lg">
          {/* Celebratory Top Banner */}
          <div className="bg-msf-pattern px-6 py-7 sm:px-10 text-white border-b border-white/10">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="flex items-start gap-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#A3E635] text-[#053B2C] shrink-0 shadow-sm">
                  <CheckCircle2 className="h-7 w-7" />
                </div>
                <div>
                  <span className="inline-flex items-center rounded-full bg-white/10 px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#BEF264] border border-[#A3E635]/30">
                    Registration Confirmed
                  </span>
                  <h1 className="mt-1.5 font-display text-2xl sm:text-3xl font-black tracking-tight">
                    Your Inthilaq Poster is Ready!
                  </h1>
                  <p className="mt-1 text-sm text-emerald-100/90">
                    Download your high-resolution campaign poster and share it with your unit.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 rounded-2xl bg-[#03261C] px-4 py-3 border border-[#A3E635]/40 shrink-0">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-200">
                    Registration ID
                  </div>
                  <div className="font-mono-code text-base font-bold text-[#A3E635]">
                    {registration.reg_code}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="rounded-xl bg-white/10 p-2 text-white hover:bg-white/20 cursor-pointer"
                  aria-label="Copy registration ID"
                  title="Copy ID"
                >
                  {copied ? <Check className="h-4 w-4 text-[#A3E635]" /> : <Copy className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {registration.origin === 'session_preview' && (
              <div className="mt-4 rounded-xl border border-lime-300/35 bg-[#03261C]/75 px-4 py-2.5 text-xs font-medium text-lime-100">
                <strong>Visual Preview Mode:</strong> This submission is saved only for your current browser preview session. Connect Supabase in Step 3 to persist live registrations.
              </div>
            )}
          </div>

          {/* Poster & Details Grid */}
          <div className="p-6 sm:p-10 grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
            <div className="md:col-span-6 flex flex-col items-center">
              <div className="w-full max-w-sm overflow-hidden rounded-2xl border-2 border-emerald-950/15 shadow-xl bg-white">
                <img
                  src={posterDataUrl}
                  alt={`Campaign poster for ${registration.name}`}
                  className="w-full h-auto block"
                />
              </div>
            </div>

            <div className="md:col-span-6 space-y-6">
              <div>
                <h2 className="font-display text-lg font-extrabold text-[#053B2C]">
                  Submitted Registration Details
                </h2>
                <p className="text-xs text-[#476256] mt-0.5">
                  Verify your information printed on the poster and stored for committee coordination.
                </p>
              </div>

              <dl className="divide-y divide-slate-100 rounded-2xl border border-emerald-950/10 bg-[#F5F9F6] px-4">
                <DetailRow label="Full Name" value={registration.name} />
                <DetailRow label="MSF Unit / Campus" value={registration.unit || '—'} />
                <DetailRow label="Position" value={registration.position || '—'} />
                <DetailRow label="WhatsApp / Mobile" value={registration.phone || '—'} mono />
                {customQuestions.map((q) => {
                  const ans = registration.custom_answers[q.field_key];
                  if (!ans) return null;
                  return <DetailRow key={q.id} label={q.label} value={ans} />;
                })}
              </dl>

              {shareNote && (
                <div className="rounded-xl bg-lime-100 border border-lime-300 px-3.5 py-2 text-xs font-bold text-[#053B2C]">
                  {shareNote}
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  type="button"
                  onClick={handleDownloadPoster}
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-2xl bg-[#A3E635] px-5 py-3.5 text-sm font-extrabold text-[#053B2C] shadow-sm transition hover:bg-[#BEF264] cursor-pointer"
                >
                  <Download className="h-4 w-4" />
                  Download Poster (PNG)
                </button>
                <button
                  type="button"
                  onClick={handleShare}
                  className="inline-flex items-center justify-center gap-2 rounded-2xl border border-emerald-950/15 bg-white px-5 py-3.5 text-sm font-bold text-[#053B2C] transition hover:bg-emerald-50 cursor-pointer"
                >
                  <Share2 className="h-4 w-4 text-[#15803D]" />
                  Share
                </button>
              </div>

              <button
                type="button"
                onClick={() => navigate('/#register')}
                className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#053B2C] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#064E3B] cursor-pointer"
              >
                <RefreshCw className="h-4 w-4 text-[#A3E635]" />
                Register Another Member
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

function DetailRow({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="py-3 flex items-start justify-between gap-4 text-sm">
      <dt className="font-semibold text-[#476256] shrink-0">{label}</dt>
      <dd className={`font-bold text-[#053B2C] text-right ${mono ? 'font-mono-code text-xs' : ''}`}>
        {value}
      </dd>
    </div>
  );
}
