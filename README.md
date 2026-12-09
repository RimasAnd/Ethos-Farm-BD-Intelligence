# Ethos Farm BD Intelligence

An initial Microsoft Fabric App for business development intelligence, focused
on aviation procurement and commercial opportunities. The application uses the
Rayfin Universal App scaffold with a React, TypeScript and Vite frontend.

The interface is named **BP APP**. The top-left identity shows
a UTC date-based build version (`vYYYYMMDD.HHmmss`) and its exact UTC build time.
Vite stamps these into each build automatically; refreshing the page does not
change them. Release details move into the top bar when the sidebar is collapsed
or the screen is narrow. This is the app build version, not the research agent version.

## Current phase

The **Airports database** page lists 379 passenger airports and 667
terminals in 96 countries, stored in the app's Fabric SQL database. Each
airport has its IATA code, name, annual passenger band, region and country.
Each terminal records the traffic it serves: domestic, international, Schengen
or transborder (US).

- Search by airport, IATA code, country or terminal, and filter by region,
  country, annual passengers and traffic type.
- Switch between an airports table with expandable terminal lists and an
  all-terminals table. Both tables have adjustable paging.
- Open any terminal for its details, the airport facts and links to the
  airport's other terminals. Returning keeps the filters, expanded rows and page.

Airport and terminal records are read-only in the app. Each terminal has a
research workspace with compact operational facts, sourced developments and
dated reports. Run research manually; no scheduled monitoring is implied.

## Company Knowledge

The shared Company Knowledge page organises editable records into CX / EX
Consultancy, Learning, Innovations, Data & Insights, and People Solutions.
All authenticated app users can create, edit, approve and delete entries.
Records hold capabilities, tender search terms, exclusions or sourced case
studies in the existing SQL database. Drafts are not approved company evidence;
editing an approved record returns it to draft.

The initial website import contains concise service summaries, suggested
search terms and four case studies from ethosfarm.com, checked on 7 December
2026. It imports only missing source keys, never overwrites edits, and does not
run ongoing website research. Source URLs and check dates are preserved.
Users define exclusions themselves. No accreditations or bid eligibility are
inferred from website marketing. Tender discovery retrieves approved knowledge
plus canonical terminal context and saved developments; draft notes are never
company authority.

## Tenders

The Tenders workspace combines airport search, region, country and passenger
size filters with individual airport/terminal selection and any combination of
the four company verticals. Confirm each paid batch explicitly (maximum five
airports). Approved capability records are required for every selected vertical.
Each airport gets its own queued job and retained report, using existing saved
developments as unverified search leads where available.

The compact search panel can be hidden without clearing its scope. Search
activity shows the saved airport status, research/report pass, last status-check
time and finished-airport counts; it does not estimate individual search
completion percentages. Partial and failed outcomes stay explicit. Run summaries,
source coverage, limitations and lead explanations expand on demand. Items under
**Needs verification** may be real tenders whose details or current status the
agent could not confirm; they are not automatically promoted into the register.
New searches require a specific procurement (named title, buyer and service
scope) for leads; generic portals and site home pages remain in sources checked.
Because the provider's web search often returns search-result abstracts rather
than full page text, a specific procurement quoted only from a cited search
result is kept as a lead labelled "Seen in web-search results only". Known
expired, closed or awarded leads are excluded, and an expired notice is dropped
individually rather than discarding the whole report. Specific prospects with an
unknown deadline remain explicitly unverified and need manual checks. Older
saved searches retain their original rules and results. Automated checks cannot
guarantee a lead is still open.

The separate `ethos-terminal-tender-researcher` uses the existing
`Kimi-K3.1-Pro` deployment and public web search. This reuses the already tested
model/tool combination; it is not a claim that model comparisons were performed.
There is no portal login or guaranteed exhaustive coverage. Search terms use
public airport names and generic service terms, not
company notes. Each airport is limited to 20 web-search calls across bounded
continuations, plus a no-search formatting retry. These limits are not a
currency-denominated spending cap.

Only source-linked open notices and official upcoming procurement enter the
register. Inferred/blocked prospects remain separate leads. Notice sources must
appear in provider web-search citations and be reported readable. Extraction
and assessments remain AI-unverified; users must check original notices and
amendments. Missing dates remain unknown; publication, submission deadline and
contract dates are separate. Exact deadline wording preserves known times and
zones. Expired deadlines are labelled on display and excluded by the default
register filter; historical records and dated reports remain accessible.

The public UK Find a Tender API can supplement records identified during a
search. An active notice without a submission deadline is not assumed to be
currently open; it may remain a lead when sufficient evidence is available.
If a final review reaches its output token limit, the earlier validated report
is retained with the limitation disclosed.

Relevance is service fit /50, airport or terminal scope /20, source evidence /20
and timing clarity /10. It is not win probability or bid eligibility. Assessments
retain matched knowledge IDs and revision hashes; edits before a queued job
starts require a fresh batch. A running job retains its original assessment
context. Notices deduplicate within each airport by buyer/reference, or source
URL when no reference exists. Airport-wide and terminal-specific notices remain
distinct in terminal views.

Keep Tenders open to launch and check one airport at a time. Leaving pauses
polling and further launches, but an already submitted provider request may
continue. Return and explicitly resume saved batch checks to save its result.
Opening Tenders alone never starts paid work. This is not scheduled monitoring
or an unattended queue worker. Failed/partial coverage and blocked sources are
visible. Unique saved provider-step claims prevent duplicate paid submissions
from concurrent checks; an uncertain submission is not silently retried.

