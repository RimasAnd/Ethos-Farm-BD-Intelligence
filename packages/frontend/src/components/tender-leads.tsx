import { useState, type FormEvent } from 'react';
import { ExternalLink } from 'lucide-react';
import type { ManualTenderNotice } from '@rayfin-app/shared';
import { leadView, type LeadItem, type LeadView } from '@/lib/tender-leads';
import { researchDate } from '@/lib/terminal-research';
import { tenderButton } from '@/lib/tender-format';
import type { DatabaseAirport } from '@/services/airport-database.service';
import type { SavedTenderNotice } from '@/services/tenders.service';

const pageSize = 8;
const control = 'w-full rounded-md border border-border bg-background px-300 py-200 text-200 text-foreground focus-visible:outline-2 focus-visible:outline-primary';
const views: { id: LeadView; label: string }[] = [
  { id: 'open', label: 'To verify' }, { id: 'confirmed', label: 'Confirmed' }, { id: 'dismissed', label: 'Dismissed' },
];
interface Props {
  leads: LeadItem[];
  airports: DatabaseAirport[];
  busyKey: string | null;
  user: string;
  onConfirm(lead: LeadItem, notice: ManualTenderNotice): Promise<boolean>;
  onDismiss(lead: LeadItem): void;
  onRestore(lead: LeadItem): void;
  onOpenTender(notice: SavedTenderNotice): void;
}

function ConfirmForm({ lead, airport, busy, user, onConfirm, onCancel }: {
  lead: LeadItem; airport: DatabaseAirport | undefined; busy: boolean; user: string;
  onConfirm(lead: LeadItem, notice: ManualTenderNotice): Promise<boolean>; onCancel(): void;
}) {
  const [title, setTitle] = useState('');
  const [buyer, setBuyer] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [stage, setStage] = useState<'' | 'open' | 'upcoming'>('');
  const [deadline, setDeadline] = useState('');
  const [scope, setScope] = useState<'' | 'airport-wide' | 'terminal'>('');
  const [terminalIds, setTerminalIds] = useState<string[]>([]);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!stage || !scope || (scope === 'terminal' && !terminalIds.length)) return;
    const saved = await onConfirm(lead, {
      kind: 'manual', leadKey: lead.key, title: title.trim(), buyer: buyer.trim(), sourceUrl: sourceUrl.trim(),
      stage, submissionDeadline: deadline || null, scope, terminalIds: scope === 'terminal' ? terminalIds : [], confirmedBy: user,
    });
    if (saved) onCancel();
  }
  return <form className="grid gap-300 rounded-lg border border-border bg-card p-300" onSubmit={event => { void submit(event); }}>
    <h3 className="font-heading text-400 font-semibold">Confirm a tender for {lead.airportName}</h3>
    <p className="text-200 text-muted-foreground">Enter details from an individual official notice. A procurement homepage alone is not a tender. No AI fit score will be assigned.</p>
    <div className="grid gap-300 sm:grid-cols-2">
      <label className="grid gap-100 text-200">Tender title<input className={control} maxLength={250} required value={title} onChange={event => setTitle(event.target.value)} /></label>
      <label className="grid gap-100 text-200">Buyer<input className={control} maxLength={250} required value={buyer} onChange={event => setBuyer(event.target.value)} /></label>
      <label className="grid gap-100 text-200">Official notice URL<input className={control} maxLength={2000} required type="url" value={sourceUrl} onChange={event => setSourceUrl(event.target.value)} /></label>
      <label className="grid gap-100 text-200">Stage<select className={control} required value={stage} onChange={event => setStage(event.target.value as typeof stage)}>
        <option value="">Choose stage</option><option value="open">Open</option><option value="upcoming">Official upcoming</option></select></label>
      <label className="grid gap-100 text-200">Submission deadline (optional)<input className={control} type="date" value={deadline} onChange={event => setDeadline(event.target.value)} /></label>
      <label className="grid gap-100 text-200">Procurement scope<select className={control} required value={scope} onChange={event => setScope(event.target.value as typeof scope)}>
        <option value="">Choose scope</option><option value="airport-wide">Airport-wide</option><option value="terminal">Specific terminals</option></select></label>
    </div>
    {scope === 'terminal' && <fieldset className="grid gap-100 text-200"><legend>Choose at least one terminal</legend>
      {airport?.terminals.map(terminal => <label key={terminal.id} className="flex items-center gap-200">
        <input type="checkbox" checked={terminalIds.includes(terminal.id)} onChange={event => setTerminalIds(current => event.target.checked ? [...current, terminal.id] : current.filter(id => id !== terminal.id))} />
        {terminal.name}</label>)}
      {!airport?.terminals.length && <p>No terminals are available for this airport.</p>}
    </fieldset>}
    <div className="flex gap-200"><button className={`${tenderButton} bg-primary text-primary-foreground`} disabled={busy || (scope === 'terminal' && !terminalIds.length)} type="submit">{busy ? 'Saving…' : 'Save confirmed tender'}</button>
      <button className={tenderButton} disabled={busy} onClick={onCancel} type="button">Cancel</button></div>
  </form>;
}

