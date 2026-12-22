import {
  DEFAULT_CAMPAIGN_INFO,
  DEFAULT_CORE_QUESTIONS,
  DEFAULT_CUSTOM_QUESTIONS_DEV,
  DEFAULT_POSTER_CONFIG,
} from '../config/defaults';
import { SAMPLE_DEV_REGISTRATIONS } from '../data/sampleData';
import { sanitizeSvgText } from '../lib/sanitize';
import { makeFieldKey, validateRegistrationInputs } from '../lib/validation';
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
  SubmitRegistrationInput,
} from '../types/campaign';
import type { CampaignService } from './campaignService';

const ADMIN_SESSION_STORAGE_KEY = 'inthilaq_dev_admin_session';
const SESSION_SUBMISSIONS_KEY = 'inthilaq_dev_session_registrations';

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Unable to read image file.'));
    reader.readAsDataURL(blob);
  });
}

async function fileToSafePreviewUrl(file: File): Promise<string> {
  if (file.type === 'image/svg+xml') {
    const text = await file.text();
    const sanitized = sanitizeSvgText(text);
    return 'data:image/svg+xml;utf8,' + encodeURIComponent(sanitized);
  }
  return blobToDataUrl(file);
}

function loadStoredSessionSubmissions(): RegistrationItem[] {
  try {
    const raw = sessionStorage.getItem(SESSION_SUBMISSIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as RegistrationItem[]) : [];
  } catch {
    return [];
  }
}

