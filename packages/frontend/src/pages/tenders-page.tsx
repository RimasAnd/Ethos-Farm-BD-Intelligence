import {
  Bookmark,
  ExternalLink,
  FileText,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';

import {
  commercialVerticals,
  type BidDecision,
  type TenderRecord,
} from '@rayfin-app/shared';

import {
  DemoBadge,
  EmptyState,
  FormField,
  PageHeading,
  StatusPill,
} from '../components/ui';
import { verticalLabel } from '../lib/vertical-label';

type SortField = 'title' | 'submissionDeadline' | 'relevanceScore';

export function TendersPage({
  tenders,
  onUpdateTender,
}: {
  tenders: TenderRecord[];
  onUpdateTender: (
    id: string,
    update: Partial<Pick<TenderRecord, 'isShortlisted' | 'bidDecision'>>
  ) => void;
}) {
  const [query, setQuery] = useState('');
  const [country, setCountry] = useState('all');
  const [airport, setAirport] = useState('all');
  const [terminal, setTerminal] = useState('all');
  const [vertical, setVertical] = useState('all');
  const [stage, setStage] = useState('all');
  const [sortField, setSortField] = useState<SortField>('submissionDeadline');
  const [sortDescending, setSortDescending] = useState(false);
  const [selectedTender, setSelectedTender] = useState<TenderRecord | null>(null);

  const countries = useMemo(
    () => [...new Set(tenders.map((tender) => tender.country))],
    [tenders]
  );
  const airports = useMemo(
    () => [...new Set(tenders.map((tender) => tender.airport))],
    [tenders]
  );
  const terminals = useMemo(
    () => [...new Set(tenders.map((tender) => tender.terminal))],
    [tenders]
  );
  const stages = useMemo(
    () => [...new Set(tenders.map((tender) => tender.procurementStage))],
    [tenders]
  );

  const visibleTenders = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase();
    const filtered = tenders.filter((tender) => {
      const matchesQuery =
        !normalizedQuery ||
        [
          tender.title,
          tender.contractingOrganisation,
          tender.airport,
          tender.terminal,
          tender.country,
        ]
          .join(' ')
          .toLocaleLowerCase()
          .includes(normalizedQuery);
      return (
        matchesQuery &&
        (country === 'all' || tender.country === country) &&
        (airport === 'all' || tender.airport === airport) &&
        (terminal === 'all' || tender.terminal === terminal) &&
        (vertical === 'all' || tender.verticals.some((item) => item === vertical)) &&
        (stage === 'all' || tender.procurementStage === stage)
      );
    });

    return filtered.sort((left, right) => {
      let comparison = 0;
      if (sortField === 'relevanceScore') {
        comparison = left.relevanceScore - right.relevanceScore;
      } else {
        comparison = left[sortField].localeCompare(right[sortField]);
      }
      return sortDescending ? -comparison : comparison;
    });
  }, [airport, country, query, sortDescending, sortField, stage, tenders, terminal, vertical]);

  function toggleSort(field: SortField) {
    if (sortField === field) {
      setSortDescending((value) => !value);
      return;
    }
    setSortField(field);
    setSortDescending(false);
  }

  const shortlistCount = tenders.filter((tender) => tender.isShortlisted).length;

  return (
    <div className="page-stack">
      <PageHeading
        eyebrow="PROCUREMENT INTELLIGENCE"
        title="Tenders & Procurement"
        description="Search and triage procurement opportunities at both airport and terminal level."
        actions={
          <div className="heading-status">
            <DemoBadge />
            <span className="shortlist-count">
              <Bookmark aria-hidden="true" size={15} />
              {shortlistCount} shortlisted
            </span>
          </div>
        }
      />

      <div className="notice-banner warning-banner">
        <ShieldCheck aria-hidden="true" size={18} />
        <p>
          <strong>Illustrative records only.</strong> Notices, buyers, dates and
          scores below are synthetic. Verification is required before any
          commercial decision.
        </p>
      </div>

      <section className="filter-panel">
        <div className="filter-heading">
          <div>
            <SlidersHorizontal aria-hidden="true" size={17} />
            <strong>Search and filters</strong>
          </div>
          <span>{visibleTenders.length} demo records</span>
        </div>
        <div className="filter-grid">
          <label className="search-field filter-search">
            <Search aria-hidden="true" size={17} />
            <input
              aria-label="Search demo tenders"
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search title, buyer, airport..."
              value={query}
            />
          </label>
          <FilterSelect
            allLabel="All countries"
            label="Country"
            onChange={setCountry}
            options={countries}
            value={country}
          />
          <FilterSelect
            allLabel="All airports"
            label="Airport"
            onChange={setAirport}
            options={airports}
            value={airport}
          />
          <FilterSelect
            allLabel="All terminals"
            label="Terminal"
            onChange={setTerminal}
            options={terminals}
            value={terminal}
          />
          <FilterSelect
            allLabel="All verticals"
            label="Commercial vertical"
            onChange={setVertical}
            options={commercialVerticals.map((item) => item.id)}
            renderOption={verticalLabel}
            value={vertical}
          />
          <FilterSelect
            allLabel="All stages"
            label="Procurement stage"
            onChange={setStage}
            options={stages}
            value={stage}
          />
        </div>
      </section>

      <div className="tender-layout">
        <section className="panel tender-list-panel">
          <div className="panel-heading">
            <div>
              <h2>Search results</h2>
              <p>Source links and supporting documents are not configured.</p>
            </div>
            <DemoBadge />
          </div>
          {visibleTenders.length === 0 ? (
            <EmptyState
              title="No demo tenders match"
              description="Adjust the search terms or filters to see the illustrative records."
            />
          ) : (
            <div className="table-scroll">
              <table className="data-table tender-table">
                <thead>
                  <tr>
                    <th>
                      <SortButton
                        active={sortField === 'title'}
                        descending={sortDescending}
                        onClick={() => toggleSort('title')}
                      >
                        Tender
                      </SortButton>
                    </th>
                    <th>Airport / terminal</th>
                    <th>Buyer</th>
                    <th>
                      <SortButton
                        active={sortField === 'submissionDeadline'}
                        descending={sortDescending}
                        onClick={() => toggleSort('submissionDeadline')}
                      >
                        Deadline
                      </SortButton>
                    </th>
                    <th>
                      <SortButton
                        active={sortField === 'relevanceScore'}
                        descending={sortDescending}
                        onClick={() => toggleSort('relevanceScore')}
                      >
                        Demo score
                      </SortButton>
                    </th>
                    <th>Status</th>
                    <th>Bid decision</th>
                    <th aria-label="Actions" />
                  </tr>
                </thead>
                <tbody>
                  {visibleTenders.map((tender) => (
                    <tr key={tender.id}>
                      <td>
                        <button
                          className="record-link"
                          onClick={() => setSelectedTender(tender)}
                          type="button"
                        >
                          {tender.title}
                        </button>
                        <span className="table-secondary">
                          {tender.publicationDate} publication (demo)
                        </span>
                      </td>
                      <td>
                        <strong>{tender.airport}</strong>
                        <span className="table-secondary">{tender.terminal}</span>
                      </td>
                      <td>{tender.contractingOrganisation}</td>
                      <td>
                        <strong>{tender.submissionDeadline}</strong>
                        <span className="table-secondary">Example date</span>
                      </td>
                      <td>
                        <span className="score-pill">{tender.relevanceScore}</span>
                        <span className="table-secondary">Example only</span>
                      </td>
                      <td>
                        <StatusPill tone={tender.status === 'Open' ? 'green' : 'blue'}>
                          {tender.status}
                        </StatusPill>
                      </td>
                      <td>
                        <select
                          aria-label={`Bid decision for ${tender.title}`}
                          className="table-select"
                          onChange={(event) => {
                            const decision = bidDecisions.find(
                              (item) => item === event.target.value
                            );
                            if (decision) {
                              onUpdateTender(tender.id, { bidDecision: decision });
                            }
                          }}
                          value={tender.bidDecision}
                        >
                          {bidDecisions.map((decision) => (
                            <option key={decision} value={decision}>
                              {decision}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <button
                          aria-label={
                            tender.isShortlisted
                              ? `Remove ${tender.title} from shortlist`
                              : `Shortlist ${tender.title}`
                          }
                          className={`icon-button${tender.isShortlisted ? ' is-bookmarked' : ''}`}
                          onClick={() =>
                            onUpdateTender(tender.id, {
                              isShortlisted: !tender.isShortlisted,
                            })
                          }
                          type="button"
                        >
                          <Bookmark aria-hidden="true" size={16} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="table-footer">
            <span>Contract values and currency are not provided in the demo data.</span>
            <span>All records: unverified</span>
          </div>
        </section>

        <TenderDetails
          onClose={() => setSelectedTender(null)}
          onUpdate={onUpdateTender}
          tender={
            selectedTender
              ? tenders.find((item) => item.id === selectedTender.id) ?? selectedTender
              : null
          }
        />
      </div>
    </div>
  );
}

function FilterSelect({
  label,
  options,
  value,
  onChange,
  allLabel,
  renderOption = (option) => option,
}: {
  label: string;
  options: string[];
  value: string;
  onChange: (value: string) => void;
  allLabel: string;
  renderOption?: (option: string) => string;
}) {
  return (
    <FormField label={label}>
      <select onChange={(event) => onChange(event.target.value)} value={value}>
        <option value="all">{allLabel}</option>
        {options.map((option) => (
          <option key={option} value={option}>
            {renderOption(option)}
          </option>
        ))}
      </select>
    </FormField>
  );
}

function SortButton({
  children,
  active,
  descending,
  onClick,
}: {
  children: string;
  active: boolean;
  descending: boolean;
  onClick: () => void;
}) {
  return (
    <button
      aria-label={`Sort by ${children}${active ? (descending ? ', descending' : ', ascending') : ''}`}
      className="sort-button"
      onClick={onClick}
      type="button"
    >
      {children}
      {active && <span aria-hidden="true">{descending ? ' ↓' : ' ↑'}</span>}
    </button>
  );
}

function TenderDetails({
  tender,
  onClose,
  onUpdate,
}: {
  tender: TenderRecord | null;
  onClose: () => void;
  onUpdate: (
    id: string,
    update: Partial<Pick<TenderRecord, 'isShortlisted' | 'bidDecision'>>
  ) => void;
}) {
  if (!tender) {
    return (
      <aside className="panel tender-details-panel details-empty">
        <EmptyState
          title="Tender details"
          description="Select a record to review its available evidence and bid decision."
        />
      </aside>
    );
  }

  return (
    <aside className="panel tender-details-panel" aria-label="Tender details">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">DEMO RECORD</p>
          <h2>Details</h2>
        </div>
        <button
          aria-label="Close tender details"
          className="icon-button"
          onClick={onClose}
          type="button"
        >
          <X aria-hidden="true" size={17} />
        </button>
      </div>
      <h3 className="detail-title">{tender.title}</h3>
      <div className="detail-status-row">
        <StatusPill tone={tender.status === 'Open' ? 'green' : 'blue'}>
          {tender.status}
        </StatusPill>
        <StatusPill tone="amber">{tender.verificationStatus}</StatusPill>
      </div>
      <dl className="detail-list">
        <Detail label="Contracting organisation" value={tender.contractingOrganisation} />
        <Detail label="Airport" value={tender.airport} />
        <Detail label="Terminal" value={tender.terminal} />
        <Detail label="Country / region" value={`${tender.country} / ${tender.region}`} />
        <Detail label="Procurement stage" value={tender.procurementStage} />
        <Detail label="Publication date" value={`${tender.publicationDate} (demo)`} />
        <Detail label="Submission deadline" value={`${tender.submissionDeadline} (demo)`} />
        <Detail
          label="Contract value"
          value={
            tender.contractValue === undefined || tender.currency === undefined
              ? 'Not available'
              : `${tender.currency} ${tender.contractValue.toLocaleString()}`
          }
        />
        <Detail
          label="Commercial verticals"
          value={tender.verticals.map(verticalLabel).join(', ')}
        />
        <Detail label="Relevance score" value={`${tender.relevanceScore} (example only)`} />
        <Detail label="Portal access" value={tender.portalAccessRequirements} />
      </dl>

      <div className="detail-evidence">
        <strong>Original notice</strong>
        {tender.originalNoticeUrl ? (
          <a href={tender.originalNoticeUrl} rel="noreferrer" target="_blank">
            Open procurement notice <ExternalLink aria-hidden="true" size={14} />
          </a>
        ) : (
          <span>Not available - no live source is connected.</span>
        )}
      </div>
      <div className="detail-evidence">
        <strong>Tender documents</strong>
        {tender.documentLinks.length ? (
          tender.documentLinks.map((document) => (
            <a href={document.url} key={document.url} rel="noreferrer" target="_blank">
              <FileText aria-hidden="true" size={14} />
              {document.label}
            </a>
          ))
        ) : (
          <span>No documents in this demonstration record.</span>
        )}
      </div>

      <div className="detail-actions">
        <button
          className={`button-secondary${tender.isShortlisted ? ' is-bookmarked' : ''}`}
          onClick={() =>
            onUpdate(tender.id, { isShortlisted: !tender.isShortlisted })
          }
          type="button"
        >
          <Bookmark aria-hidden="true" size={16} />
          {tender.isShortlisted ? 'Shortlisted' : 'Add to shortlist'}
        </button>
        <label className="form-field">
          <span>Bid / no-bid</span>
          <select
            onChange={(event) => {
              const decision = bidDecisions.find(
                (item) => item === event.target.value
              );
              if (decision) {
                onUpdate(tender.id, { bidDecision: decision });
              }
            }}
            value={tender.bidDecision}
          >
            {bidDecisions.map((decision) => (
              <option key={decision} value={decision}>
                {decision}
              </option>
            ))}
          </select>
        </label>
      </div>
    </aside>
  );
}

const bidDecisions: BidDecision[] = ['Undecided', 'Bid', 'No bid'];

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
