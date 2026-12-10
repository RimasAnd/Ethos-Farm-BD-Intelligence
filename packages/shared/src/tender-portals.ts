import { airportRegions, type AirportRecord, type AirportRegion } from './airport-database.js';
import { tenderUrl } from './tenders.js';

export type PortalCoverage = 'worldwide' | 'region' | 'countries';
export interface TenderPortalInput {
  name: string;
  url: string;
  description: string;
  coverage: PortalCoverage;
  region: AirportRegion | '';
  countryCodes: string;
  airportCodes: string;
  languages: string;
  notes: string;
  status: 'enabled' | 'disabled';
}
export interface TenderPortalRecord extends TenderPortalInput {
  id: string;
  updatedAt: string;
}
export const tenderPortalFields = [
  'id', 'name', 'url', 'description', 'coverage', 'region', 'countryCodes', 'airportCodes', 'languages', 'notes', 'status', 'updatedAt',
] as const;

function text(value: string, limit: number, label: string, required = false): string {
  if (typeof value !== 'string' || value.length > limit || (required && !value.trim())) {
    throw new Error(`${label} ${required ? 'is required and ' : ''}must be at most ${limit} characters.`);
  }
  return value.trim();
}
function codes(value: string, length: number, label: string): string {
  const input = text(value, 400, label);
  if (!input) return '';
  const items = [...new Set(input.split(',').map(code => code.trim().toUpperCase()))];
  if (items.some(code => !new RegExp(`^[A-Z]{${length}}$`).test(code))) {
    throw new Error(`${label} must be comma-separated ${length}-letter codes.`);
  }
  return text(items.join(', '), 400, label);
}
export function validateTenderPortal(input: TenderPortalInput): TenderPortalInput {
  const url = new URL(tenderUrl(input.url));
  if (url.protocol !== 'https:' || url.hostname === 'localhost' || !url.hostname.includes('.') ||
      /^\d+\.\d+\.\d+\.\d+$/.test(url.hostname) || url.hostname.startsWith('[') ||
      /\.(local|internal)$/.test(url.hostname)) throw new Error('Use a public HTTPS portal URL, not a local address.');
  if (![ 'worldwide', 'region', 'countries' ].includes(input.coverage)) throw new Error('Choose portal coverage.');
  if (!['enabled', 'disabled'].includes(input.status)) throw new Error('Choose a valid portal status.');
  const region = input.coverage === 'region' ? input.region : '';
  if (input.coverage === 'region' && !airportRegions.some(item => item === region)) throw new Error('Choose a region.');
  const countryCodes = input.coverage === 'countries' ? codes(input.countryCodes, 2, 'Country codes') : '';
  if (input.coverage === 'countries' && !countryCodes) throw new Error('Enter at least one country code.');
  return {
    name: text(input.name, 200, 'Name', true), url: text(url.href, 2000, 'Portal URL', true),
    description: text(input.description, 2000, 'Description'), coverage: input.coverage, region, countryCodes,
    airportCodes: codes(input.airportCodes, 3, 'Airport codes'), languages: text(input.languages, 200, 'Languages'),
    notes: text(input.notes, 2000, 'Notes'), status: input.status,
  };
}
export function matchingTenderPortals(portals: readonly TenderPortalRecord[], airport: Pick<AirportRecord, 'iataCode' | 'region' | 'countryCode'>): TenderPortalRecord[] {
  const rank = (portal: TenderPortalRecord) => portal.airportCodes ? 0 : portal.coverage === 'countries' ? 1 : portal.coverage === 'region' ? 2 : 3;
  return portals.filter(portal => portal.status === 'enabled' &&
    (!portal.airportCodes || portal.airportCodes.split(',').map(code => code.trim()).includes(airport.iataCode.toUpperCase())) &&
    (portal.coverage === 'worldwide' || (portal.coverage === 'region' && portal.region === airport.region) ||
      (portal.coverage === 'countries' && portal.countryCodes.split(',').map(code => code.trim()).includes(airport.countryCode.toUpperCase()))))
    .sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
}
