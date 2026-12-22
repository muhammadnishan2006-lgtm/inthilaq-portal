import { Crop, Download, FileText } from 'lucide-react';

const STEPS = [
  {
    num: '01',
    title: 'Enter Unit Details',
    desc: 'Fill in your name, MSF unit or campus, WhatsApp number, and office-bearer position.',
    icon: FileText,
  },
  {
    num: '02',
    title: 'Crop & Preview Live',
    desc: 'Upload a portrait and drag to frame your face. Watch your campaign poster update live.',
    icon: Crop,
  },
  {
    num: '03',
    title: 'Submit & Download PNG',
    desc: 'Confirm registration to receive your campaign ID and download your high-resolution poster.',
    icon: Download,
  },
];

export function HowItWorksStrip() {
  return (
    <section id="how-it-works" className="grid grid-cols-1 md:grid-cols-3 gap-4">
      {STEPS.map((step) => {
        const Icon = step.icon;
        return (
          <div
            key={step.num}
            className="rounded-2xl border border-emerald-950/10 bg-white p-5 shadow-2xs flex items-start gap-4 transition hover:border-[#84CC16]"
          >
            <div className="flex flex-col items-center gap-1.5 shrink-0">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#053B2C] text-[#A3E635]">
                <Icon className="h-5 w-5" />
              </span>
              <span className="font-mono-code text-[11px] font-bold text-[#15803D]">{step.num}</span>
            </div>
            <div>
              <h2 className="font-display text-base font-extrabold text-[#053B2C]">{step.title}</h2>
              <p className="mt-1 text-xs sm:text-sm text-[#476256] leading-relaxed">{step.desc}</p>
            </div>
          </div>
        );
      })}
    </section>
  );
}
