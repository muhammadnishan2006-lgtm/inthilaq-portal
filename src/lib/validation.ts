import type { QuestionRecord } from '../types/campaign';

export function normalizePhone(raw: string): string {
  return raw.replace(/[^\d+]/g, '').trim();
}

export function isValidPhone(raw: string): boolean {
  const digitsOnly = raw.replace(/\D/g, '');
  return digitsOnly.length >= 10 && digitsOnly.length <= 15;
}

export function makeFieldKey(label: string, existingKeys: Set<string>): string {
  let base = label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 32);
  if (!base) {
    base = 'question';
  }
  if (!existingKeys.has(base)) {
    return base;
  }
  let idx = 2;
  while (existingKeys.has(`${base}_${idx}`)) {
    idx += 1;
  }
  return `${base}_${idx}`;
}

export interface ValidatedSubmission {
  name: string;
  unit: string;
  phone: string;
  position: string;
  customAnswers: Record<string, string>;
  fieldErrors: Record<string, string>;
}

export function validateRegistrationInputs(
  questions: QuestionRecord[],
  values: Record<string, string>,
  otherValues: Record<string, string>,
  hasPhoto: boolean
):
  | { ok: true; data: Omit<ValidatedSubmission, 'fieldErrors'> }
  | { ok: false; error: string; fieldErrors: Record<string, string> } {
  const activeQuestions = questions.filter((q) => q.active);
  const resolved: Record<string, string> = {};
  const fieldErrors: Record<string, string> = {};

  for (const q of activeQuestions) {
    if (q.type === 'photo') {
      if (q.required && !hasPhoto) {
        fieldErrors[q.field_key] = `Please upload and crop your ${q.label.toLowerCase()}.`;
      }
      continue;
    }

    const rawVal = (values[q.field_key] ?? '').trim();
    const rawOther = (otherValues[q.field_key] ?? '').trim();
    let value = rawVal;

    if ((q.type === 'select' || q.type === 'radio') && q.allow_other && value === '__other__') {
      value = rawOther;
    }

    if (q.required && !value) {
      fieldErrors[q.field_key] = `${q.label} is required.`;
      continue;
    }

    if (value) {
      if (q.type === 'tel' || q.field_key === 'phone') {
        if (!isValidPhone(value)) {
          fieldErrors[q.field_key] = `Enter a valid ${q.label} (10 to 15 digits).`;
        } else {
          value = normalizePhone(value);
        }
      } else if (q.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
        fieldErrors[q.field_key] = `Enter a valid email address for ${q.label}.`;
      } else if (q.type === 'number' && Number.isNaN(Number(value))) {
        fieldErrors[q.field_key] = `${q.label} must be a valid number.`;
      } else if ((q.type === 'select' || q.type === 'radio') && q.options.length > 0 && !q.allow_other) {
        if (!q.options.includes(value)) {
          fieldErrors[q.field_key] = `Select a valid choice for ${q.label}.`;
        }
      }
    }

    resolved[q.field_key] = value;
  }

  const firstError = Object.values(fieldErrors)[0];
  if (firstError) {
    return { ok: false, error: firstError, fieldErrors };
  }

  const name = (resolved.name ?? '').trim();
  const unit = (resolved.unit ?? '').trim();
  const phone = (resolved.phone ?? '').trim();
  const position = (resolved.position ?? '').trim();

  if (!name) {
    return {
      ok: false,
      error: 'Full Name is required.',
      fieldErrors: { name: 'Full Name is required.' },
    };
  }

  const customAnswers: Record<string, string> = {};
  for (const q of activeQuestions) {
    if (q.type === 'photo') continue;
    if (!['name', 'unit', 'phone', 'position'].includes(q.field_key)) {
      customAnswers[q.field_key] = resolved[q.field_key] ?? '';
    }
  }

  return {
    ok: true,
    data: {
      name,
      unit,
      phone,
      position,
      customAnswers,
    },
  };
}
