import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { createClient } from 'npm:@supabase/supabase-js@2.49.1';

const corsHeaders: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

interface QuestionRow {
  id: string;
  field_key: string;
  label: string;
  type: 'text' | 'tel' | 'email' | 'number' | 'textarea' | 'select' | 'radio' | 'photo';
  options: string[];
  allow_other: boolean;
  required: boolean;
  active: boolean;
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function detectImageFormat(bytes: Uint8Array): { ext: string; mime: string } | null {
  if (bytes.length < 12) return null;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return { ext: 'png', mime: 'image/png' };
  }
  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { ext: 'jpg', mime: 'image/jpeg' };
  }
  // WebP: RIFF....WEBP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { ext: 'webp', mime: 'image/webp' };
  }
  return null;
}

function normalizePhone(raw: string): string {
  return raw.replace(/[^\d+]/g, '').trim();
}

function isValidPhone(raw: string): boolean {
  const digits = raw.replace(/\D/g, '');
  return digits.length >= 10 && digits.length <= 15;
}

function resolveServiceKey(): string {
  const legacy = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (legacy) return legacy;
  const secretJson = Deno.env.get('SUPABASE_SECRET_KEYS');
  if (secretJson) {
    try {
      const parsed = JSON.parse(secretJson) as Record<string, string>;
      if (parsed.default) return parsed.default;
    } catch {
      // ignore
    }
  }
  throw new Error('Missing service credentials in Edge Function environment.');
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed.' }, 405);
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    if (!supabaseUrl) {
      return jsonResponse({ error: 'Server configuration missing SUPABASE_URL.' }, 500);
    }

    const adminClient = createClient(supabaseUrl, resolveServiceKey(), {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const formData = await req.formData();
    const photoFile = formData.get('photo');
    const posterFile = formData.get('poster');
    const answersRaw = formData.get('answers');
    const otherAnswersRaw = formData.get('otherAnswers');

    if (!(photoFile instanceof File) || photoFile.size === 0) {
      return jsonResponse({ error: 'Please upload a student photograph.' }, 400);
    }
    if (!(posterFile instanceof File) || posterFile.size === 0) {
      return jsonResponse({ error: 'Generated poster image is missing.' }, 400);
    }
    if (photoFile.size > 10 * 1024 * 1024) {
      return jsonResponse({ error: 'Photograph exceeds the 10 MB limit.' }, 400);
    }
    if (posterFile.size > 15 * 1024 * 1024) {
      return jsonResponse({ error: 'Poster exceeds the 15 MB limit.' }, 400);
    }

    const photoBytes = new Uint8Array(await photoFile.arrayBuffer());
    const posterBytes = new Uint8Array(await posterFile.arrayBuffer());
    const photoFmt = detectImageFormat(photoBytes);
    const posterFmt = detectImageFormat(posterBytes);

    if (!photoFmt) {
      return jsonResponse({ error: 'Photograph must be a valid PNG, JPEG, or WebP image.' }, 400);
    }
    if (!posterFmt) {
      return jsonResponse({ error: 'Poster must be a valid PNG, JPEG, or WebP image.' }, 400);
    }

    let answers: Record<string, unknown> = {};
    let otherAnswers: Record<string, unknown> = {};
    try {
      answers = typeof answersRaw === 'string' && answersRaw ? JSON.parse(answersRaw) : {};
      otherAnswers =
        typeof otherAnswersRaw === 'string' && otherAnswersRaw ? JSON.parse(otherAnswersRaw) : {};
    } catch {
      return jsonResponse({ error: 'Invalid form payload format.' }, 400);
    }

    const { data: questionsData, error: qErr } = await adminClient
      .from('questions')
      .select('id, field_key, label, type, options, allow_other, required, active')
      .eq('active', true)
      .order('sort_order', { ascending: true });

    if (qErr) {
      return jsonResponse({ error: 'Failed to load campaign questions.' }, 500);
    }

    const questions = (questionsData ?? []) as QuestionRow[];
    const resolved: Record<string, string> = {};
    const answerRows: Array<{ question_id: string; field_key: string; answer_text: string }> = [];

    for (const q of questions) {
      if (q.type === 'photo') continue;
      const rawVal = typeof answers[q.field_key] === 'string' ? (answers[q.field_key] as string).trim() : '';
      const rawOther =
        typeof otherAnswers[q.field_key] === 'string'
          ? (otherAnswers[q.field_key] as string).trim()
          : '';

      let value = rawVal;
      if ((q.type === 'select' || q.type === 'radio') && q.allow_other && value === '__other__') {
        value = rawOther;
      }

      if (q.required && !value) {
        return jsonResponse({ error: `${q.label} is required.` }, 400);
      }

      if (value) {
        if (q.type === 'tel' || q.field_key === 'phone') {
          if (!isValidPhone(value)) {
            return jsonResponse({ error: `Enter a valid ${q.label} (10 to 15 digits).` }, 400);
          }
          value = normalizePhone(value);
        } else if (q.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
          return jsonResponse({ error: `Enter a valid email address for ${q.label}.` }, 400);
        } else if (q.type === 'number' && Number.isNaN(Number(value))) {
          return jsonResponse({ error: `${q.label} must be a valid number.` }, 400);
        } else if (
          (q.type === 'select' || q.type === 'radio') &&
          Array.isArray(q.options) &&
          q.options.length > 0 &&
          !q.allow_other &&
          !q.options.includes(value)
        ) {
          return jsonResponse({ error: `Invalid choice selected for ${q.label}.` }, 400);
        }
      }

      resolved[q.field_key] = value;
      answerRows.push({
        question_id: q.id,
        field_key: q.field_key,
        answer_text: value,
      });
    }

    const name = (resolved.name ?? '').trim();
    const unit = (resolved.unit ?? '').trim();
    const phone = (resolved.phone ?? '').trim();
    const position = (resolved.position ?? '').trim();

    if (!name) {
      return jsonResponse({ error: 'Full Name is required.' }, 400);
    }

    const customAnswers: Record<string, string> = {};
    for (const q of questions) {
      if (q.type === 'photo') continue;
      if (!['name', 'unit', 'phone', 'position'].includes(q.field_key)) {
        customAnswers[q.field_key] = resolved[q.field_key] ?? '';
      }
    }

    const registrationId = crypto.randomUUID();
    const now = new Date();
    const folderPrefix = `${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
    const photoPath = `${folderPrefix}/${registrationId}.${photoFmt.ext}`;
    const posterPath = `${folderPrefix}/${registrationId}.${posterFmt.ext}`;

    const [photoUpload, posterUpload] = await Promise.all([
      adminClient.storage.from('registrations-photos').upload(photoPath, photoBytes, {
        contentType: photoFmt.mime,
        upsert: false,
      }),
      adminClient.storage.from('registrations-posters').upload(posterPath, posterBytes, {
        contentType: posterFmt.mime,
        upsert: false,
      }),
    ]);

    if (photoUpload.error || posterUpload.error) {
      if (!photoUpload.error) {
        await adminClient.storage.from('registrations-photos').remove([photoPath]);
      }
      if (!posterUpload.error) {
        await adminClient.storage.from('registrations-posters').remove([posterPath]);
      }
      return jsonResponse(
        {
          error:
            photoUpload.error?.message ||
            posterUpload.error?.message ||
            'Failed to store registration media.',
        },
        500
      );
    }

    const { data: inserted, error: insErr } = await adminClient
      .from('registrations')
      .insert({
        id: registrationId,
        name,
        unit,
        phone,
        position,
        custom_answers: customAnswers,
        photo_path: photoPath,
        poster_path: posterPath,
      })
      .select('id, reg_code, name, unit, phone, position, custom_answers, photo_path, poster_path, created_at, updated_at')
      .single();

    if (insErr || !inserted) {
      await adminClient.storage.from('registrations-photos').remove([photoPath]);
      await adminClient.storage.from('registrations-posters').remove([posterPath]);
      return jsonResponse({ error: insErr?.message || 'Failed to save registration record.' }, 500);
    }

    if (answerRows.length > 0) {
      const { error: ansErr } = await adminClient.from('registration_answers').insert(
        answerRows.map((row) => ({
          registration_id: registrationId,
          ...row,
        }))
      );
      if (ansErr) {
        await adminClient.from('registrations').delete().eq('id', registrationId);
        await adminClient.storage.from('registrations-photos').remove([photoPath]);
        await adminClient.storage.from('registrations-posters').remove([posterPath]);
        return jsonResponse({ error: 'Failed to store registration answers.' }, 500);
      }
    }

    const { data: signedPoster } = await adminClient.storage
      .from('registrations-posters')
      .createSignedUrl(posterPath, 300);

    return jsonResponse(
      {
        registration: {
          ...inserted,
          poster_preview_url: signedPoster?.signedUrl ?? undefined,
        },
      },
      201
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected server error.';
    return jsonResponse({ error: message }, 500);
  }
});
