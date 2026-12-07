import { authenticated, date, entity, int, one, set, text, uuid } from '@microsoft/rayfin-core';
import type { ResearchStatus } from '@rayfin-app/shared';
import { Terminal } from './Terminal.js';

@entity()
@authenticated('*')
export class TerminalResearchRun {
  @uuid() id!: string;
  @uuid() terminal_id!: string;
  @one(() => Terminal) terminal!: Terminal;
  // Active runs use the terminal ID; finished runs use their own ID.
  @text({ min: 1, max: 80, unique: true }) activeKey!: string;
  @text({ max: 200 }) airportName!: string;
  @text({ min: 3, max: 3 }) iataCode!: string;
  @text({ max: 60 }) terminalName!: string;
  @text({ max: 70 }) terminalKey!: string;
  @date() requestedAt!: Date;
  @text({ max: 35 }) completedAt!: string;
  @text({ max: 35 }) since!: string;
  @set('starting', 'running', 'completed', 'partial', 'failed') status!: ResearchStatus;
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
