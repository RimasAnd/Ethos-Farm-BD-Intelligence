import { CircleAlert, Search, ShieldCheck } from 'lucide-react';
import { useMemo, useState } from 'react';

import type {
  ProcurementSourceRecord,
  SourceMonitoringStatus,
} from '@rayfin-app/shared';

import {
  DemoBadge,
  EmptyState,
  PageHeading,
  StatusPill,
} from '../components/ui';

function statusTone(
  status: SourceMonitoringStatus
): 'neutral' | 'amber' | 'red' | 'green' | 'blue' {
  switch (status) {
    case 'Connection error':
      return 'red';
    case 'Checked - opportunities found':
      return 'green';
    case 'Checked - no opportunities':
      return 'blue';
    case 'Not connected':
      return 'amber';
  }
}

export function ProcurementSourcesPage({
  sources,
}: {
  sources: ProcurementSourceRecord[];
}) {
  const [query, setQuery] = useState('');
  const visibleSources = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase();
    return sources.filter(
      (source) =>
        !normalizedQuery ||
        `${source.name} ${source.countryOrRegion}`
          .toLocaleLowerCase()
          .includes(normalizedQuery)
    );
  }, [query, sources]);

  return (
    <div className="page-stack">
      <PageHeading
        eyebrow="PROCUREMENT MONITORING"
        title="Procurement Sources"
        description="Manage portal configuration, access requirements, check history and monitoring health."
        actions={<DemoBadge />}
      />

      <div className="notice-banner warning-banner">
        <CircleAlert aria-hidden="true" size={18} />
        <p>
          A disconnected or inaccessible source is not the same as a successful
          check with no opportunities. No source has been queried in this
          demonstration.
        </p>
      </div>

      <section className="source-summary-grid">
        <SourceSummary label="Configured sources" value="0" detail="No live connections" />
        <SourceSummary label="Successful checks" value="0" detail="No checks run" />
        <SourceSummary label="Discovered tenders" value="-" detail="Not available" />
        <SourceSummary label="Monitoring errors" value="-" detail="No attempts made" />
      </section>

      <section className="filter-panel source-toolbar">
        <label className="search-field">
          <Search aria-hidden="true" size={17} />
          <input
            aria-label="Search procurement sources"
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search source or region..."
            value={query}
          />
        </label>
        <span className="result-count">{visibleSources.length} source templates</span>
      </section>

      <section className="panel">
        <div className="panel-heading">
          <div>
            <h2>Source registry</h2>
            <p>Portal URLs and credentials have not been configured.</p>
          </div>
          <span className="source-health">
            <ShieldCheck aria-hidden="true" size={16} />
            No live checks
          </span>
        </div>
        {visibleSources.length === 0 ? (
          <EmptyState
            title="No sources match"
            description="Try a different source name or region."
          />
        ) : (
          <div className="table-scroll">
            <table className="data-table source-table">
              <thead>
                <tr>
                  <th>Source</th>
                  <th>Country / region</th>
                  <th>Portal / tender / supplier URLs</th>
                  <th>API / authentication</th>
                  <th>Frequency</th>
                  <th>Last successful check</th>
                  <th>Status</th>
                  <th>Discovered / errors</th>
                </tr>
              </thead>
              <tbody>
                {visibleSources.map((source) => (
                  <tr key={source.id}>
                    <td>
                      <strong>{source.name}</strong>
                      <span className="table-secondary">Source template</span>
                    </td>
                    <td>{source.countryOrRegion}</td>
                    <td>
                      <div className="source-endpoints">
                        <span>Portal: {source.portalUrl ?? 'Not configured'}</span>
                        <span>
                          Tender list: {source.tenderListingUrl ?? 'Not configured'}
                        </span>
                        <span>
                          Supplier registration:{' '}
                          {source.supplierRegistrationUrl ?? 'Not configured'}
                        </span>
                      </div>
                    </td>
                    <td>
                      <span className="table-secondary">
                        {source.apiAvailability} / {source.authenticationRequirements}
                      </span>
                    </td>
                    <td>{source.monitoringFrequency}</td>
                    <td>{source.lastSuccessfulCheck ?? 'Never'}</td>
                    <td>
                      <StatusPill tone={statusTone(source.status)}>
                        {source.status}
                      </StatusPill>
                    </td>
                    <td>
                      <strong>
                        {source.discoveredTenderCount === undefined
                          ? '-'
                          : source.discoveredTenderCount}
                      </strong>
                      <span className="table-secondary">{source.monitoringErrors}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="table-footer">
          Source names are placeholders from the requested future integration list.
          No URLs, API support or access requirements have been asserted.
        </div>
      </section>
    </div>
  );
}

function SourceSummary({
  label,
  value,
  detail,
}: {
  label: string;
  value: string;
  detail: string;
}) {
  return (
    <div className="source-summary-card">
      <span>{label}</span>
      <strong>{value}</strong>
      <small>{detail}</small>
    </div>
  );
}
