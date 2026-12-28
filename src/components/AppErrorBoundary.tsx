import { Component, type ReactNode } from 'react';
import { reportError } from '../lib/errorReporting';
import { DaavaroLogo } from './DaavaroLogo';

/** Last safety net: a crash shows a way forward instead of a blank page. */
export class AppErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: unknown) { reportError(error); }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main role="alert" className="min-h-screen bg-[#FAF8F5] dark:bg-[#131714] text-[#1C2520] dark:text-[#F5F2EB] flex flex-col items-center justify-center p-6 text-center">
        <DaavaroLogo className="h-10" />
        <h1 className="mt-8 text-2xl font-extrabold font-heading">Something went wrong</h1>
        <p className="mt-2 max-w-xs text-sm text-[#636D64] dark:text-[#9BA69C]">Reload the page to continue. If you just sent an order, check it with your server before sending it again.</p>
        <p lang="ur" dir="rtl" className="mt-2 max-w-xs text-sm text-[#636D64] dark:text-[#9BA69C]">جاری رکھنے کے لیے صفحہ دوبارہ لوڈ کریں۔ اگر آپ نے ابھی آرڈر بھیجا ہے تو دوبارہ بھیجنے سے پہلے عملے سے تصدیق کریں۔</p>
        <button type="button" onClick={() => window.location.reload()}
          className="mt-6 min-h-12 rounded-xl bg-[#283618] px-6 text-sm font-bold text-[#FAF8F5] dark:bg-[#C5A059] dark:text-[#131714] focus-visible:outline-2 focus-visible:outline-offset-2">
          Reload <span lang="ur">/ دوبارہ لوڈ کریں</span>
        </button>
      </main>
    );
  }
}
