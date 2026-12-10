import { useState } from 'react';
import { airportRegions, airportRegionLabels, validateTenderPortal, type TenderPortalInput, type TenderPortalRecord } from '@rayfin-app/shared';
import { ExternalLink, Plus, RefreshCw } from 'lucide-react';
import { ConfirmDelete, EmptyState, ErrorState, LoadingState } from '@/components/states';
import { useCrud } from '@/components/useCrud';
import { tenderPortalsApi } from '@/services/tender-portals.service';
import { errorText } from '@/services/airport-database.service';
import { tenderButton } from '@/lib/tender-format';

const field = 'w-full min-w-0 rounded-md border border-border bg-background px-300 py-200 text-200 text-foreground focus-visible:outline-2 focus-visible:outline-primary';
const pageSize = 10;
const empty: TenderPortalInput = { name: '', url: '', description: '', coverage: 'worldwide', region: '', countryCodes: '', airportCodes: '', languages: '', notes: '', status: 'enabled' };
export function TenderPortalsPage() {
  const crud = useCrud(tenderPortalsApi);
  const [editor, setEditor] = useState<{ entry?: TenderPortalRecord } | null>(null);
  const [deleting, setDeleting] = useState<TenderPortalRecord | null>(null);
  const [query, setQuery] = useState('');
  const [coverage, setCoverage] = useState('');
  const [country, setCountry] = useState('');
  const [region, setRegion] = useState('');
  const [status, setStatus] = useState('');
  const [notice, setNotice] = useState('');
  const [page, setPage] = useState(0);
  const busy = crud.pending;
  const rows = crud.items.filter(row => (!query || [row.name, row.url, row.description, row.airportCodes, row.notes].join(' ').toLowerCase().includes(query.toLowerCase())) &&
    (!coverage || row.coverage === coverage) && (!region || row.region === region) &&
    (!country || row.countryCodes.split(',').some(code => code.trim() === country.trim().toUpperCase())) && (!status || row.status === status));
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  const safePage = Math.min(page, pages - 1);
  async function save(input: TenderPortalInput) {
    const values = { ...validateTenderPortal(input), updatedAt: new Date().toISOString() };
    const ok = editor?.entry ? await crud.update(editor.entry.id, values) : await crud.create(values);
    if (ok) { setEditor(null); setQuery(''); setCoverage(''); setCountry(''); setRegion(''); setStatus(''); setPage(0); setNotice('Portal saved.'); }
  }
  return <section aria-label="Tender Portals" className="grid min-w-0 gap-400 text-300">
    <header className="flex flex-wrap items-start justify-between gap-300">
      <div><h1 className="font-heading text-600 font-semibold">Tender Portals</h1>
        <p className="mt-200 text-200 text-muted-foreground">Your shared directory of public procurement sources. No logins or passwords.</p></div>
      <div className="flex flex-wrap gap-200">
        <button className={tenderButton} type="button" disabled={busy || !!editor} onClick={() => { void crud.refresh(); }}><RefreshCw aria-hidden="true" className="icon-size-200" />Reload directory</button>
        <button className={`${tenderButton} bg-primary text-primary-foreground`} type="button" disabled={busy || !!editor || crud.status !== 'ready'} onClick={() => { setEditor({}); setNotice(''); }}><Plus aria-hidden="true" className="icon-size-200" />Add portal</button>
      </div>
    </header>
    <p className="border-l-2 border-primary bg-muted p-300 text-200">Enabled sources matching the airport are supplied first to tender discovery, followed by wider public searches. Saving a portal does not check it or start monitoring. Search reports retain actual evidence and access gaps.</p>
    {crud.error && <ErrorState message={crud.error} onRetry={() => { void crud.refresh(); }} />}
    {notice && <p role="status" className="text-200 text-primary">{notice}</p>}
    {crud.status === 'loading' && <LoadingState />}
    {editor && <PortalForm key={editor.entry?.id ?? 'new'} entry={editor.entry} busy={busy} onSave={save} onCancel={() => setEditor(null)} />}
    {crud.status === 'ready' && <>
      <div className="grid gap-200 sm:grid-cols-2 xl:grid-cols-5">
        <label className="grid gap-100 text-200">Search portals<input className={field} type="search" value={query} onChange={e => { setQuery(e.target.value); setPage(0); }} /></label>
        <label className="grid gap-100 text-200">Coverage<select className={field} value={coverage} onChange={e => { setCoverage(e.target.value); setPage(0); }}><option value="">All coverage</option><option value="worldwide">Worldwide</option><option value="region">Region</option><option value="countries">Countries</option></select></label>
        <label className="grid gap-100 text-200">Region filter<select className={field} value={region} onChange={e => { setRegion(e.target.value); setPage(0); }}><option value="">All regions</option>{airportRegions.map(value => <option key={value} value={value}>{airportRegionLabels[value]}</option>)}</select></label>
        <label className="grid gap-100 text-200">Country code filter<input className={field} maxLength={2} placeholder="GB" value={country} onChange={e => { setCountry(e.target.value); setPage(0); }} /></label>
        <label className="grid gap-100 text-200">Status filter<select className={field} value={status} onChange={e => { setStatus(e.target.value); setPage(0); }}><option value="">All statuses</option><option value="enabled">Enabled</option><option value="disabled">Disabled</option></select></label>
      </div>
      {!rows.length && <EmptyState title={crud.items.length ? 'No portals match these filters' : 'Add your first portal'} hint="Add a public HTTPS URL and choose its geographic coverage. No demonstration portals are added automatically." />}
      {deleting && <ConfirmDelete label={deleting.name} pending={busy} onCancel={() => setDeleting(null)} onConfirm={() => { void crud.remove(deleting.id).then(ok => { if (ok) { setDeleting(null); setNotice('Portal deleted. Existing search reports are retained.'); } }); }} />}
      {!!rows.length && <div className="min-w-0 overflow-x-auto">
        <table className="w-full border-collapse text-left text-200">
          <caption className="sr-only">Tender portal directory</caption>
          <thead className="border-y border-border bg-muted"><tr>{['Portal', 'Coverage', 'Status', 'Actions'].map(label => <th className="p-200 font-semibold" scope="col" key={label}>{label}</th>)}</tr></thead>
          <tbody className="divide-y divide-border">{rows.slice(safePage * pageSize, (safePage + 1) * pageSize).map(row => <tr className="align-top hover:bg-muted/50" key={row.id}>
            <th className="p-200 font-normal" scope="row">
              <a className="inline-flex items-center gap-100 font-semibold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-primary" href={row.url} target="_blank" rel="noopener noreferrer">{row.name}<ExternalLink aria-hidden="true" className="icon-size-100 shrink-0" /></a>
              <p className="break-all text-muted-foreground">{new URL(row.url).hostname}</p>
              <details className="mt-100"><summary aria-label={`Details for ${row.name}`} className="cursor-pointer rounded-sm text-muted-foreground focus-visible:outline-2 focus-visible:outline-primary">Details</summary>
                <div className="mt-200 grid gap-100">
                  <p className="break-all">{row.url}</p>
                  {row.description && <p className="whitespace-pre-wrap break-words">{row.description}</p>}
                  {row.notes && <p className="whitespace-pre-wrap break-words"><strong>Notes: </strong>{row.notes}</p>}
                  {row.airportCodes && <p>Airports: {row.airportCodes}</p>}
                  {row.languages && <p>Languages: {row.languages}</p>}
                  <p className="text-muted-foreground">Updated {new Date(row.updatedAt).toLocaleString('en-GB')}</p>
                </div>
              </details>
            </th>
            <td className="p-200">{row.coverage === 'worldwide' ? 'Worldwide' : row.coverage === 'region' && row.region ? airportRegionLabels[row.region] : row.countryCodes}</td>
            <td className="p-200">{row.status === 'enabled' ? 'Enabled' : 'Disabled'}</td>
            <td className="p-200"><div className="flex flex-wrap gap-100">
              <button className={tenderButton} aria-label={`Edit ${row.name}`} disabled={busy || !!editor} type="button" onClick={() => { setEditor({ entry: row }); setNotice(''); }}>Edit</button>
              <button className={tenderButton} aria-label={`${row.status === 'enabled' ? 'Disable' : 'Enable'} ${row.name}`} disabled={busy || !!editor} type="button" onClick={() => { setNotice(''); void crud.update(row.id, { status: row.status === 'enabled' ? 'disabled' : 'enabled' }); }}>{row.status === 'enabled' ? 'Disable' : 'Enable'}</button>
              <button className={`${tenderButton} text-destructive`} aria-label={`Delete ${row.name}`} disabled={busy || !!editor} type="button" onClick={() => setDeleting(row)}>Delete</button>
            </div></td>
          </tr>)}</tbody>
        </table>
      </div>}
      <nav aria-label="Portal pagination" className="flex flex-wrap items-center justify-between gap-200">
        <p className="text-200 text-muted-foreground">Showing {rows.length ? safePage * pageSize + 1 : 0}-{Math.min(rows.length, (safePage + 1) * pageSize)} of {rows.length} portals{rows.length !== crud.items.length && ` (${crud.items.length} total)`}</p>
        <div className="flex items-center gap-200">
          <button className={tenderButton} type="button" disabled={!safePage || busy} onClick={() => setPage(safePage - 1)}>Previous</button>
          <span className="text-200">Page {safePage + 1} of {pages}</span>
          <button className={tenderButton} type="button" disabled={safePage + 1 >= pages || busy} onClick={() => setPage(safePage + 1)}>Next</button>
        </div>
      </nav>
    </>}
    {busy && <p role="status" className="text-200">Saving directory changes...</p>}
  </section>;
}

