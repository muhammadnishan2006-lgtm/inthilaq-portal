export interface CampaignInfo {
  campaignName: string;
  committeeName: string;
  subtitle: string;
  headerImageUrl: string;
  headerImagePath?: string | null;
  showHeaderTextOverlay: boolean;
}

export interface PosterPhotoSlot {
  xPct: number;
  yPct: number;
  widthPct: number;
  heightPct: number;
  shape: 'circle' | 'rounded' | 'square';
  borderColor: string;
  borderWidth: number;
}

export interface PosterNameSlot {
  enabled: boolean;
  xPct: number;
  yPct: number;
  maxWidthPct: number;
  fontSize: number;
  fontWeight: string;
  color: string;
  align: 'left' | 'center' | 'right';
  uppercase: boolean;
}

export interface PosterRoleSlot {
  enabled: boolean;
  xPct: number;
  yPct: number;
  maxWidthPct: number;
  fontSize: number;
  fontWeight: string;
  color: string;
  align: 'left' | 'center' | 'right';
  showPosition: boolean;
  showUnit: boolean;
  separator: string;
}

export interface PosterConfig {
  templateImageUrl: string;
  templateImagePath?: string | null;
  canvasWidth: number;
  canvasHeight: number;
  photo: PosterPhotoSlot;
  nameText: PosterNameSlot;
  roleText: PosterRoleSlot;
}

export type QuestionType =
  | 'text'
  | 'tel'
  | 'email'
  | 'number'
  | 'textarea'
  | 'select'
  | 'radio'
  | 'photo';

export interface QuestionRecord {
  id: string;
  field_key: string;
  label: string;
  type: QuestionType;
  placeholder: string;
  help_text: string;
  options: string[];
  allow_other: boolean;
  required: boolean;
  active: boolean;
  is_core: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface PublicConfigResponse {
  campaignInfo: CampaignInfo;
  posterConfig: PosterConfig;
  questions: QuestionRecord[];
  backendMode: 'supabase' | 'sample_preview';
}

export type RegistrationOrigin = 'supabase_live' | 'session_preview' | 'sample_dev';

export interface RegistrationItem {
  id: string;
  reg_code: string;
  name: string;
  unit: string;
  phone: string;
  position: string;
  custom_answers: Record<string, string>;
  photo_path?: string | null;
  poster_path?: string | null;
  /** Client preview / signed URLs used only inside admin views or immediate confirmation */
  photo_preview_url?: string;
  poster_preview_url?: string;
  origin: RegistrationOrigin;
  created_at: string;
  updated_at?: string;
}

export interface RegistrationStats {
  total: number;
  filteredCount: number;
  uniqueUnits: number;
  todayCount: number;
  positionCounts: Record<string, number>;
}

export interface AdminRegistrationsFilter {
  search?: string;
  unit?: string;
  position?: string;
  dateFrom?: string;
  dateTo?: string;
  includeSampleDev?: boolean;
}

export interface AdminRegistrationsResponse {
  registrations: RegistrationItem[];
  stats: RegistrationStats;
  filterOptions: {
    units: string[];
    positions: string[];
  };
  hasSampleRows: boolean;
}

export interface AdminSession {
  authenticated: boolean;
  email: string;
  displayName: string;
  role: 'admin' | 'super_admin';
  backendMode: 'supabase' | 'sample_preview';
}

export interface SubmitRegistrationInput {
  answers: Record<string, string>;
  otherAnswers: Record<string, string>;
  photoBlob: Blob;
  posterBlob: Blob;
  posterDataUrl: string;
}

export interface QuestionUpsertInput {
  label: string;
  type: QuestionType;
  placeholder: string;
  help_text: string;
  options: string[];
  allow_other: boolean;
  required: boolean;
  active: boolean;
}
