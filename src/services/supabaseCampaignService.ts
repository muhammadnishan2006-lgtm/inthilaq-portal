import { FunctionsHttpError, type SupabaseClient } from '@supabase/supabase-js';
import {
  DEFAULT_CAMPAIGN_INFO,
  DEFAULT_CORE_QUESTIONS,
  DEFAULT_POSTER_CONFIG,
} from '../config/defaults';
import { sanitizeSvgText } from '../lib/sanitize';
import { getSupabaseClient } from '../lib/supabaseClient';
import { makeFieldKey } from '../lib/validation';
import type {
  AdminRegistrationsFilter,
  AdminRegistrationsResponse,
  AdminSession,
  CampaignInfo,
  PosterConfig,
  PublicConfigResponse,
  QuestionRecord,
  QuestionUpsertInput,
  RegistrationItem,
  RegistrationStats,
  SubmitRegistrationInput,
} from '../types/campaign';
import type { CampaignService } from './campaignService';

const ALLOWED_BRANDING_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/svg+xml',
]);

async function prepareBrandingUpload(file: File): Promise<{ body: Blob; ext: string; contentType: string }> {
  const mime = file.type.toLowerCase().trim();
  if (!ALLOWED_BRANDING_MIMES.has(mime)) {
    throw new Error('Asset must be a PNG, JPG, WebP, or SVG image.');
  }
  if (mime === 'image/svg+xml') {
    const clean = sanitizeSvgText(await file.text());
    return {
      body: new Blob([clean], { type: 'image/svg+xml' }),
      ext: 'svg',
      contentType: 'image/svg+xml',
    };
  }
  const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
  return {
    body: file,
    ext,
    contentType: mime === 'image/jpg' ? 'image/jpeg' : mime,
  };
}

/**
 * Live Supabase CampaignService implementation:
 * - Postgres tables (`admin_users`, `site_settings`, `questions`, `registrations`, `registration_answers`)
 * - Storage buckets (`campaign-assets` public, `registrations-photos` & `registrations-posters` private)
 * - Supabase Auth + RLS + `submit-registration` Edge Function
 */
export class SupabaseCampaignService implements CampaignService {
  readonly backendMode = 'supabase' as const;

  private get client(): SupabaseClient {
    const c = getSupabaseClient();
    if (!c) {
      throw new Error('Supabase environment variables are not configured.');
    }
    return c;
  }

  async getPublicConfig(): Promise<PublicConfigResponse> {
    const [settingsRes, questionsRes] = await Promise.all([
      this.client.from('site_settings').select('key, value').in('key', ['campaign_info', 'poster_config']),
      this.client.from('questions').select('*').eq('active', true).order('sort_order', { ascending: true }),
    ]);

    if (settingsRes.error) throw new Error(settingsRes.error.message);
    if (questionsRes.error) throw new Error(questionsRes.error.message);

    const map = new Map<string, unknown>(
      (settingsRes.data ?? []).map((row) => [String(row.key), row.value])
    );

    return {
      campaignInfo: (map.get('campaign_info') as CampaignInfo | undefined) ?? DEFAULT_CAMPAIGN_INFO,
      posterConfig: (map.get('poster_config') as PosterConfig | undefined) ?? DEFAULT_POSTER_CONFIG,
      questions: (questionsRes.data as QuestionRecord[] | null) ?? DEFAULT_CORE_QUESTIONS,
      backendMode: this.backendMode,
    };
  }

  async submitRegistration(input: SubmitRegistrationInput): Promise<RegistrationItem> {
    const formData = new FormData();
    formData.append('photo', input.photoBlob, 'student-photo.jpg');
    formData.append('poster', input.posterBlob, 'inthilaq-poster.png');
    formData.append('answers', JSON.stringify(input.answers));
    formData.append('otherAnswers', JSON.stringify(input.otherAnswers));

    const { data, error } = await this.client.functions.invoke<{ registration: RegistrationItem }>(
      'submit-registration',
      { body: formData }
    );

    if (error) {
      if (error instanceof FunctionsHttpError) {
        try {
          const payload = (await error.context.json()) as { error?: string };
          if (payload?.error) throw new Error(payload.error);
        } catch (parseErr) {
          if (parseErr instanceof Error && parseErr.message !== error.message) {
            throw parseErr;
          }
        }
      }
      throw new Error(error.message || 'Registration submission failed.');
    }

    if (!data?.registration) {
      throw new Error('Registration submission returned an empty response.');
    }

    return {
      ...data.registration,
      custom_answers: data.registration.custom_answers ?? {},
      poster_preview_url: input.posterDataUrl,
      origin: 'supabase_live',
    };
  }

