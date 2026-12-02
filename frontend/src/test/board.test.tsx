import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BoardPage } from '../Board';
import { ApiError } from '../api';
import { stageNames, stages, type Board } from '../domain';

const api = vi.hoisted(() => vi.fn());
vi.mock('../session', () => ({ useSession: () => ({ api }) }));
afterEach(() => {
  vi.restoreAllMocks();
  api.mockReset();
});

it('rolls back the keyboard drag and displays the server conflict', async () => {
  const item = {
    id: 'a1',
    candidateName: 'Kai Ellis',
    headline: 'Engineer',
    score: 72,
    interviewCount: 0,
    daysInStage: 2,
  };
  const board: Board = {
    columns: stages.map((stage) => ({
      stage,
      applications: stage === 'POSTULADO' ? [item] : [],
    })),
  };
  let rejectMove: (error: Error) => void = () => {
    throw new Error('Move did not start');
  };
  api.mockImplementation((path: string) => {
    if (path === '/applications/board') return Promise.resolve(board);
    if (path.startsWith('/vacancies'))
      return Promise.resolve({ data: [], total: 0, limit: 100, page: 0 });
    if (path === '/applications/a1/stage')
      return new Promise((_resolve, reject) => {
        rejectMove = reject;
      });
    throw new Error(path);
  });
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
    function (this: HTMLElement) {
      const label = this.closest('section')?.getAttribute('aria-label');
      const column = stages.findIndex((s) => stageNames[s] === label);
      return new DOMRect(
        Math.max(0, column) * 200,
        0,
        180,
        this.tagName === 'SECTION' ? 300 : 80,
      );
    },
  );
  const cache = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <MemoryRouter>
      <QueryClientProvider client={cache}>
        <BoardPage />
      </QueryClientProvider>
    </MemoryRouter>,
  );
  const handle = await screen.findByRole('button', { name: 'Drag Kai Ellis' });
  handle.focus();
  fireEvent.keyDown(handle, { code: 'Space', key: ' ' });
  await waitFor(() => expect(handle).toHaveAttribute('aria-pressed', 'true'));
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 10));
  });
  fireEvent.keyDown(document, { code: 'ArrowRight', key: 'ArrowRight' });
  const target = screen.getByRole('region', { name: 'Interview' });
  await waitFor(() => expect(target).toHaveClass('over'));
  fireEvent.keyDown(document, { code: 'Space', key: ' ' });
  await within(target).findByRole('link', { name: 'Kai Ellis' });
  expect(api).toHaveBeenCalledWith(
    '/applications/a1/stage',
    expect.objectContaining({
      method: 'PATCH',
      body: JSON.stringify({ toStage: 'ENTREVISTA' }),
    }),
  );
  await act(async () =>
    rejectMove(new ApiError(409, 'Application is in a terminal stage')),
  );
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Application is in a terminal stage',
  );
  expect(
    within(screen.getByRole('region', { name: 'Applied' })).getByRole('link', {
      name: 'Kai Ellis',
    }),
  ).toBeVisible();
  expect(within(target).queryByText('Kai Ellis')).toBeNull();
});
