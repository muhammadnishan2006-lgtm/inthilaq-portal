import { useMemo, useRef, useState } from 'react';
import { Check, Image as ImageIcon, Loader2, RefreshCw, RotateCcw, Save, Sparkles, Upload } from 'lucide-react';
import { PosterCanvasPreview } from '../public/PosterCanvasPreview';
import { loadImage, renderPosterToPngAndUrl } from '../../lib/posterRenderer';
import { getCampaignService } from '../../services';
import type { CampaignInfo, PosterConfig } from '../../types/campaign';

const SAMPLE_PORTRAIT_DATA_URL =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(`
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#053B2C"/>
        <stop offset="100%" stop-color="#0A5C36"/>
      </linearGradient>
    </defs>
    <rect width="400" height="400" fill="url(#bg)"/>
    <circle cx="200" cy="148" r="68" fill="#A3E635" opacity="0.85"/>
    <path d="M84 382 C94 268 306 268 316 382 Z" fill="#FFFFFF" opacity="0.92"/>
  </svg>
`);

const LAYER_LABELS: Record<'photo' | 'nameText' | 'roleText', string> = {
  photo: 'Photo Slot',
  nameText: 'Name Text',
  roleText: 'Position & Unit',
};

interface BrandingPosterTabProps {
  campaignInfo: CampaignInfo;
  posterConfig: PosterConfig;
  onRefresh: () => Promise<void>;
}

