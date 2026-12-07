import { StrictMode } from 'react';
import { fireEvent, render, screen, within, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { validateKnowledge, type CompanyKnowledgeEntryRecord } from '@rayfin-app/shared';
import { companyWebsiteDrafts } from '@/lib/company-website-drafts';
import { CompanyKnowledgePage } from './company-knowledge-page';

const service = vi.hoisted(() => ({ list: vi.fn(), create: vi.fn(), update: vi.fn(), remove: vi.fn(), importCreate: vi.fn() }));
vi.mock('@/services/company-knowledge.service', () => ({
  companyKnowledgeApi: service, listCompanyKnowledge: service.list, createKnowledge: service.importCreate,
}));
const row: CompanyKnowledgeEntryRecord = {
  id: 'existing', entryKey: 'existing', vertical: 'learning', kind: 'capability',
  title: 'Training brief', details: 'Bespoke customer service training.', sourceUrl: '', sourceCheckedOn: '',
  status: 'approved', updatedAt: '2026-12-07T12:00:00Z',
};
beforeEach(() => {
  vi.resetAllMocks();
  service.list.mockResolvedValue([]);
  service.create.mockImplementation(async input => ({ ...input, id: 'saved' }));
  service.update.mockImplementation(async (_id, patch) => patch);
  service.remove.mockResolvedValue(undefined);
});
describe('Company Knowledge', () => {
  it('loads four service columns under StrictMode', async () => {
    render(<StrictMode><CompanyKnowledgePage /></StrictMode>);
    expect(await screen.findByRole('heading', { name: 'People Solutions' })).toBeVisible();
    expect(screen.getAllByRole('button', { name: 'Add detail' })).toHaveLength(4);
  });
  it('keeps unsaved fields and rolls back an optimistic failed create', async () => {
    service.create.mockRejectedValueOnce(new Error('Save denied.'));
    render(<CompanyKnowledgePage />);
    const column = await screen.findByRole('region', { name: 'Learning' });
    fireEvent.click(within(column).getByRole('button', { name: 'Add detail' }));
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Our training' } });
    fireEvent.change(screen.getByLabelText('Details'), { target: { value: 'Customer service programmes.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Save denied.');
    expect(screen.getByLabelText('Title')).toHaveValue('Our training');
    expect(screen.queryByRole('heading', { name: 'Our training' })).toBeNull();
  });
  it('returns an approved entry to draft when edited and preserves fields after partial updates', async () => {
    service.list.mockResolvedValue([row]);
    render(<CompanyKnowledgePage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Edit' }));
    fireEvent.change(screen.getByLabelText('Details'), { target: { value: 'Updated training criteria.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    await waitFor(() => expect(service.update).toHaveBeenCalledWith(row.id, expect.objectContaining({ status: 'draft', details: 'Updated training criteria.' })));
    expect(await screen.findByText('Saved as draft. Review and approve it when ready.')).toBeVisible();
    expect(screen.getByRole('heading', { name: row.title })).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    await waitFor(() => expect(screen.getByText('Approved', { exact: true })).toBeVisible());
    expect(screen.getByText('Updated training criteria.')).toBeVisible();
  });
  it('imports only missing website entries without overwriting existing ones', async () => {
    const existing = companyWebsiteDrafts.slice(0, -1).map((draft, index) => ({ ...draft, id: String(index), status: 'draft', updatedAt: row.updatedAt }));
    service.list.mockResolvedValue(existing);
    render(<CompanyKnowledgePage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Add website drafts' }));
    await waitFor(() => expect(service.importCreate).toHaveBeenCalledTimes(1));
    expect(service.importCreate).toHaveBeenCalledWith(companyWebsiteDrafts.at(-1), companyWebsiteDrafts.at(-1));
  });
  it('requires case-study evidence and rejects unsafe source links', () => {
    expect(() => validateKnowledge({ ...row, kind: 'case-study' })).toThrow('source URL');
    expect(() => validateKnowledge({ ...row, sourceUrl: 'javascript:alert(1)' })).toThrow('HTTPS');
  });
});