function PortalForm({ entry, busy, onSave, onCancel }: { entry?: TenderPortalRecord; busy: boolean; onSave: (input: TenderPortalInput) => Promise<void>; onCancel: () => void }) {
  const [input, setInput] = useState<TenderPortalInput>(entry ?? empty);
  const [error, setError] = useState('');
  const change = <K extends keyof TenderPortalInput>(key: K, value: TenderPortalInput[K]) => setInput(current => ({ ...current, [key]: value }));
  return <form aria-label={entry ? 'Edit portal' : 'New portal'} className="grid gap-300 rounded-lg border border-primary bg-card p-300" onSubmit={event => {
    event.preventDefault(); setError('');
    try { validateTenderPortal(input); } catch (reason) { setError(errorText(reason)); return; }
    void onSave(input).catch(reason => setError(errorText(reason)));
  }}>
    <h2 className="font-heading text-400 font-semibold">{entry ? 'Edit portal' : 'New portal'}</h2>
    <div className="grid gap-200 sm:grid-cols-2">
      <label className="grid gap-100 text-200">Portal name<input className={field} autoFocus required maxLength={200} disabled={busy} value={input.name} onChange={e => change('name', e.target.value)} /></label>
      <label className="grid gap-100 text-200">Public portal URL<input className={field} required type="url" maxLength={2000} disabled={busy} value={input.url} onChange={e => change('url', e.target.value)} /></label>
      <label className="grid gap-100 text-200">Geographic coverage<select className={field} disabled={busy} value={input.coverage} onChange={e => { const value = e.target.value; if (value === 'worldwide' || value === 'region' || value === 'countries') change('coverage', value); }}><option value="worldwide">Worldwide</option><option value="region">Region</option><option value="countries">Countries</option></select></label>
      {input.coverage === 'region' && <label className="grid gap-100 text-200">Portal region<select className={field} required disabled={busy} value={input.region} onChange={e => { const value = airportRegions.find(region => region === e.target.value); if (value) change('region', value); }}><option value="">Choose a region</option>{airportRegions.map(region => <option key={region} value={region}>{airportRegionLabels[region]}</option>)}</select></label>}
      {input.coverage === 'countries' && <label className="grid gap-100 text-200">Country codes<input className={field} required maxLength={400} placeholder="GB, IE" disabled={busy} value={input.countryCodes} onChange={e => change('countryCodes', e.target.value)} /><span className="text-muted-foreground">Two-letter country codes, separated by commas.</span></label>}
      <label className="grid gap-100 text-200">Airport codes (optional)<input className={field} maxLength={400} placeholder="LHR, LGW" disabled={busy} value={input.airportCodes} onChange={e => change('airportCodes', e.target.value)} /><span className="text-muted-foreground">Leave blank for all airports in the selected coverage.</span></label>
      <label className="grid gap-100 text-200">Languages (optional)<input className={field} maxLength={200} disabled={busy} value={input.languages} onChange={e => change('languages', e.target.value)} /></label>
    </div>
    <label className="grid gap-100 text-200">Description<textarea className={field} rows={3} maxLength={2000} disabled={busy} value={input.description} onChange={e => change('description', e.target.value)} /></label>
    <label className="grid gap-100 text-200">Notes (public search guidance only)<textarea className={field} rows={3} maxLength={2000} disabled={busy} value={input.notes} onChange={e => change('notes', e.target.value)} /></label>
    <label className="flex items-center gap-200 text-200"><input type="checkbox" disabled={busy} checked={input.status === 'enabled'} onChange={e => change('status', e.target.checked ? 'enabled' : 'disabled')} />Use in tender discovery</label>
    <p className="text-200 text-muted-foreground">Shared with signed-in app users and supplied to the research agent. Do not enter credentials, tokens, personal information or private company notes.</p>
    {error && <p role="alert" className="text-200 text-destructive">{error}</p>}
    <div className="flex gap-200"><button className={`${tenderButton} bg-primary text-primary-foreground`} type="submit" disabled={busy}>Save portal</button><button className={tenderButton} type="button" disabled={busy} onClick={onCancel}>Cancel</button></div>
  </form>;
}
