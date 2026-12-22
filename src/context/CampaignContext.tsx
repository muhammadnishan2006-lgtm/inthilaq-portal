import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { getCampaignService } from '../services';
import type { PublicConfigResponse } from '../types/campaign';

interface CampaignContextValue {
  publicConfig: PublicConfigResponse | null;
  loading: boolean;
  error: string | null;
  refreshPublicConfig: () => Promise<void>;
}

const CampaignContext = createContext<CampaignContextValue | undefined>(undefined);

export function CampaignProvider({ children }: { children: React.ReactNode }) {
  const [publicConfig, setPublicConfig] = useState<PublicConfigResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refreshPublicConfig = useCallback(async () => {
    try {
      setError(null);
      const data = await getCampaignService().getPublicConfig();
      setPublicConfig(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load campaign configuration.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshPublicConfig();
  }, [refreshPublicConfig]);

  return (
    <CampaignContext.Provider value={{ publicConfig, loading, error, refreshPublicConfig }}>
      {children}
    </CampaignContext.Provider>
  );
}

export function useCampaignConfig(): CampaignContextValue {
  const ctx = useContext(CampaignContext);
  if (!ctx) {
    throw new Error('useCampaignConfig must be used inside CampaignProvider.');
  }
  return ctx;
}
