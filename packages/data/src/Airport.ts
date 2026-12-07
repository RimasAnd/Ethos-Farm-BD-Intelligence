import { authenticated, entity, many, set, text, uuid } from '@microsoft/rayfin-core';

import { Terminal } from './Terminal.js';

/** A passenger airport in the Ethos Farm airport database, keyed by IATA code. */
@entity()
@authenticated('*')
export class Airport {
  @uuid() id!: string;
  @text({ min: 3, max: 3, unique: true }) iataCode!: string;
  @text({ min: 1, max: 200 }) name!: string;
  @set('under-2m', '2-5m', '5-15m', '15-25m', '25-40m', 'over-40m')
  passengerSize!: 'under-2m' | '2-5m' | '5-15m' | '15-25m' | '25-40m' | 'over-40m';
  @set('africa', 'asia-pacific', 'europe', 'latin-america-caribbean', 'middle-east', 'north-america')
  region!:
    | 'africa'
    | 'asia-pacific'
    | 'europe'
    | 'latin-america-caribbean'
    | 'middle-east'
    | 'north-america';
  @text({ min: 2, max: 2 }) countryCode!: string;
  @text({ min: 1, max: 100 }) countryName!: string;
  @many(() => Terminal) terminals?: Terminal[];
}
