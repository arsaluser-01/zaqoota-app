import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ThemeProvider } from './lib/theme';
import { AppErrorBoundary } from './components/AppErrorBoundary';
import { installErrorReporting } from './lib/errorReporting';
import './index.css';

installErrorReporting();

createRoot(document.getElementById('root')!).render(
  <ThemeProvider>
    <AppErrorBoundary>
      <App />
    </AppErrorBoundary>
  </ThemeProvider>
);
