import { authenticated, date, entity, set, text, uuid } from '@microsoft/rayfin-core';
import type { AirportRegion, PortalCoverage } from '@rayfin-app/shared';

@entity()
@authenticated('*')
export class TenderPortal {
  @uuid() id!: string;
  @text({ max: 200 }) name!: string;
  @text({ max: 2000 }) url!: string;
  @text({ max: 2000 }) description!: string;
  @set('worldwide', 'region', 'countries') coverage!: PortalCoverage;
  @text({ max: 40 }) region!: AirportRegion | '';
  @text({ max: 400 }) countryCodes!: string;
  @text({ max: 400 }) airportCodes!: string;
  @text({ max: 200 }) languages!: string;
  @text({ max: 2000 }) notes!: string;
  @set('enabled', 'disabled') status!: 'enabled' | 'disabled';
  @date() updatedAt!: Date;
}
