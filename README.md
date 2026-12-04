# Ethos Farm BD Intelligence

An initial Microsoft Fabric App for business development intelligence, focused
on aviation procurement and commercial opportunities. The application uses the
Rayfin Universal App scaffold with a React, TypeScript and Vite frontend.

## Current phase

This phase delivers the application shell and demonstration interfaces for:

- Overview dashboard.
- Tenders and procurement, including airport and terminal filters, search,
  sorting, shortlist and bid/no-bid controls.
- Opportunity pipeline with editable status, owner and notes.
- Company Knowledge editor for the supplied commercial taxonomy.
- Procurement source registry.
- AI Research page connected to the first Foundry passenger-airport
  researcher (verified locally; not yet published to the hosted app).
- Placeholder pages for airport intelligence, developments, competitor
  intelligence and agent management.

All records displayed in the app are synthetic demonstration data. They are not live tenders or
verified company, airport, buyer, contract or supplier information. Changes to
the opportunity pipeline and company knowledge remain in browser memory only.

## Development

Prerequisites: Node.js 22.13 or later (Node 24 is supported) and npm.

```powershell
npm install
npm run dev:frontend
```

`npm run dev:frontend` starts Vite only and is suitable for UI work without
connecting to Fabric. `npm run dev` starts `rayfin dev`; Rayfin may create or
update the app backend in Fabric, so use it only in the approved development
workspace. The current initial UI does not enable Rayfin Data or create a
database.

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
- `packages/frontend/src/services/demo-data.service.ts` supplies clearly
  labelled in-memory examples.
- `packages/frontend/src/services/airport-research.service.ts` starts a
  Foundry research run and polls it (bounded to 8 minutes). Reports are
  validated by `parseAirportResearchReport` in `packages/shared`.
- `packages/functions` holds the trust boundary: `startAirportResearch` and
  `getAirportResearch` call the Foundry agent with the caller's Entra token
  (`AzureAI` audience). No API key is used or stored.
- `packages/data` is scaffolded but has no entities. `services.data.enabled`
  remains `false` in `rayfin/rayfin.yml`.
- Rayfin authentication and protected static hosting remain configured by the
  scaffold. The existing hosted app has not been republished for this integration.

The existing target is the **Ethos Farm UK DEV** Fabric workspace and the
existing `BD_APP` backend item. Data and Storage remain disabled. Functions are
enabled and run locally through `npm run dev`. No database, pipeline, Lakehouse,
procurement integration or duplicate Fabric resource has been created.

## First Foundry agent

The approved project is
`https://adminpaul-1537-resource.services.ai.azure.com/api/projects/adminpaul-2661`.
[Agent definition and smoke-test status](agents/passenger-airport-researcher.json)
records `ethos-passenger-airport-researcher`, version `1`, using the existing
`DeepSeek-V4-Flash-0731` deployment with approved public web search.

Its scope is operating commercial **scheduled passenger airports**, domestic
or international, and their individual passenger terminals. General aviation
airfields, private strips, cargo-only, military-only and closed airports are
excluded. Terminal ownership, operations and procurement must not be assumed
from airport-level information.

A one-search Heathrow Terminal 5 smoke test completed on 2 December 2026.
Because agent output can include prose around the JSON, the app extracts and
validates the report and never trusts it as-is: findings without a source URL
are dropped, any "Verified" claim is downgraded to Unverified, and at most five
airports are shown. This is a single prompt agent, not yet multi-agent
orchestration.

### App connection

The AI Research page sends the request to `startAirportResearch`, which starts
a background Foundry response, then polls `getAirportResearch` until it
finishes. A local end-to-end run (Manchester Airport Terminal 2) completed and
rendered separate airport and terminal findings, each with sources and an
"Unverified/Inferred - human review required" badge.

Running locally requires Node 24, Azure Functions Core Tools v4 and
`npm run dev`, signed in as an account with Foundry access. Locally the
functions use your identity. When deployed, they use the `BD_APP` item owner's
identity, which needs Foundry agent invoke permission on the project (for
example, the Azure AI User role) before research works in the hosted app.
Publication and that role grant both require separate approval. Keep using
Entra tokens; do not use the previously exposed API key.

## Planned integrations

When separately approved, the design can be extended with:

- Fabric SQL Database `BD_INTELLIGENCE_DB` for operational records and
  knowledge, with data access kept outside UI components.
- Fabric Lakehouse, Notebooks and Pipelines for source documents and scheduled
  collection.
- Procurement source adapters for TED, Find a Tender, Contracts Finder,
  SAM.gov and airport-specific portals.
- Microsoft Agent Framework orchestration after specialist agent requirements
  and permissions are approved.

## Safety and verification

- Keep live-source data distinct from demonstration records and retain original
  evidence and verification status.
- Do not add company credentials, clients, delivery qualifications or
  accreditations unless approved information is supplied.
- Treat procurement documents and external sites as untrusted input.
- Do not expose credentials in frontend code or commit local environment files.
- Require human approval before a tender submission or contacting an external
  buyer.
- Obtain approval before enabling database services, provisioning resources or
  publishing with `npx rayfin up`.
