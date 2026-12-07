import { useEffect, useState } from 'react';
import type { TerminalSelection } from '@/lib/airport-database';
import { errorText } from '@/services/airport-database.service';
import {
  checkTerminalResearch,
  loadTerminalResearch,
  startTerminalResearch,
  type SavedTerminalResearch,
} from '@/services/terminal-research.service';

export function useTerminalResearch(selection: TerminalSelection) {
  const [history, setHistory] = useState<SavedTerminalResearch[]>([]);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [pollError, setPollError] = useState<string | null>(null);
  const active = history.find((run) => run.status === 'starting' || run.status === 'running');
  const activeId = active?.id;

  useEffect(() => {
    let alive = true;
    loadTerminalResearch(selection.terminal.id).then(
      (runs) => {
        if (!alive) return;
        setHistory(runs);
        setLoading(false);
      },
      (problem: unknown) => {
        if (!alive) return;
        setError(errorText(problem));
        setLoading(false);
      }
    );
    return () => { alive = false; };
  }, [selection.terminal.id, attempt]);

  useEffect(() => {
    if (!activeId) return;
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let polls = 0;
    const check = async () => {
      try {
        const result = await checkTerminalResearch({ id: activeId, step: 0 });
        if (!alive) return;
        const runs = await loadTerminalResearch(selection.terminal.id);
        if (!alive) return;
        setHistory(runs);
        if (result === 'answered') return;
        if (++polls >= 180) {
          setPollError('Research is taking longer than expected. Use Check saved run to resume; its history has been retained.');
          return;
        }
        timer = setTimeout(() => { void check(); }, 5000);
      } catch (problem) {
        if (!alive) return;
        setPollError(errorText(problem));
        try {
          const runs = await loadTerminalResearch(selection.terminal.id);
          if (alive) setHistory(runs);
        } catch (historyProblem) {
          if (alive) setPollError(`${errorText(problem)} History could not be refreshed: ${errorText(historyProblem)}`);
        }
      }
    };
    void check();
    return () => {
      alive = false;
      if (timer) clearTimeout(timer);
    };
  }, [activeId, selection.terminal.id, attempt]);

  const refresh = () => {
    setError(null);
    setPollError(null);
    setLoading(true);
    setAttempt((value) => value + 1);
  };
  const start = async () => {
    setStarting(true);
    setError(null);
    try {
      await startTerminalResearch(selection);
      refresh();
    } catch (problem) {
      setError(errorText(problem));
      // A provider failure may still have created a durable failed run.
      try {
        setHistory(await loadTerminalResearch(selection.terminal.id));
      } catch (historyProblem) {
        setError(`${errorText(problem)} History could not be refreshed: ${errorText(historyProblem)}`);
      }
    } finally {
      setStarting(false);
    }
  };
  return { history, loading, starting, active, error: error ?? pollError, refresh, start };
}
