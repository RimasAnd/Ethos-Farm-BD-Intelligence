import {
  airportRegionLabels,
  airportRegions,
  passengerSizeBands,
  passengerSizeLabels,
  trafficTypeLabels,
  trafficTypes,
} from '@rayfin-app/shared';
import { ChevronDown, ChevronLeft, ChevronRight, RefreshCw, Search } from 'lucide-react';
import { Fragment, useEffect, useMemo, useState, type ReactNode } from 'react';

import { TerminalDetails } from '../components/terminal-details';
import { TrafficBadges } from '../components/traffic-badges';
import {
  emptyFilters,
  filterAirports,
  matchingTerminals,
  sortAirports,
  terminalDisplayName,
  type AirportActivity,
  type AirportFilters,
  type AirportSort,
  type TerminalSelection,
} from '../lib/airport-database';
import { researchDate } from '../lib/terminal-research';
import { errorText, loadAirportDatabase, type DatabaseAirport } from '../services/airport-database.service';
import { loadAirportActivity } from '../services/tenders.service';

type View = 'airports' | 'terminals';
type LoadState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; airports: DatabaseAirport[] };

const pageSizes = [5, 10, 20, 50] as const;
const control =
  'h-[2.25rem] rounded-md border border-border bg-background px-300 text-300 text-foreground focus-visible:outline-2 focus-visible:outline-primary';

