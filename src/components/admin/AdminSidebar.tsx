import { Link } from 'react-router-dom';
import {
  ExternalLink,
  Image as ImageIcon,
  KeyRound,
  ListChecks,
  LogOut,
  Users,
} from 'lucide-react';
import { InthilaqLogo } from '../brand/InthilaqLogo';
import type { AdminSession } from '../../types/campaign';

export type AdminTabId = 'registrations' | 'questions' | 'branding' | 'security';

const TABS: Array<{ id: AdminTabId; label: string; shortLabel: string; icon: typeof Users }> = [
  { id: 'registrations', label: 'Registrations & Exports', shortLabel: 'Registrations', icon: Users },
  { id: 'questions', label: 'Form Questions', shortLabel: 'Questions', icon: ListChecks },
  { id: 'branding', label: 'Branding & Poster Studio', shortLabel: 'Poster Studio', icon: ImageIcon },
  { id: 'security', label: 'Account & Supabase', shortLabel: 'Settings', icon: KeyRound },
];

interface AdminSidebarProps {
  session: AdminSession;
  activeTab: AdminTabId;
  onSelectTab: (tab: AdminTabId) => void;
  onLogout: () => void;
}

export function AdminSidebar({ session, activeTab, onSelectTab, onLogout }: AdminSidebarProps) {
  return (
    <>
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-[#053B2C] text-white border-r border-white/10">
        <div className="p-5 border-b border-white/10">
          <InthilaqLogo variant="dark" />
          <div className="mt-4 rounded-xl bg-[#03261C] px-3 py-2.5 border border-white/10">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#A3E635]">
              {session.backendMode === 'supabase' ? 'Supabase Auth' : 'Visual Preview Admin'}
            </div>
            <div className="text-xs font-semibold text-white truncate mt-0.5">{session.email}</div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1.5" aria-label="Admin navigation">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectTab(tab.id)}
                className={`w-full flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-bold transition cursor-pointer ${
                  active
                    ? 'bg-[#A3E635] text-[#053B2C] shadow-xs'
                    : 'text-emerald-100/85 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10 space-y-2">
          <Link
            to="/"
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/5 px-3 py-2.5 text-xs font-bold text-white hover:bg-white/10"
          >
            <ExternalLink className="h-3.5 w-3.5 text-[#A3E635]" />
            View Public Portal
          </Link>
          <button
            type="button"
            onClick={onLogout}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-red-500/15 border border-red-400/30 px-3 py-2.5 text-xs font-bold text-red-200 hover:bg-red-500/25 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile / Tablet Top Header & Scrollable Tab Strip */}
      <header className="lg:hidden sticky top-0 z-30 bg-[#053B2C] text-white border-b border-white/10">
        <div className="flex items-center justify-between px-4 py-3">
          <InthilaqLogo compact variant="dark" />
          <div className="flex items-center gap-2">
            <Link
              to="/"
              className="inline-flex items-center gap-1 rounded-xl border border-white/20 bg-white/10 px-2.5 py-1.5 text-xs font-bold text-white"
            >
              <ExternalLink className="h-3.5 w-3.5 text-[#A3E635]" />
              Site
            </Link>
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1 rounded-xl bg-red-500/20 border border-red-400/30 px-2.5 py-1.5 text-xs font-bold text-red-100 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              Exit
            </button>
          </div>
        </div>

        <nav className="no-scrollbar flex gap-1.5 overflow-x-auto px-4 pb-3" aria-label="Mobile admin tabs">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectTab(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                  active
                    ? 'bg-[#A3E635] text-[#053B2C]'
                    : 'bg-white/10 text-emerald-100 hover:bg-white/15'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.shortLabel}
              </button>
            );
          })}
        </nav>
      </header>
    </>
  );
}
