import {
  authenticated,
  date,
  entity,
  int,
  set,
  text,
  uuid,
} from '@microsoft/rayfin-core';

/** One manually started run of the Foundry terminal research agent. */
@entity()
@authenticated('*')
export class ResearchRun {
  @uuid() id!: string;
  @set('europe', 'united-states', 'worldwide')
  region!: 'europe' | 'united-states' | 'worldwide';
  @text({ min: 1, max: 120 }) area!: string;
  @text({ max: 200 }) foundryResponseId!: string;
  @int() step!: number;
  @set('running', 'completed', 'failed')
  status!: 'running' | 'completed' | 'failed';
  @int() proposalCount!: number;
  @int() skippedCount!: number;
  @text({ optional: true, max: 40 }) coverage?: string | null;
  @text({ optional: true, max: 2000 }) limitations?: string | null;
  @text({ optional: true, max: 1000 }) errorMessage?: string | null;
  @text({ max: 200 }) startedBy!: string;
  @date() startedAt!: Date;
  @date({ optional: true }) completedAt?: Date | null;
}