function saveStoredSessionSubmissions(items: RegistrationItem[]): void {
  try {
    sessionStorage.setItem(SESSION_SUBMISSIONS_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota issues for large blobs in dev preview
  }
}

/**
 * Local visual-development implementation of CampaignService.
 * Clearly flags sample data (origin='sample_dev') and keeps session test entries isolated.
 */
export class MockCampaignService implements CampaignService {
  readonly backendMode = 'sample_preview' as const;

  private campaignInfo: CampaignInfo = { ...DEFAULT_CAMPAIGN_INFO };
  private posterConfig: PosterConfig = structuredClone(DEFAULT_POSTER_CONFIG);
  private questions: QuestionRecord[] = [
    ...DEFAULT_CORE_QUESTIONS.map((q) => ({ ...q, options: [...q.options] })),
    ...DEFAULT_CUSTOM_QUESTIONS_DEV.map((q) => ({ ...q, options: [...q.options] })),
  ];
  private sampleRows: RegistrationItem[] = SAMPLE_DEV_REGISTRATIONS.map((r) => ({
    ...r,
    custom_answers: { ...r.custom_answers },
  }));
  private sessionRows: RegistrationItem[] = loadStoredSessionSubmissions();
  private adminEmail = 'admin@inthilaq.msf';
  private adminPassword = 'Inthilaq@2026';

  private readAuthSession(): AdminSession | null {
    try {
      const raw = sessionStorage.getItem(ADMIN_SESSION_STORAGE_KEY);
      if (!raw) return null;
      return JSON.parse(raw) as AdminSession;
    } catch {
      return null;
    }
  }

  private writeAuthSession(session: AdminSession | null): void {
    try {
      if (session) {
        sessionStorage.setItem(ADMIN_SESSION_STORAGE_KEY, JSON.stringify(session));
      } else {
        sessionStorage.removeItem(ADMIN_SESSION_STORAGE_KEY);
      }
    } catch {
      // ignore
    }
  }

  async getPublicConfig(): Promise<PublicConfigResponse> {
    const activeQuestions = [...this.questions]
      .filter((q) => q.active)
      .sort((a, b) => a.sort_order - b.sort_order);

    return {
      campaignInfo: { ...this.campaignInfo },
      posterConfig: structuredClone(this.posterConfig),
      questions: activeQuestions,
      backendMode: this.backendMode,
    };
  }

  async submitRegistration(input: SubmitRegistrationInput): Promise<RegistrationItem> {
    const activeQuestions = this.questions.filter((q) => q.active);
    const validated = validateRegistrationInputs(
      activeQuestions,
      input.answers,
      input.otherAnswers,
      Boolean(input.photoBlob)
    );
    if (!validated.ok) {
      throw new Error(validated.error);
    }

    const photoPreviewUrl = await blobToDataUrl(input.photoBlob);
    const seqNum = this.sessionRows.length + 1;
    const now = new Date().toISOString();
    const record: RegistrationItem = {
      id: `dev-${crypto.randomUUID()}`,
      reg_code: `INTH-DEV-${String(seqNum).padStart(4, '0')}`,
      name: validated.data.name,
      unit: validated.data.unit,
      phone: validated.data.phone,
      position: validated.data.position,
      custom_answers: validated.data.customAnswers,
      photo_preview_url: photoPreviewUrl,
      poster_preview_url: input.posterDataUrl,
      origin: 'session_preview',
      created_at: now,
      updated_at: now,
    };

    this.sessionRows = [record, ...this.sessionRows];
    saveStoredSessionSubmissions(this.sessionRows);
    return record;
  }

  async getAdminSession(): Promise<AdminSession | null> {
    return this.readAuthSession();
  }

  async signInAdmin(email: string, password: string): Promise<AdminSession> {
    const normalized = email.trim().toLowerCase();
    if (!normalized || !password) {
      throw new Error('Admin email and password are required.');
    }
    if (normalized !== this.adminEmail.toLowerCase() || password !== this.adminPassword) {
      throw new Error('Invalid preview admin credentials.');
    }
    const session: AdminSession = {
      authenticated: true,
      email: this.adminEmail,
      displayName: 'Campaign Admin (Preview)',
      role: 'admin',
      backendMode: this.backendMode,
    };
    this.writeAuthSession(session);
    return session;
  }

  async signOutAdmin(): Promise<void> {
    this.writeAuthSession(null);
  }

  async updateAdminCredentials(input: {
    currentPassword: string;
    newEmail?: string;
    newPassword?: string;
  }): Promise<AdminSession> {
    if (!input.currentPassword || input.currentPassword !== this.adminPassword) {
      throw new Error('Current password is incorrect.');
    }
    if (input.newEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.newEmail.trim())) {
      throw new Error('Please enter a valid admin email address.');
    }
    if (input.newPassword && input.newPassword.length < 6) {
      throw new Error('New password must be at least 6 characters.');
    }
    if (input.newEmail?.trim()) {
      this.adminEmail = input.newEmail.trim();
    }
    if (input.newPassword) {
      this.adminPassword = input.newPassword;
    }
    const session: AdminSession = {
      authenticated: true,
      email: this.adminEmail,
      displayName: 'Campaign Admin (Preview)',
      role: 'admin',
      backendMode: this.backendMode,
    };
    this.writeAuthSession(session);
    return session;
  }

  async listRegistrations(filter: AdminRegistrationsFilter = {}): Promise<AdminRegistrationsResponse> {
    const includeSample = filter.includeSampleDev ?? true;
    const pool = includeSample ? [...this.sessionRows, ...this.sampleRows] : [...this.sessionRows];

    const search = (filter.search ?? '').trim().toLowerCase();
    const unit = (filter.unit ?? '').trim();
    const position = (filter.position ?? '').trim();
    const dateFrom = (filter.dateFrom ?? '').trim();
    const dateTo = (filter.dateTo ?? '').trim();

    const filtered = pool.filter((reg) => {
      if (unit && unit !== 'all' && reg.unit.toLowerCase() !== unit.toLowerCase()) return false;
      if (position && position !== 'all' && reg.position.toLowerCase() !== position.toLowerCase()) {
        return false;
      }
      const day = reg.created_at.slice(0, 10);
      if (dateFrom && day < dateFrom) return false;
      if (dateTo && day > dateTo) return false;
      if (search) {
        const hay = [
          reg.reg_code,
          reg.name,
          reg.unit,
          reg.phone,
          reg.position,
          ...Object.values(reg.custom_answers),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    const todayPrefix = new Date().toISOString().slice(0, 10);
    const unitsSet = new Set<string>();
    const positionsSet = new Set<string>();
    const positionCounts: Record<string, number> = {};
    let todayCount = 0;

    for (const r of pool) {
      if (r.unit.trim()) unitsSet.add(r.unit.trim());
      if (r.position.trim()) {
        positionsSet.add(r.position.trim());
        positionCounts[r.position.trim()] = (positionCounts[r.position.trim()] || 0) + 1;
      }
      if (r.created_at.startsWith(todayPrefix)) {
        todayCount += 1;
      }
    }

    return {
      registrations: filtered,
      stats: {
        total: pool.length,
        filteredCount: filtered.length,
        uniqueUnits: unitsSet.size,
        todayCount,
        positionCounts,
      },
      filterOptions: {
        units: Array.from(unitsSet).sort((a, b) => a.localeCompare(b)),
        positions: Array.from(positionsSet).sort((a, b) => a.localeCompare(b)),
      },
      hasSampleRows: this.sampleRows.length > 0,
    };
  }

  async updateRegistration(
    id: string,
    patch: Partial<Pick<RegistrationItem, 'name' | 'unit' | 'phone' | 'position' | 'custom_answers'>>
  ): Promise<RegistrationItem> {
    const now = new Date().toISOString();
    const applyPatch = (item: RegistrationItem): RegistrationItem => ({
      ...item,
      name: patch.name !== undefined ? patch.name.trim() : item.name,
      unit: patch.unit !== undefined ? patch.unit.trim() : item.unit,
      phone: patch.phone !== undefined ? patch.phone.trim() : item.phone,
      position: patch.position !== undefined ? patch.position.trim() : item.position,
      custom_answers: patch.custom_answers ?? item.custom_answers,
      updated_at: now,
    });

    const sessionIdx = this.sessionRows.findIndex((r) => r.id === id);
    if (sessionIdx !== -1) {
      const updated = applyPatch(this.sessionRows[sessionIdx]);
      if (!updated.name) throw new Error('Full Name cannot be empty.');
      this.sessionRows[sessionIdx] = updated;
      saveStoredSessionSubmissions(this.sessionRows);
      return updated;
    }

    const sampleIdx = this.sampleRows.findIndex((r) => r.id === id);
    if (sampleIdx !== -1) {
      const updated = applyPatch(this.sampleRows[sampleIdx]);
      if (!updated.name) throw new Error('Full Name cannot be empty.');
      this.sampleRows[sampleIdx] = updated;
      return updated;
    }

    throw new Error('Registration record not found.');
  }

  async deleteRegistration(id: string): Promise<void> {
    const beforeSession = this.sessionRows.length;
    this.sessionRows = this.sessionRows.filter((r) => r.id !== id);
    if (this.sessionRows.length !== beforeSession) {
      saveStoredSessionSubmissions(this.sessionRows);
      return;
    }
    this.sampleRows = this.sampleRows.filter((r) => r.id !== id);
  }

  async replaceRegistrationPoster(
    id: string,
    _posterBlob: Blob,
    posterDataUrl?: string
  ): Promise<RegistrationItem> {
    const now = new Date().toISOString();
    const updateUrl = (list: RegistrationItem[]): RegistrationItem | null => {
      const idx = list.findIndex((r) => r.id === id);
      if (idx === -1) return null;
      const next: RegistrationItem = {
        ...list[idx],
        poster_preview_url: posterDataUrl ?? list[idx].poster_preview_url,
        updated_at: now,
      };
      list[idx] = next;
      return next;
    };

    const sUpdated = updateUrl(this.sessionRows);
    if (sUpdated) {
      saveStoredSessionSubmissions(this.sessionRows);
      return sUpdated;
    }
    const sampleUpdated = updateUrl(this.sampleRows);
    if (sampleUpdated) return sampleUpdated;
    throw new Error('Registration record not found.');
  }

  async listQuestions(): Promise<QuestionRecord[]> {
    return [...this.questions]
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((q) => ({ ...q, options: [...q.options] }));
  }

  async createQuestion(input: QuestionUpsertInput): Promise<QuestionRecord> {
    const label = input.label.trim();
    if (!label) throw new Error('Question label is required.');
    if ((input.type === 'select' || input.type === 'radio') && input.options.length === 0) {
      throw new Error('Dropdown and radio questions require at least one option.');
    }

    const existingKeys = new Set(this.questions.map((q) => q.field_key));
    const maxSort = this.questions.reduce((m, q) => Math.max(m, q.sort_order), 0);
    const now = new Date().toISOString();
    const created: QuestionRecord = {
      id: `q_${crypto.randomUUID().slice(0, 12)}`,
      field_key: makeFieldKey(label, existingKeys),
      label,
      type: input.type,
      placeholder: input.placeholder.trim(),
      help_text: input.help_text.trim(),
      options: input.options.map((o) => o.trim()).filter(Boolean),
      allow_other: input.allow_other,
      required: input.required,
      active: input.active,
      is_core: false,
      sort_order: maxSort + 1,
      created_at: now,
      updated_at: now,
    };
    this.questions = [...this.questions, created];
    return created;
  }

  async updateQuestion(id: string, patch: Partial<QuestionUpsertInput>): Promise<QuestionRecord> {
    const idx = this.questions.findIndex((q) => q.id === id);
    if (idx === -1) throw new Error('Question not found.');
    const existing = this.questions[idx];

    const label = patch.label !== undefined ? patch.label.trim() : existing.label;
    if (!label) throw new Error('Question label cannot be empty.');
    const nextType = patch.type ?? existing.type;
    const nextOptions = patch.options ? patch.options.map((o) => o.trim()).filter(Boolean) : existing.options;
    if ((nextType === 'select' || nextType === 'radio') && nextOptions.length === 0) {
      throw new Error('Dropdown and radio questions require at least one option.');
    }

    const lockCore = existing.field_key === 'name' || existing.field_key === 'photo';
    const updated: QuestionRecord = {
      ...existing,
      label,
      type: existing.field_key === 'photo' ? 'photo' : nextType,
      placeholder: patch.placeholder !== undefined ? patch.placeholder.trim() : existing.placeholder,
      help_text: patch.help_text !== undefined ? patch.help_text.trim() : existing.help_text,
      options: nextOptions,
      allow_other: patch.allow_other !== undefined ? patch.allow_other : existing.allow_other,
      required: lockCore ? true : patch.required ?? existing.required,
      active: lockCore ? true : patch.active ?? existing.active,
      updated_at: new Date().toISOString(),
    };
    this.questions[idx] = updated;
    return updated;
  }

  async reorderQuestions(orderedIds: string[]): Promise<QuestionRecord[]> {
    const orderMap = new Map<string, number>();
    orderedIds.forEach((id, i) => orderMap.set(id, i + 1));
    const now = new Date().toISOString();
    this.questions = this.questions.map((q) => ({
      ...q,
      sort_order: orderMap.get(q.id) ?? q.sort_order,
      updated_at: now,
    }));
    return this.listQuestions();
  }

  async deleteQuestion(id: string): Promise<void> {
    const existing = this.questions.find((q) => q.id === id);
    if (!existing) throw new Error('Question not found.');
    if (existing.is_core) {
      throw new Error('Core campaign questions cannot be deleted.');
    }
    this.questions = this.questions.filter((q) => q.id !== id);
  }

  async getBranding(): Promise<{ campaignInfo: CampaignInfo; posterConfig: PosterConfig }> {
    return {
      campaignInfo: { ...this.campaignInfo },
      posterConfig: structuredClone(this.posterConfig),
    };
  }

  async updateCampaignInfo(patch: Partial<CampaignInfo>): Promise<CampaignInfo> {
    this.campaignInfo = {
      ...this.campaignInfo,
      ...patch,
      campaignName: patch.campaignName?.trim() || this.campaignInfo.campaignName,
      committeeName: patch.committeeName?.trim() || this.campaignInfo.committeeName,
    };
    return { ...this.campaignInfo };
  }

  async uploadHeaderImage(file: File): Promise<CampaignInfo> {
    const previewUrl = await fileToSafePreviewUrl(file);
    this.campaignInfo = {
      ...this.campaignInfo,
      headerImageUrl: previewUrl,
      headerImagePath: `preview/${file.name}`,
    };
    return { ...this.campaignInfo };
  }

  async resetHeaderImage(): Promise<CampaignInfo> {
    this.campaignInfo = {
      ...this.campaignInfo,
      headerImageUrl: DEFAULT_CAMPAIGN_INFO.headerImageUrl,
      headerImagePath: null,
    };
    return { ...this.campaignInfo };
  }

  async uploadPosterTemplate(file: File, dims: { width: number; height: number }): Promise<PosterConfig> {
    const previewUrl = await fileToSafePreviewUrl(file);
    this.posterConfig = {
      ...this.posterConfig,
      templateImageUrl: previewUrl,
      templateImagePath: `preview/${file.name}`,
      canvasWidth: dims.width >= 200 ? Math.round(dims.width) : this.posterConfig.canvasWidth,
      canvasHeight: dims.height >= 200 ? Math.round(dims.height) : this.posterConfig.canvasHeight,
    };
    return structuredClone(this.posterConfig);
  }

  async resetPosterConfig(): Promise<PosterConfig> {
    this.posterConfig = structuredClone(DEFAULT_POSTER_CONFIG);
    return structuredClone(this.posterConfig);
  }

  async updatePosterConfig(patch: Partial<PosterConfig>): Promise<PosterConfig> {
    this.posterConfig = {
      ...this.posterConfig,
      ...patch,
      photo: { ...this.posterConfig.photo, ...(patch.photo ?? {}) },
      nameText: { ...this.posterConfig.nameText, ...(patch.nameText ?? {}) },
      roleText: { ...this.posterConfig.roleText, ...(patch.roleText ?? {}) },
    };
    return structuredClone(this.posterConfig);
  }
}
