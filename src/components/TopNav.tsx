import React, { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { AppSectionView } from '../types';

interface TopNavProps {
  activeView: AppSectionView;
  isAuthenticated: boolean;
  onNavigateAnchor: (sectionId: string) => void;
  onSelectView: (view: AppSectionView) => void;
}

export const TopNav: React.FC<TopNavProps> = ({
  activeView,
  isAuthenticated,
  onNavigateAnchor,
  onSelectView,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleAnchor = (sectionId: string) => {
    setMobileOpen(false);
    onNavigateAnchor(sectionId);
  };

  const handleView = (view: AppSectionView) => {
    setMobileOpen(false);
    onSelectView(view);
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-slate-200 print:hidden">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <a
          href="#beranda"
          onClick={(e) => {
            e.preventDefault();
            handleAnchor('beranda');
          }}
          className="font-display text-lg font-bold tracking-tight text-slate-900 hover:text-blue-800 transition-colors whitespace-nowrap shrink-0"
        >
          ASTINet Telkom
        </a>

        {/* Zone 2: 4 concise single-line text links */}
        <nav
          aria-label="Navigasi utama"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
        >
          <button
            type="button"
            onClick={() => handleAnchor('katalog')}
            className={`cursor-pointer transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 ${
              activeView === 'portal'
                ? 'border-transparent hover:text-slate-900 hover:border-slate-300'
                : 'border-transparent hover:text-slate-900'
            }`}
          >
            Katalog
          </button>
          <button
            type="button"
            onClick={() => handleAnchor('kalkulator')}
            className="cursor-pointer transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 border-transparent hover:text-slate-900 hover:border-slate-300"
          >
            Kalkulator
          </button>
          <button
            type="button"
            onClick={() => handleView('research')}
            className={`cursor-pointer transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 ${
              activeView === 'research'
                ? 'text-blue-800 border-blue-800'
                : 'border-transparent hover:text-slate-900 hover:border-slate-300'
            }`}
          >
            Riset Pasar
          </button>
          <button
            type="button"
            onClick={() => handleAnchor('ajukan-layanan')}
            className="cursor-pointer transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 border-transparent hover:text-slate-900 hover:border-slate-300"
          >
            Ajukan Layanan
          </button>
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => handleView('admin')}
            className={`hidden md:inline-flex items-center px-4 py-2 text-sm font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeView === 'admin'
                ? 'bg-slate-900 text-white hover:bg-slate-800'
                : 'bg-blue-800 text-white hover:bg-blue-900'
            }`}
          >
            {isAuthenticated ? 'Panel Admin' : 'Login Admin'}
          </button>

          <button
            type="button"
            aria-label={mobileOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation panel */}
      {mobileOpen && (
        <div className="md:hidden bg-white border-b border-slate-200 px-4 py-4 space-y-1">
          <button
            type="button"
            onClick={() => handleAnchor('katalog')}
            className="w-full text-left px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 rounded-lg"
          >
            Katalog
          </button>
          <button
            type="button"
            onClick={() => handleAnchor('kalkulator')}
            className="w-full text-left px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 rounded-lg"
          >
            Kalkulator
          </button>
          <button
            type="button"
            onClick={() => handleView('research')}
            className={`w-full text-left px-3 py-2.5 text-sm font-medium rounded-lg ${
              activeView === 'research'
                ? 'text-blue-800 bg-blue-50'
                : 'text-slate-700 hover:bg-slate-50'
            }`}
          >
            Riset Pasar
          </button>
          <button
            type="button"
            onClick={() => handleAnchor('ajukan-layanan')}
            className="w-full text-left px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 rounded-lg"
          >
            Ajukan Layanan
          </button>
          <div className="pt-2">
            <button
              type="button"
              onClick={() => handleView('admin')}
              className="w-full px-4 py-2.5 text-sm font-medium text-white bg-blue-800 hover:bg-blue-900 rounded-lg transition-colors"
            >
              {isAuthenticated ? 'Panel Admin' : 'Login Admin'}
            </button>
          </div>
        </div>
      )}
    </header>
  );
};
