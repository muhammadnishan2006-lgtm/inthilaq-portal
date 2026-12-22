import { Camera, Crop, Upload } from 'lucide-react';
import type { QuestionRecord } from '../../types/campaign';

interface QuestionFieldProps {
  question: QuestionRecord;
  value: string;
  otherValue: string;
  error?: string;
  croppedPhotoUrl: string | null;
  onValueChange: (value: string) => void;
  onOtherChange: (value: string) => void;
  onPickPhoto: () => void;
  onReCrop: () => void;
}

export function QuestionField({
  question,
  value,
  otherValue,
  error,
  croppedPhotoUrl,
  onValueChange,
  onOtherChange,
  onPickPhoto,
  onReCrop,
}: QuestionFieldProps) {
  const inputBase = `w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-[#0B1F16] placeholder:text-slate-400 transition focus:outline-none focus:ring-2 ${
    error
      ? 'border-red-400 focus:border-red-500 focus:ring-red-500/20'
      : 'border-emerald-950/15 focus:border-[#053B2C] focus:ring-[#A3E635]/40'
  }`;

  if (question.type === 'photo') {
    return (
      <div className="space-y-2">
        <label className="block text-sm font-bold text-[#053B2C]">
          {question.label}
          {question.required && <span className="ml-1 text-red-600">*</span>}
        </label>

        {croppedPhotoUrl ? (
          <div className="flex flex-col sm:flex-row items-center gap-4 rounded-2xl border border-[#84CC16]/60 bg-lime-50/40 p-4">
            <img
              src={croppedPhotoUrl}
              alt="Cropped student portrait"
              className="h-24 w-24 rounded-2xl object-cover border-2 border-[#053B2C] shadow-xs"
            />
            <div className="flex flex-col gap-2 text-center sm:text-left">
              <p className="text-xs font-bold text-[#053B2C]">
                Portrait framed &amp; synced with live poster
              </p>
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                <button
                  type="button"
                  onClick={onReCrop}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-950/15 bg-white px-3 py-1.5 text-xs font-bold text-[#053B2C] hover:bg-emerald-50 cursor-pointer"
                >
                  <Crop className="h-3.5 w-3.5" />
                  Adjust Crop
                </button>
                <button
                  type="button"
                  onClick={onPickPhoto}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#053B2C] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#064E3B] cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5 text-[#A3E635]" />
                  Replace Photo
                </button>
              </div>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={onPickPhoto}
            className={`w-full flex flex-col items-center justify-center gap-2.5 rounded-2xl border-2 border-dashed px-4 py-7 text-center transition cursor-pointer ${
              error
                ? 'border-red-300 bg-red-50/40 hover:border-red-400'
                : 'border-emerald-900/25 bg-[#F5F9F6] hover:border-[#053B2C] hover:bg-lime-50/40'
            }`}
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#053B2C] text-[#A3E635] shadow-xs">
              <Camera className="h-5 w-5" />
            </div>
            <div className="text-sm font-bold text-[#053B2C]">Upload Portrait Photograph</div>
            <div className="text-xs text-[#476256]">
              PNG, JPG, or WebP • Interactive frame cropper opens automatically
            </div>
          </button>
        )}

        {error && <p className="text-xs font-semibold text-red-600">{error}</p>}
        {question.help_text && <p className="text-xs text-[#476256]">{question.help_text}</p>}
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      <label htmlFor={`field-${question.field_key}`} className="block text-sm font-bold text-[#053B2C]">
        {question.label}
        {question.required && <span className="ml-1 text-red-600">*</span>}
      </label>

      {question.type === 'textarea' ? (
        <textarea
          id={`field-${question.field_key}`}
          rows={3}
          placeholder={question.placeholder}
          value={value}
          onChange={(e) => onValueChange(e.target.value)}
          className={inputBase}
        />
      ) : question.type === 'select' ? (
        <div className="space-y-2">
          <select
            id={`field-${question.field_key}`}
            value={value}
            onChange={(e) => onValueChange(e.target.value)}
            className={inputBase}
          >
            <option value="">{question.placeholder || `Select ${question.label}`}</option>
            {question.options.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
            {question.allow_other && <option value="__other__">Other (Specify)</option>}
          </select>
          {question.allow_other && value === '__other__' && (
            <input
              type="text"
              placeholder={`Enter custom ${question.label.toLowerCase()}`}
              value={otherValue}
              onChange={(e) => onOtherChange(e.target.value)}
              className={inputBase}
            />
          )}
        </div>
      ) : question.type === 'radio' ? (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            {question.options.map((opt) => (
              <label
                key={opt}
                className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-sm cursor-pointer transition ${
                  value === opt
                    ? 'border-[#053B2C] bg-lime-100/70 font-bold text-[#053B2C]'
                    : 'border-emerald-950/15 bg-white text-[#335243] hover:bg-emerald-50/40'
                }`}
              >
                <input
                  type="radio"
                  name={question.field_key}
                  value={opt}
                  checked={value === opt}
                  onChange={(e) => onValueChange(e.target.value)}
                  className="accent-[#053B2C]"
                />
                {opt}
              </label>
            ))}
            {question.allow_other && (
              <label
                className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-sm cursor-pointer transition ${
                  value === '__other__'
                    ? 'border-[#053B2C] bg-lime-100/70 font-bold text-[#053B2C]'
                    : 'border-emerald-950/15 bg-white text-[#335243] hover:bg-emerald-50/40'
                }`}
              >
                <input
                  type="radio"
                  name={question.field_key}
                  value="__other__"
                  checked={value === '__other__'}
                  onChange={(e) => onValueChange(e.target.value)}
                  className="accent-[#053B2C]"
                />
                Other
              </label>
            )}
          </div>
          {question.allow_other && value === '__other__' && (
            <input
              type="text"
              placeholder={`Enter custom ${question.label.toLowerCase()}`}
              value={otherValue}
              onChange={(e) => onOtherChange(e.target.value)}
              className={inputBase}
            />
          )}
        </div>
      ) : (
        <input
          id={`field-${question.field_key}`}
          type={question.type}
          placeholder={question.placeholder}
          value={value}
          onChange={(e) => onValueChange(e.target.value)}
          className={inputBase}
        />
      )}

      {error && <p className="text-xs font-semibold text-red-600">{error}</p>}
      {question.help_text && <p className="text-xs text-[#476256]">{question.help_text}</p>}
    </div>
  );
}
