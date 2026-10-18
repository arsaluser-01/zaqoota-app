import React from 'react';
import { MenuErrorType } from '../types/menu';
import { Utensils, QrCode, WifiOff, AlertTriangle, RefreshCw } from 'lucide-react';

interface MenuNotFoundProps {
  code: string;
  errorType?: MenuErrorType | null;
  onRetry?: () => void;
  onTryDemo?: () => void;
}

export const MenuNotFound: React.FC<MenuNotFoundProps> = ({
  code,
  errorType = 'not_found',
  onRetry,
  onTryDemo,
}) => {
  // 1. Missing Configuration
  if (errorType === 'missing_config') {
    return (
      <div className="min-h-screen bg-[#F6F7F5] flex flex-col items-center justify-center p-6 text-center">
        <div className="w-16 h-16 rounded-2xl bg-[#FFFFFF] border border-[#E3E6E3] flex items-center justify-center mb-4 text-[#6B7678] shadow-xs">
          <Utensils className="w-8 h-8" />
        </div>

        <h1 className="text-2xl font-extrabold text-[#1C2526] font-heading mb-2">
          Service temporarily unavailable
        </h1>

        <p className="text-sm text-[#6B7678] max-w-xs mb-6">
          The online menu system is currently being set up. Please ask your server for a physical menu.
        </p>

        {onTryDemo && (
          <button
            onClick={onTryDemo}
            className="min-h-[48px] px-6 bg-[#1C2526] hover:bg-[#1C2526]/90 text-[#FFFFFF] font-bold text-sm rounded-full flex items-center gap-2 cursor-pointer transition-colors shadow-xs"
          >
            <QrCode className="w-4 h-4 text-[#C8372D]" />
            <span>Open Demo Menu</span>
          </button>
        )}
      </div>
    );
  }

  // 2. Network Error
  if (errorType === 'network_error') {
    return (
      <div className="min-h-screen bg-[#F6F7F5] flex flex-col items-center justify-center p-6 text-center">
        <div className="w-16 h-16 rounded-2xl bg-[#FFFFFF] border border-[#E3E6E3] flex items-center justify-center mb-4 text-[#C8372D] shadow-xs">
          <WifiOff className="w-8 h-8" />
        </div>

        <h1 className="text-2xl font-extrabold text-[#1C2526] font-heading mb-2">
          Connection error
        </h1>

        <p className="text-sm text-[#6B7678] max-w-xs mb-6">
          Unable to connect to the menu service. Please check your internet connection and try again.
        </p>

        <div className="flex flex-col sm:flex-row items-center gap-3">
          {onRetry && (
            <button
              onClick={onRetry}
              className="min-h-[48px] px-6 bg-[#C8372D] hover:bg-[#B22E25] text-[#FFFFFF] font-bold text-sm rounded-full flex items-center gap-2 cursor-pointer transition-colors shadow-xs"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Try again</span>
            </button>
          )}
          {onTryDemo && (
            <button
              onClick={onTryDemo}
              className="min-h-[48px] px-6 bg-[#FFFFFF] border border-[#E3E6E3] hover:bg-[#F6F7F5] text-[#1C2526] font-bold text-sm rounded-full flex items-center gap-2 cursor-pointer transition-colors shadow-xs"
            >
              <QrCode className="w-4 h-4 text-[#C8372D]" />
              <span>Open Demo Menu</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  // 3. Server / RPC Error
  if (errorType === 'server_error') {
    return (
      <div className="min-h-screen bg-[#F6F7F5] flex flex-col items-center justify-center p-6 text-center">
        <div className="w-16 h-16 rounded-2xl bg-[#FFFFFF] border border-[#E3E6E3] flex items-center justify-center mb-4 text-[#C8372D] shadow-xs">
          <AlertTriangle className="w-8 h-8" />
        </div>

        <h1 className="text-2xl font-extrabold text-[#1C2526] font-heading mb-2">
          Unable to load menu
        </h1>

        <p className="text-sm text-[#6B7678] max-w-xs mb-6">
          An error occurred while loading this menu. Please try again or ask your server for assistance.
        </p>

        <div className="flex flex-col sm:flex-row items-center gap-3">
          {onRetry && (
            <button
              onClick={onRetry}
              className="min-h-[48px] px-6 bg-[#1C2526] hover:bg-[#1C2526]/90 text-[#FFFFFF] font-bold text-sm rounded-full flex items-center gap-2 cursor-pointer transition-colors shadow-xs"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Try again</span>
            </button>
          )}
          {onTryDemo && (
            <button
              onClick={onTryDemo}
              className="min-h-[48px] px-6 bg-[#FFFFFF] border border-[#E3E6E3] hover:bg-[#F6F7F5] text-[#1C2526] font-bold text-sm rounded-full flex items-center gap-2 cursor-pointer transition-colors shadow-xs"
            >
              <QrCode className="w-4 h-4 text-[#C8372D]" />
              <span>Open Demo Menu</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  // 4. Default: Not Found ("Menu not found.")
  return (
    <div className="min-h-screen bg-[#F6F7F5] flex flex-col items-center justify-center p-6 text-center">
      <div className="w-16 h-16 rounded-2xl bg-[#FFFFFF] border border-[#E3E6E3] flex items-center justify-center mb-4 text-[#C8372D] shadow-xs">
        <Utensils className="w-8 h-8" />
      </div>

      <h1 className="text-2xl font-extrabold text-[#1C2526] font-heading mb-2">
        Menu not found.
      </h1>

      <p className="text-sm text-[#6B7678] max-w-xs mb-6">
        No active menu matches the code &ldquo;<span className="font-semibold text-[#1C2526]">{code}</span>&rdquo;. Please check the table QR code or ask your server for assistance.
      </p>

      {onTryDemo && (
        <button
          onClick={onTryDemo}
          className="min-h-[48px] px-6 bg-[#1C2526] hover:bg-[#1C2526]/90 text-[#FFFFFF] font-bold text-sm rounded-full flex items-center gap-2 cursor-pointer transition-colors shadow-xs"
        >
          <QrCode className="w-4 h-4 text-[#C8372D]" />
          <span>Open Demo Menu</span>
        </button>
      )}
    </div>
  );
};
