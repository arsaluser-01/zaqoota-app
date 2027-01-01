import { useMenuCopy } from '../lib/menuCopy';
import React from 'react';
import { useTheme } from '../lib/theme';
import { Sun, Moon } from 'lucide-react';

interface ThemeToggleProps {
  className?: string;
}

export const ThemeToggle: React.FC<ThemeToggleProps> = ({ className = '' }) => {
  const tr = useMenuCopy();
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      className={`min-h-11 min-w-11 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#735524] dark:focus-visible:outline-[#EBCB81] p-2 rounded-full border transition-all duration-200 flex items-center justify-center cursor-pointer select-none active:scale-95 motion-reduce:transition-none motion-reduce:active:scale-100 ${
        isDark
          ? 'bg-night-card border-brass/40 text-brass-light hover:border-brass hover:bg-night-subtle'
          : 'bg-paper-base border-paper-border text-olive-deep hover:border-brass hover:bg-paper-card'
      } ${className}`}
      aria-label={tr(isDark ? 'Switch to light theme' : 'Switch to dark theme')}
      title={tr(isDark ? 'Switch to light theme' : 'Switch to dark theme')}
    >
      {isDark ? (
        <Sun className="w-4 h-4 text-brass transition-transform rotate-0" />
      ) : (
        <Moon className="w-4 h-4 text-olive-deep transition-transform -rotate-12" />
      )}
    </button>
  );
};
