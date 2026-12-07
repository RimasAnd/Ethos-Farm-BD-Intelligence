import type { AirportRecord, TerminalRecord } from '@rayfin-app/shared';

import { getRayfinClient } from '@/lib/rayfin-client';

const PAGE_SIZE = 1_000;

export interface DatabaseAirport extends AirportRecord {
  terminals: TerminalRecord[];
}

const airportFields = [
  'id',
  'iataCode',
  'name',
  'passengerSize',
  'region',
  'countryCode',
  'countryName',
] as const;

const terminalFields = [
  'id',
  'name',
  'terminalKey',
  'domestic',
  'international',
  'schengen',
  'transborder',
  'airport_id',
] as const;

interface PagedQuery<T> {
  first(count: number): {
    after(cursor: string): { executePaginated(): Promise<Page<T>> };
    executePaginated(): Promise<Page<T>>;
  };
}

interface Page<T> {
  items: T[];
  endCursor?: string | null;
  hasNextPage: boolean;
}

async function readAll<T>(query: PagedQuery<T>): Promise<T[]> {
  const rows: T[] = [];
  let cursor: string | null | undefined;
  do {
    const page = cursor
      ? await query.first(PAGE_SIZE).after(cursor).executePaginated()
      : await query.first(PAGE_SIZE).executePaginated();
    rows.push(...page.items);
    cursor = page.hasNextPage ? page.endCursor : null;
  } while (cursor);
  return rows;
}

export async function loadAirportDatabase(): Promise<DatabaseAirport[]> {
  const client = await getRayfinClient();
  const [airports, terminals] = await Promise.all([
    readAll(client.data.Airport.select([...airportFields]).orderBy({ name: 'asc' })),
    readAll(client.data.Terminal.select([...terminalFields]).orderBy({ name: 'asc' })),
  ]);
  const byAirport = new Map<string, TerminalRecord[]>();
  for (const terminal of terminals as TerminalRecord[]) {
    const list = byAirport.get(terminal.airport_id) ?? [];
    list.push(terminal);
    byAirport.set(terminal.airport_id, list);
  }
  return (airports as AirportRecord[]).map((airport) => ({
    ...airport,
    terminals: (byAirport.get(airport.id) ?? []).sort((a, b) =>
      a.name.localeCompare(b.name, undefined, { numeric: true })
    ),
  }));
}

export function errorText(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === 'string' && error) return error;
  return 'An unexpected error occurred.';
}
