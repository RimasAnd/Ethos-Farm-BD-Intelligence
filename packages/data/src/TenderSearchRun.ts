import { authenticated, date, entity, int, one, set, text, uuid } from '@microsoft/rayfin-core';
import type { TenderRunStatus } from '@rayfin-app/shared';
import { Airport } from './Airport.js';

@entity()
@authenticated('*')
export class TenderSearchRun {
  @uuid() id!: string;
  @uuid() batchId!: string;
  @uuid() airport_id!: string;
  @one(() => Airport) airport!: Airport;
  @text({ max: 80, unique: true }) activeKey!: string;
  @text({ max: 200 }) airportName!: string;
  @text({ max: 3 }) iataCode!: string;
  @text({ max: 100 }) verticalsJson!: string;
  @text({ max: 4000 }) terminalIdsJson!: string;
  @text({ max: 4000 }) criteriaJson!: string;
  @date() requestedAt!: Date;
  @text({ max: 35 }) completedAt!: string;
  @set('queued', 'running', 'completed', 'partial', 'failed', 'cancelled') status!: TenderRunStatus;
  @text({ max: 140 }) responseId!: string;
  @int() step!: number;
  @text({ max: 20 }) agentVersion!: string;
  @text({ max: 4000 }) reportJson!: string;
  @text({ max: 4000 }) reportPart02!: string;
  @text({ max: 4000 }) reportPart03!: string;
  @text({ max: 4000 }) reportPart04!: string;
  @text({ max: 4000 }) reportPart05!: string;
  @text({ max: 4000 }) reportPart06!: string;
  @text({ max: 4000 }) reportPart07!: string;
  @text({ max: 4000 }) reportPart08!: string;
  @text({ max: 4000 }) reportPart09!: string;
  @text({ max: 4000 }) reportPart10!: string;
  @text({ max: 4000 }) reportPart11!: string;
  @text({ max: 4000 }) reportPart12!: string;
  @text({ max: 4000 }) reportPart13!: string;
  @text({ max: 4000 }) reportPart14!: string;
  @text({ max: 4000 }) reportPart15!: string;
  @text({ max: 1000 }) errorMessage!: string;
}
