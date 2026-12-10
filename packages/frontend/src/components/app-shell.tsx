import {
  BookOpen,
  Compass,
  FileSearch,
  Globe,
  LayoutDashboard,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Plane,
  Sun,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useRef, useState, type ReactNode } from 'react';

import { useAppTheme } from '../hooks/use-theme';

export type AppPage = 'overview' | 'airports' | 'knowledge' | 'tenders' | 'portals';
const navGroups: { label: string; items: { page: AppPage; label: string; icon: LucideIcon }[] }[] = [
  { label: 'PIPELINE', items: [{ page: 'overview', label: 'Overview', icon: LayoutDashboard }, { page: 'tenders', label: 'Tenders', icon: FileSearch }] },
  { label: 'DATABASE', items: [{ page: 'airports', label: 'Airports database', icon: Plane }, { page: 'portals', label: 'Tender Portals', icon: Globe }, { page: 'knowledge', label: 'Company Knowledge', icon: BookOpen }] },
];

function AppIdentity() {
  return (
    <div className="min-w-0">
      <p className="m-0 truncate font-heading text-300 font-semibold leading-300">BD APP</p>
      <p className="m-0 mt-100 truncate text-200 leading-200 opacity-70">
        <span>v{__APP_VERSION__}</span>
        {' · '}
        <time dateTime={__APP_BUILT_AT__}>{__APP_BUILT_AT__.slice(0, 10)} {__APP_BUILT_AT__.slice(11, 16)} UTC</time>
      </p>
    </div>
  );
}

export function AppShell({
  onNavigate,
  page,
  children,
}: {
  onNavigate: (page: AppPage) => void;
  page: AppPage;
  children: ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const { isDark, toggleTheme } = useAppTheme();
  function closeMobileNavigation() {
    setMobileOpen(false);
    menuButton.current?.focus();
  }

  return (
    <div
      className={`app-shell${collapsed ? ' is-collapsed' : ''}${mobileOpen ? ' mobile-open' : ''}`}
      onKeyDown={event => {
        if (event.key === 'Escape' && mobileOpen) closeMobileNavigation();
      }}
    >
      <aside className="sidebar" id="app-sidebar" aria-label="App sidebar">
        <div className="sidebar-brand">
          <div className="flex items-center gap-300">
            <Compass aria-hidden="true" className="icon-size-500 shrink-0 text-sidebar-accent" />
            <div className="sidebar-identity min-w-0 flex-1"><AppIdentity /></div>
            <button type="button" className="sidebar-close ml-auto rounded-lg p-200 hover:bg-sidebar-hover" aria-label="Close navigation" onClick={closeMobileNavigation}>
              <X aria-hidden="true" className="icon-size-300" />
            </button>
          </div>
        </div>
        <nav className="primary-nav" aria-label="Primary navigation">
          {navGroups.map(group => <div className="nav-group" key={group.label}>
            <p className="nav-group-label">{group.label}</p>
            {group.items.map(({ page: target, label, icon: Icon }) => <button
              aria-current={page === target ? 'page' : undefined}
              aria-label={label}
              className={`nav-item${page === target ? ' is-active' : ''}`}
              key={target}
              onClick={() => { onNavigate(target); setMobileOpen(false); }}
              title={collapsed ? label : undefined}
              type="button"
            >
              <Icon aria-hidden="true" className="icon-size-300" strokeWidth={1.8} />
              <span>{label}</span>
            </button>)}
          </div>)}
        </nav>

        <div className="sidebar-footer">
          <button
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-expanded={!collapsed}
            aria-controls="app-sidebar"
            className="collapse-button"
            onClick={() => setCollapsed((value) => !value)}
            type="button"
          >
            {collapsed ? <PanelLeftOpen aria-hidden="true" className="icon-size-300" /> : <PanelLeftClose aria-hidden="true" className="icon-size-300" />}
            <span>Collapse menu</span>
          </button>
        </div>
      </aside>

      {mobileOpen && (
        <button
          aria-label="Close navigation"
          className="mobile-backdrop"
          onClick={closeMobileNavigation}
          type="button"
        />
      )}

      <div className="main-column">
        <header className="topbar">
          <div className="topbar-leading">
            <button
              aria-label="Open navigation"
              aria-expanded={mobileOpen}
              aria-controls="app-sidebar"
              ref={menuButton}
              className="mobile-menu-button"
              onClick={() => setMobileOpen(true)}
              type="button"
            >
              <Menu aria-hidden="true" size={20} />
            </button>
            <div className="topbar-identity"><AppIdentity /></div>
          </div>
          <div className="topbar-meta">
            <button
              aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
              className="inline-flex h-9 items-center justify-center rounded-lg border border-border bg-card px-300 text-foreground hover:bg-muted"
              onClick={toggleTheme}
              type="button"
            >
              {isDark ? <Sun aria-hidden="true" className="icon-size-200" /> : <Moon aria-hidden="true" className="icon-size-200" />}
            </button>
          </div>
        </header>

        <main className="page-content">{children}</main>

      </div>
    </div>
  );
}
