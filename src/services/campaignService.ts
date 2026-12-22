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

export interface CampaignService {
  readonly backendMode: 'supabase' | 'sample_preview';

  // Public portal
  getPublicConfig(): Promise<PublicConfigResponse>;
  submitRegistration(input: SubmitRegistrationInput): Promise<RegistrationItem>;

  // Admin authentication
  getAdminSession(): Promise<AdminSession | null>;
  signInAdmin(email: string, password: string): Promise<AdminSession>;
  signOutAdmin(): Promise<void>;
  updateAdminCredentials(input: {
    currentPassword: string;
    newEmail?: string;
    newPassword?: string;
  }): Promise<AdminSession>;

  // Admin registrations
  listRegistrations(filter?: AdminRegistrationsFilter): Promise<AdminRegistrationsResponse>;
  updateRegistration(
    id: string,
    patch: Partial<Pick<RegistrationItem, 'name' | 'unit' | 'phone' | 'position' | 'custom_answers'>>
  ): Promise<RegistrationItem>;
  deleteRegistration(id: string): Promise<void>;
  replaceRegistrationPoster(id: string, posterBlob: Blob, posterDataUrl?: string): Promise<RegistrationItem>;

  // Admin dynamic questions
  listQuestions(): Promise<QuestionRecord[]>;
  createQuestion(input: QuestionUpsertInput): Promise<QuestionRecord>;
  updateQuestion(id: string, patch: Partial<QuestionUpsertInput>): Promise<QuestionRecord>;
  reorderQuestions(orderedIds: string[]): Promise<QuestionRecord[]>;
  deleteQuestion(id: string): Promise<void>;

  // Admin branding & poster config
  getBranding(): Promise<{ campaignInfo: CampaignInfo; posterConfig: PosterConfig }>;
  updateCampaignInfo(patch: Partial<CampaignInfo>): Promise<CampaignInfo>;
  uploadHeaderImage(file: File): Promise<CampaignInfo>;
  resetHeaderImage(): Promise<CampaignInfo>;
  uploadPosterTemplate(file: File, dims: { width: number; height: number }): Promise<PosterConfig>;
  resetPosterConfig(): Promise<PosterConfig>;
  updatePosterConfig(patch: Partial<PosterConfig>): Promise<PosterConfig>;
}
