import { UserDataFunctions } from '@microsoft/fabric-user-data-functions';
import {
  advanceResearch,
  startResearch,
  type AdvanceResearchResult,
  type FoundryContext,
  type StartResearchResult,
} from './terminal-research.js';
import { createTenderBatch, advanceTenderSearch, cancelTenderSearch, verifyTenderLead } from './tender-research.js';
import type { CreateTenderBatchResult, AdvanceTenderSearchResult, CancelTenderSearchResult, VerifyTenderLeadResult } from '@rayfin-app/shared';

const udf = new UserDataFunctions();

udf.func('createTenderBatch',
  async (ctx: FoundryContext, requestJson: string): Promise<CreateTenderBatchResult> => createTenderBatch(ctx, requestJson), []);
udf.func('advanceTenderSearch',
  async (ctx: FoundryContext, runId: string): Promise<AdvanceTenderSearchResult> => advanceTenderSearch(ctx, runId), []);
udf.func('cancelTenderSearch',
  async (ctx: FoundryContext, runId: string): Promise<CancelTenderSearchResult> => cancelTenderSearch(ctx, runId), []);
udf.func('verifyTenderLead',
  async (ctx: FoundryContext, leadId: string): Promise<VerifyTenderLeadResult> => verifyTenderLead(ctx, leadId), []);

// Keep the deployed interface compatible: area is now the canonical terminal
// key, region is its airport region, and the retired exclusion input stays empty.
udf.func(
  'startTerminalResearch',
  async (ctx: FoundryContext, region: string, area: string, skipCodes: string): Promise<StartResearchResult> =>
    startResearch(ctx, region, area, skipCodes),
  []
);

udf.func(
  'advanceTerminalResearch',
  async (ctx: FoundryContext, responseId: string, step: number): Promise<AdvanceResearchResult> =>
    advanceResearch(ctx, responseId, step),
  []
);
