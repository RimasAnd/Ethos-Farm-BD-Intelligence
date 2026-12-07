import { createContext, useContext } from 'react';
import type { TerminalSelection } from './airport-database';

export interface AppNavigation {
  openTender(noticeId: string): void;
  openTerminal(selection: TerminalSelection): void;
}
export const AppNavigationContext = createContext<AppNavigation | null>(null);
export function useAppNavigation(): AppNavigation {
  const value = useContext(AppNavigationContext);
  if (!value) throw new Error('App navigation is unavailable outside the app shell.');
  return value;
}
