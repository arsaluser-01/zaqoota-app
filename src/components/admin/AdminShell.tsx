import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  LayoutDashboard,
  Store,
  ShieldCheck,
  Menu,
  X,
  RefreshCw,
  LogOut,
  ChevronRight,
} from 'lucide-react';
import { ThemeToggle } from '../ThemeToggle';
import './admin.css';

export default function AdminShell({
  children,
  allowed,
  selected,
  title,
  view,
  onNavigate,
  onRefresh,
  onLogout,
  signedIn,
}: {
  children: ReactNode;
  allowed: boolean;
  selected: boolean;
  title: string;
  view: string;
  onNavigate: (view: string) => void;
  onRefresh: () => void;
  onLogout: () => void;
  signedIn: boolean;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const sidebar = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const afterClose = useRef<'heading' | 'toggle' | null>(null);
  useEffect(() => {
    if (menuOpen) {
      const current = sidebar.current?.querySelector<HTMLButtonElement>('nav button[aria-current]')
        ?? sidebar.current?.querySelector<HTMLButtonElement>('nav button');
      current?.focus();
    }
    else {
      if (afterClose.current === 'heading') heading.current?.focus();
      if (afterClose.current === 'toggle') toggle.current?.focus();
      afterClose.current = null;
    }
  }, [menuOpen]);
  const dismiss = () => {
    afterClose.current = 'toggle';
    setMenuOpen(false);
  };
  const navigate = (next: string) => {
    if (menuOpen) afterClose.current = 'heading';
    onNavigate(next);
    setMenuOpen(false);
  };
  return (
    <main
      className={'admin-workspace' + (allowed ? ' admin-authorized' : '')}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && menuOpen) { event.preventDefault(); dismiss(); }
      }}
    >
      {allowed && (
        <aside
          className={'admin-sidebar' + (menuOpen ? ' is-open' : '')}
          id="admin-navigation"
          ref={sidebar}
        >
          <div className="admin-wordmark">
            <span className="admin-symbol" aria-hidden="true">F</span>
            <div>
              <strong>FoodLantern</strong>
              <small>OPERATIONS CONSOLE</small>
            </div>
          </div>
          <div className="admin-nav-label">WORKSPACE</div>
          <nav aria-label="Admin sections">
            <button
              aria-current={
                view === 'overview' && !selected ? 'page' : undefined
              }
              onClick={() => navigate('overview')}
            >
              <LayoutDashboard size={19} />
              Overview
            </button>
            <button
              aria-current={
                view === 'restaurants' || selected ? 'page' : undefined
              }
              onClick={() => navigate('restaurants')}
            >
              <Store size={19} />
              Restaurants
            </button>
          </nav>
          <div className="admin-sidebar-note">
            <ShieldCheck size={21} />
            <strong>Restricted workspace</strong>
            <p>
              Operator access with two-step verification. Restaurant-owner
              controls stay separate.
            </p>
          </div>
          <button className="admin-sidebar-signout" onClick={onLogout}>
            <LogOut size={17} />
            Sign out
          </button>
        </aside>
      )}
      <div className="admin-main">
        <header className="admin-topbar">
          <div className="admin-breadcrumb">
            {allowed && (
              <button
                ref={toggle}
                className="admin-menu-button"
                aria-label={menuOpen ? 'Close navigation' : 'Open navigation'}
                aria-expanded={menuOpen}
                aria-controls="admin-navigation"
                onClick={() => menuOpen ? dismiss() : setMenuOpen(true)}
              >
                {menuOpen ? <X size={21} /> : <Menu size={21} />}
              </button>
            )}
            <span>Workspace</span>
            <ChevronRight size={14} />
            {selected ? (
              <>
                <button onClick={() => navigate('restaurants')}>
                  Restaurants
                </button>
                <ChevronRight size={14} />
                <strong className="truncate">Details</strong>
              </>
            ) : (
              <strong>{allowed ? title : 'Secure access'}</strong>
            )}
          </div>
          <div className="admin-toolbar">
            {allowed && (
              <button
                className="admin-refresh"
                onClick={onRefresh}
                aria-label="Refresh data"
              >
                <RefreshCw size={16} />
                <span>Refresh data</span>
              </button>
            )}
            <ThemeToggle />
            {signedIn && !allowed && (
              <button onClick={onLogout}>Sign out</button>
            )}
          </div>
        </header>
        <div className="admin-content">
          {allowed && (
            <div className="admin-page-heading" data-restaurant-detail={selected || undefined}>
              <div>
                <p className="admin-eyebrow">FOODLANTERN ADMIN</p>
                <h1 ref={heading} tabIndex={-1}>{title}</h1>
                <p>
                  {selected
                    ? 'Review catalog, guest tools, operations and billing for this restaurant.'
                    : view === 'overview'
                      ? 'Spot issues, review agreements and open a restaurant workspace.'
                      : 'Search, filter and open a restaurant’s tools in one click.'}
                </p>
              </div>
              <span className="admin-secure">
                <ShieldCheck size={14} />
                MFA verified
              </span>
            </div>
          )}
          {allowed && <nav className="admin-mobile-workspace" aria-label="Quick workspace navigation">
            <button type="button" onClick={()=>navigate('overview')} aria-current={view==='overview'&&!selected?'page':undefined}>
              <LayoutDashboard aria-hidden="true" size={17}/> Overview
            </button>
            <button type="button" onClick={()=>navigate('restaurants')} aria-current={selected||view==='restaurants'?'page':undefined}>
              <Store aria-hidden="true" size={17}/> Restaurants
            </button>
          </nav>}
          {children}
        </div>
        <footer className="admin-footer">
          FoodLantern internal workspace
          <span>Dates shown in Pakistan time · PKR</span>
        </footer>
      </div>
    </main>
  );
}
