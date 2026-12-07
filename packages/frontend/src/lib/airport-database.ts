import {
  passengerSizeBands,
  trafficTypes,
  type AirportRegion,
  type PassengerSizeBand,
  type TerminalRecord,
  type TrafficType,
} from '@rayfin-app/shared';

import type { DatabaseAirport } from '../services/airport-database.service';

export interface TerminalSelection {
  airport: DatabaseAirport;
  terminal: TerminalRecord;
}

export type AirportSort = 'activity' | 'name' | 'passengers' | 'country';
/** Latest saved terminal research and tender discovery per airport (ISO timestamps). */
export interface AirportActivity { researchAt: string | null; tenderAt: string | null; openTenders: number }
export function latestActivity(activity: AirportActivity | undefined): string {
  const values = [activity?.researchAt, activity?.tenderAt].filter((value): value is string => !!value);
  return values.sort().at(-1) ?? '';
}

export interface AirportFilters {
  query: string;
  region: AirportRegion | '';
  country: string;
  size: PassengerSizeBand | '';
  traffic: TrafficType | '';
}

export const emptyFilters: AirportFilters = { query: '', region: '', country: '', size: '', traffic: '' };

export function terminalTraffic(terminal: TerminalRecord): TrafficType[] {
  return trafficTypes.filter((type) => terminal[type]);
}

/** Bare numbers such as "2" read better as "Terminal 2"; other names are shown as recorded. */
export function terminalDisplayName(name: string): string {
  return /^\d+$/.test(name.trim()) ? `Terminal ${name.trim()}` : name;
}

function airportMatches(airport: DatabaseAirport, needle: string): boolean {
  return [airport.name, airport.iataCode, airport.countryName, airport.countryCode]
    .some((value) => value.toLowerCase().includes(needle));
}

function terminalMatches(terminal: TerminalRecord, needle: string): boolean {
  return terminal.name.toLowerCase().includes(needle) || terminalDisplayName(terminal.name).toLowerCase().includes(needle);
}

/** Terminals of an airport that satisfy the search text and traffic filter. */
export function matchingTerminals(airport: DatabaseAirport, filters: AirportFilters): TerminalRecord[] {
  const needle = filters.query.trim().toLowerCase();
  const airportHit = !needle || airportMatches(airport, needle);
  return airport.terminals.filter((terminal) =>
    (airportHit || terminalMatches(terminal, needle)) && (!filters.traffic || terminal[filters.traffic])
  );
}

export function filterAirports(airports: readonly DatabaseAirport[], filters: AirportFilters): DatabaseAirport[] {
  const needle = filters.query.trim().toLowerCase();
  return airports.filter((airport) =>
    (!filters.region || airport.region === filters.region) &&
    (!filters.country || airport.countryName === filters.country) &&
    (!filters.size || airport.passengerSize === filters.size) &&
    (!needle || airportMatches(airport, needle) || airport.terminals.some((terminal) => terminalMatches(terminal, needle))) &&
    (!filters.traffic || airport.terminals.some((terminal) => terminal[filters.traffic as TrafficType]))
  );
}

export function sortAirports(
  airports: readonly DatabaseAirport[],
  sort: AirportSort,
  activity: ReadonlyMap<string, AirportActivity> = new Map(),
): DatabaseAirport[] {
  const byName = (a: DatabaseAirport, b: DatabaseAirport) => a.name.localeCompare(b.name);
  return [...airports].sort((a, b) => {
    if (sort === 'activity') {
      return latestActivity(activity.get(b.id)).localeCompare(latestActivity(activity.get(a.id))) ||
        passengerSizeBands.indexOf(b.passengerSize) - passengerSizeBands.indexOf(a.passengerSize) || byName(a, b);
    }
    if (sort === 'passengers') {
      return passengerSizeBands.indexOf(b.passengerSize) - passengerSizeBands.indexOf(a.passengerSize) || byName(a, b);
    }
    if (sort === 'country') return a.countryName.localeCompare(b.countryName) || byName(a, b);
    return byName(a, b);
  });
}
