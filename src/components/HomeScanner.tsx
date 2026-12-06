import React, { useState } from 'react';
import { QrCode, ArrowRight, Utensils, Box } from 'lucide-react';
import { ThemeToggle } from './ThemeToggle';
import { resolveMenuEntry } from '../lib/menuEntry';

interface HomeScannerProps {
  onNavigateToCode: (code: string, table?: string) => void;
  onNavigateToOwner?: () => void;
  invalidLink?: boolean;
  invalidTable?: boolean;
}

export const HomeScanner: React.FC<HomeScannerProps> = ({
  onNavigateToCode,
  onNavigateToOwner,
  invalidLink = false,
  invalidTable = false,
}) => {
  const [codeInput, setCodeInput] = useState('');
  const [tableInput, setTableInput] = useState('');

  const [entryError, setEntryError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const entry = resolveMenuEntry(codeInput, tableInput, window.location.origin);
    if ('error' in entry) {
      setEntryError(entry.error);
      return;
    }
    setEntryError('');
    onNavigateToCode(entry.code, entry.table);
  };

  return (
    <div className="min-h-screen bg-[#FAF8F5] dark:bg-[#131714] text-[#1C2520] dark:text-[#F5F2EB] flex flex-col justify-between p-4 max-w-md mx-auto transition-colors relative">
      <div className="absolute top-4 right-4 z-10">
        <ThemeToggle />
      </div>

      <header className="pt-8 text-center">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[#283618] text-[#FAF8F5] border border-[#C5A059]/40 shadow-xs mb-4">
          <Utensils className="w-7 h-7 text-[#C5A059]" />
        </div>
        <h1 className="text-3xl font-extrabold text-[#1C2520] dark:text-[#F5F2EB] font-heading tracking-tight">
          Zaqoota
        </h1>
        <p className="text-sm text-[#636D64] dark:text-[#9BA69C] font-medium mt-1">
          Instant 3D &amp; Augmented Reality Table Menu
        </p>
      </header>

      <main className="my-auto py-6 space-y-4">
        {invalidLink && (
          <div role="alert" id="menu-link-recovery" className="rounded-xl border border-[#987038] bg-[#FFF5DF] p-4 text-sm text-[#4D351B] dark:border-[#C5A059] dark:bg-[#35281B] dark:text-[#FFEDC5]">
            <p className="font-bold">{invalidTable ? 'This link lists more than one table.' : 'This link couldn’t be opened.'}</p>
            <p className="mt-1">{invalidTable ? 'Scan the QR at your own table again, or ask your server for the correct code.' : 'Scan the restaurant’s QR code again, paste its menu link, or enter its restaurant code below.'}</p>
          </div>
        )}
        {/* Quick Demo Preview Action */}
        <div className="bg-[#FFFFFF] dark:bg-[#1A201B] rounded-3xl border border-[#E6E2D8] dark:border-[#2F3B32] p-5 shadow-xs transition-colors">
          <div className="flex items-center gap-2 mb-2">
            <span className="bg-[#283618] dark:bg-[#242D26] text-[#FAF8F5] dark:text-[#EADCB9] border border-[#C5A059]/40 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider flex items-center gap-1">
              <Box className="w-2.5 h-2.5 text-[#C5A059]" />
              Interactive Demo
            </span>
          </div>
          <h2 className="text-lg font-bold text-[#1C2520] dark:text-[#F5F2EB] font-heading mb-1">
            Experience the Table Menu
          </h2>
          <p className="text-xs text-[#636D64] dark:text-[#9BA69C] leading-relaxed mb-4">
            Test realistic 3D dish previews, sticky category navigation, and AR table projection simulated for Table 4.
          </p>

          <button
            type="button"
            onClick={() => onNavigateToCode('demo', '4')}
            className="w-full min-h-[48px] bg-[#283618] hover:bg-[#354720] dark:bg-[#C5A059] dark:hover:bg-[#B88A3B] text-[#FAF8F5] dark:text-[#131714] font-bold text-sm rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-xs active:scale-95"
          >
            <span>Open Demo Menu (Table 4)</span>
            <ArrowRight className="w-4 h-4 text-[#C5A059] dark:text-[#131714]" />
          </button>
        </div>

        {/* Enter Code form */}
        <form
          onSubmit={handleSubmit}
          className="bg-[#FFFFFF] dark:bg-[#1A201B] rounded-3xl border border-[#E6E2D8] dark:border-[#2F3B32] p-5 shadow-xs transition-colors"
        >
          <div className="flex items-center gap-2 mb-2 text-[#1C2520] dark:text-[#F5F2EB]">
            <QrCode className="w-5 h-5 text-[#C5A059]" />
            <h2 className="text-base font-bold font-heading">
              Have a restaurant QR or menu link?
            </h2>
          </div>
          <p className="text-xs text-[#636D64] dark:text-[#9BA69C] mb-3">
            Scan the QR on your table, or paste a menu link from this site. You can also enter a restaurant code.
          </p>

          <div className="space-y-3">
            <div>
              <label
                htmlFor="restaurant-code-input"
                className="block text-xs font-semibold text-[#1C2520] dark:text-[#F5F2EB] mb-1"
              >
                Restaurant code or menu link
              </label>
              <input
                id="restaurant-code-input"
                type="text"
                autoCapitalize="none"
                autoComplete="off"
                spellCheck={false}
                aria-describedby={entryError ? 'menu-entry-error' : invalidLink ? 'menu-link-recovery' : undefined}
                placeholder="e.g. bistro-paris, demo"
                value={codeInput}
                onChange={(e) => { setCodeInput(e.target.value); setEntryError(''); }}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E6E2D8] dark:border-[#2F3B32] bg-[#FAF8F5] dark:bg-[#242D26] text-sm text-[#1C2520] dark:text-[#F5F2EB] placeholder:text-[#636D64] dark:placeholder:text-[#9BA69C]/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#735524] dark:focus-visible:outline-[#EBCB81]"
              />
            </div>

            <div>
              <label
                htmlFor="table-id-input"
                className="block text-xs font-semibold text-[#1C2520] dark:text-[#F5F2EB] mb-1"
              >
                Table Number (optional)
              </label>
              <input
                id="table-id-input"
                type="text"
                autoComplete="off"
                spellCheck={false}
                placeholder="e.g. 5"
                value={tableInput}
                onChange={(e) => { setTableInput(e.target.value); setEntryError(''); }}
                aria-describedby={entryError ? 'menu-entry-error' : undefined}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#E6E2D8] dark:border-[#2F3B32] bg-[#FAF8F5] dark:bg-[#242D26] text-sm text-[#1C2520] dark:text-[#F5F2EB] placeholder:text-[#636D64] dark:placeholder:text-[#9BA69C]/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#735524] dark:focus-visible:outline-[#EBCB81]"
              />
            </div>

            {entryError && (
              <p id="menu-entry-error" role="alert" className="text-xs font-medium text-red-800 dark:text-red-300">
                {entryError}
              </p>
            )}

            <button
              type="submit"
              disabled={!codeInput.trim()}
              className="w-full min-h-[44px] bg-[#283618] hover:bg-[#354720] dark:bg-[#C5A059] dark:hover:bg-[#B88A3B] disabled:opacity-50 text-[#FAF8F5] dark:text-[#131714] font-bold text-sm rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-colors active:scale-95"
            >
              <span>View Menu</span>
              <ArrowRight className="w-4 h-4 text-[#C5A059] dark:text-[#131714]" />
            </button>
          </div>
        </form>
      </main>

      <footer className="text-center pb-4 text-xs text-[#636D64] dark:text-[#9BA69C] flex flex-col items-center gap-1.5">
        <span>No login required • Mobile-first WebAR</span>
        {onNavigateToOwner && (
          <button
            type="button"
            onClick={onNavigateToOwner}
            className="text-[11px] font-semibold text-[#283618] dark:text-[#C5A059] hover:underline cursor-pointer"
          >
            Restaurant Owner Portal →
          </button>
        )}
      </footer>
    </div>
  );
};
