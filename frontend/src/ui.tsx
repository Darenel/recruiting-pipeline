import { useId, type ReactNode } from 'react';
import { ApiError } from './api';

export function Notice({ error }: { error: unknown }) {
  if (!error) return null;
  return <div role="alert" className="notice">{error instanceof Error ? error.message : 'Something went wrong. Please try again.'}</div>;
}

export function Loading() {
  return <div role="status" aria-label="Loading" className="skeleton"><span/><span/><span/></div>;
}

export function Field({ label, name, error, children }: {
  label: string; name: string; error?: unknown;
  children: (props: { id: string; name: string; 'aria-invalid': boolean; 'aria-describedby'?: string }) => ReactNode;
}) {
  const id = useId();
  const message = error instanceof ApiError ? error.fieldErrors.find(item => item.field === name)?.message : undefined;
  return <div className="field"><label htmlFor={id}>{label}</label>
    {children({ id, name, 'aria-invalid': !!message, 'aria-describedby': message ? id + '-error' : undefined })}
    {message && <small className="field-error" id={id + '-error'}>{message}</small>}</div>;
}

export function Pager({ page, total, limit, change }: { page: number; total: number; limit: number; change: (p: number) => void }) {
  return <nav aria-label="Pagination" className="pager"><span>{total} {total === 1 ? 'result' : 'results'} · Page {page + 1} of {Math.max(1, Math.ceil(total / limit))}</span>
    <button disabled={page === 0} onClick={() => change(page - 1)}>Previous</button>
    <button disabled={(page + 1) * limit >= total} onClick={() => change(page + 1)}>Next</button></nav>;
}

export function dateTime(value: string) {
  return new Date(value).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' });
}
