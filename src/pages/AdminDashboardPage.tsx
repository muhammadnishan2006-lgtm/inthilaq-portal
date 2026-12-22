import { useCallback, useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { AccountSettingsTab } from '../components/admin/AccountSettingsTab';
import { AdminSidebar, type AdminTabId } from '../components/admin/AdminSidebar';
import { BrandingPosterTab } from '../components/admin/BrandingPosterTab';
import { QuestionsTab } from '../components/admin/QuestionsTab';
import { RegistrationsTab } from '../components/admin/RegistrationsTab';
import { useCampaignConfig } from '../context/CampaignContext';
import { getCampaignService } from '../services';
import type { AdminSession, CampaignInfo, PosterConfig, QuestionRecord } from '../types/campaign';
import { AdminLoginPage } from './AdminLoginPage';

export function AdminDashboardPage() {
  const service = getCampaignService();
  const { refreshPublicConfig } = useCampaignConfig();

  const [authChecked, setAuthChecked] = useState(false);
  const [session, setSession] = useState<AdminSession | null>(null);
  const [activeTab, setActiveTab] = useState<AdminTabId>('registrations');

  const [questions, setQuestions] = useState<QuestionRecord[]>([]);
  const [campaignInfo, setCampaignInfo] = useState<CampaignInfo | null>(null);
  const [posterConfig, setPosterConfig] = useState<PosterConfig | null>(null);

  const loadAdminMetadata = useCallback(async () => {
    const [qList, branding] = await Promise.all([service.listQuestions(), service.getBranding()]);
    setQuestions(qList);
    setCampaignInfo(branding.campaignInfo);
    setPosterConfig(branding.posterConfig);
    await refreshPublicConfig();
  }, [service, refreshPublicConfig]);

  useEffect(() => {
    service
      .getAdminSession()
      .then(async (activeSession) => {
        if (activeSession) {
          setSession(activeSession);
          await loadAdminMetadata();
        }
        setAuthChecked(true);
      })
      .catch(() => setAuthChecked(true));
  }, [service, loadAdminMetadata]);

  const handleLoginSuccess = async (nextSession: AdminSession) => {
    setSession(nextSession);
    await loadAdminMetadata();
  };

  const handleLogout = async () => {
    await service.signOutAdmin();
    setSession(null);
  };

  if (!authChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F5F9F6]">
        <Loader2 className="h-8 w-8 animate-spin text-[#053B2C]" />
      </div>
    );
  }

  if (!session) {
    return <AdminLoginPage onSuccess={handleLoginSuccess} />;
  }

  return (
    <div className="min-h-screen bg-[#F5F9F6] flex flex-col lg:flex-row">
      <AdminSidebar
        session={session}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onLogout={handleLogout}
      />

      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <div className="hidden lg:flex items-center justify-between border-b border-emerald-950/10 bg-white px-8 py-4">
          <div>
            <h1 className="font-display text-xl font-extrabold text-[#053B2C]">
              {activeTab === 'registrations' && 'Registrations & Exports'}
              {activeTab === 'questions' && 'Form Questions Builder'}
              {activeTab === 'branding' && 'Branding & Poster Studio'}
              {activeTab === 'security' && 'Account & Supabase Readiness'}
            </h1>
            <p className="text-xs text-[#476256]">
              MSF Omassery Panchayath • Inthilaq Campaign Management
            </p>
          </div>
          <span className="rounded-full bg-lime-100 px-3 py-1 text-xs font-extrabold text-[#053B2C] border border-lime-300">
            {session.backendMode === 'supabase' ? 'Supabase Connected' : 'Visual Preview Mode'}
          </span>
        </div>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {activeTab === 'registrations' && posterConfig && (
            <RegistrationsTab questions={questions} posterConfig={posterConfig} />
          )}
          {activeTab === 'questions' && (
            <QuestionsTab questions={questions} onRefresh={loadAdminMetadata} />
          )}
          {activeTab === 'branding' && campaignInfo && posterConfig && (
            <BrandingPosterTab
              campaignInfo={campaignInfo}
              posterConfig={posterConfig}
              onRefresh={loadAdminMetadata}
            />
          )}
          {activeTab === 'security' && (
            <AccountSettingsTab
              session={session}
              onSessionUpdated={(updated) => setSession(updated)}
            />
          )}
        </main>
      </div>
    </div>
  );
}