Use **Cancel all runs** in Agent activity to stop every queued or running
tender search, including paused searches and lead verification. Cancellation is
saved before the provider is contacted, so reload or Resume cannot restart a
cancelled run. Submitted background responses are cancelled through the provider;
already finished responses and saved notices are retained. If cancellation cannot
be confirmed, the UI offers **Retry cancellation** and retains the airport lock
until confirmation. Cancelled history can be deleted once provider cancellation
is confirmed and the run holds no saved tender assessments.
The cancellation update adds a `cancelled` run status and a server function;
publishing it and applying the updated data schema require explicit approval.

## Development

Prerequisites: supported Node.js 22.13 or 24 and npm. Project-local Node 24 and
Azure Functions Core Tools are development dependencies for supported Functions
hosting and automatic contract generation; machine-wide Node is not changed.
If npm requires lifecycle-script approval, approve only these two tooling
packages. Functions contracts are generated by the normal approved `npm run dev`
session and must not be handwritten.

```powershell
npm install
npm run dev:frontend
```

`npm run dev:frontend` starts Vite only; configured data operations can still
access the Fabric backend. `npm run dev` starts `rayfin dev`; Rayfin may create
or update the app backend in Fabric, so use it only with approval for the
development workspace.

Useful checks:

```powershell
npm run typecheck
npm run lint
npm test
npm run build
npm run build:fabric
```

## Architecture

- `packages/frontend` contains the React UI, navigation, pages and styles.
- `packages/shared` contains typed domain contracts shared by the app packages.
- `packages/frontend/src/services/airport-database.service.ts` reads every
  airport and terminal in pages; filtering and sorting live in
  `packages/frontend/src/lib/airport-database.ts`.
- `packages/functions` provides the server-side boundary to the existing
  Foundry agent using the application identity and the `AzureAI` audience.
  Research functions resolve canonical terminal data and save reports server-side.
- `packages/data` defines `Airport`, `Terminal`, `TerminalResearchRun`,
  `CompanyKnowledgeEntry`, `TenderSearchRun`, `TenderSearchStep` and `TenderNotice`. Rayfin Data
  is enabled with the `mssql` dialect. IATA codes and `IATA|TERMINAL` keys are
  unique.
- Authentication and protected static hosting remain enabled.

The existing target is the **Ethos Farm UK DEV** Fabric workspace and the
existing `BD_APP` backend item and its Fabric SQL database. Storage is disabled.
Procurement discovery uses public web search, not direct procurement-source adapters.

## First Foundry agent

The terminal research schema, workspace and backend functions are deployed.
The version 7 agent completed a live Heathrow Terminal 5 run with four
source-linked findings. The report and earlier run history survived a full
reload; history selection and terminal-scope filtering were verified.
Findings remain labelled AI-unverified, not confirmed open tenders.
The approved database recovery removed only four
invalid empty-string defaults; all 379 airports, 667 terminals, Boolean defaults
and ID defaults were preserved.

The approved project is
`https://adminpaul-1537-resource.services.ai.azure.com/api/projects/adminpaul-2661`.
The functions target the existing `ethos-passenger-airport-researcher`, version `7`,
with public web search.

It researches one selected terminal, prioritising procurement, projects,
contracts, operations and passenger-facing commercial changes. The first run
covers twelve months plus older ongoing projects. Subsequent research starts
from the last fully successful run's request time; partial/failed runs do not
advance that cutoff. Reports preserve dates, source links, scope and evidence
classification. Airport-wide information is not presented as terminal-specific.
Company-fit or bid-eligibility recommendations are not made without approved
Company Knowledge.

### Status

Every attempt is saved, including failures and partial results. A unique active
terminal key prevents simultaneous starts. Completed reports are snapshots and
are not overwritten by later runs. Latest developments merge topic keys across
reports; an empty update never removes earlier findings.

The provider runs research in the background. The terminal view polls and saves
the final report through the backend function. Leaving the page pauses polling;
opening that terminal resumes it, including after reload. Runs time out after
30 minutes and remain in history. This is not an unattended scheduled worker.
If the agent returns planning notes instead of its final report, bounded retries
allow it to finish researching within a total allowance of eight web-search
calls. After that allowance or the research-retry limit is reached, a final
report-only retry runs with searching disabled and formats existing evidence.
Reports request at most six findings and a compact JSON response. Final
formatting has additional output-token headroom because the provider's limit
also includes reasoning tokens. Invalid or truncated JSON is never saved as a
successful report. Polling failures refresh saved history so a finished failed
run does not leave the research button disabled.

The existing function signatures are deliberately retained: `region` carries the
canonical airport region, `area` the terminal key and `skipCodes` an empty string.
The returned `responseId` is the saved run UUID, not a provider response ID.
The terminal-research function signatures remain unchanged. The additional
tender functions use automatically generated contracts from the supported
local Functions session.

## Planned integrations

When separately approved, the design can be extended with:

- Additional approved operational records and knowledge in the existing
  Fabric SQL database, with data access kept outside UI components.
- Fabric Lakehouse, Notebooks and Pipelines for source documents and scheduled
  collection.
- Procurement source adapters for TED, Find a Tender, Contracts Finder,
  SAM.gov and airport-specific portals.
- Microsoft Agent Framework orchestration after specialist agent requirements
  and permissions are approved.

## Safety and verification

- Retain original source evidence and verification status. Never replace failed
  data loads with demonstration records.
- Do not add company credentials, clients, delivery qualifications or
  accreditations unless approved information is supplied.
- Treat procurement documents and external sites as untrusted input.
- Do not expose credentials in frontend code or commit local environment files.
- Require human approval before a tender submission or contacting an external
  buyer.
- Obtain approval before enabling database services, provisioning resources or
  publishing with `npx rayfin up`.
