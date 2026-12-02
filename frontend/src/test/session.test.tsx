import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import { SessionProvider, useSession } from '../session';
import { Login, Shell } from '../Shell';
import { Loading, Notice } from '../ui';

function Account() {
  const { api } = useSession();
  const location = useLocation();
  const me = useQuery({ queryKey: ['me'], queryFn: ({ signal }) => api<{ name: string }>('/auth/me', { signal }) });
  return <><p>{location.pathname + location.search}</p>
    {me.isPending ? <Loading/> : me.error ? <Notice error={me.error}/> : <h1>{me.data.name}</h1>}</>;
}

const signedIn = { accessToken: 'test-session', user: { name: 'Test user', role: 'RECRUITER' } };
const response = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status });
function mount() {
  render(<MemoryRouter initialEntries={['/account?view=profile']}><SessionProvider><Routes>
    <Route path="/login" element={<Login/>}/><Route element={<Shell/>}><Route path="/account" element={<Account/>}/></Route>
  </Routes></SessionProvider></MemoryRouter>);
}
async function submit() {
  fireEvent.change(await screen.findByLabelText('Email'), { target: { value: 'user@example.test' } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'password' } });
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
}

describe('session', () => {
  it('signs in to the requested route and includes the bearer token', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(response(signedIn)).mockResolvedValueOnce(response({ name: 'Account details' }));
    vi.stubGlobal('fetch', fetcher);
    mount(); await submit();
    expect(await screen.findByRole('heading', { name: 'Account details' })).toBeVisible();
    expect(screen.getByText('/account?view=profile')).toBeVisible();
    const [url, init] = fetcher.mock.calls[1]!;
    expect(url).toBe('/api/v1/auth/me');
    expect(init.headers.get('Authorization')).toBe('Bearer test-session');
  });

  it('requires sign-in after a 401 and restores the original query string', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(response(signedIn)).mockResolvedValueOnce(response({}, 401))
      .mockResolvedValueOnce(response(signedIn)).mockResolvedValueOnce(response({ name: 'Signed in again' })));
    mount(); await submit();
    await screen.findByRole('button', { name: 'Sign in' });
    await submit();
    expect(await screen.findByRole('heading', { name: 'Signed in again' })).toBeVisible();
    expect(screen.getByText('/account?view=profile')).toBeVisible();
  });

  it('shows a permission error and keeps the session after a 403', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(response(signedIn)).mockResolvedValueOnce(response({ message: 'Forbidden' }, 403)));
    mount(); await submit();
    expect(await screen.findByRole('alert')).toHaveTextContent('Permission denied');
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeVisible();
  });

  it('keeps the new session when an old request finishes with a 401', async () => {
    let expired!: (response: Response) => void;
    const pending = new Promise<Response>((resolve) => {
      expired = resolve;
    });
    const next = { ...signedIn, accessToken: 'next-session' };
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(response(signedIn))
        .mockReturnValueOnce(pending)
        .mockResolvedValueOnce(response(next))
        .mockResolvedValueOnce(response({ name: 'New account' })),
    );
    mount();
    await submit();
    await screen.findByRole('status', { name: 'Loading' });
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    await submit();
    await screen.findByRole('heading', { name: 'New account' });
    await act(async () => expired(response({}, 401)));
    expect(screen.getByRole('heading', { name: 'New account' })).toBeVisible();
  });

  it('shows a loading state while the account is pending', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(response(signedIn)).mockImplementation(() => new Promise(() => {})));
    mount(); await submit();
    expect(await screen.findByRole('status', { name: 'Loading' })).toBeVisible();
  });
});
