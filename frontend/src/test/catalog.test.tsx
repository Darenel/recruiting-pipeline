import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import { ApiError } from '../api';
import { CatalogPage } from '../Catalog';
import { CatalogForm } from '../CatalogForm';

const api = vi.hoisted(() => vi.fn());
vi.mock('../session', () => ({
  useSession: () => ({ api, user: { role: 'RECRUITER' } }),
}));
function client() {
  return new QueryClient({ defaultOptions: { queries: { retry: false } } });
}
afterEach(() => api.mockReset());

it('keeps the form open and associates validation errors with the field', async () => {
  const close = vi.fn();
  api
    .mockRejectedValueOnce(
      new ApiError(400, 'Validation failed', [
        { field: 'email', message: 'Enter a valid email' },
      ]),
    )
    .mockResolvedValueOnce({});
  render(
    <QueryClientProvider client={client()}>
      <CatalogForm kind="candidates" close={close} />
    </QueryClientProvider>,
  );
  fireEvent.change(screen.getByLabelText('Email'), {
    target: { value: 'incorrect' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Save candidate' }));
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Validation failed',
  );
  expect(screen.getByLabelText('Email')).toHaveAccessibleDescription(
    'Enter a valid email',
  );
  expect(screen.getByLabelText('Email')).toHaveValue('incorrect');
  expect(close).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText('Email'), {
    target: { value: 'person@example.test' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Save candidate' }));
  await vi.waitFor(() => expect(close).toHaveBeenCalledOnce());
});

it.each(['companies', 'vacancies'] as const)(
  'renders %s without write actions for recruiters',
  async (kind) => {
    const row =
      kind === 'companies'
        ? { name: 'Northside', industry: 'Energy' }
        : {
            title: 'Backend developer',
            companyName: 'Northside',
            status: 'OPEN',
            stacks: ['JAVA'],
          };
    api.mockResolvedValue({
      data: [{ id: '1', ...row }],
      total: 1,
      page: 0,
      limit: 20,
    });
    render(
      <MemoryRouter>
        <QueryClientProvider client={client()}>
          <CatalogPage kind={kind} />
        </QueryClientProvider>
      </MemoryRouter>,
    );
    const table = await screen.findByRole('table');
    expect(within(table).queryByText('Actions')).toBeNull();
    expect(
      screen.queryByRole('button', { name: /new|edit|delete/i }),
    ).toBeNull();
  },
);

it('shows the server error when the list cannot load', async () => {
  api.mockRejectedValue(new ApiError(503, 'Service unavailable'));
  render(
    <MemoryRouter>
      <QueryClientProvider client={client()}>
        <CatalogPage kind="candidates" />
      </QueryClientProvider>
    </MemoryRouter>,
  );
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Service unavailable',
  );
  expect(screen.queryByText('No candidates found.')).toBeNull();
});
