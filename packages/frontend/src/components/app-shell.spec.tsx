import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { AppShell } from './app-shell';

vi.mock('../hooks/use-theme', () => ({
  useAppTheme: () => ({ isDark: false, toggleTheme: vi.fn() }),
}));

describe('App shell', () => {
  it('keeps build metadata unchanged across renders and sidebar changes', () => {
    const { rerender } = render(<AppShell page="overview" onNavigate={vi.fn()}>Overview</AppShell>);
    const sidebar = screen.getByRole('complementary', { name: 'App sidebar' });
    expect(within(sidebar).getByText('BP APP')).toBeInTheDocument();
    expect(within(sidebar).getByText('v20261208.141930')).toBeInTheDocument();
    expect(within(sidebar).getByText('2026-12-08 14:19 UTC')).toHaveAttribute('dateTime', '2026-12-08T14:19:30.000Z');

    fireEvent.click(screen.getByRole('button', { name: 'Collapse sidebar' }));
    expect(screen.getByRole('button', { name: 'Expand sidebar' })).toHaveAttribute('aria-expanded', 'false');
    rerender(<AppShell page="tenders" onNavigate={vi.fn()}>Tenders</AppShell>);
    expect(within(screen.getByRole('banner')).getByText('v20261208.141930')).toBeInTheDocument();
    expect(within(screen.getByRole('banner')).getByText('2026-12-08 14:19 UTC')).toBeInTheDocument();
  });

  it('preserves navigation and closes the mobile menu on selection', () => {
    const onNavigate = vi.fn();
    render(<AppShell page="overview" onNavigate={onNavigate}>Content</AppShell>);
    const trigger = screen.getByRole('button', { name: 'Open navigation' });
    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    const navigation = screen.getByRole('navigation', { name: 'Primary navigation' });
    expect(within(navigation).getByRole('button', { name: 'Overview' })).toHaveAttribute('aria-current', 'page');
    fireEvent.click(within(navigation).getByRole('button', { name: 'Tenders' }));
    expect(onNavigate).toHaveBeenCalledWith('tenders');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
  });

  it('closes mobile navigation with Escape and returns focus to its trigger', () => {
    render(<AppShell page="overview" onNavigate={vi.fn()}>Content</AppShell>);
    const trigger = screen.getByRole('button', { name: 'Open navigation' });
    fireEvent.click(trigger);
    fireEvent.keyDown(screen.getByRole('navigation'), { key: 'Escape' });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(trigger).toHaveFocus();
  });
});
