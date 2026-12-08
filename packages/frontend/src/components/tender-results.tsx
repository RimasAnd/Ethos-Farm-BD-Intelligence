import { useState } from 'react';
import { tenderPursuitLabels, type TenderTrackingRecord } from '@rayfin-app/shared';
import { researchDate } from '@/lib/terminal-research';
import type { SavedTenderNotice } from '@/services/tenders.service';
import { deadlineHint, fitTone, procurementDate, tenderButton } from '@/lib/tender-format';
export function TenderStatusBadge({ tracking }: { tracking: TenderTrackingRecord | undefined }) {
  const status = tracking?.status ?? 'new';
  return <span className={`inline-block whitespace-nowrap rounded-sm px-200 py-100-nudge text-200 font-semibold ${status === 'new' ? 'bg-muted' : status === 'lost' || status === 'not-pursuing' ? 'bg-muted text-muted-foreground' : 'bg-primary/15 text-primary'}`}>{tenderPursuitLabels[status]}</span>;
}
export function TenderResults({ notices, tracking, onOpen, pageSize = 10 }: {
  notices: SavedTenderNotice[];
  tracking: ReadonlyMap<string, TenderTrackingRecord>;
  onOpen(notice: SavedTenderNotice): void;
  pageSize?: number;
}) {
  const [page, setPage] = useState(0);
  const pages = Math.max(1, Math.ceil(notices.length / pageSize));
  const safePage = Math.min(page, pages - 1);
  if (!notices.length) return <p className="border-y border-border py-300 text-200 text-muted-foreground">No saved tenders in this view.</p>;
  return <div className="grid gap-200">
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left text-200">
        <caption className="sr-only">Saved procurement notices. AI-assessed fit, not bid eligibility.</caption>
        <thead className="border-y border-border bg-muted"><tr>
          {['Tender / buyer', 'Airport', 'Submission deadline', 'Fit', 'Status', 'Checked'].map(label => <th className="p-300 font-semibold" key={label} scope="col">{label}</th>)}
        </tr></thead>
        <tbody className="divide-y divide-border">{notices.slice(safePage * pageSize, (safePage + 1) * pageSize).map(row => <tr className="align-top hover:bg-muted/50" key={row.id}>
          <td className="p-300"><button className="text-left font-semibold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-primary" type="button"
            onClick={() => onOpen(row)}>{row.title}</button><p className="mt-100 text-muted-foreground">{row.buyer}</p></td>
          <td className="p-300">{row.airportName}<p className="text-muted-foreground">{row.iataCode} · {row.scope === 'airport-wide' ? 'Airport-wide' : 'Named terminals'}</p></td>
          <td className="p-300 whitespace-nowrap">{procurementDate(row.submissionDeadline)}<p className="text-muted-foreground">{deadlineHint(row.submissionDeadline) || (row.stage === 'upcoming' ? 'Upcoming' : '')}</p></td>
          <td className="p-300">{row.relevanceScore === null ? <span className="text-muted-foreground">Not assessed</span> : <span className={`rounded-sm px-200 py-100-nudge font-numeric font-semibold ${fitTone(row.relevanceScore)}`}>{row.relevanceScore}%</span>}</td>
          <td className="p-300"><TenderStatusBadge tracking={tracking.get(row.noticeKey)} /></td>
          <td className="p-300 whitespace-nowrap text-muted-foreground">{researchDate(row.lastCheckedAt)}</td>
        </tr>)}</tbody>
      </table>
    </div>
    <nav aria-label="Tender results pagination" className="flex flex-wrap items-center justify-between gap-200">
      <p className="text-200 text-muted-foreground">Showing {safePage * pageSize + 1}–{Math.min(notices.length, (safePage + 1) * pageSize)} of {notices.length} · Fit is AI-assessed, not bid eligibility</p>
      {pages > 1 && <div className="flex items-center gap-200"><button className={tenderButton} disabled={!safePage} onClick={() => setPage(safePage - 1)} type="button">Previous</button>
        <span className="text-200">{safePage + 1}/{pages}</span>
        <button className={tenderButton} disabled={safePage + 1 >= pages} onClick={() => setPage(safePage + 1)} type="button">Next</button></div>}
    </nav>
  </div>;
}
