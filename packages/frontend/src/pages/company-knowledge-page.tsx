import { useState } from 'react';
import {
  knowledgeKinds, knowledgeVerticals, validateKnowledge,
  type CompanyKnowledgeEntryRecord, type KnowledgeInput, type KnowledgeVertical,
} from '@rayfin-app/shared';
import { BookOpen, ExternalLink, Plus } from 'lucide-react';
import { useCrud } from '@/components/useCrud';
import { ConfirmDelete, EmptyState, ErrorState, LoadingState } from '@/components/states';
import { companyKnowledgeApi, createKnowledge, listCompanyKnowledge } from '@/services/company-knowledge.service';
import { errorText } from '@/services/airport-database.service';
import { companyWebsiteDrafts } from '@/lib/company-website-drafts';

const button = 'inline-flex items-center justify-center gap-200 rounded-md border border-border px-300 py-200 text-200 font-semibold disabled:opacity-50';
const field = 'w-full min-w-0 rounded-md border border-border bg-background px-200 py-200 text-200 text-foreground';
type Editor = { vertical: KnowledgeVertical; entry?: CompanyKnowledgeEntryRecord };

export function CompanyKnowledgePage() {
  const crud = useCrud(companyKnowledgeApi);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [deleting, setDeleting] = useState<CompanyKnowledgeEntryRecord | null>(null);
  const [importing, setImporting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const busy = crud.pending || importing;
  const missing = companyWebsiteDrafts.filter(draft => !crud.items.some(item => item.entryKey === draft.entryKey));

  async function importWebsite() {
    setImporting(true);
    setProblem(null);
    setNotice(null);
    let imported = 0;
    try {
      const existing = new Set((await listCompanyKnowledge()).map(row => row.entryKey));
      for (const draft of companyWebsiteDrafts) {
        if (existing.has(draft.entryKey)) continue;
        await createKnowledge(draft, draft);
        imported++;
      }
      setNotice(`Added ${imported} website drafts. Review each entry before approving it for tender discovery.`);
    } catch (error) {
      setProblem(`Added ${imported} drafts before import stopped. ${errorText(error)} Reload and retry to add only missing entries.`);
    } finally {
      await crud.refresh();
      setImporting(false);
    }
  }

  async function save(input: KnowledgeInput) {
    setNotice(null);
    const ok = editor?.entry
      ? await crud.update(editor.entry.id, { ...validateKnowledge(input), sourceCheckedOn: input.sourceUrl.trim() === editor.entry.sourceUrl ? editor.entry.sourceCheckedOn : '', status: 'draft', updatedAt: new Date().toISOString() })
      : await crud.create({ ...validateKnowledge(input), entryKey: crypto.randomUUID(), sourceCheckedOn: '', status: 'draft', updatedAt: new Date().toISOString() });
    if (ok) { setEditor(null); setNotice('Saved as draft. Review and approve it when ready.'); }
  }

  return (
    <section aria-label="Company Knowledge" className="grid gap-400 text-300">
      <header className="flex flex-wrap items-start justify-between gap-300">
        <div className="min-w-0">
          <p className="mb-100 text-200 font-semibold uppercase text-primary">The brief behind every opportunity</p>
          <h1 className="font-heading text-hero-600 font-semibold">Company Knowledge</h1>
          <p className="mt-200 text-200 text-muted-foreground">Define what we do, what to look for and what to avoid. Shared with everyone signed into this app.</p>
        </div>
        <div className="flex flex-wrap gap-200">
          <button type="button" className={button} disabled={busy || crud.status !== 'ready' || !!editor} onClick={() => { void crud.refresh(); }}>Reload saved entries</button>
          <button type="button" className={`${button} bg-primary text-primary-foreground`} disabled={busy || crud.status !== 'ready' || !missing.length || !!editor} onClick={() => { void importWebsite(); }}>
            <BookOpen className="icon-size-200" aria-hidden="true" />{importing ? 'Importing website drafts...' : missing.length ? 'Add website drafts' : 'Website drafts added'}
          </button>
        </div>
      </header>
      <div className="border-l-2 border-primary bg-muted p-300 text-200">
        Tender discovery uses only approved entries. Editing an entry returns it to draft.
        Website summaries are a snapshot checked on 7 December 2026, not live monitoring or proof of bid eligibility.
        Launch procurement searches from Tenders. Exclusions must be defined by your team.
      </div>
      {(problem || crud.error) && <ErrorState message={problem ?? crud.error!} onRetry={() => { setProblem(null); void crud.refresh(); }} />}
      {notice && <p role="status" className="text-200 text-primary">{notice}</p>}
      {crud.status === 'loading' && <LoadingState />}
      {crud.status === 'ready' && (
        <div className="grid items-start gap-300 md:grid-cols-2 2xl:grid-cols-4">
          {knowledgeVerticals.map((vertical, index) => {
            const entries = crud.items.filter(item => item.vertical === vertical.id);
            return (
              <section key={vertical.id} aria-label={vertical.name} className="min-w-0 rounded-md border border-border bg-card">
                <header className="grid gap-200 border-b border-border p-300">
                  <span className="text-200 font-semibold text-primary">0{index + 1} / SERVICE AREA</span>
                  <h2 className="font-heading text-400 font-semibold">{vertical.name}</h2>
                  <p className="text-200 text-muted-foreground">{entries.length} entries / {entries.filter(item => item.status === 'approved').length} approved</p>
                  <button type="button" className={button} disabled={busy || !!editor} onClick={() => { setEditor({ vertical: vertical.id }); setNotice(null); }}>
                    <Plus className="icon-size-200" aria-hidden="true" /> Add detail
                  </button>
                </header>
                <div className="grid gap-300 p-300">
                  {editor?.vertical === vertical.id && <KnowledgeForm key={editor.entry?.id ?? vertical.id} editor={editor} busy={busy} onSave={save} onCancel={() => setEditor(null)} />}
                  {!entries.length && !editor && <EmptyState title="Build this service brief" hint="Add capabilities, tender terms, exclusions or a sourced case study." />}
                  {entries.map(entry => (
                    <article key={entry.id} className="min-w-0 border-b border-border pb-300 last:border-0">
                      <div className="mb-200 flex flex-wrap items-center justify-between gap-100 text-200">
                        <span className="text-muted-foreground">{knowledgeKinds[entry.kind]}</span>
                        <span className={`rounded-sm px-200 py-100 font-semibold ${entry.status === 'approved' ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}>{entry.status === 'approved' ? 'Approved' : 'Draft'}</span>
                      </div>
                      <h3 className="break-words font-semibold">{entry.title}</h3>
                      <p className="mt-200 whitespace-pre-wrap break-words text-200">{entry.details}</p>
                      {entry.sourceUrl && <a className="mt-200 inline-flex items-center gap-100 break-all text-200 text-primary underline" href={entry.sourceUrl} target="_blank" rel="noopener noreferrer">Source <ExternalLink className="icon-size-100 shrink-0" aria-hidden="true" /></a>}
                      <p className="my-200 text-200 text-muted-foreground">
                        {entry.sourceCheckedOn ? `Source checked ${entry.sourceCheckedOn}. ` : ''}
                        Updated {new Date(entry.updatedAt).toLocaleString('en-GB')}.
                      </p>
                      <div className="flex flex-wrap gap-200">
                        <button type="button" className={button} disabled={busy || !!editor} onClick={() => setEditor({ vertical: vertical.id, entry })}>Edit</button>
                        <button type="button" className={button} disabled={busy || !!editor} onClick={() => { setNotice(null); void crud.update(entry.id, { status: entry.status === 'draft' ? 'approved' : 'draft', updatedAt: new Date().toISOString() }); }}>
                          {entry.status === 'draft' ? 'Approve' : 'Return to draft'}
                        </button>
                        <button type="button" className={`${button} text-destructive`} disabled={busy || !!editor} onClick={() => setDeleting(entry)}>Delete</button>
                      </div>
                      {deleting?.id === entry.id && <ConfirmDelete label={entry.title} pending={busy} onCancel={() => setDeleting(null)} onConfirm={() => { void crud.remove(entry.id).then(ok => { if (ok) setDeleting(null); }); }} />}
                    </article>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
      {crud.pending && <p role="status" className="text-200">Saving shared changes...</p>}
    </section>
  );
}

function KnowledgeForm({ editor, busy, onSave, onCancel }: {
  editor: Editor; busy: boolean; onSave: (input: KnowledgeInput) => Promise<void>; onCancel: () => void;
}) {
  const [input, setInput] = useState<KnowledgeInput>(editor.entry ?? { vertical: editor.vertical, kind: 'capability', title: '', details: '', sourceUrl: '' });
  const [error, setError] = useState<string | null>(null);
  return (
    <form className="grid min-w-0 gap-200 rounded-md border border-primary p-200" onSubmit={event => {
      event.preventDefault();
      setError(null);
      try { validateKnowledge(input); } catch (problem) { setError(errorText(problem)); return; }
      void onSave(input).catch(problem => setError(errorText(problem)));
    }}>
      <h3 className="font-semibold">{editor.entry ? 'Edit entry' : 'New entry'}</h3>
      <label className="grid gap-100 text-200">Entry type<select className={field} disabled={busy} value={input.kind} onChange={event => {
        const kind = Object.keys(knowledgeKinds).find(key => key === event.target.value);
        if (kind && Object.hasOwn(knowledgeKinds, kind)) setInput({ ...input, kind: kind as KnowledgeInput['kind'] });
      }}>{Object.entries(knowledgeKinds).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
      <label className="grid gap-100 text-200">Title<input className={field} autoFocus required maxLength={200} disabled={busy} value={input.title} onChange={event => setInput({ ...input, title: event.target.value })} /></label>
      <label className="grid gap-100 text-200">Details<textarea className={field} rows={7} required maxLength={4000} disabled={busy} value={input.details} onChange={event => setInput({ ...input, details: event.target.value })} /></label>
      <label className="grid gap-100 text-200">Source URL{input.kind === 'case-study' ? ' (required)' : ' (optional)'}<input className={field} type="url" required={input.kind === 'case-study'} maxLength={2000} disabled={busy} value={input.sourceUrl} onChange={event => setInput({ ...input, sourceUrl: event.target.value })} /></label>
      <p className="text-200 text-muted-foreground">Saving creates a draft. Do not enter credentials, private personal data or unsupported delivery claims.</p>
      {error && <p role="alert" className="text-200 text-destructive">{error}</p>}
      <div className="flex flex-wrap gap-200"><button className={`${button} bg-primary text-primary-foreground`} disabled={busy} type="submit">Save draft</button><button className={button} disabled={busy} onClick={onCancel} type="button">Cancel</button></div>
    </form>
  );
}
