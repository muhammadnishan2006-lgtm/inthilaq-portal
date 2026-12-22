import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Menu, ShieldCheck, Sparkles, X } from 'lucide-react';
import { InthilaqLogo } from '../brand/InthilaqLogo';

interface NavbarProps {
  backendMode?: 'supabase' | 'sample_preview';
}

export function Navbar({ backendMode }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-emerald-950/10 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
        <Link to="/" className="focus:outline-none" aria-label="Inthilaq Home">
          <InthilaqLogo />
        </Link>

        <nav className="hidden md:flex items-center gap-6 text-sm font-semibold text-[#335243]">
          <a href="/#overview" className="hover:text-[#053B2C] transition">
            Campaign
          </a>
          <a href="/#how-it-works" className="hover:text-[#053B2C] transition">
            How It Works
          </a>
          <a href="/#register" className="hover:text-[#053B2C] transition">
            Register
          </a>
        </nav>

        <div className="hidden md:flex items-center gap-2.5">
          {backendMode === 'sample_preview' && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-lime-100 px-2.5 py-1 text-[11px] font-bold text-[#053B2C] border border-lime-300">
              <Sparkles className="h-3 w-3" />
              Preview Mode
            </span>
          )}
          <a
            href="/#register"
            className="inline-flex items-center justify-center rounded-xl bg-[#A3E635] px-4 py-2 text-xs font-extrabold text-[#053B2C] shadow-2xs transition hover:bg-[#BEF264]"
          >
            Create Poster
          </a>
          <Link
            to="/admin"
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-950/15 bg-white px-3.5 py-2 text-xs font-bold text-[#053B2C] transition hover:border-[#053B2C] hover:bg-emerald-50/50"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-[#15803D]" />
            Admin Panel
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="md:hidden rounded-xl border border-emerald-950/15 p-2 text-[#053B2C] hover:bg-emerald-50"
          aria-label="Toggle navigation menu"
          aria-expanded={mobileOpen}
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-emerald-950/10 bg-white px-4 py-4 space-y-3">
          <div className="flex flex-col gap-2 text-sm font-semibold text-[#053B2C]">
            <a
              href="/#overview"
              onClick={() => setMobileOpen(false)}
              className="rounded-lg px-3 py-2 hover:bg-emerald-50"
            >
              Campaign Overview
            </a>
            <a
              href="/#how-it-works"
              onClick={() => setMobileOpen(false)}
              className="rounded-lg px-3 py-2 hover:bg-emerald-50"
            >
              How It Works
            </a>
            <a
              href="/#register"
              onClick={() => setMobileOpen(false)}
              className="rounded-lg px-3 py-2 hover:bg-emerald-50"
            >
              Register &amp; Generate Poster
            </a>
          </div>
          <div className="pt-2 border-t border-slate-100 flex items-center gap-2">
            <a
              href="/#register"
              onClick={() => setMobileOpen(false)}
              className="flex-1 text-center rounded-xl bg-[#A3E635] px-4 py-2.5 text-xs font-extrabold text-[#053B2C]"
            >
              Create Poster
            </a>
            <Link
              to="/admin"
              onClick={() => setMobileOpen(false)}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-950/15 px-4 py-2.5 text-xs font-bold text-[#053B2C]"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-[#15803D]" />
              Admin
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
