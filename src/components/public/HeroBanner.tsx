import { ArrowDownRight, Award, Camera, Sparkles } from 'lucide-react';
import type { CampaignInfo } from '../../types/campaign';

interface HeroBannerProps {
  campaignInfo: CampaignInfo;
}

export function HeroBanner({ campaignInfo }: HeroBannerProps) {
  return (
    <section id="overview" className="space-y-6">
      {/* Editable Campaign Banner Image */}
      <div className="overflow-hidden rounded-3xl border border-emerald-950/10 bg-[#053B2C] shadow-lg">
        <div className="relative">
          <img
            src={campaignInfo.headerImageUrl}
            alt={`${campaignInfo.campaignName} — ${campaignInfo.committeeName}`}
            className="w-full max-h-[360px] object-cover object-center bg-[#03261C]"
          />

          {campaignInfo.showHeaderTextOverlay && (
            <div className="absolute inset-0 bg-gradient-to-t from-[#03261C]/90 via-[#053B2C]/45 to-transparent flex flex-col justify-end p-6 sm:p-10 text-white">
              <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-[#A3E635] px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#053B2C]">
                {campaignInfo.committeeName}
              </span>
              <h1 className="mt-2.5 font-display text-3xl sm:text-5xl font-black tracking-tight">
                {campaignInfo.campaignName}
              </h1>
              {campaignInfo.subtitle && (
                <p className="mt-1.5 text-sm sm:text-base text-emerald-100 max-w-2xl">
                  {campaignInfo.subtitle}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Hero Action & Info Strip */}
        <div className="bg-msf-pattern px-5 py-6 sm:px-8 sm:py-7 text-white border-t border-white/10">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
            <div className="space-y-2.5 max-w-2xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#A3E635]/40 bg-[#03261C]/70 px-3 py-1 text-xs font-bold text-[#BEF264]">
                <Sparkles className="h-3.5 w-3.5 text-[#A3E635]" />
                {campaignInfo.committeeName}
              </div>

              <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl font-black tracking-tight text-white">
                Register for <span className="text-[#A3E635]">{campaignInfo.campaignName}</span> &amp; Get Your Official Poster Instantly
              </h1>
              <p className="text-sm sm:text-base text-emerald-100/90 leading-relaxed">
                {campaignInfo.subtitle}. Submit your unit leadership details, align your portrait inside the live template frame, and download a print-ready HD PNG poster in seconds.
              </p>

              <div className="flex flex-wrap gap-2.5 pt-1 text-xs font-semibold text-emerald-50">
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-1.5 border border-white/10">
                  <Camera className="h-3.5 w-3.5 text-[#A3E635]" />
                  Frame-Locked Cropper
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-1.5 border border-white/10">
                  <Award className="h-3.5 w-3.5 text-[#A3E635]" />
                  1080×1350 Print-Ready PNG
                </span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row lg:flex-col gap-3 shrink-0">
              <a
                href="#register"
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#A3E635] px-6 py-3.5 text-sm font-extrabold text-[#053B2C] shadow-md transition hover:bg-[#BEF264]"
              >
                Register &amp; Build Poster
                <ArrowDownRight className="h-4 w-4" />
              </a>
              <a
                href="#how-it-works"
                className="inline-flex items-center justify-center rounded-2xl border border-white/20 bg-white/5 px-5 py-3 text-xs font-bold text-white transition hover:bg-white/10"
              >
                How It Works
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
