import { useRef } from 'react';
import { Loader2, Sparkles } from 'lucide-react';
import { QuestionField } from './QuestionField';
import type { QuestionRecord } from '../../types/campaign';

interface RegistrationFormProps {
  questions: QuestionRecord[];
  values: Record<string, string>;
  otherValues: Record<string, string>;
  fieldErrors: Record<string, string>;
  submitError: string | null;
  submitting: boolean;
  croppedPhotoUrl: string | null;
  onValueChange: (key: string, val: string) => void;
  onOtherChange: (key: string, val: string) => void;
  onPhotoPicked: (file: File) => void;
  onReCrop: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function RegistrationForm({
  questions,
  values,
  otherValues,
  fieldErrors,
  submitError,
  submitting,
  croppedPhotoUrl,
  onValueChange,
  onOtherChange,
  onPhotoPicked,
  onReCrop,
  onSubmit,
}: RegistrationFormProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) onPhotoPicked(file);
  };

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      className="lg:col-span-7 rounded-3xl border border-emerald-950/10 bg-white p-6 sm:p-8 shadow-sm space-y-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <span className="inline-flex items-center rounded-full bg-lime-100 px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-[#053B2C]">
            Campaign Form
          </span>
          <h2 className="mt-1.5 font-display text-xl sm:text-2xl font-extrabold text-[#053B2C]">
            Office Bearer Registration
          </h2>
          <p className="mt-0.5 text-xs sm:text-sm text-[#476256]">
            Complete the fields below and crop your portrait to generate your official poster.
          </p>
        </div>
      </div>

      {submitError && (
        <div
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700"
        >
          {submitError}
        </div>
      )}

      <div className="space-y-4">
        {questions.map((q) => (
          <QuestionField
            key={q.id}
            question={q}
            value={values[q.field_key] ?? ''}
            otherValue={otherValues[q.field_key] ?? ''}
            error={fieldErrors[q.field_key]}
            croppedPhotoUrl={croppedPhotoUrl}
            onValueChange={(val) => onValueChange(q.field_key, val)}
            onOtherChange={(val) => onOtherChange(q.field_key, val)}
            onPickPhoto={() => fileInputRef.current?.click()}
            onReCrop={onReCrop}
          />
        ))}
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={handleFileChange}
        className="hidden"
      />

      <div className="pt-2">
        <button
          type="submit"
          disabled={submitting}
          className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#053B2C] px-6 py-4 text-sm sm:text-base font-extrabold text-white shadow-md transition hover:bg-[#064E3B] disabled:opacity-60 cursor-pointer"
        >
          {submitting ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin text-[#A3E635]" />
              Rendering Poster &amp; Submitting...
            </>
          ) : (
            <>
              <Sparkles className="h-5 w-5 text-[#A3E635]" />
              Register &amp; Generate My Poster
            </>
          )}
        </button>
      </div>
    </form>
  );
}