export function AirportDatabasePage({
  selected,
  onSelect,
}: {
  selected: TerminalSelection | null;
  onSelect: (selection: TerminalSelection | null) => void;
}) {
  const [state, setState] = useState<LoadState>({ status: 'loading' });
  const [filters, setFilters] = useState<AirportFilters>(emptyFilters);
  const [sort, setSort] = useState<AirportSort>('activity');
  const [view, setView] = useState<View>('airports');
  const [pageSize, setPageSize] = useState<number>(10);
  const [page, setPage] = useState(1);
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());
  const [activity, setActivity] = useState<ReadonlyMap<string, AirportActivity>>(new Map());
  const [activityError, setActivityError] = useState('');

  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    loadAirportDatabase().then(
      (airports) => {
        if (!active) return;
        setState({ status: 'ready', airports });
        const terminalAirports = new Map(airports.flatMap((airport) => airport.terminals.map((terminal) => [terminal.id, airport.id] as const)));
        loadAirportActivity(terminalAirports).then(
          (result) => { if (active) { setActivity(result); setActivityError(''); } },
          (error: unknown) => { if (active) setActivityError(errorText(error)); }
        );
      },
      (error: unknown) => active && setState({ status: 'error', message: errorText(error) })
    );
    return () => {
      active = false;
    };
  }, [attempt]);

  const retry = () => {
    setState({ status: 'loading' });
    setAttempt((count) => count + 1);
  };

  const airports = useMemo(() => (state.status === 'ready' ? state.airports : []), [state]);
  const countries = useMemo(
    () => [...new Set(airports.map((airport) => airport.countryName))].sort((a, b) => a.localeCompare(b)),
    [airports]
  );
  const visibleAirports = useMemo(
    () => sortAirports(filterAirports(airports, filters), sort, activity),
    [airports, filters, sort, activity]
  );
  const visibleTerminals = useMemo(
    () =>
      visibleAirports.flatMap((airport) =>
        matchingTerminals(airport, filters).map((terminal) => ({ airport, terminal }))
      ),
    [visibleAirports, filters]
  );
  const totalTerminals = airports.reduce((sum, airport) => sum + airport.terminals.length, 0);

  const rowCount = view === 'airports' ? visibleAirports.length : visibleTerminals.length;
  const pageCount = Math.max(1, Math.ceil(rowCount / pageSize));
  const currentPage = Math.min(page, pageCount);
  const start = (currentPage - 1) * pageSize;

  const updateFilters = (patch: Partial<AirportFilters>) => {
    setFilters((current) => ({ ...current, ...patch }));
    setPage(1);
  };
  const toggle = (id: string) =>
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  if (selected) {
    return (
      <TerminalDetails
        key={selected.terminal.id}
        airport={selected.airport}
        onBack={() => onSelect(null)}
        onSelectTerminal={(terminal) => onSelect({ airport: selected.airport, terminal })}
        terminal={selected.terminal}
      />
    );
  }

  const filtered = Object.values(filters).some(Boolean);

  return (
    <section aria-labelledby="airports-heading" className="grid gap-500 text-300 leading-300">
      <header className="flex flex-wrap items-end justify-between gap-400">
        <div className="grid gap-100">
          <h1 className="font-heading text-hero-700 font-semibold leading-hero-700 text-foreground" id="airports-heading">
            Airports database
          </h1>
          <p className="text-muted-foreground">Browse airports and open any terminal for its details.</p>
        </div>
        {state.status === 'ready' && (
          <dl className="flex gap-500" aria-label="Database totals">
            <Stat label="Airports" value={airports.length} />
            <Stat label="Terminals" value={totalTerminals} />
            <Stat label="Countries" value={countries.length} />
          </dl>
        )}
      </header>

      {state.status === 'loading' && (
        <p aria-live="polite" className="rounded-xl border border-border bg-card p-600 text-muted-foreground" role="status">
          Loading airports…
        </p>
      )}

      {state.status === 'error' && (
        <div className="grid gap-300 rounded-xl border border-destructive bg-card p-500" role="alert">
          <p className="font-semibold text-foreground">The airports database could not be loaded.</p>
          <p className="text-muted-foreground">{state.message}</p>
          <button className={`${control} w-fit inline-flex items-center gap-200`} onClick={retry} type="button">
            <RefreshCw aria-hidden="true" className="icon-size-200" /> Try again
          </button>
        </div>
      )}

      {state.status === 'ready' && airports.length === 0 && (
        <p className="rounded-xl border border-border bg-card p-600 text-muted-foreground">
          The airports database is empty.
        </p>
      )}

      {state.status === 'ready' && airports.length > 0 && (
        <>
          {activityError && (
            <p className="rounded-md border border-destructive p-300 text-200" role="alert">
              Latest-activity dates could not be loaded, so activity sorting is unavailable: {activityError}
            </p>
          )}
          <div className="grid gap-300 rounded-xl border border-border bg-card p-400 md:grid-cols-2 xl:grid-cols-6">
            <label className="grid gap-100 xl:col-span-2">
              <span className="text-200 text-muted-foreground">Search</span>
              <span className="relative">
                <Search aria-hidden="true" className="icon-size-200 absolute left-300 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <input
                  className={`${control} w-full pl-[2rem]`}
                  onChange={(event) => updateFilters({ query: event.target.value })}
                  placeholder="Airport, IATA code, country or terminal"
                  type="search"
                  value={filters.query}
                />
              </span>
            </label>
            <Select label="Region" onChange={(region) => updateFilters({ region: region as AirportFilters['region'] })} value={filters.region}>
              <option value="">All regions</option>
              {airportRegions.map((region) => <option key={region} value={region}>{airportRegionLabels[region]}</option>)}
            </Select>
            <Select label="Country" onChange={(country) => updateFilters({ country })} value={filters.country}>
              <option value="">All countries</option>
              {countries.map((country) => <option key={country} value={country}>{country}</option>)}
            </Select>
            <Select label="Annual passengers" onChange={(size) => updateFilters({ size: size as AirportFilters['size'] })} value={filters.size}>
              <option value="">Any size</option>
              {passengerSizeBands.map((band) => <option key={band} value={band}>{passengerSizeLabels[band]}</option>)}
            </Select>
            <Select label="Traffic" onChange={(traffic) => updateFilters({ traffic: traffic as AirportFilters['traffic'] })} value={filters.traffic}>
              <option value="">Any traffic</option>
              {trafficTypes.map((type) => <option key={type} value={type}>{trafficTypeLabels[type]}</option>)}
            </Select>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-300">
            <div aria-label="Table view" className="inline-flex rounded-md border border-border p-100" role="group">
              {(['airports', 'terminals'] as const).map((option) => (
                <button
                  aria-pressed={view === option}
                  className={`rounded-sm px-300 py-100 ${view === option ? 'bg-primary text-primary-foreground' : 'text-foreground hover:bg-muted'}`}
                  key={option}
                  onClick={() => {
                    setView(option);
                    setPage(1);
                  }}
                  type="button"
                >
                  {option === 'airports' ? 'Airports' : 'All terminals'}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-300">
              {filtered && (
                <button className="text-primary hover:underline" onClick={() => updateFilters(emptyFilters)} type="button">
                  Clear filters
                </button>
              )}
              <label className="flex items-center gap-200">
                <span className="text-200 text-muted-foreground">Sort by</span>
                <select className={control} onChange={(event) => setSort(event.target.value as AirportSort)} value={sort}>
                  <option value="activity">Latest developments & tenders</option>
                  <option value="name">Airport name</option>
                  <option value="passengers">Annual passengers (largest first)</option>
                  <option value="country">Country</option>
                </select>
              </label>
            </div>
          </div>

          {rowCount === 0 ? (
            <p className="rounded-xl border border-border bg-card p-600 text-muted-foreground">
              No {view === 'airports' ? 'airports' : 'terminals'} match these filters.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-border bg-card">
              {view === 'airports' ? (
                <table className="w-full min-w-[48rem] border-collapse text-left">
                  <thead className="bg-muted text-200 text-muted-foreground">
                    <tr>
                      <Th>Airport</Th><Th>IATA</Th><Th>Country</Th><Th>Region</Th><Th>Annual passengers</Th><Th>Terminals</Th><Th>Latest activity</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleAirports.slice(start, start + pageSize).map((airport) => {
                      const open = expanded.has(airport.id);
                      const terminals = matchingTerminals(airport, filters);
                      return (
                        <Fragment key={airport.id}>
                          <tr className="border-t border-border">
                            <td className="px-400 py-300">
                              <button
                                aria-expanded={open}
                                className="inline-flex items-center gap-200 text-left font-semibold text-foreground hover:text-primary"
                                onClick={() => toggle(airport.id)}
                                type="button"
                              >
                                {open ? <ChevronDown aria-hidden="true" className="icon-size-200" /> : <ChevronRight aria-hidden="true" className="icon-size-200" />}
                                {airport.name}
                              </button>
                            </td>
                            <td className="px-400 py-300 font-mono">{airport.iataCode}</td>
                            <td className="px-400 py-300">{airport.countryName}</td>
                            <td className="px-400 py-300">{airportRegionLabels[airport.region]}</td>
                            <td className="px-400 py-300">{passengerSizeLabels[airport.passengerSize]}</td>
                            <td className="px-400 py-300">{airport.terminals.length}</td>
                            <td className="px-400 py-300 text-200"><ActivityCell activity={activity.get(airport.id)} /></td>
                          </tr>
                          {open && (
                            <tr className="bg-muted/40">
                              <td className="px-400 py-300" colSpan={7}>
                                <ul aria-label={`${airport.name} terminals`} className="grid gap-200 sm:grid-cols-2 lg:grid-cols-3">
                                  {terminals.map((terminal) => (
                                    <li key={terminal.id}>
                                      <button
                                        className="flex w-full items-center justify-between gap-300 rounded-md border border-border bg-card px-300 py-200 text-left hover:border-primary"
                                        onClick={() => onSelect({ airport, terminal })}
                                        type="button"
                                      >
                                        <span className="grid gap-100">
                                          <span className="font-semibold text-primary">{terminalDisplayName(terminal.name)}</span>
                                          <TrafficBadges terminal={terminal} />
                                        </span>
                                        <ChevronRight aria-hidden="true" className="icon-size-200 text-muted-foreground" />
                                      </button>
                                    </li>
                                  ))}
                                </ul>
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      );
                    })}
                  </tbody>
                </table>
              ) : (
                <table className="w-full min-w-[48rem] border-collapse text-left">
                  <thead className="bg-muted text-200 text-muted-foreground">
                    <tr><Th>Terminal</Th><Th>Airport</Th><Th>IATA</Th><Th>Country</Th><Th>Traffic</Th></tr>
                  </thead>
                  <tbody>
                    {visibleTerminals.slice(start, start + pageSize).map(({ airport, terminal }) => (
                      <tr className="border-t border-border" key={terminal.id}>
                        <td className="px-400 py-300">
                          <button className="font-semibold text-primary hover:underline" onClick={() => onSelect({ airport, terminal })} type="button">
                            {terminalDisplayName(terminal.name)}
                          </button>
                        </td>
                        <td className="px-400 py-300">{airport.name}</td>
                        <td className="px-400 py-300 font-mono">{airport.iataCode}</td>
                        <td className="px-400 py-300">{airport.countryName}</td>
                        <td className="px-400 py-300"><TrafficBadges terminal={terminal} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {rowCount > 0 && (
            <nav aria-label="Pagination" className="flex flex-wrap items-center justify-between gap-300">
              <p aria-live="polite" className="text-muted-foreground">
                Showing {start + 1}–{Math.min(start + pageSize, rowCount)} of {rowCount} {view === 'airports' ? 'airports' : 'terminals'}
              </p>
              <div className="flex flex-wrap items-center gap-300">
                <label className="flex items-center gap-200">
                  <span className="text-200 text-muted-foreground">Rows per page</span>
                  <select
                    className={control}
                    onChange={(event) => {
                      setPageSize(Number(event.target.value));
                      setPage(1);
                    }}
                    value={pageSize}
                  >
                    {pageSizes.map((size) => <option key={size} value={size}>{size}</option>)}
                  </select>
                </label>
                <button aria-label="Previous page" className={`${control} disabled:opacity-50`} disabled={currentPage <= 1} onClick={() => setPage(currentPage - 1)} type="button">
                  <ChevronLeft aria-hidden="true" className="icon-size-200" />
                </button>
                <span>Page {currentPage} of {pageCount}</span>
                <button aria-label="Next page" className={`${control} disabled:opacity-50`} disabled={currentPage >= pageCount} onClick={() => setPage(currentPage + 1)} type="button">
                  <ChevronRight aria-hidden="true" className="icon-size-200" />
                </button>
              </div>
            </nav>
          )}
        </>
      )}
    </section>
  );
}

function ActivityCell({ activity }: { activity: AirportActivity | undefined }) {
  if (!activity || (!activity.researchAt && !activity.tenderAt)) return <span className="text-muted-foreground">—</span>;
  return (
    <span className="grid gap-100 whitespace-nowrap">
      {activity.tenderAt && <span>Tender found {researchDate(activity.tenderAt)}{activity.openTenders > 0 && <span className="ml-200 rounded-sm bg-primary/15 px-200 font-semibold text-primary">{activity.openTenders} open</span>}</span>}
      {activity.researchAt && <span className="text-muted-foreground">Developments {researchDate(activity.researchAt)}</span>}
    </span>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="grid">
      <dt className="text-200 text-muted-foreground">{label}</dt>
      <dd className="text-500 font-semibold text-foreground">{value.toLocaleString()}</dd>
    </div>
  );
}

function Th({ children }: { children: ReactNode }) {
  return <th className="px-400 py-300 font-semibold" scope="col">{children}</th>;
}

function Select({
  label,
  value,
  onChange,
  children,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  children: ReactNode;
}) {
  return (
    <label className="grid gap-100">
      <span className="text-200 text-muted-foreground">{label}</span>
      <select className={control} onChange={(event) => onChange(event.target.value)} value={value}>
        {children}
      </select>
    </label>
  );
}
