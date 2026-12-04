import {
  authenticated,
  date,
  entity,
  one,
  set,
  text,
  uuid,
} from '@microsoft/rayfin-core';

import { Airport } from './Airport.js';

/** An individual passenger terminal of an approved airport. */
@entity()
@authenticated('*')
export class Terminal {
  @uuid() id!: string;
  @text({ min: 1, max: 120 }) name!: string;
  @set('operational', 'under-construction', 'closed', 'unconfirmed')
  terminalStatus!: 'operational' | 'under-construction' | 'closed' | 'unconfirmed';
  @text({ optional: true, max: 300 }) notes?: string | null;
  @text({ max: 1000 }) sourceUrls!: string;
  @text({ max: 200 }) approvedBy!: string;
  @date() approvedAt!: Date;
  @date() updatedAt!: Date;
  @one(() => Airport) airport!: Airport;
}
