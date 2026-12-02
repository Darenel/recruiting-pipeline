import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import { ActivityPage } from '../Activity';

const api = vi.hoisted(() => vi.fn());
vi.mock('../session', () => ({ useSession: () => ({ api }) }));

it('polls the feed every five seconds only while visible', async () => {
  vi.useFakeTimers();
  let visibility: DocumentVisibilityState = 'visible';
  const readVisibility = vi
    .spyOn(document, 'visibilityState', 'get')
    .mockImplementation(() => visibility);
  const cache = new QueryClient();
  const event = {
    id: 'event',
    applicationId: 'app',
    fromStage: 'POSTULADO',
    toStage: 'ENTREVISTA',
    createdAt: '2026-10-01T12:00:00Z',
  };
  api.mockResolvedValueOnce([]).mockResolvedValue([event]);
  const change = (state: DocumentVisibilityState) =>
    act(() => {
      visibility = state;
      document.dispatchEvent(new Event('visibilitychange'));
    });
  try {
    render(
      <MemoryRouter>
        <QueryClientProvider client={cache}>
          <ActivityPage />
        </QueryClientProvider>
      </MemoryRouter>,
    );
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10);
    });
    expect(screen.getByText(/No activity yet/)).toBeVisible();
    expect(api).toHaveBeenCalledTimes(1);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
    });
    expect(api).toHaveBeenCalledTimes(2);
    expect(
      screen.getByRole('link', { name: 'View application' }),
    ).toHaveAttribute('href', '/applications/app');
    change('hidden');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(15000);
    });
    expect(api).toHaveBeenCalledTimes(2);
    change('visible');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5010);
    });
    expect(api.mock.calls.length).toBeGreaterThan(2);
  } finally {
    cache.clear();
    readVisibility.mockRestore();
    vi.useRealTimers();
  }
});
