import type { ReactNode } from 'react';

/**
 * The states every data-backed list has to handle, in one place.
 *
 * These exist because "it works" and "it works when the list is empty, the network is
 * down, or the user has no rows yet" are different bars, and the second one is what
 * ships. Each has a deliberate shape: empty is inviting, error is actionable, loading
 * holds layout instead of collapsing it.
 */

export function LoadingState({ rows = 3 }: { readonly rows?: number }) {
  return (
    <div
      className="grid gap-200"
      role="status"
      aria-busy="true"
      aria-label="Loading"
    >
      {Array.from({ length: rows }, (_, i) => (
        <div
          key={i}
          className="rounded-md bg-muted p-400 motion-safe:animate-pulse"
        />
      ))}
    </div>
  );
}

export interface EmptyStateProps {
  readonly title: string;
  /** One line on what this list is for, or how to add the first item. */
  readonly hint?: string;
  readonly action?: ReactNode;
}

export function EmptyState({ title, hint, action }: EmptyStateProps) {
  return (
    <div className="grid gap-200 rounded-md border border-dashed border-border p-400 text-200">
      <p className="font-semibold">{title}</p>
      {hint ? <p className="text-muted-foreground">{hint}</p> : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}

export interface ErrorStateProps {
  readonly message: string;
  readonly onRetry?: () => void;
}

export function ErrorState({ message, onRetry }: ErrorStateProps) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-start gap-300 rounded-md border border-destructive bg-card p-300 text-foreground"
    >
      <span aria-hidden="true" className="mt-0.5">
        !
      </span>
      <div className="min-w-0 flex-1 text-200">
        <p className="font-semibold">That didn't work</p>
        <p className="mt-0.5 opacity-90">{message}</p>
      </div>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="shrink-0 rounded-sm px-200 py-100 text-200 font-medium underline"
        >
          Try again
        </button>
      ) : null}
    </div>
  );
}

/**
 * Confirmation for an irreversible action.
 *
 * Deliberately requires the caller to name the thing being deleted: "Delete this
 * item?" is a prompt people click through without reading.
 */
export interface ConfirmDeleteProps {
  readonly label: string;
  readonly onConfirm: () => void;
  readonly onCancel: () => void;
  readonly pending?: boolean;
}

export function ConfirmDelete({
  label,
  onConfirm,
  onCancel,
  pending,
}: ConfirmDeleteProps) {
  return (
    <div
      role="alertdialog"
      aria-label={`Delete ${label}`}
      className="flex flex-wrap items-center gap-300 rounded-md border border-destructive bg-card p-300 text-200"
    >
      <span className="flex-1">
        Delete <strong>{label}</strong>? This can't be undone.
      </span>
      <button
        type="button"
        onClick={onCancel}
        disabled={pending}
        className="rounded-sm border border-border px-300 py-100 font-medium disabled:opacity-50"
      >
        Cancel
      </button>
      <button
        type="button"
        onClick={onConfirm}
        disabled={pending}
        className="rounded-sm bg-destructive px-300 py-100 font-medium text-destructive-foreground disabled:opacity-50"
      >
        {pending ? 'Deleting…' : 'Delete'}
      </button>
    </div>
  );
}