export function BrandingPosterTab({ campaignInfo, posterConfig, onRefresh }: BrandingPosterTabProps) {
  const service = getCampaignService();
  const [infoDraft, setInfoDraft] = useState<CampaignInfo>(campaignInfo);
  const [posterDraft, setPosterDraft] = useState<PosterConfig>(posterConfig);
  const [activeLayer, setActiveLayer] = useState<'photo' | 'nameText' | 'roleText'>('photo');

  const [savingInfo, setSavingInfo] = useState(false);
  const [uploadingHeader, setUploadingHeader] = useState(false);
  const [uploadingTemplate, setUploadingTemplate] = useState(false);
  const [savingPoster, setSavingPoster] = useState(false);
  const [regenerating, setRegenerating] = useState<{ current: number; total: number } | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const headerInputRef = useRef<HTMLInputElement | null>(null);
  const templateInputRef = useRef<HTMLInputElement | null>(null);

  const sampleData = useMemo(
    () => ({
      photoSrc: SAMPLE_PORTRAIT_DATA_URL,
      name: 'MUHAMMED NIHAL',
      unit: 'Omassery Town Unit',
      position: 'President',
    }),
    []
  );

  const notify = (msg: string) => {
    setErrorMsg(null);
    setStatusMsg(msg);
  };

  const handleSaveCampaignInfo = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingInfo(true);
    setErrorMsg(null);
    try {
      const updated = await service.updateCampaignInfo(infoDraft);
      setInfoDraft(updated);
      await onRefresh();
      notify('Campaign header information updated.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save campaign info.');
    } finally {
      setSavingInfo(false);
    }
  };

  const handleHeaderUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingHeader(true);
    setErrorMsg(null);
    try {
      const updated = await service.uploadHeaderImage(file);
      setInfoDraft(updated);
      await onRefresh();
      notify('Website header image updated.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to upload header image.');
    } finally {
      setUploadingHeader(false);
    }
  };

  const handleResetHeader = async () => {
    setUploadingHeader(true);
    setErrorMsg(null);
    try {
      const updated = await service.resetHeaderImage();
      setInfoDraft(updated);
      await onRefresh();
      notify('Header image reset to default dark-green & lime Inthilaq banner.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to reset header.');
    } finally {
      setUploadingHeader(false);
    }
  };

  const handleTemplateUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingTemplate(true);
    setErrorMsg(null);
    try {
      const objectUrl = URL.createObjectURL(file);
      let dims = { width: posterDraft.canvasWidth, height: posterDraft.canvasHeight };
      try {
        const img = await loadImage(objectUrl);
        if (img.naturalWidth >= 200 && img.naturalHeight >= 200) {
          dims = { width: img.naturalWidth, height: img.naturalHeight };
        }
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
      const updated = await service.uploadPosterTemplate(file, dims);
      setPosterDraft(updated);
      await onRefresh();
      notify('Poster template updated! Fine-tune slot alignment below.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to upload template.');
    } finally {
      setUploadingTemplate(false);
    }
  };

  const handleResetPoster = async () => {
    setSavingPoster(true);
    setErrorMsg(null);
    try {
      const updated = await service.resetPosterConfig();
      setPosterDraft(updated);
      await onRefresh();
      notify('Poster template and slot positions reset to defaults.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to reset poster config.');
    } finally {
      setSavingPoster(false);
    }
  };

  const handleSavePosterConfig = async () => {
    setSavingPoster(true);
    setErrorMsg(null);
    try {
      const updated = await service.updatePosterConfig(posterDraft);
      setPosterDraft(updated);
      await onRefresh();
      notify('Poster layout & alignment saved.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save poster configuration.');
    } finally {
      setSavingPoster(false);
    }
  };

  const handlePreviewClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const xPct = Math.round(((e.clientX - rect.left) / rect.width) * 1000) / 10;
    const yPct = Math.round(((e.clientY - rect.top) / rect.height) * 1000) / 10;
    setPosterDraft((prev) => ({
      ...prev,
      [activeLayer]: {
        ...prev[activeLayer],
        xPct: Math.max(0, Math.min(100, xPct)),
        yPct: Math.max(0, Math.min(100, yPct)),
      },
    }));
  };

  const handleRegenerateAllPosters = async () => {
    setErrorMsg(null);
    try {
      await service.updatePosterConfig(posterDraft);
      await onRefresh();
      const res = await service.listRegistrations({ includeSampleDev: false });
      const items = res.registrations;
      if (items.length === 0) {
        notify('No live or session-submitted posters to regenerate yet.');
        return;
      }
      setRegenerating({ current: 0, total: items.length });
      for (let i = 0; i < items.length; i += 1) {
        const reg = items[i];
        const rendered = await renderPosterToPngAndUrl(posterDraft, {
          photoSrc: reg.photo_preview_url ?? '',
          name: reg.name,
          unit: reg.unit,
          position: reg.position,
        });
        await service.replaceRegistrationPoster(reg.id, rendered.blob, rendered.dataUrl);
        setRegenerating({ current: i + 1, total: items.length });
      }
      setRegenerating(null);
      notify(`Regenerated posters for ${items.length} registration(s).`);
    } catch (err) {
      setRegenerating(null);
      setErrorMsg(err instanceof Error ? err.message : 'Failed regenerating posters.');
    }
  };

  return (
    <div className="space-y-8">
      {statusMsg && (
        <div className="flex items-center gap-2 rounded-2xl border border-lime-300 bg-lime-50 px-4 py-3 text-sm font-bold text-[#053B2C]">
          <Check className="h-4 w-4 text-[#15803D] shrink-0" />
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
          {errorMsg}
        </div>
      )}

      {/* Header Banner & Campaign Copy */}
      <section className="rounded-2xl border border-emerald-950/10 bg-white p-6 shadow-2xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h2 className="font-display text-lg font-extrabold text-[#053B2C]">
              Website Header Image &amp; Campaign Title
            </h2>
            <p className="text-xs sm:text-sm text-[#476256]">
              Upload a banner or edit the campaign heading displayed on the public landing page.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => headerInputRef.current?.click()}
              disabled={uploadingHeader}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#053B2C] px-4 py-2 text-xs font-bold text-white hover:bg-[#064E3B] disabled:opacity-60 cursor-pointer"
            >
              {uploadingHeader ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5 text-[#A3E635]" />}
              Upload Header
            </button>
            <button
              type="button"
              onClick={handleResetHeader}
              disabled={uploadingHeader}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-950/15 bg-white px-3.5 py-2 text-xs font-bold text-[#053B2C] hover:bg-emerald-50 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          </div>
        </div>

        <input
          ref={headerInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/svg+xml"
          onChange={handleHeaderUpload}
          className="hidden"
        />

        <div className="overflow-hidden rounded-2xl border border-emerald-950/15 bg-[#053B2C]">
          <img
            src={infoDraft.headerImageUrl}
            alt="Campaign header preview"
            className="w-full max-h-[250px] object-cover object-center"
          />
        </div>

        <form onSubmit={handleSaveCampaignInfo} className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
          <div className="space-y-1">
            <label className="block text-xs font-bold text-[#053B2C]">Campaign Name</label>
            <input
              type="text"
              value={infoDraft.campaignName}
              onChange={(e) => setInfoDraft({ ...infoDraft, campaignName: e.target.value })}
              className="w-full rounded-xl border border-emerald-950/15 px-3.5 py-2 text-sm focus:border-[#053B2C] focus:outline-none"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-bold text-[#053B2C]">Committee Name</label>
            <input
              type="text"
              value={infoDraft.committeeName}
              onChange={(e) => setInfoDraft({ ...infoDraft, committeeName: e.target.value })}
              className="w-full rounded-xl border border-emerald-950/15 px-3.5 py-2 text-sm focus:border-[#053B2C] focus:outline-none"
            />
          </div>
          <div className="sm:col-span-2 space-y-1">
            <label className="block text-xs font-bold text-[#053B2C]">Subtitle</label>
            <input
              type="text"
              value={infoDraft.subtitle}
              onChange={(e) => setInfoDraft({ ...infoDraft, subtitle: e.target.value })}
              className="w-full rounded-xl border border-emerald-950/15 px-3.5 py-2 text-sm focus:border-[#053B2C] focus:outline-none"
            />
          </div>
          <div className="sm:col-span-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-1">
            <label className="inline-flex items-center gap-2 text-sm font-semibold text-[#335243]">
              <input
                type="checkbox"
                checked={infoDraft.showHeaderTextOverlay}
                onChange={(e) => setInfoDraft({ ...infoDraft, showHeaderTextOverlay: e.target.checked })}
                className="accent-[#053B2C]"
              />
              Overlay campaign title text directly on the header banner
            </label>
            <button
              type="submit"
              disabled={savingInfo}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#A3E635] px-4 py-2 text-xs font-extrabold text-[#053B2C] hover:bg-[#BEF264] disabled:opacity-60 cursor-pointer"
            >
              <Save className="h-3.5 w-3.5" />
              {savingInfo ? 'Saving...' : 'Save Header Info'}
            </button>
          </div>
        </form>
      </section>

      {/* Poster Template & Layer Studio */}
      <section className="rounded-2xl border border-emerald-950/10 bg-white p-6 shadow-2xs space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h2 className="font-display text-lg font-extrabold text-[#053B2C]">
              Poster Template &amp; Alignment Studio
            </h2>
            <p className="text-xs sm:text-sm text-[#476256]">
              Upload your poster frame and click on the preview (or drag sliders) to position Photo, Name, and Position/Unit.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => templateInputRef.current?.click()}
              disabled={uploadingTemplate}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#053B2C] px-4 py-2 text-xs font-bold text-white hover:bg-[#064E3B] disabled:opacity-60 cursor-pointer"
            >
              {uploadingTemplate ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ImageIcon className="h-3.5 w-3.5 text-[#A3E635]" />}
              Upload Template
            </button>
            <button
              type="button"
              onClick={handleResetPoster}
              disabled={savingPoster}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-950/15 bg-white px-3.5 py-2 text-xs font-bold text-[#053B2C] hover:bg-emerald-50 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          </div>
        </div>

        <input
          ref={templateInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/svg+xml"
          onChange={handleTemplateUpload}
          className="hidden"
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold uppercase tracking-wider text-[#476256]">
                Click preview to place:{' '}
                <span className="text-[#053B2C]">{LAYER_LABELS[activeLayer]}</span>
              </span>
              <span className="font-mono-code text-slate-500">
                {posterDraft.canvasWidth}×{posterDraft.canvasHeight}
              </span>
            </div>

            <div
              onClick={handlePreviewClick}
              className="cursor-crosshair rounded-2xl ring-2 ring-[#84CC16]/40 hover:ring-[#84CC16] transition"
            >
              <PosterCanvasPreview config={posterDraft} data={sampleData} />
            </div>
          </div>

          <div className="lg:col-span-7 space-y-5">
            <div className="inline-flex rounded-xl bg-[#F5F9F6] p-1 gap-1 border border-emerald-950/10">
              {(
                [
                  { id: 'photo', label: 'Photo Slot' },
                  { id: 'nameText', label: 'Name Text' },
                  { id: 'roleText', label: 'Position & Unit' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveLayer(tab.id)}
                  className={`rounded-lg px-3.5 py-2 text-xs font-extrabold transition cursor-pointer ${
                    activeLayer === tab.id
                      ? 'bg-[#053B2C] text-[#A3E635] shadow-2xs'
                      : 'text-[#476256] hover:text-[#053B2C]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {activeLayer === 'photo' && (
              <div className="rounded-2xl border border-emerald-950/10 p-4 space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <RangeControl
                    label="Horizontal X (%)"
                    value={posterDraft.photo.xPct}
                    min={5}
                    max={95}
                    step={0.5}
                    onChange={(v) =>
                      setPosterDraft({ ...posterDraft, photo: { ...posterDraft.photo, xPct: v } })
                    }
                  />
                  <RangeControl
                    label="Vertical Y (%)"
                    value={posterDraft.photo.yPct}
                    min={5}
                    max={95}
                    step={0.5}
                    onChange={(v) =>
                      setPosterDraft({ ...posterDraft, photo: { ...posterDraft.photo, yPct: v } })
                    }
                  />
                  <RangeControl
                    label="Width (%)"
                    value={posterDraft.photo.widthPct}
                    min={10}
                    max={80}
                    step={0.5}
                    onChange={(v) =>
                      setPosterDraft({ ...posterDraft, photo: { ...posterDraft.photo, widthPct: v } })
                    }
                  />
                  {posterDraft.photo.shape !== 'circle' && (
                    <RangeControl
                      label="Height (%)"
                      value={posterDraft.photo.heightPct}
                      min={10}
                      max={80}
                      step={0.5}
                      onChange={(v) =>
                        setPosterDraft({ ...posterDraft, photo: { ...posterDraft.photo, heightPct: v } })
                      }
                    />
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-[#053B2C]">Shape</label>
                    <select
                      value={posterDraft.photo.shape}
                      onChange={(e) =>
                        setPosterDraft({
                          ...posterDraft,
                          photo: {
                            ...posterDraft.photo,
                            shape: e.target.value as PosterConfig['photo']['shape'],
                          },
                        })
                      }
                      className="w-full rounded-xl border border-emerald-950/15 px-3 py-2 text-sm"
                    >
                      <option value="circle">Circle</option>
                      <option value="rounded">Rounded Box</option>
                      <option value="square">Square</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-[#053B2C]">Border Width</label>
                    <input
                      type="number"
                      min={0}
                      max={30}
                      value={posterDraft.photo.borderWidth}
                      onChange={(e) =>
                        setPosterDraft({
                          ...posterDraft,
                          photo: { ...posterDraft.photo, borderWidth: Number(e.target.value) || 0 },
                        })
                      }
                      className="w-full rounded-xl border border-emerald-950/15 px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-[#053B2C]">Border Color</label>
                    <input
                      type="color"
                      value={posterDraft.photo.borderColor}
                      onChange={(e) =>
                        setPosterDraft({
                          ...posterDraft,
                          photo: { ...posterDraft.photo, borderColor: e.target.value },
                        })
                      }
                      className="h-10 w-full rounded-xl border border-emerald-950/15 p-1 cursor-pointer"
                    />
                  </div>
                </div>
              </div>
            )}

            {activeLayer === 'nameText' && (
              <div className="rounded-2xl border border-emerald-950/10 p-4 space-y-4">
                <div className="flex flex-wrap gap-5">
                  <label className="inline-flex items-center gap-2 text-sm font-semibold text-[#053B2C]">
                    <input
                      type="checkbox"
                      checked={posterDraft.nameText.enabled}
                      onChange={(e) =>
                        setPosterDraft({
                          ...posterDraft,
                          nameText: { ...posterDraft.nameText, enabled: e.target.checked },
                        })
                      }
                      className="accent-[#053B2C]"
                    />
                    Show Name
                  </label>
                  <label className="inline-flex items-center gap-2 text-sm font-semibold text-[#053B2C]">
                    <input
                      type="checkbox"
                      checked={posterDraft.nameText.uppercase}
                      onChange={(e) =>
                        setPosterDraft({
                          ...posterDraft,
                          nameText: { ...posterDraft.nameText, uppercase: e.target.checked },
                        })
                      }
                      className="accent-[#053B2C]"
                    />
                    Uppercase
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <RangeControl
                    label="Horizontal X (%)"
                    value={posterDraft.nameText.xPct}
                    min={5}
                    max={95}
                    step={0.5}
                    onChange={(v) =>
                      setPosterDraft({ ...posterDraft, nameText: { ...posterDraft.nameText, xPct: v } })
                    }
                  />
                  <RangeControl
                    label="Vertical Y (%)"
                    value={posterDraft.nameText.yPct}
                    min={5}
                    max={95}
                    step={0.5}
                    onChange={(v) =>
                      setPosterDraft({ ...posterDraft, nameText: { ...posterDraft.nameText, yPct: v } })
                    }
                  />
                  <RangeControl
                    label="Font Size (px)"
                    value={posterDraft.nameText.fontSize}
                    min={20}
                    max={110}
                    step={1}
                    onChange={(v) =>
                      setPosterDraft({ ...posterDraft, nameText: { ...posterDraft.nameText, fontSize: v } })
                    }
                  />
                  <RangeControl
                    label="Max Width (%)"
                    value={posterDraft.nameText.maxWidthPct}
                    min={20}
                    max={95}
                    step={1}
                    onChange={(v) =>
                      setPosterDraft({
                        ...posterDraft,
                        nameText: { ...posterDraft.nameText, maxWidthPct: v },
                      })
                    }
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-[#053B2C]">Align</label>
                    <select
                      value={posterDraft.nameText.align}
                      onChange={(e) =>
                        setPosterDraft({
                          ...posterDraft,
                          nameText: {
                            ...posterDraft.nameText,
                            align: e.target.value as 'left' | 'center' | 'right',
                          },
                        })
                      }
                      className="w-full rounded-xl border border-emerald-950/15 px-3 py-2 text-sm"
                    >
                      <option value="center">Center</option>
                      <option value="left">Left</option>
                      <option value="right">Right</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-[#053B2C]">Color</label>
                    <input
                      type="color"
                      value={posterDraft.nameText.color}
                      onChange={(e) =>
                        setPosterDraft({
                          ...posterDraft,
                          nameText: { ...posterDraft.nameText, color: e.target.value },
                        })
                      }
                      className="h-10 w-full rounded-xl border border-emerald-950/15 p-1 cursor-pointer"
                    />
                  </div>
                </div>
              </div>
            )}

            {activeLayer === 'roleText' && (
              <div className="rounded-2xl border border-emerald-950/10 p-4 space-y-4">
                <div className="flex flex-wrap gap-5">
                  <label className="inline-flex items-center gap-2 text-sm font-semibold text-[#053B2C]">
                    <input
                      type="checkbox"
                      checked={posterDraft.roleText.enabled}
                      onChange={(e) =>
                        setPosterDraft({
                          ...posterDraft,
                          roleText: { ...posterDraft.roleText, enabled: e.target.checked },
                        })
                      }
                      className="accent-[#053B2C]"
                    />
                    Show Role Line
                  </label>
                  <label className="inline-flex items-center gap-2 text-sm font-semibold text-[#053B2C]">
                    <input
                      type="checkbox"
                      checked={posterDraft.roleText.showPosition}
                      onChange={(e) =>
                        setPosterDraft({
                          ...posterDraft,
                          roleText: { ...posterDraft.roleText, showPosition: e.target.checked },
                        })
                      }
                      className="accent-[#053B2C]"
                    />
                    Include Position
                  </label>
                  <label className="inline-flex items-center gap-2 text-sm font-semibold text-[#053B2C]">
                    <input
                      type="checkbox"
                      checked={posterDraft.roleText.showUnit}
                      onChange={(e) =>
                        setPosterDraft({
                          ...posterDraft,
                          roleText: { ...posterDraft.roleText, showUnit: e.target.checked },
                        })
                      }
                      className="accent-[#053B2C]"
                    />
                    Include Unit
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <RangeControl
                    label="Horizontal X (%)"
                    value={posterDraft.roleText.xPct}
                    min={5}
                    max={95}
                    step={0.5}
                    onChange={(v) =>
                      setPosterDraft({ ...posterDraft, roleText: { ...posterDraft.roleText, xPct: v } })
                    }
                  />
                  <RangeControl
                    label="Vertical Y (%)"
                    value={posterDraft.roleText.yPct}
                    min={5}
                    max={95}
                    step={0.5}
                    onChange={(v) =>
                      setPosterDraft({ ...posterDraft, roleText: { ...posterDraft.roleText, yPct: v } })
                    }
                  />
                  <RangeControl
                    label="Font Size (px)"
                    value={posterDraft.roleText.fontSize}
                    min={16}
                    max={80}
                    step={1}
                    onChange={(v) =>
                      setPosterDraft({ ...posterDraft, roleText: { ...posterDraft.roleText, fontSize: v } })
                    }
                  />
                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-[#053B2C]">Color</label>
                    <input
                      type="color"
                      value={posterDraft.roleText.color}
                      onChange={(e) =>
                        setPosterDraft({
                          ...posterDraft,
                          roleText: { ...posterDraft.roleText, color: e.target.value },
                        })
                      }
                      className="h-10 w-full rounded-xl border border-emerald-950/15 p-1 cursor-pointer"
                    />
                  </div>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleSavePosterConfig}
                disabled={savingPoster || regenerating !== null}
                className="inline-flex items-center gap-2 rounded-xl bg-[#A3E635] px-5 py-2.5 text-sm font-extrabold text-[#053B2C] shadow-xs hover:bg-[#BEF264] disabled:opacity-60 cursor-pointer"
              >
                <Save className="h-4 w-4" />
                {savingPoster ? 'Saving...' : 'Save Poster Layout'}
              </button>

              <button
                type="button"
                onClick={handleRegenerateAllPosters}
                disabled={savingPoster || regenerating !== null}
                className="inline-flex items-center gap-2 rounded-xl bg-[#053B2C] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#064E3B] disabled:opacity-60 cursor-pointer"
              >
                {regenerating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin text-[#A3E635]" />
                    Regenerating {regenerating.current}/{regenerating.total}...
                  </>
                ) : (
                  <>
                    <RefreshCw className="h-4 w-4 text-[#A3E635]" />
                    Regenerate Posters
                  </>
                )}
              </button>
            </div>
            <p className="text-xs text-[#476256] flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-[#15803D]" />
              Changes reflect immediately on the public live preview studio.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}

function RangeControl({
  label,
  value,
  min,
  max,
  step,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (val: number) => void;
}) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs font-bold text-[#053B2C]">
        <span>{label}</span>
        <span className="font-mono-code text-[#15803D]">{value}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-[#053B2C]"
      />
    </div>
  );
}