  async getAdminSession(): Promise<AdminSession | null> {
    const { data: userData, error } = await this.client.auth.getUser();
    if (error || !userData.user) return null;

    const { data: adminRow, error: admErr } = await this.client
      .from('admin_users')
      .select('email, display_name, role, is_active')
      .eq('user_id', userData.user.id)
      .maybeSingle();

    if (admErr || !adminRow || !adminRow.is_active) {
      return null;
    }

    return {
      authenticated: true,
      email: userData.user.email ?? adminRow.email,
      displayName: adminRow.display_name ?? 'Campaign Admin',
      role: (adminRow.role as AdminSession['role']) ?? 'admin',
      backendMode: this.backendMode,
    };
  }

  async signInAdmin(email: string, password: string): Promise<AdminSession> {
    const { error } = await this.client.auth.signInWithPassword({ email: email.trim(), password });
    if (error) throw new Error(error.message);

    const session = await this.getAdminSession();
    if (!session) {
      await this.client.auth.signOut();
      throw new Error('This account does not have active admin permissions.');
    }
    return session;
  }

  async signOutAdmin(): Promise<void> {
    await this.client.auth.signOut();
  }

  async updateAdminCredentials(input: {
    currentPassword: string;
    newEmail?: string;
    newPassword?: string;
  }): Promise<AdminSession> {
    const current = await this.getAdminSession();
    if (!current) throw new Error('Authentication required.');

    const { error: reauthErr } = await this.client.auth.signInWithPassword({
      email: current.email,
      password: input.currentPassword,
    });
    if (reauthErr) throw new Error('Current password is incorrect.');

    const nextEmail = input.newEmail?.trim();
    const { error: updErr } = await this.client.auth.updateUser({
      email: nextEmail && nextEmail !== current.email ? nextEmail : undefined,
      password: input.newPassword || undefined,
    });
    if (updErr) throw new Error(updErr.message);

    const refreshed = await this.getAdminSession();
    if (!refreshed) throw new Error('Unable to refresh admin session.');
    return refreshed;
  }

  async listRegistrations(filter: AdminRegistrationsFilter = {}): Promise<AdminRegistrationsResponse> {
    let query = this.client
      .from('registrations')
      .select('id, reg_code, name, unit, phone, position, custom_answers, photo_path, poster_path, created_at, updated_at')
      .order('created_at', { ascending: false });

    if (filter.unit && filter.unit !== 'all') query = query.eq('unit', filter.unit);
    if (filter.position && filter.position !== 'all') query = query.eq('position', filter.position);
    if (filter.dateFrom) query = query.gte('created_at', `${filter.dateFrom}T00:00:00.000Z`);
    if (filter.dateTo) query = query.lte('created_at', `${filter.dateTo}T23:59:59.999Z`);

    const [rowsRes, statsRes] = await Promise.all([query, this.client.rpc('get_registration_stats')]);
    if (rowsRes.error) throw new Error(rowsRes.error.message);

    const rows = (rowsRes.data ?? []) as Array<RegistrationItem>;
    const search = (filter.search ?? '').trim().toLowerCase();
    const matched = search
      ? rows.filter((r) =>
          [r.reg_code, r.name, r.unit, r.phone, r.position, ...Object.values(r.custom_answers ?? {})]
            .join(' ')
            .toLowerCase()
            .includes(search)
        )
      : rows;

    const withUrls: RegistrationItem[] = await Promise.all(
      matched.map(async (r) => {
        const [photoSig, posterSig] = await Promise.all([
          r.photo_path
            ? this.client.storage.from('registrations-photos').createSignedUrl(r.photo_path, 300)
            : Promise.resolve({ data: null }),
          r.poster_path
            ? this.client.storage.from('registrations-posters').createSignedUrl(r.poster_path, 300)
            : Promise.resolve({ data: null }),
        ]);
        return {
          ...r,
          custom_answers: r.custom_answers ?? {},
          photo_preview_url: photoSig.data?.signedUrl,
          poster_preview_url: posterSig.data?.signedUrl,
          origin: 'supabase_live' as const,
        };
      })
    );

    const rpcPayload = (statsRes.data ?? null) as
      | (Omit<RegistrationStats, 'filteredCount'> & { units?: string[]; positions?: string[] })
      | null;

    const stats: RegistrationStats = {
      total: rpcPayload?.total ?? rows.length,
      filteredCount: withUrls.length,
      uniqueUnits: rpcPayload?.uniqueUnits ?? 0,
      todayCount: rpcPayload?.todayCount ?? 0,
      positionCounts: rpcPayload?.positionCounts ?? {},
    };

    return {
      registrations: withUrls,
      stats,
      filterOptions: {
        units: rpcPayload?.units ?? [],
        positions: rpcPayload?.positions ?? [],
      },
      hasSampleRows: false,
    };
  }

