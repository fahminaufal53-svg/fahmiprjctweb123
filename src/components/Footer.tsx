import React from 'react';
import { AppSectionView } from '../types';

interface FooterProps {
  onNavigateAnchor: (sectionId: string) => void;
  onSelectView: (view: AppSectionView) => void;
}

export const Footer: React.FC<FooterProps> = ({ onNavigateAnchor, onSelectView }) => {
  return (
    <footer className="bg-white border-t border-slate-200 print:hidden">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div>
          <div className="font-display text-base font-bold text-slate-900">ASTINet Telkom</div>
          <p className="text-xs text-slate-500 mt-1">
            Access Service To Internet · PT Telkom Indonesia · Portal Katalog &amp; Kalkulator Estimasi Paket
          </p>
        </div>
        <nav aria-label="Navigasi footer" className="flex flex-wrap items-center gap-6 text-xs font-medium text-slate-600">
          <button
            type="button"
            onClick={() => onNavigateAnchor('katalog')}
            className="hover:text-blue-800 cursor-pointer whitespace-nowrap"
          >
            Katalog
          </button>
          <button
            type="button"
            onClick={() => onNavigateAnchor('kalkulator')}
            className="hover:text-blue-800 cursor-pointer whitespace-nowrap"
          >
            Kalkulator
          </button>
          <button
            type="button"
            onClick={() => onSelectView('research')}
            className="hover:text-blue-800 cursor-pointer whitespace-nowrap"
          >
            Riset Pasar
          </button>
          <button
            type="button"
            onClick={() => onNavigateAnchor('ajukan-layanan')}
            className="hover:text-blue-800 cursor-pointer whitespace-nowrap"
          >
            Ajukan Layanan
          </button>
          <button
            type="button"
            onClick={() => onSelectView('admin')}
            className="hover:text-blue-800 cursor-pointer whitespace-nowrap"
          >
            Login Admin
          </button>
        </nav>
      </div>
    </footer>
  );
};
