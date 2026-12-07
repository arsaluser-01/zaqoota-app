import React, { type ReactNode } from 'react';

export default function AdminSupportChecks({ children }: { children: ReactNode }) {
  return (
    <details className="rounded-2xl border border-[#E6E2D8] bg-white dark:border-[#2F3B32] dark:bg-[#1A201B]">
      <summary className="min-h-11 cursor-pointer rounded-2xl p-5 font-bold">
        Restaurant support checks
      </summary>
      <div className="space-y-4 px-5 pb-5">
        <p className="text-sm">Read-only checks for menu and QR setup, orders and staffing, guest features and activity, and AR models.</p>
        {children}
      </div>
    </details>
  );
}
