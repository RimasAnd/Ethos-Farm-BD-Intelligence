import {
  BookOpen,
  FileSearch,
  LayoutDashboard,
  Menu,
  Moon,
  Plane,
  Sun,
  type LucideIcon,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';

import { useAppTheme } from '../hooks/use-theme';

export type AppPage = 'overview' | 'airports' | 'knowledge' | 'tenders';
const navGroups: { label: string; items: { page: AppPage; label: string; icon: LucideIcon }[] }[] = [
  { label: 'PIPELINE', items: [{ page: 'overview', label: 'Overview', icon: LayoutDashboard }, { page: 'tenders', label: 'Tenders', icon: FileSearch }] },
  { label: 'DATABASE', items: [{ page: 'airports', label: 'Airports database', icon: Plane }, { page: 'knowledge', label: 'Company Knowledge', icon: BookOpen }] },
];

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
  const { isDark, toggleTheme } = useAppTheme();

  return (
    <div
      className={`app-shell${collapsed ? ' is-collapsed' : ''}${mobileOpen ? ' mobile-open' : ''}`}
    >
      <aside className="sidebar">
        <nav className="primary-nav" aria-label="Primary navigation">
          {navGroups.map(group => <div className="nav-group" key={group.label}>
            {!collapsed && <p className="nav-group-label">{group.label}</p>}
            {group.items.map(({ page: target, label, icon: Icon }) => <button
              aria-current={page === target ? 'page' : undefined}
              aria-label={label}
              className={`nav-item${page === target ? ' is-active' : ''}`}
              key={target}
              onClick={() => { onNavigate(target); setMobileOpen(false); }}
              title={collapsed ? label : undefined}
              type="button"
            >
              <Icon aria-hidden="true" size={18} strokeWidth={1.8} />
              {!collapsed && <span>{label}</span>}
            </button>)}
          </div>)}
        </nav>

        <div className="sidebar-footer">
          <button
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="collapse-button"
            onClick={() => setCollapsed((value) => !value)}
            type="button"
          >
            <Menu aria-hidden="true" size={17} />
            {!collapsed && <span>Collapse menu</span>}
          </button>
        </div>
      </aside>

      {mobileOpen && (
        <button
          aria-label="Close navigation"
          className="mobile-backdrop"
          onClick={() => setMobileOpen(false)}
          type="button"
        />
      )}

      <div className="main-column">
        <header className="topbar">
          <div className="topbar-leading">
            <button
              aria-label="Open navigation"
              className="mobile-menu-button"
              onClick={() => setMobileOpen(true)}
              type="button"
            >
              <Menu aria-hidden="true" size={20} />
            </button>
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
            <div className="profile-avatar" aria-label="EF user">
              EF
            </div>
          </div>
        </header>

        <main className="page-content">{children}</main>

      </div>
    </div>
  );
}
