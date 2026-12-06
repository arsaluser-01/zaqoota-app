import React from 'react';
import { MenuErrorType } from '../types/menu';
import { Utensils, QrCode, WifiOff, AlertTriangle, RefreshCw } from 'lucide-react';
import { ThemeToggle } from './ThemeToggle';

interface MenuNotFoundProps {
  code: string;
  errorType?: MenuErrorType | null;
  onRetry?: () => void;
  onTryDemo?: () => void;
  onBackToMenu?: () => void;
  onChooseAnother?: () => void;
}

export const MenuNotFound: React.FC<MenuNotFoundProps> = ({
  code,
  errorType = 'not_found',
  onRetry,
  onTryDemo,
  onBackToMenu,
  onChooseAnother,
}) => {
  const missing = !onBackToMenu && (errorType === 'not_found' || !['missing_config', 'network_error', 'server_error'].includes(errorType || ''));
  return (
    <div className="min-h-screen bg-[#FAF8F5] dark:bg-[#131714] text-[#1C2520] dark:text-[#F5F2EB] flex flex-col items-center justify-center p-6 text-center transition-colors relative">
      <div className="absolute top-4 right-4">
        <ThemeToggle />
      </div>

      {errorType === 'missing_config' && (
        <>
          <div className="w-16 h-16 rounded-2xl bg-[#FFFFFF] dark:bg-[#1A201B] border border-[#E6E2D8] dark:border-[#2F3B32] flex items-center justify-center mb-4 text-[#636D64] dark:text-[#9BA69C] shadow-xs">
            <Utensils className="w-8 h-8 text-[#C5A059]" />
          </div>
          <h1 className="text-2xl font-extrabold text-[#1C2520] dark:text-[#F5F2EB] font-heading mb-2">
            Service temporarily unavailable
          </h1>
          <p className="text-sm text-[#636D64] dark:text-[#9BA69C] max-w-xs mb-6">
            The online menu system is currently being set up. Please ask your server for a physical menu.
          </p>
        </>
      )}

      {errorType === 'network_error' && (
        <>
          <div className="w-16 h-16 rounded-2xl bg-[#FFFFFF] dark:bg-[#1A201B] border border-[#E6E2D8] dark:border-[#2F3B32] flex items-center justify-center mb-4 text-[#9E7B35] dark:text-[#C5A059] shadow-xs">
            <WifiOff className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-extrabold text-[#1C2520] dark:text-[#F5F2EB] font-heading mb-2">
            Connection error
          </h1>
          <p className="text-sm text-[#636D64] dark:text-[#9BA69C] max-w-xs mb-6">
            Unable to connect to the menu service. Please check your internet connection and try again.
          </p>
        </>
      )}

      {errorType === 'server_error' && (
        <>
          <div className="w-16 h-16 rounded-2xl bg-[#FFFFFF] dark:bg-[#1A201B] border border-[#E6E2D8] dark:border-[#2F3B32] flex items-center justify-center mb-4 text-[#9E7B35] dark:text-[#C5A059] shadow-xs">
            <AlertTriangle className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-extrabold text-[#1C2520] dark:text-[#F5F2EB] font-heading mb-2">
            Unable to load menu
          </h1>
          <p className="text-sm text-[#636D64] dark:text-[#9BA69C] max-w-xs mb-6">
            An error occurred while loading this menu. Please try again or ask your server for assistance.
          </p>
        </>
      )}

      {onBackToMenu && (
        <>
          <div className="w-16 h-16 rounded-2xl bg-[#FFFFFF] dark:bg-[#1A201B] border border-[#E6E2D8] dark:border-[#2F3B32] flex items-center justify-center mb-4 shadow-xs">
            <Utensils className="w-8 h-8 text-[#C5A059]" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-extrabold font-heading mb-2">Dish unavailable</h1>
          <p className="text-sm text-[#636D64] dark:text-[#9BA69C] max-w-xs mb-6">
            This dish is no longer in the menu. You can still see what’s available at this table.
          </p>
        </>
      )}

      {missing && (
        <>
          <div className="w-16 h-16 rounded-2xl bg-[#FFFFFF] dark:bg-[#1A201B] border border-[#E6E2D8] dark:border-[#2F3B32] flex items-center justify-center mb-4 text-[#9E7B35] dark:text-[#C5A059] shadow-xs">
            <Utensils className="w-8 h-8 text-[#C5A059]" />
          </div>
          <h1 className="text-2xl font-extrabold text-[#1C2520] dark:text-[#F5F2EB] font-heading mb-2">
            Menu not found.
          </h1>
          <p className="text-sm text-[#636D64] dark:text-[#9BA69C] max-w-xs mb-6">
            No active menu matches the code &ldquo;<span className="break-all font-semibold text-[#1C2520] dark:text-[#F5F2EB]">{code}</span>&rdquo;. Scan your table’s QR again, enter a different restaurant code, or ask your server for help.
          </p>
        </>
      )}

      <div className="flex flex-col sm:flex-row items-center gap-3">
        {missing && onChooseAnother && (
          <button
            type="button"
            onClick={onChooseAnother}
            className="min-h-[48px] px-6 bg-[#283618] dark:bg-[#C5A059] text-[#FAF8F5] dark:text-[#131714] font-bold text-sm rounded-xl flex items-center justify-center gap-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            <QrCode className="w-4 h-4" aria-hidden="true" />
            <span>Enter a different code</span>
          </button>
        )}
        {onRetry && (!missing || !onChooseAnother) && (
          <button
            onClick={onRetry}
            className="min-h-[48px] px-6 bg-[#283618] dark:bg-[#C5A059] hover:bg-[#354720] dark:hover:bg-[#B88A3B] text-[#FAF8F5] dark:text-[#131714] font-bold text-sm rounded-xl flex items-center gap-2 cursor-pointer transition-colors shadow-xs"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Try again</span>
          </button>
        )}
        {onBackToMenu && (
          <button type="button" onClick={onBackToMenu}
            className="min-h-[48px] px-6 bg-[#283618] dark:bg-[#C5A059] text-[#FAF8F5] dark:text-[#131714] font-bold text-sm rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">
            Back to menu
          </button>
        )}
        {!onBackToMenu && onTryDemo && !onChooseAnother && (
          <button
            onClick={onTryDemo}
            className="min-h-[48px] px-6 bg-[#FFFFFF] dark:bg-[#1A201B] border border-[#E6E2D8] dark:border-[#2F3B32] hover:bg-[#F3EFEA] dark:hover:bg-[#242D26] text-[#1C2520] dark:text-[#F5F2EB] font-bold text-sm rounded-xl flex items-center gap-2 cursor-pointer transition-colors shadow-xs"
          >
            <QrCode className="w-4 h-4 text-[#C5A059]" />
            <span>Open Demo Menu</span>
          </button>
        )}
      </div>
    </div>
  );
};