  async updateRegistration(
    id: string,
    patch: Partial<Pick<RegistrationItem, 'name' | 'unit' | 'phone' | 'position' | 'custom_answers'>>
  ): Promise<RegistrationItem> {
    const cleanPatch = {
      ...(patch.name !== undefined ? { name: patch.name.trim() } : {}),
      ...(patch.unit !== undefined ? { unit: patch.unit.trim() } : {}),
      ...(patch.phone !== undefined ? { phone: patch.phone.trim() } : {}),
      ...(patch.position !== undefined ? { position: patch.position.trim() } : {}),
      ...(patch.custom_answers !== undefined ? { custom_answers: patch.custom_answers } : {}),
    };

    const { data, error } = await this.client
      .from('registrations')
      .update(cleanPatch)
      .eq('id', id)
      .select()
      .single();
    if (error || !data) throw new Error(error?.message || 'Unable to update registration.');

    const updated = data as RegistrationItem;
    const syncPairs: Array<[string, string]> = [
      ['name', updated.name],
      ['unit', updated.unit],
      ['phone', updated.phone],
      ['position', updated.position],
      ...Object.entries(updated.custom_answers ?? {}),
    ];

    await Promise.all(
      syncPairs.map(([field_key, answer_text]) =>
        this.client
          .from('registration_answers')
          .update({ answer_text })
          .eq('registration_id', id)
          .eq('field_key', field_key)
      )
    );

    return { ...updated, origin: 'supabase_live' };
  }

  async deleteRegistration(id: string): Promise<void> {
    const { data: row } = await this.client
      .from('registrations')
      .select('photo_path, poster_path')
      .eq('id', id)
      .maybeSingle();

    const { error } = await this.client.from('registrations').delete().eq('id', id);
    if (error) throw new Error(error.message);

    if (row?.photo_path) {
      await this.client.storage.from('registrations-photos').remove([row.photo_path]);
    }
    if (row?.poster_path) {
      await this.client.storage.from('registrations-posters').remove([row.poster_path]);
    }
  }

  async replaceRegistrationPoster(id: string, posterBlob: Blob): Promise<RegistrationItem> {
    const { data: row, error: fetchErr } = await this.client
      .from('registrations')
      .select('*')
      .eq('id', id)
      .single();
    if (fetchErr || !row) throw new Error(fetchErr?.message || 'Registration not found.');

    const targetPath = (row.poster_path as string | null) || `${id}.png`;
    const { error: uploadErr } = await this.client.storage
      .from('registrations-posters')
      .upload(targetPath, posterBlob, { upsert: true, contentType: 'image/png' });
    if (uploadErr) throw new Error(uploadErr.message);

    const { data: updated, error: updErr } = await this.client
      .from('registrations')
      .update({ poster_path: targetPath })
      .eq('id', id)
      .select()
      .single();
    if (updErr || !updated) throw new Error(updErr?.message || 'Failed to update poster path.');
    return { ...(updated as RegistrationItem), origin: 'supabase_live' };
  }

  async listQuestions(): Promise<QuestionRecord[]> {
    const { data, error } = await this.client
      .from('questions')
      .select('*')
      .order('sort_order', { ascending: true });
    if (error) throw new Error(error.message);
    return (data as QuestionRecord[] | null) ?? [];
  }

  async createQuestion(input: QuestionUpsertInput): Promise<QuestionRecord> {
    const existing = await this.listQuestions();
    const field_key = makeFieldKey(input.label, new Set(existing.map((q) => q.field_key)));
    const sort_order = existing.reduce((m, q) => Math.max(m, q.sort_order), 0) + 1;

    const { data, error } = await this.client
      .from('questions')
      .insert({ ...input, field_key, sort_order, is_core: false })
      .select()
      .single();
    if (error || !data) throw new Error(error?.message || 'Failed to create question.');
    return data as QuestionRecord;
  }

  async updateQuestion(id: string, patch: Partial<QuestionUpsertInput>): Promise<QuestionRecord> {
    const { data, error } = await this.client
      .from('questions')
      .update(patch)
      .eq('id', id)
      .select()
      .single();
    if (error || !data) throw new Error(error?.message || 'Failed to update question.');
    return data as QuestionRecord;
  }

  async reorderQuestions(orderedIds: string[]): Promise<QuestionRecord[]> {
    await Promise.all(
      orderedIds.map((id, idx) =>
        this.client.from('questions').update({ sort_order: idx + 1 }).eq('id', id)
      )
    );
    return this.listQuestions();
  }

  async deleteQuestion(id: string): Promise<void> {
    const { error } = await this.client.from('questions').delete().eq('id', id).eq('is_core', false);
    if (error) throw new Error(error.message);
  }

