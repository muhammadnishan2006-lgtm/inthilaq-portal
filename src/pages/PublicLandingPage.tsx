import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2, Sparkles } from 'lucide-react';
import { HeroBanner } from '../components/public/HeroBanner';
import { HowItWorksStrip } from '../components/public/HowItWorksStrip';
import { Navbar } from '../components/public/Navbar';
import { PhotoCropModal } from '../components/public/PhotoCropModal';
import { PosterCanvasPreview } from '../components/public/PosterCanvasPreview';
import { RegistrationForm } from '../components/public/RegistrationForm';
import { useCampaignConfig } from '../context/CampaignContext';
import { getPhotoSlotAspectRatio, renderPosterToPngAndUrl } from '../lib/posterRenderer';
import { validateRegistrationInputs } from '../lib/validation';
import { getCampaignService } from '../services';

export const LAST_SUCCESS_STORAGE_KEY = 'inthilaq_last_success_payload';

export function PublicLandingPage() {
  const navigate = useNavigate();
  const { publicConfig, loading, error } = useCampaignConfig();

  const [values, setValues] = useState<Record<string, string>>({});
  const [otherValues, setOtherValues] = useState<Record<string, string>>({});
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const [rawPhotoUrl, setRawPhotoUrl] = useState<string | null>(null);
  const [cropModalOpen, setCropModalOpen] = useState(false);
  const [croppedPhotoBlob, setCroppedPhotoBlob] = useState<Blob | null>(null);
  const [croppedPhotoUrl, setCroppedPhotoUrl] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (rawPhotoUrl) URL.revokeObjectURL(rawPhotoUrl);
    };
  }, [rawPhotoUrl]);

  useEffect(() => {
    return () => {
      if (croppedPhotoUrl) URL.revokeObjectURL(croppedPhotoUrl);
    };
  }, [croppedPhotoUrl]);

  const resolvedPreviewValues = useMemo(() => {
    const getVal = (key: string) => {
      const base = (values[key] ?? '').trim();
      if (base === '__other__') {
        return (otherValues[key] ?? '').trim();
      }
      return base;
    };
    return {
      name: getVal('name'),
      unit: getVal('unit'),
      position: getVal('position'),
    };
  }, [values, otherValues]);

  const handlePhotoPicked = (file: File) => {
    if (!['image/png', 'image/jpeg', 'image/jpg', 'image/webp'].includes(file.type)) {
      setSubmitError('Please select a PNG, JPG, or WebP photograph.');
      return;
    }
    setSubmitError(null);
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next.photo;
      return next;
    });
    if (rawPhotoUrl) URL.revokeObjectURL(rawPhotoUrl);
    const nextUrl = URL.createObjectURL(file);
    setRawPhotoUrl(nextUrl);
    setCropModalOpen(true);
  };

  const handleCropConfirm = (blob: Blob, url: string) => {
    if (croppedPhotoUrl) URL.revokeObjectURL(croppedPhotoUrl);
    setCroppedPhotoBlob(blob);
    setCroppedPhotoUrl(url);
    setCropModalOpen(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!publicConfig) return;

    setSubmitError(null);
    const check = validateRegistrationInputs(
      publicConfig.questions,
      values,
      otherValues,
      Boolean(croppedPhotoBlob && croppedPhotoUrl)
    );
    if (!check.ok) {
      setFieldErrors(check.fieldErrors);
      setSubmitError(check.error);
      return;
    }

    if (!croppedPhotoBlob || !croppedPhotoUrl) {
      setFieldErrors({ photo: 'Please upload and crop your photograph.' });
      setSubmitError('Please upload and crop your photograph.');
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    try {
      const rendered = await renderPosterToPngAndUrl(publicConfig.posterConfig, {
        photoSrc: croppedPhotoUrl,
        name: resolvedPreviewValues.name,
        unit: resolvedPreviewValues.unit,
        position: resolvedPreviewValues.position,
      });

      const registration = await getCampaignService().submitRegistration({
        answers: values,
        otherAnswers: otherValues,
        photoBlob: croppedPhotoBlob,
        posterBlob: rendered.blob,
        posterDataUrl: rendered.dataUrl,
      });

      const successPayload = {
        registration,
        posterDataUrl: rendered.dataUrl,
        questions: publicConfig.questions,
      };
      try {
        sessionStorage.setItem(LAST_SUCCESS_STORAGE_KEY, JSON.stringify(successPayload));
      } catch {
        // Ignore quota limit
      }

      navigate('/success', { state: successPayload });
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Registration failed. Please check your entries and retry.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F5F9F6]">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-[#053B2C]" />
          <p className="text-sm font-semibold text-[#476256]">Loading Inthilaq Campaign Portal...</p>
        </div>
      </div>
    );
  }

  if (error || !publicConfig) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F5F9F6] p-4">
        <div className="max-w-md rounded-3xl border border-red-200 bg-white p-7 text-center shadow-sm">
          <p className="font-display text-lg font-extrabold text-red-700">Unable to Load Portal</p>
          <p className="mt-2 text-sm text-slate-600">{error || 'Campaign configuration unavailable.'}</p>
        </div>
      </div>
    );
  }

  const { campaignInfo, posterConfig, questions, backendMode } = publicConfig;
  const slotAspect = getPhotoSlotAspectRatio(posterConfig);

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F9F6]">
      <Navbar backendMode={backendMode} />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8 space-y-8">
        <HeroBanner campaignInfo={campaignInfo} />

        <HowItWorksStrip />

        <section id="register" className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start scroll-mt-20">
          <RegistrationForm
            questions={questions}
            values={values}
            otherValues={otherValues}
            fieldErrors={fieldErrors}
            submitError={submitError}
            submitting={submitting}
            croppedPhotoUrl={croppedPhotoUrl}
            onValueChange={(key, val) => {
              setValues((prev) => ({ ...prev, [key]: val }));
              setFieldErrors((prev) => {
                if (!prev[key]) return prev;
                const next = { ...prev };
                delete next[key];
                return next;
              });
            }}
            onOtherChange={(key, val) => {
              setOtherValues((prev) => ({ ...prev, [key]: val }));
              setFieldErrors((prev) => {
                if (!prev[key]) return prev;
                const next = { ...prev };
                delete next[key];
                return next;
              });
            }}
            onPhotoPicked={handlePhotoPicked}
            onReCrop={() => {
              if (rawPhotoUrl) setCropModalOpen(true);
            }}
            onSubmit={handleSubmit}
          />

          <aside className="lg:col-span-5 lg:sticky lg:top-20 rounded-3xl border border-emerald-950/10 bg-white p-5 sm:p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-base sm:text-lg font-extrabold text-[#053B2C]">
                  Live Poster Studio
                </h3>
                <p className="text-xs text-[#476256]">Updates automatically as you type &amp; crop</p>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#053B2C] px-3 py-1 text-[11px] font-bold text-[#A3E635] whitespace-nowrap shrink-0">
                <Sparkles className="h-3 w-3 shrink-0" />
                Live WYSIWYG
              </span>
            </div>

            <PosterCanvasPreview
              config={posterConfig}
              data={{
                photoSrc: croppedPhotoUrl ?? '',
                name: resolvedPreviewValues.name || 'YOUR FULL NAME',
                unit: resolvedPreviewValues.unit || 'Your MSF Unit',
                position: resolvedPreviewValues.position || 'Office Bearer',
              }}
            />

            <p className="text-center text-xs text-[#476256]">
              {croppedPhotoUrl
                ? 'Your portrait and details are aligned to the official template.'
                : 'Upload your portrait photograph in the form to preview it inside the campaign ring.'}
            </p>
          </aside>
        </section>
      </main>

      <footer className="mt-8 border-t border-emerald-950/10 bg-[#053B2C] text-emerald-100">
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <p className="font-semibold text-white">
            {campaignInfo.campaignName} • <span className="text-[#A3E635]">{campaignInfo.committeeName}</span>
          </p>
          <p className="text-emerald-200/80">
            Official Campaign Registration &amp; Poster Generator
          </p>
        </div>
      </footer>

      {rawPhotoUrl && (
        <PhotoCropModal
          open={cropModalOpen}
          imageSrc={rawPhotoUrl}
          aspectRatio={slotAspect}
          shape={posterConfig.photo.shape}
          onCancel={() => setCropModalOpen(false)}
          onConfirm={handleCropConfirm}
        />
      )}
    </div>
  );
}
