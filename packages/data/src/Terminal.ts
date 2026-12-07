import { authenticated, boolean, entity, one, text, uuid } from '@microsoft/rayfin-core';

import { Airport } from './Airport.js';

/** A passenger terminal and the traffic types it serves. */
@entity()
@authenticated('*')
export class Terminal {
  @uuid() id!: string;
  @text({ min: 1, max: 60 }) name!: string;
  /** `IATA|TERMINAL`, unique so each airport terminal is stored once. */
  @text({ min: 3, max: 70, unique: true }) terminalKey!: string;
  @boolean() domestic!: boolean;
  @boolean() international!: boolean;
  @boolean() schengen!: boolean;
  @boolean() transborder!: boolean;
  @uuid() airport_id!: string;
  @one(() => Airport) airport!: Airport;
}