  async getBranding(): Promise<{ campaignInfo: CampaignInfo; posterConfig: PosterConfig }> {
    const pub = await this.getPublicConfig();
    return { campaignInfo: pub.campaignInfo, posterConfig: pub.posterConfig };
  }

  async updateCampaignInfo(patch: Partial<CampaignInfo>): Promise<CampaignInfo> {
    const current = (await this.getBranding()).campaignInfo;
    const next: CampaignInfo = {
      ...current,
      ...patch,
      campaignName: patch.campaignName?.trim() || current.campaignName,
      committeeName: patch.committeeName?.trim() || current.committeeName,
    };
    const { data: userData } = await this.client.auth.getUser();
    const { error } = await this.client.from('site_settings').upsert({
      key: 'campaign_info',
      value: next,
      updated_by: userData.user?.id ?? null,
    });
    if (error) throw new Error(error.message);
    return next;
  }

  async uploadHeaderImage(file: File): Promise<CampaignInfo> {
    const current = (await this.getBranding()).campaignInfo;
    const prepared = await prepareBrandingUpload(file);
    const objectPath = `headers/${crypto.randomUUID()}.${prepared.ext}`;

    const { error } = await this.client.storage.from('campaign-assets').upload(objectPath, prepared.body, {
      upsert: true,
      contentType: prepared.contentType,
    });
    if (error) throw new Error(error.message);

    const { data: urlData } = this.client.storage.from('campaign-assets').getPublicUrl(objectPath);
    const updated = await this.updateCampaignInfo({
      headerImageUrl: urlData.publicUrl,
      headerImagePath: objectPath,
    });

    if (current.headerImagePath && current.headerImagePath !== objectPath) {
      await this.client.storage.from('campaign-assets').remove([current.headerImagePath]);
    }
    return updated;
  }

  async resetHeaderImage(): Promise<CampaignInfo> {
    const current = (await this.getBranding()).campaignInfo;
    const updated = await this.updateCampaignInfo({
      headerImageUrl: DEFAULT_CAMPAIGN_INFO.headerImageUrl,
      headerImagePath: null,
    });
    if (current.headerImagePath) {
      await this.client.storage.from('campaign-assets').remove([current.headerImagePath]);
    }
    return updated;
  }

  async uploadPosterTemplate(file: File, dims: { width: number; height: number }): Promise<PosterConfig> {
    const current = (await this.getBranding()).posterConfig;
    const prepared = await prepareBrandingUpload(file);
    const objectPath = `templates/${crypto.randomUUID()}.${prepared.ext}`;

    const { error } = await this.client.storage.from('campaign-assets').upload(objectPath, prepared.body, {
      upsert: true,
      contentType: prepared.contentType,
    });
    if (error) throw new Error(error.message);

    const { data: urlData } = this.client.storage.from('campaign-assets').getPublicUrl(objectPath);
    const updated = await this.updatePosterConfig({
      templateImageUrl: urlData.publicUrl,
      templateImagePath: objectPath,
      canvasWidth: dims.width >= 200 ? Math.round(dims.width) : current.canvasWidth,
      canvasHeight: dims.height >= 200 ? Math.round(dims.height) : current.canvasHeight,
    });

    if (current.templateImagePath && current.templateImagePath !== objectPath) {
      await this.client.storage.from('campaign-assets').remove([current.templateImagePath]);
    }
    return updated;
  }

  async resetPosterConfig(): Promise<PosterConfig> {
    const current = (await this.getBranding()).posterConfig;
    const { data: userData } = await this.client.auth.getUser();
    const { error } = await this.client.from('site_settings').upsert({
      key: 'poster_config',
      value: DEFAULT_POSTER_CONFIG,
      updated_by: userData.user?.id ?? null,
    });
    if (error) throw new Error(error.message);

    if (current.templateImagePath) {
      await this.client.storage.from('campaign-assets').remove([current.templateImagePath]);
    }
    return structuredClone(DEFAULT_POSTER_CONFIG);
  }

  async updatePosterConfig(patch: Partial<PosterConfig>): Promise<PosterConfig> {
    const current = (await this.getBranding()).posterConfig;
    const next: PosterConfig = {
      ...current,
      ...patch,
      photo: { ...current.photo, ...(patch.photo ?? {}) },
      nameText: { ...current.nameText, ...(patch.nameText ?? {}) },
      roleText: { ...current.roleText, ...(patch.roleText ?? {}) },
    };
    const { data: userData } = await this.client.auth.getUser();
    const { error } = await this.client.from('site_settings').upsert({
      key: 'poster_config',
      value: next,
      updated_by: userData.user?.id ?? null,
    });
    if (error) throw new Error(error.message);
    return next;
  }
}
