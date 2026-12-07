export const passengerSizeBands = [
  'under-2m',
  '2-5m',
  '5-15m',
  '15-25m',
  '25-40m',
  'over-40m',
] as const;
export type PassengerSizeBand = (typeof passengerSizeBands)[number];

export const passengerSizeLabels: Record<PassengerSizeBand, string> = {
  'under-2m': 'Under 2M',
  '2-5m': '2–5M',
  '5-15m': '5–15M',
  '15-25m': '15–25M',
  '25-40m': '25–40M',
  'over-40m': 'Over 40M',
};

export const airportRegions = [
  'africa',
  'asia-pacific',
  'europe',
  'latin-america-caribbean',
  'middle-east',
  'north-america',
] as const;
export type AirportRegion = (typeof airportRegions)[number];

export const airportRegionLabels: Record<AirportRegion, string> = {
  africa: 'Africa',
  'asia-pacific': 'Asia Pacific',
  europe: 'Europe',
  'latin-america-caribbean': 'Latin America & Caribbean',
  'middle-east': 'Middle East',
  'north-america': 'North America',
};

export const trafficTypes = ['domestic', 'international', 'schengen', 'transborder'] as const;
export type TrafficType = (typeof trafficTypes)[number];

export const trafficTypeLabels: Record<TrafficType, string> = {
  domestic: 'Domestic',
  international: 'International',
  schengen: 'Schengen',
  transborder: 'Transborder (US)',
};

export interface AirportRecord {
  id: string;
  iataCode: string;
  name: string;
  passengerSize: PassengerSizeBand;
  region: AirportRegion;
  countryCode: string;
  countryName: string;
}

export interface TerminalRecord {
  id: string;
  name: string;
  terminalKey: string;
  domestic: boolean;
  international: boolean;
  schengen: boolean;
  transborder: boolean;
  airport_id: string;
}

/** Natural key that keeps one row per airport terminal. */
export function terminalKey(iataCode: string, terminalName: string): string {
  return `${iataCode.trim().toUpperCase()}|${terminalName.trim().toUpperCase()}`;
}
