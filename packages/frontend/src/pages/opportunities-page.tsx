import { Search, UserRound } from 'lucide-react';
import { useMemo, useState } from 'react';

import {
  type OpportunityRecord,
  type OpportunityStatus,
} from '@rayfin-app/shared';

import {
  DemoBadge,
  EmptyState,
  PageHeading,
  StatusPill,
} from '../components/ui';
import { verticalLabel } from '../lib/vertical-label';

const opportunityStatuses: OpportunityStatus[] = [
  'New',
  'Under review',
  'Qualified',
  'Pursuing',
  'Bidding',
  'Won',
  'Lost',
  'Watchlist',
  'Rejected',
];

export function OpportunitiesPage({
  opportunities,
  onChange,
}: {
  opportunities: OpportunityRecord[];
  onChange: (id: string, update: Partial<OpportunityRecord>) => void;
}) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const visibleOpportunities = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase();
    return opportunities.filter((opportunity) => {
      const matchesQuery =
        !normalizedQuery ||
        [
          opportunity.title,
          opportunity.airport,
          opportunity.terminal,
          opportunity.owner,
        ]
          .join(' ')
          .toLocaleLowerCase()
          .includes(normalizedQuery);
      return (
        matchesQuery &&
        (statusFilter === 'all' || opportunity.status === statusFilter)
      );
    });
  }, [opportunities, query, statusFilter]);

  return (
    <div className="page-stack">
      <PageHeading
        eyebrow="PIPELINE MANAGEMENT"
        title="Opportunities"
        description="Track ownership, priority, status, notes and supporting evidence for commercial opportunities."
        actions={<DemoBadge />}
      />

      <div className="notice-banner">
        <UserRound aria-hidden="true" size={18} />
        <p>
          Changes in this demonstration view are held in browser memory only.
          No assignments or decisions are saved to a database.
        </p>
      </div>

      <section className="filter-panel opportunity-filters">
        <label className="search-field">
          <Search aria-hidden="true" size={17} />
          <input
            aria-label="Search opportunities"
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search opportunities, airport or owner..."
            value={query}
          />
        </label>
        <label className="form-field status-filter">
          <span>Status</span>
          <select
            onChange={(event) => setStatusFilter(event.target.value)}
            value={statusFilter}
          >
            <option value="all">All statuses</option>
            {opportunityStatuses.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>
        </label>
        <span className="result-count">{visibleOpportunities.length} records</span>
      </section>

      <section className="panel">
        <div className="panel-heading">
          <div>
            <h2>Commercial pipeline</h2>
            <p>Update status, owner and notes for the illustrative records.</p>
          </div>
          <span className="table-secondary">Demo data</span>
        </div>
        {visibleOpportunities.length === 0 ? (
          <EmptyState
            title="No opportunities match"
            description="Try a different search or status filter."
          />
        ) : (
          <div className="table-scroll">
            <table className="data-table opportunity-table">
              <thead>
                <tr>
                  <th>Opportunity</th>
                  <th>Airport / terminal</th>
                  <th>Verticals</th>
                  <th>Status</th>
                  <th>Priority</th>
                  <th>Owner</th>
                  <th>Notes and evidence</th>
                </tr>
              </thead>
              <tbody>
                {visibleOpportunities.map((opportunity) => (
                  <tr key={opportunity.id}>
                    <td>
                      <strong>{opportunity.title}</strong>
                      <span className="table-secondary">Illustrative only</span>
                    </td>
                    <td>
                      <strong>{opportunity.airport}</strong>
                      <span className="table-secondary">{opportunity.terminal}</span>
                    </td>
                    <td>
                      <div className="tag-list">
                        {opportunity.verticals.map((vertical) => (
                          <span className="tag" key={vertical}>
                            {verticalLabel(vertical)}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td>
                      <label className="sr-only" htmlFor={`status-${opportunity.id}`}>
                        Status for {opportunity.title}
                      </label>
                      <select
                        className="table-select"
                        id={`status-${opportunity.id}`}
                        onChange={(event) => {
                          const status = opportunityStatuses.find(
                            (item) => item === event.target.value
                          );
                          if (status) {
                            onChange(opportunity.id, { status });
                          }
                        }}
                        value={opportunity.status}
                      >
                        {opportunityStatuses.map((status) => (
                          <option key={status} value={status}>
                            {status}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <StatusPill
                        tone={opportunity.priority === 'High' ? 'amber' : 'neutral'}
                      >
                        {opportunity.priority}
                      </StatusPill>
                    </td>
                    <td>
                      <input
                        aria-label={`Owner for ${opportunity.title}`}
                        className="inline-input"
                        onChange={(event) =>
                          onChange(opportunity.id, { owner: event.target.value })
                        }
                        placeholder="Assign owner"
                        value={opportunity.owner}
                      />
                    </td>
                    <td>
                      <textarea
                        aria-label={`Notes for ${opportunity.title}`}
                        className="inline-textarea"
                        onChange={(event) =>
                          onChange(opportunity.id, { notes: event.target.value })
                        }
                        rows={2}
                        value={opportunity.notes}
                      />
                      <span className="table-secondary">
                        Evidence: {opportunity.evidence.join('; ') || 'None'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
