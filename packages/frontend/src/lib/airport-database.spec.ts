import type { TerminalRecord } from '@rayfin-app/shared';
import { describe, expect, it } from 'vitest';

import type { DatabaseAirport } from '../services/airport-database.service';
import { emptyFilters, filterAirports, matchingTerminals, sortAirports, terminalDisplayName } from './airport-database';

const t = (name: string, traffic: Partial<TerminalRecord> = {}): TerminalRecord => ({
  id: name,
  name,
  terminalKey: name,
  domestic: false,
  international: false,
  schengen: false,
  transborder: false,
  airport_id: 'a',
  ...traffic,
});

const airport = (iataCode: string, name: string, passengerSize: DatabaseAirport['passengerSize'], terminals: TerminalRecord[]): DatabaseAirport => ({
  id: iataCode,
  iataCode,
  name,
  passengerSize,
  region: 'europe',
  countryCode: 'GB',
  countryName: 'United Kingdom',
  terminals,
});

const lhr = airport('LHR', 'Heathrow', 'over-40m', [t('2', { schengen: true }), t('5', { international: true })]);
const bhx = airport('BHX', 'Birmingham', '5-15m', [t('Main', { international: true })]);

describe('airport database helpers', () => {
  it('labels bare numeric terminal names and keeps other names as recorded', () => {
    expect(terminalDisplayName('2')).toBe('Terminal 2');
    expect(terminalDisplayName('T1-CD')).toBe('T1-CD');
  });

  it('matches airports by terminal name and narrows terminals by traffic', () => {
    expect(filterAirports([lhr, bhx], { ...emptyFilters, query: 'terminal 5' })).toEqual([lhr]);
    expect(matchingTerminals(lhr, { ...emptyFilters, query: 'terminal 5' }).map((x) => x.name)).toEqual(['5']);
    expect(filterAirports([lhr, bhx], { ...emptyFilters, traffic: 'schengen' })).toEqual([lhr]);
    expect(matchingTerminals(lhr, { ...emptyFilters, traffic: 'schengen' }).map((x) => x.name)).toEqual(['2']);
  });

  it('sorts by passenger band largest first', () => {
    expect(sortAirports([bhx, lhr], 'passengers').map((x) => x.iataCode)).toEqual(['LHR', 'BHX']);
    expect(sortAirports([lhr, bhx], 'name').map((x) => x.iataCode)).toEqual(['BHX', 'LHR']);
  });
});
