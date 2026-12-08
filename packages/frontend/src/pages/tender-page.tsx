import { useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, ExternalLink, Trash2 } from 'lucide-react';
import {
  isManualTender, knowledgeVerticals, MAX_TENDER_NOTE_LENGTH, tenderPursuitLabels, tenderPursuitStatuses,
  type TenderNoteRecord, type TenderPursuitStatus, type TenderTrackingRecord,
} from '@rayfin-app/shared';
import { useAuth } from '@/hooks/auth.context';
import { terminalDisplayName } from '@/lib/airport-database';
import { useAppNavigation } from '@/lib/navigation';
import { researchDate } from '@/lib/terminal-research';
import { errorText, loadAirportDatabase, type DatabaseAirport } from '@/services/airport-database.service';
import {
  addTenderNote, deleteTenderNote, loadTenderNotes, loadTenderTracking, loadTenderWorkspace, setTenderStatus, type SavedTenderNotice,
} from '@/services/tenders.service';
import { deadlineHint, fitTone, procurementDate, tenderButton } from '@/lib/tender-format';

const control = 'w-full rounded-md border border-border bg-background px-300 py-200 text-200 text-foreground focus-visible:outline-2 focus-visible:outline-primary';
type Loaded = { notice: SavedTenderNotice; airport: DatabaseAirport | undefined; tracking: TenderTrackingRecord | undefined; notes: TenderNoteRecord[] };

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="grid gap-100"><dt className="text-200 text-muted-foreground">{label}</dt><dd className="text-300 font-semibold">{children}</dd></div>;
}
export function TenderPage({ noticeId, onBack, backLabel }: { noticeId: string; onBack(): void; backLabel: string }) {
  const { session } = useAuth();
  const { openTerminal } = useAppNavigation();
  const user = session?.user?.email || session?.user?.id || 'Signed-in user';
  const [data, setData] = useState<Loaded | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading');
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [savingStatus, setSavingStatus] = useState(false);
  const [draft, setDraft] = useState('');
  const [savingNote, setSavingNote] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    (async () => {
      const [workspace, airports, tracking] = await Promise.all([loadTenderWorkspace(), loadAirportDatabase(), loadTenderTracking()]);
      const notice = workspace.notices.find(row => row.id === noticeId);
      if (!notice) return null;
      return { notice, airport: airports.find(a => a.id === notice.airport_id), tracking: tracking.get(notice.noticeKey), notes: await loadTenderNotes(notice.noticeKey) };
    })().then(result => {
      if (!active) return;
      if (result) { setData(result); setStatus('ready'); } else setStatus('missing');
    }, (reason: unknown) => { if (active) { setError(errorText(reason)); setStatus('error'); } });
    return () => { active = false; };
  }, [noticeId, attempt]);

  if (status === 'loading') return <p role="status">Loading tender…</p>;
  if (status === 'error') return <div role="alert" className="grid justify-items-start gap-300"><p>{error}</p>
    <button className={tenderButton} onClick={() => { setStatus('loading'); setAttempt(n => n + 1); }} type="button">Retry</button></div>;
  if (status === 'missing' || !data) return <div className="grid justify-items-start gap-300"><p>This tender is no longer saved.</p>
    <button className={tenderButton} onClick={onBack} type="button"><ArrowLeft aria-hidden="true" className="icon-size-200" />{backLabel}</button></div>;

  const { notice, airport, tracking, notes } = data;
  const n = notice.detail;
  const manual = isManualTender(n);
  const current = tracking?.status ?? 'new';
  const terminals = airport?.terminals.filter(t => notice.scope === 'airport-wide' || n.terminalIds.includes(t.id)) ?? [];
  async function changeStatus(next: TenderPursuitStatus) {
    setSavingStatus(true); setActionError('');
    try {
      const saved = await setTenderStatus(notice.noticeKey, next, user);
      setData(value => value && { ...value, tracking: saved });
    } catch (reason) { setActionError(`Status not saved: ${errorText(reason)}`); }
    finally { setSavingStatus(false); }
  }
  async function saveNote(event: FormEvent) {
    event.preventDefault();
    setSavingNote(true); setActionError('');
    try {
      const saved = await addTenderNote(notice.noticeKey, draft, user);
      setData(value => value && { ...value, notes: [saved, ...value.notes] });
      setDraft('');
    } catch (reason) { setActionError(`Note not saved: ${errorText(reason)}`); }
    finally { setSavingNote(false); }
  }
  async function removeNote(id: string) {
    setActionError('');
    try {
      await deleteTenderNote(id);
      setData(value => value && { ...value, notes: value.notes.filter(note => note.id !== id) });
      setConfirmDelete(null);
    } catch (reason) { setActionError(`Note not deleted: ${errorText(reason)}`); }
  }

  return <article className="grid gap-500 text-300">
    <div className="grid gap-300">
      <button className="inline-flex items-center gap-200 justify-self-start text-200 font-semibold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-primary" onClick={onBack} type="button">
        <ArrowLeft aria-hidden="true" className="icon-size-200" />{backLabel}</button>
      <header className="flex flex-wrap items-start justify-between gap-400">
        <div className="grid max-w-[70ch] gap-100">
          <h1 className="font-heading text-600 font-semibold">{notice.title}</h1>
          <p className="text-muted-foreground">{notice.buyer} · {notice.airportName} ({notice.iataCode})</p>
        </div>
        <div className="flex flex-wrap items-end gap-300">
          <div className="grid justify-items-center gap-100"><span className="text-200 text-muted-foreground">AI fit</span>
            {notice.relevanceScore === null ? <span>Not assessed</span> : <span className={`rounded-md px-300 py-100 font-numeric text-500 font-semibold ${fitTone(notice.relevanceScore)}`}>{notice.relevanceScore}%</span>}</div>
          <label className="grid gap-100 text-200">Status
            <select aria-busy={savingStatus} className={`${control} min-w-[11rem] font-semibold`} disabled={savingStatus} value={current}
              onChange={event => { void changeStatus(event.target.value as TenderPursuitStatus); }}>
              {tenderPursuitStatuses.map(value => <option key={value} value={value}>{tenderPursuitLabels[value]}</option>)}
            </select></label>
        </div>
      </header>
      <p className="text-200 text-muted-foreground" role="status">{savingStatus ? 'Saving status…' : tracking ? `Status set by ${tracking.updatedBy} · ${researchDate(tracking.updatedAt)}` : 'Not reviewed yet.'}</p>
      {actionError && <p role="alert" className="rounded-md border border-destructive p-300 text-200">{actionError}</p>}
    </div>

    <dl className="grid gap-400 rounded-lg border border-border bg-card p-400 sm:grid-cols-2 xl:grid-cols-4">
      <Fact label="Submission deadline">{procurementDate(notice.submissionDeadline)}<span className="block text-200 font-normal text-muted-foreground">{deadlineHint(notice.submissionDeadline) || (!manual ? n.deadlineText : '')}</span></Fact>
      <Fact label="Stage">{notice.stage === 'open' ? 'Open at last check' : 'Official upcoming'}</Fact>
      <Fact label="Published">{procurementDate(notice.publishedDate)}</Fact>
      <Fact label="Reference">{notice.reference || 'Not recorded'}</Fact>
      <Fact label="Contract start">{procurementDate(notice.contractStartDate)}</Fact>
      <Fact label="Contract end">{procurementDate(notice.contractEndDate)}</Fact>
      <Fact label="Scope">{notice.scope === 'airport-wide' ? 'Airport-wide' : 'Named terminals'}</Fact>
      <Fact label="Last checked">{researchDate(notice.lastCheckedAt)}</Fact>
    </dl>

    <div className="grid items-start gap-500 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <div className="grid gap-400">
        {manual ? <section className="grid gap-200"><h2 className="font-heading text-400 font-semibold">Manual confirmation</h2>
          <p>Confirmed by {n.confirmedBy}. AI fit and bid eligibility have not been assessed.</p>
          <a className="inline-flex items-center gap-200 justify-self-start text-primary underline focus-visible:outline-2 focus-visible:outline-primary" href={n.sourceUrl} target="_blank" rel="noreferrer">
            <ExternalLink aria-hidden="true" className="icon-size-200" />Open official notice</a></section>
          : <><section className="grid gap-200"><h2 className="font-heading text-400 font-semibold">Summary</h2><p>{n.summary}</p>
          <p className="text-200"><strong>Matched verticals:</strong> {knowledgeVerticals.filter(v => n.verticals.includes(v.id)).map(v => v.name).join(' · ')}</p>
          <a className="inline-flex items-center gap-200 justify-self-start text-primary underline focus-visible:outline-2 focus-visible:outline-primary" href={n.sourceUrl} target="_blank" rel="noreferrer">
            <ExternalLink aria-hidden="true" className="icon-size-200" />Open original notice — {n.sourceTitle}</a>
          <blockquote className="border-l-2 border-border pl-300 text-200 text-muted-foreground">{n.sourceQuote}</blockquote>
        </section>
        <section className="grid gap-200"><h2 className="font-heading text-400 font-semibold">Why {notice.relevanceScore}% fit</h2>
          <ul className="grid gap-100 text-200 sm:grid-cols-4">
            {[['Service', n.score.service, 50], ['Scope', n.score.scope, 20], ['Evidence', n.score.evidence, 20], ['Timing', n.score.timing, 10]].map(([label, value, max]) =>
              <li className="rounded-md bg-muted p-200" key={label}><span className="block text-muted-foreground">{label}</span><strong className="font-numeric">{value}/{max}</strong></li>)}
          </ul>
          <p>{n.relevanceReason}</p>
          <p><strong>Concerns:</strong> {n.exclusionConcerns || 'None identified — review still required.'}</p>
          <p><strong>Eligibility unknowns:</strong> {n.eligibilityUnknowns}</p>
          <p className="text-200 text-muted-foreground">AI extraction from the linked source, not bid eligibility. Verify the original notice and amendments. First seen {researchDate(notice.firstSeenAt)}.</p>
        </section></>}
        {!!terminals.length && <section className="grid gap-200"><h2 className="font-heading text-400 font-semibold">Terminals</h2>
          <div className="flex flex-wrap gap-200">{terminals.map(terminal => <button className={tenderButton} key={terminal.id} type="button"
            onClick={() => { if (airport) openTerminal({ airport, terminal }); }}>{notice.iataCode} · {terminalDisplayName(terminal.name)}</button>)}</div></section>}
      </div>

      <section aria-labelledby="tender-notes" className="grid gap-300 rounded-lg border border-border bg-card p-400">
        <h2 id="tender-notes" className="font-heading text-400 font-semibold">Notes <span className="text-muted-foreground">({notes.length})</span></h2>
        <form className="grid gap-200" onSubmit={event => { void saveNote(event); }}>
          <label className="grid gap-100 text-200">Add a note
            <textarea className={`${control} min-h-[6rem]`} maxLength={MAX_TENDER_NOTE_LENGTH} value={draft} onChange={event => setDraft(event.target.value)} /></label>
          <button className={`${tenderButton} justify-self-start bg-primary text-primary-foreground`} disabled={savingNote || !draft.trim()} type="submit">{savingNote ? 'Saving…' : 'Save note'}</button>
        </form>
        {!notes.length && <p className="text-200 text-muted-foreground">No notes yet.</p>}
        <ol className="grid gap-200">{notes.map(note => <li className="grid gap-100 border-t border-border pt-200" key={note.id}>
          <div className="flex flex-wrap items-center justify-between gap-200 text-200 text-muted-foreground"><span>{note.author} · {researchDate(note.createdAt)}</span>
            {confirmDelete === note.id
              ? <span className="flex gap-200"><button className="font-semibold text-destructive underline" onClick={() => { void removeNote(note.id); }} type="button">Delete note</button>
                <button className="underline" onClick={() => setConfirmDelete(null)} type="button">Keep</button></span>
              : <button aria-label={`Delete note from ${researchDate(note.createdAt)}`} className="rounded-sm p-100 hover:text-destructive focus-visible:outline-2 focus-visible:outline-primary" onClick={() => setConfirmDelete(note.id)} type="button"><Trash2 aria-hidden="true" className="icon-size-200" /></button>}
          </div>
          <p className="whitespace-pre-wrap">{note.body}</p>
        </li>)}</ol>
      </section>
    </div>
  </article>;
}
