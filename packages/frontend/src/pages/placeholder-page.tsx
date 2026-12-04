import {
  ArrowUpRight,
  Building2,
  CircleAlert,
  MapPin,
  Users,
} from 'lucide-react';

import { EmptyState, PageHeading, Panel, StatusPill } from '../components/ui';

export function PlaceholderPage({
  title,
  description,
  capabilities,
}: {
  title: string;
  description: string;
  capabilities: string[];
}) {
  return (
    <div className="page-stack">
      <PageHeading
        eyebrow="PLANNED MODULE"
        title={title}
        description={description}
        actions={<StatusPill tone="neutral">Not connected</StatusPill>}
      />

      <div className="notice-banner">
        <CircleAlert aria-hidden="true" size={18} />
        <p>
          This module is a placeholder. No live research, airport records,
          contracts or competitors are represented.
        </p>
      </div>

      <div className="placeholder-layout">
        <Panel
          title="Planned capabilities"
          subtitle="Designed for evidence-backed records and human review"
        >
          <ul className="capability-list">
            {capabilities.map((capability) => (
              <li key={capability}>
                <ArrowUpRight aria-hidden="true" size={16} />
                {capability}
              </li>
            ))}
          </ul>
        </Panel>
        <Panel
          title="Data status"
          subtitle="No data integrations are configured"
        >
          <div className="placeholder-status-grid">
            <div>
              <MapPin aria-hidden="true" size={17} />
              <span>Records</span>
              <strong>None</strong>
            </div>
            <div>
              <Building2 aria-hidden="true" size={17} />
              <span>Verified sources</span>
              <strong>None</strong>
            </div>
            <div>
              <Users aria-hidden="true" size={17} />
              <span>Assigned owners</span>
              <strong>None</strong>
            </div>
          </div>
          <EmptyState
            title="Awaiting an approved integration"
            description="Future records should retain evidence, verification state and source timestamps."
          />
        </Panel>
      </div>
    </div>
  );
}
