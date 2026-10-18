import React, { useState } from 'react';
import { QrCode, ArrowRight, Utensils, Box } from 'lucide-react';

interface HomeScannerProps {
  onNavigateToCode: (code: string, table?: string) => void;
  onNavigateToOwner?: () => void;
}

export const HomeScanner: React.FC<HomeScannerProps> = ({
  onNavigateToCode,
  onNavigateToOwner,
}) => {
  const [codeInput, setCodeInput] = useState('');
  const [tableInput, setTableInput] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!codeInput.trim()) return;
    onNavigateToCode(codeInput.trim(), tableInput.trim() || undefined);
  };

  return (
    <div className="min-h-screen bg-[#F6F7F5] flex flex-col justify-between p-4 max-w-md mx-auto">
      <header className="pt-8 text-center">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[#C8372D] text-[#FFFFFF] shadow-[0_4px_14px_rgba(200,55,45,0.3)] mb-4">
          <Utensils className="w-7 h-7" />
        </div>
        <h1 className="text-3xl font-extrabold text-[#1C2526] font-heading tracking-tight">
          Zaqoota
        </h1>
        <p className="text-sm text-[#6B7678] font-medium mt-1">
          Instant 3D & Augmented Reality Table Menu
        </p>
      </header>

      <div className="my-auto py-6 space-y-4">
        {/* Quick Demo Preview Action */}
        <div className="bg-[#FFFFFF] rounded-3xl border border-[#E3E6E3] p-5 shadow-xs">
          <div className="flex items-center gap-2 mb-2">
            <span className="bg-[#1C2526] text-[#FFFFFF] text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider flex items-center gap-1">
              <Box className="w-2.5 h-2.5 text-[#C8372D]" />
              Interactive Demo
            </span>
          </div>
          <h2 className="text-lg font-bold text-[#1C2526] font-heading mb-1">
            Experience the Table Menu
          </h2>
          <p className="text-xs text-[#6B7678] leading-relaxed mb-4">
            Test realistic 3D dish previews, sticky category navigation, and AR table projection simulated for Table 4.
          </p>

          <button
            onClick={() => onNavigateToCode('demo', '4')}
            className="w-full min-h-[48px] bg-[#C8372D] hover:bg-[#B22E25] text-[#FFFFFF] font-bold text-sm rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-xs"
          >
            <span>Open Demo Menu (Table 4)</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {/* Enter Code form */}
        <form
          onSubmit={handleSubmit}
          className="bg-[#FFFFFF] rounded-3xl border border-[#E3E6E3] p-5 shadow-xs"
        >
          <div className="flex items-center gap-2 mb-2 text-[#1C2526]">
            <QrCode className="w-5 h-5 text-[#6B7678]" />
            <h2 className="text-base font-bold font-heading">
              Have a restaurant QR or code?
            </h2>
          </div>
          <p className="text-xs text-[#6B7678] mb-3">
            Normally customers open menus by scanning the QR on their table. You can also enter the code below:
          </p>

          <div className="space-y-3">
            <div>
              <label
                htmlFor="restaurant-code-input"
                className="block text-xs font-semibold text-[#1C2526] mb-1"
              >
                Restaurant Code
              </label>
              <input
                id="restaurant-code-input"
                type="text"
                placeholder="e.g. bistro-paris, demo"
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E3E6E3] bg-[#F6F7F5] text-sm text-[#1C2526] placeholder-[#6B7678] focus:outline-none focus:border-[#1C2526]"
              />
            </div>

            <div>
              <label
                htmlFor="table-id-input"
                className="block text-xs font-semibold text-[#1C2526] mb-1"
              >
                Table Number (optional)
              </label>
              <input
                id="table-id-input"
                type="text"
                placeholder="e.g. 5"
                value={tableInput}
                onChange={(e) => setTableInput(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E3E6E3] bg-[#F6F7F5] text-sm text-[#1C2526] placeholder-[#6B7678] focus:outline-none focus:border-[#1C2526]"
              />
            </div>

            <button
              type="submit"
              disabled={!codeInput.trim()}
              className="w-full min-h-[44px] bg-[#1C2526] disabled:opacity-50 hover:bg-[#1C2526]/90 text-[#FFFFFF] font-bold text-sm rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <span>View Menu</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </form>
      </div>

      <footer className="text-center pb-4 text-xs text-[#6B7678] flex flex-col items-center gap-1.5">
        <span>No login required • Mobile-first WebAR</span>
        {onNavigateToOwner && (
          <button
            onClick={onNavigateToOwner}
            className="text-[11px] font-semibold text-[#1C2526] hover:underline cursor-pointer"
          >
            Restaurant Owner Portal →
          </button>
        )}
      </footer>
    </div>
  );
};
