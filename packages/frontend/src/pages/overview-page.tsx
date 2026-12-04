import {
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  Clock3,
  FileSearch,
  type LucideIcon,
  MapPin,
  Radio,
  Sparkles,
} from 'lucide-react';

import {
  commercialVerticals,
  type OpportunityRecord,
  type TenderRecord,
} from '@rayfin-app/shared';

import { EmptyState, PageHeading, Panel, StatusPill } from '../components/ui';
import { verticalLabel } from '../lib/vertical-label';

export function OverviewPage({
  tenders,
  opportunities,
  onNavigateToTenders,
}: {
  tenders: TenderRecord[];
  opportunities: OpportunityRecord[];
  onNavigateToTenders: () => void;
}) {
  const openTenders = tenders.filter((tender) => tender.status === 'Open');
  const highPriority = opportunities.filter(
    (opportunity) => opportunity.priority === 'High'
  );
  const upcomingDeadlines = openTenders;

  const verticalCounts = commercialVerticals.map((vertical) => ({
    name: vertical.name,
    count: opportunities.filter((opportunity) =>
      opportunity.verticals.includes(vertical.id)
    ).length,
  }));
  const maxVerticalCount = Math.max(...verticalCounts.map((item) => item.count), 1);
  const regionalCounts = [
    { name: 'Europe', count: tenders.filter((tender) => tender.region.startsWith('Europe')).length },
    { name: 'Middle East', count: tenders.filter((tender) => tender.region.startsWith('Middle East')).length },
    { name: 'North America', count: tenders.filter((tender) => tender.region.startsWith('North America')).length },
  ];
  const maxRegionCount = Math.max(...regionalCounts.map((item) => item.count), 1);

  return (
    <div className="page-stack">
      <PageHeading
        eyebrow="BUSINESS DEVELOPMENT"
        title="Overview"
        description="A working view of the opportunity pipeline. Every record shown here is illustrative demonstration data."
        actions={<StatusPill tone="blue">Demo workspace</StatusPill>}
      />

      <div className="demo-banner">
        <div className="demo-banner-icon">
          <Sparkles aria-hidden="true" size={18} />
        </div>
        <div>
          <strong>Demonstration data only</strong>
          <p>
            No live tenders, deadlines, values, buyer details or monitoring checks
            are connected to this workspace.
          </p>
        </div>
      </div>

      <div className="stats-grid">
        <StatCard
          label="Open demo tenders"
          value={String(openTenders.length)}
          detail="Illustrative records"
          icon={FileSearch}
          tone="navy"
        />
        <StatCard
          label="New opportunities"
          value={String(
            opportunities.filter((item) => item.status === 'New').length
          )}
          detail="In the demo pipeline"
          icon={ArrowUpRight}
          tone="teal"
        />
        <StatCard
          label="High priority"
          value={String(highPriority.length)}
          detail="Not yet assessed"
          icon={Sparkles}
          tone="amber"
        />
        <StatCard
          label="Upcoming deadlines"
          value={String(upcomingDeadlines.length)}
          detail="Demo dates only"
          icon={CalendarDays}
          tone="blue"
        />
      </div>

      <div className="overview-grid">
        <Panel
          title="Opportunities by vertical"
          subtitle="Illustrative pipeline distribution"
          className="chart-panel"
        >
          <div className="bar-list">
            {verticalCounts.map((item, index) => (
              <div className="bar-row" key={item.name}>
                <div className="bar-label">
                  <span>{verticalLabel(commercialVerticals[index].id)}</span>
                  <strong>{item.count}</strong>
                </div>
                <div className="bar-track">
                  <span
                    className={`bar-fill bar-fill-${index + 1}`}
                    style={{
                      width: `${Math.max((item.count / maxVerticalCount) * 100, item.count ? 8 : 0)}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </Panel>

        <Panel
          title="Opportunities by region"
          subtitle="Based on demonstration records"
          className="chart-panel"
        >
          <div className="bar-list region-bars">
            {regionalCounts.map((item, index) => (
              <div className="bar-row" key={item.name}>
                <div className="bar-label">
                  <span>{item.name}</span>
                  <strong>{item.count}</strong>
                </div>
                <div className="bar-track">
                  <span
                    className={`bar-fill bar-fill-${index + 2}`}
                    style={{
                      width: `${Math.max((item.count / maxRegionCount) * 100, item.count ? 8 : 0)}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
          <div className="chart-footnote">
            <MapPin aria-hidden="true" size={14} />
            No regional research has been verified.
          </div>
        </Panel>

        <Panel
          title="Procurement monitoring"
          subtitle="Source checks are not yet configured"
          className="monitoring-panel"
        >
          <div className="monitoring-state">
            <div className="monitoring-icon">
              <Radio aria-hidden="true" size={20} />
            </div>
            <div>
              <StatusPill tone="amber">Not connected</StatusPill>
              <h3>Monitoring is paused</h3>
              <p>
                Sources have not been checked. This is different from a
                successful check that found no opportunities.
              </p>
            </div>
          </div>
          <button
            className="text-action"
            onClick={onNavigateToTenders}
            type="button"
          >
            View tenders and sources <ArrowUpRight aria-hidden="true" size={15} />
          </button>
        </Panel>

        <Panel
          title="Upcoming submissions"
          subtitle="Example dates only - verify from original notices"
          className="deadline-panel"
        >
          {upcomingDeadlines.length === 0 ? (
            <EmptyState
              title="No upcoming demo deadlines"
              description="No illustrative open tender has a future submission date."
            />
          ) : (
            <div className="deadline-list">
              {upcomingDeadlines.slice(0, 3).map((tender) => (
                <div className="deadline-item" key={tender.id}>
                  <div className="deadline-date">
                    <CalendarDays aria-hidden="true" size={17} />
                  </div>
                  <div className="deadline-copy">
                    <strong>{tender.title}</strong>
                    <span>{tender.airport}</span>
                  </div>
                  <time dateTime={tender.submissionDeadline}>
                    {new Date(`${tender.submissionDeadline}T12:00:00`).toLocaleDateString(
                      'en-GB',
                      { day: '2-digit', month: 'short' }
                    )}
                  </time>
                </div>
              ))}
            </div>
          )}
        </Panel>

        <Panel
          title="Recent research activity"
          subtitle="No AI or web research has been run"
          className="activity-panel"
        >
          <EmptyState
            title="Research will appear here"
            description="Future agent runs will include source evidence, timestamps and verification state."
          />
        </Panel>

        <Panel
          title="Latest commercial developments"
          subtitle="Verified information only"
          className="developments-panel"
        >
          <EmptyState
            title="No verified developments"
            description="Airport and terminal developments will be shown after research sources are connected and reviewed."
          />
        </Panel>
      </div>

      <Panel
        title="Opportunity pipeline"
        subtitle="Current demonstration records"
        action={
          <button
            className="text-action"
            onClick={onNavigateToTenders}
            type="button"
          >
            Explore procurement <ArrowUpRight aria-hidden="true" size={15} />
          </button>
        }
      >
        {opportunities.length === 0 ? (
          <EmptyState
            title="No opportunities yet"
            description="Add an opportunity once it has been reviewed."
          />
        ) : (
          <div className="table-scroll">
            <table className="data-table compact-table">
              <thead>
                <tr>
                  <th>Opportunity</th>
                  <th>Airport / terminal</th>
                  <th>Verticals</th>
                  <th>Status</th>
                  <th>Priority</th>
                </tr>
              </thead>
              <tbody>
                {opportunities.slice(0, 4).map((opportunity) => (
                  <tr key={opportunity.id}>
                    <td>
                      <strong>{opportunity.title}</strong>
                      <span className="table-secondary">Demo record</span>
                    </td>
                    <td>
                      <strong>{opportunity.airport}</strong>
                      <span className="table-secondary">{opportunity.terminal}</span>
                    </td>
                    <td>
                      <span className="table-secondary">
                        {opportunity.verticals.map(verticalLabel).join(', ')}
                      </span>
                    </td>
                    <td>
                      <StatusPill
                        tone={
                          opportunity.status === 'Pursuing' ||
                          opportunity.status === 'Bidding'
                            ? 'green'
                            : 'neutral'
                        }
                      >
                        {opportunity.status}
                      </StatusPill>
                    </td>
                    <td>
                      <StatusPill
                        tone={opportunity.priority === 'High' ? 'amber' : 'neutral'}
                      >
                        {opportunity.priority}
                      </StatusPill>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}

function StatCard({
  label,
  value,
  detail,
  icon: Icon,
  tone,
}: {
  label: string;
  value: string;
  detail: string;
  icon: LucideIcon;
  tone: 'navy' | 'teal' | 'amber' | 'blue';
}) {
  return (
    <section className="stat-card">
      <div className={`stat-icon stat-icon-${tone}`}>
        <Icon aria-hidden="true" size={18} />
      </div>
      <div className="stat-copy">
        <span>{label}</span>
        <strong>{value}</strong>
        <small>{detail}</small>
      </div>
      <span className="stat-indicator">
        {tone === 'amber' ? (
          <Clock3 aria-hidden="true" size={15} />
        ) : (
          <CheckCircle2 aria-hidden="true" size={15} />
        )}
      </span>
    </section>
  );
}