export function TenderLeads({ leads, airports, busyKey, user, onConfirm, onDismiss, onRestore, onOpenTender }: Props) {
  const [view, setView] = useState<LeadView>('open');
  const [page, setPage] = useState(0);
  const [confirmKey, setConfirmKey] = useState<string | null>(null);
  const rows = leads.filter(lead => leadView(lead) === view);
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  const current = Math.min(page, pages - 1);
  const selected = rows.find(lead => lead.key === confirmKey);
  return <section aria-labelledby="tender-leads" className="grid gap-300 border-t border-border pt-300">
    <div className="flex flex-wrap items-center justify-between gap-200">
      <h2 id="tender-leads" className="font-heading text-400 font-semibold">Links to review</h2>
      <div role="group" aria-label="Lead filter" className="flex gap-100">{views.map(item => <button key={item.id} type="button" aria-pressed={view === item.id}
        className={`${tenderButton} ${view === item.id ? 'border-primary bg-primary/10' : ''}`} onClick={() => { setView(item.id); setPage(0); setConfirmKey(null); }}>
        {item.label} ({leads.filter(lead => leadView(lead) === item.id).length})</button>)}</div>
    </div>
    {!rows.length ? <p className="text-200 text-muted-foreground">{view === 'open' ? 'No links to review.' : view === 'confirmed' ? 'No links confirmed yet.' : 'No links dismissed.'}</p> : <>
      <div className="overflow-x-auto"><table className="w-full border-collapse text-left text-200">
        <caption className="sr-only">Procurement links for manual review</caption>
        <thead className="border-y border-border bg-muted"><tr>{['Link', 'Airport', 'Found', 'Status', ''].map((label, i) => <th className="p-300 font-semibold" key={i} scope="col">{label || <span className="sr-only">Actions</span>}</th>)}</tr></thead>
        <tbody className="divide-y divide-border">{rows.slice(current * pageSize, (current + 1) * pageSize).map(lead => <tr className="align-top" key={lead.key}>
          <td className="max-w-[70ch] p-300"><a className="inline-flex items-start gap-100 font-semibold text-primary underline" href={lead.sourceUrl} target="_blank" rel="noreferrer">{lead.title}<ExternalLink aria-hidden="true" className="icon-size-100 shrink-0" /></a>
            <p className="mt-100 line-clamp-2 text-muted-foreground" title={lead.reason}>{lead.reason}</p></td>
          <td className="p-300"><span className="font-semibold">{lead.airportName}</span><p className="text-muted-foreground">{lead.iataCode}</p></td>
          <td className="whitespace-nowrap p-300">{researchDate(lead.foundAt)}</td>
          <td className="p-300">{lead.state.kind === 'confirmed' ? 'Confirmed tender' : lead.state.kind === 'dismissed' ? 'Dismissed' : 'Needs review'}</td>
          <td className="p-300"><div className="flex flex-wrap justify-end gap-200">
            {lead.state.kind === 'confirmed' ? lead.state.notices.map(notice => <button key={notice.id} className={tenderButton} type="button" onClick={() => onOpenTender(notice)}>Open tender</button>)
              : lead.state.kind === 'dismissed' ? <button className={tenderButton} disabled={!!busyKey} type="button" onClick={() => onRestore(lead)}>Restore</button>
                : <><button className={`${tenderButton} bg-primary text-primary-foreground`} disabled={!!busyKey} type="button" onClick={() => setConfirmKey(lead.key)}>Confirm</button>
                  <button className={tenderButton} disabled={!!busyKey} type="button" onClick={() => onDismiss(lead)}>Dismiss</button></>}
          </div></td>
        </tr>)}</tbody>
      </table></div>
      {pages > 1 && <nav aria-label="Link pagination" className="flex items-center justify-end gap-200">
        <button className={tenderButton} disabled={!current} onClick={() => { setPage(current - 1); setConfirmKey(null); }} type="button">Previous</button>
        <span className="text-200">{current + 1}/{pages}</span>
        <button className={tenderButton} disabled={current + 1 >= pages} onClick={() => { setPage(current + 1); setConfirmKey(null); }} type="button">Next</button></nav>}
    </>}
    {selected && <ConfirmForm key={selected.key} lead={selected} airport={airports.find(airport => airport.id === selected.airportId)}
      busy={busyKey === selected.key} user={user} onConfirm={onConfirm} onCancel={() => setConfirmKey(null)} />}
  </section>;
}
