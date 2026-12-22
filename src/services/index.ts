import { isSupabaseConfigured } from '../lib/supabaseClient';
import type { CampaignService } from './campaignService';
import { MockCampaignService } from './mockCampaignService';
import { SupabaseCampaignService } from './supabaseCampaignService';

const instance: CampaignService = isSupabaseConfigured()
  ? new SupabaseCampaignService()
  : new MockCampaignService();

export function getCampaignService(): CampaignService {
  return instance;
}

export type { CampaignService };
