import {
  Activity,
  BookOpen,
  Bot,
  Briefcase,
  Building2,
  FileSearch,
  Globe,
  LayoutDashboard,
  Menu,
  Plane,
  Settings2,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';

import type { AppSection } from '@rayfin-app/shared';

const navigationGroups: {
  label: string;
  items: { id: AppSection; label: string; icon: LucideIcon }[];
}[] = [
  {
    label: 'WORKSPACE',
    items: [{ id: 'overview', label: 'Overview', icon: LayoutDashboard }],
  },
  {
    label: 'INTELLIGENCE',
    items: [
      { id: 'tenders', label: 'Tenders & Procurement', icon: FileSearch },
      { id: 'opportunities', label: 'Opportunities', icon: Briefcase },
      { id: 'airports', label: 'Airport Intelligence', icon: Plane },
      { id: 'developments', label: 'Developments', icon: Building2 },
      { id: 'competitors', label: 'Competitor Intelligence', icon: Users },
      { id: 'research', label: 'AI Research', icon: Bot },
    ],
  },
  {
    label: 'ADMINISTRATION',
    items: [
      { id: 'knowledge', label: 'Company Knowledge', icon: BookOpen },
      { id: 'sources', label: 'Procurement Sources', icon: Globe },
      { id: 'agents', label: 'Agent Management', icon: Settings2 },
    ],
  },
];

export function AppShell({
  activeSection,
  title,
  onNavigate,
  children,
}: {
  activeSection: AppSection;
  title: string;
  onNavigate: (section: AppSection) => void;
  children: ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  function navigate(section: AppSection) {
    onNavigate(section);
    setMobileOpen(false);
  }

  return (
    <div
      className={`app-shell${collapsed ? ' is-collapsed' : ''}${mobileOpen ? ' mobile-open' : ''}`}
    >
      <aside className="sidebar">
        <div className="brand-lockup">
          <div className="brand-mark" aria-hidden="true">
            EF
          </div>
          {!collapsed && (
            <div className="brand-copy">
              <span>ETHOS FARM</span>
              <strong>BD INTELLIGENCE</strong>
            </div>
          )}
        </div>

        <div className="workspace-switcher">
          <div className="workspace-monogram">UK</div>
          {!collapsed && (
            <div>
              <span className="workspace-label">WORKSPACE</span>
              <strong>Ethos Farm UK DEV</strong>
            </div>
          )}
        </div>

        <nav className="primary-nav" aria-label="Primary navigation">
          {navigationGroups.map((group) => (
            <div className="nav-group" key={group.label}>
              {!collapsed && <p className="nav-group-label">{group.label}</p>}
              {group.items.map(({ id, label, icon: Icon }) => (
                <button
                  aria-current={activeSection === id ? 'page' : undefined}
                  aria-label={label}
                  className={`nav-item${activeSection === id ? ' is-active' : ''}`}
                  key={id}
                  onClick={() => navigate(id)}
                  title={collapsed ? label : undefined}
                  type="button"
                >
                  <Icon aria-hidden="true" size={18} strokeWidth={1.8} />
                  {!collapsed && <span>{label}</span>}
                </button>
              ))}
            </div>
          ))}
        </nav>

        <div className="sidebar-footer">
          {!collapsed && (
            <div className="sidebar-status">
              <span className="status-dot" />
              <span>Monitoring not connected</span>
            </div>
          )}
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
            <div className="topbar-title">
              <span>BD INTELLIGENCE</span>
              <strong>{title}</strong>
            </div>
          </div>
          <div className="topbar-meta">
            <span className="environment-label">
              <Activity aria-hidden="true" size={14} />
              UK DEV
            </span>
            <span className="topbar-divider" />
            <div className="profile-avatar" aria-label="Ethos Farm user">
              EF
            </div>
          </div>
        </header>

        <main className="page-content">{children}</main>

        <footer className="app-footer">
          <span>Ethos Farm BD Intelligence</span>
          <span>Demonstration environment - no live procurement data</span>
        </footer>
      </div>
    </div>
  );
}
