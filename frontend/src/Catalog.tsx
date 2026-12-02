import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useSession } from './session';
import { stacks, type Page, type Company } from './domain';
import { useOptions, useResource } from './data';
import {
  CatalogForm,
  rowName,
  singular,
  type Catalog,
  type Row,
} from './CatalogForm';
import { Loading, Notice, Pager } from './ui';

const titles = {
  candidates: 'Candidates',
  companies: 'Companies',
  vacancies: 'Vacancies',
};
const sorts = {
  candidates: ['name', 'email', 'headline', 'yearsExperience'],
  companies: ['name', 'industry'],
  vacancies: ['title', 'seniorityYears', 'status'],
};
const sortLabels: Record<string, string> = {
  name: 'Name',
  email: 'Email',
  headline: 'Headline',
  yearsExperience: 'Experience',
  industry: 'Industry',
  title: 'Job title',
  seniorityYears: 'Required experience',
  status: 'Status',
};

export function CatalogPage({ kind }: { kind: Catalog }) {
  const { user, api } = useSession();
  const cache = useQueryClient();
  const [params, setParams] = useSearchParams();
  const rawPage = Number(params.get('page'));
  const page = Number.isSafeInteger(rawPage) && rawPage >= 0 ? rawPage : 0;
  const request = new URLSearchParams(params);
  request.set('page', String(page));
  request.set('limit', '20');
  const query = useResource<Page<Row>>('/' + kind + '?' + request.toString());
  const companies = useOptions<Company>('companies', kind === 'vacancies');
  const [edit, setEdit] = useState<Row | 'new' | null>(null);
  const [confirm, setConfirm] = useState<Row | null>(null);
  const canWrite = kind === 'candidates' || user?.role === 'ADMIN';
  function change(name: string, value: string) {
    const next = new URLSearchParams(params);
    if (name !== 'page') next.delete('page');
    if (value) next.set(name, value);
    else next.delete(name);
    setParams(next, { replace: true });
  }
  const remove = useMutation({
    mutationFn: (id: string) =>
      api('/' + kind + '/' + id, { method: 'DELETE' }),
    onSuccess: async () => {
      setConfirm(null);
      if (page > 0 && query.data?.data.length === 1)
        change('page', String(page - 1));
      await cache.invalidateQueries();
    },
  });
  const headers =
    kind === 'candidates'
      ? ['Candidate', 'Email', 'Experience', 'Stacks']
      : kind === 'vacancies'
        ? ['Vacancy', 'Company', 'Status', 'Stacks']
        : ['Company', 'Industry'];
  return (
    <>
      <div className="heading">
        <h1>{titles[kind]}</h1>
        {canWrite && (
          <button
            className="primary"
            disabled={!!edit || !!confirm}
            onClick={() => setEdit('new')}
          >
            New {singular[kind]}
          </button>
        )}
      </div>
      {edit && canWrite && (
        <CatalogForm
          kind={kind}
          row={edit === 'new' ? undefined : edit}
          close={() => setEdit(null)}
        />
      )}
      {confirm && canWrite && (
        <section
          className="panel"
          role="alertdialog"
          aria-labelledby="delete-title"
          aria-describedby="delete-message"
        >
          <h2 id="delete-title">Delete {singular[kind]}?</h2>
          <p id="delete-message">
            Delete {rowName(confirm)}? This action is permanent.
          </p>
          <Notice error={remove.error} />
          <div className="actions">
            <button
              autoFocus
              disabled={remove.isPending}
              onClick={() => {
                setConfirm(null);
                remove.reset();
              }}
            >
              Cancel
            </button>
            <button
              disabled={remove.isPending}
              onClick={() => remove.mutate(confirm.id)}
            >
              Confirm delete
            </button>
          </div>
        </section>
      )}
      <section className="panel">
        <div className="filters">
          <label>
            Search
            <input
              type="search"
              value={params.get('search') || ''}
              onChange={(e) => change('search', e.target.value)}
            />
          </label>
          {kind !== 'companies' && (
            <div className="field">
              <label htmlFor="filter-stack">Stack</label>
              <select
                id="filter-stack"
                value={params.get('stack') || ''}
                onChange={(e) => change('stack', e.target.value)}
              >
                <option value="">All stacks</option>
                {stacks.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </div>
          )}
          {kind === 'candidates' && (
            <>
              {(['minYears', 'maxYears'] as const).map((key, i) => (
                <label key={key}>
                  {i ? 'Maximum years' : 'Minimum years'}
                  <input
                    type="number"
                    min="0"
                    value={params.get(key) || ''}
                    onChange={(e) => change(key, e.target.value)}
                  />
                </label>
              ))}
            </>
          )}
          {kind === 'vacancies' && (
            <>
              <div className="field">
                <label htmlFor="filter-companyId">Company</label>
                <select
                  id="filter-companyId"
                  value={params.get('companyId') || ''}
                  onChange={(e) => change('companyId', e.target.value)}
                >
                  <option value="">All companies</option>
                  {companies.data?.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="filter-status">Status</label>
                <select
                  id="filter-status"
                  value={params.get('status') || ''}
                  onChange={(e) => change('status', e.target.value)}
                >
                  <option value="">All statuses</option>
                  <option value="OPEN">Open</option>
                  <option value="CLOSED">Closed</option>
                </select>
              </div>
            </>
          )}
          <div className="field">
            <label htmlFor="filter-sortBy">Sort by</label>
            <select
              id="filter-sortBy"
              value={params.get('sortBy') || 'createdAt'}
              onChange={(e) => change('sortBy', e.target.value)}
            >
              <option value="createdAt">Created</option>
              {sorts[kind].map((s) => (
                <option key={s} value={s}>
                  {sortLabels[s]}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="filter-sortDir">Order</label>
            <select
              id="filter-sortDir"
              value={params.get('sortDir') || 'desc'}
              onChange={(e) => change('sortDir', e.target.value)}
            >
              <option value="desc">Descending</option>
              <option value="asc">Ascending</option>
            </select>
          </div>
        </div>
        <Notice
          error={query.error || (kind === 'vacancies' && companies.error)}
        />
        {query.isPending ? (
          <Loading />
        ) : (
          query.data && (
            <>
              {query.data.data.length ? (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        {headers.map((h) => (
                          <th key={h}>{h}</th>
                        ))}
                        {canWrite && <th>Actions</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {query.data.data.map((row) => (
                        <tr key={row.id}>
                          <td>
                            <strong>{rowName(row)}</strong>
                            {'headline' in row && <div>{row.headline}</div>}
                          </td>
                          {'email' in row ? (
                            <>
                              <td>{row.email}</td>
                              <td>{row.yearsExperience} years</td>
                              <td>{row.stacks.join(', ')}</td>
                            </>
                          ) : 'title' in row ? (
                            <>
                              <td>{row.companyName}</td>
                              <td>{row.status.toLowerCase()}</td>
                              <td>{row.stacks.join(', ')}</td>
                            </>
                          ) : (
                            <td>{row.industry}</td>
                          )}
                          {canWrite && (
                            <td>
                              <div className="actions">
                                <button
                                  disabled={!!edit || !!confirm}
                                  onClick={() => setEdit(row)}
                                >
                                  Edit
                                </button>
                                <button
                                  disabled={!!edit || !!confirm}
                                  onClick={() => {
                                    remove.reset();
                                    setConfirm(row);
                                  }}
                                >
                                  Delete
                                </button>
                              </div>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p>No {kind} found.</p>
              )}
              <Pager
                page={page}
                total={query.data.total}
                limit={query.data.limit}
                change={(p) => change('page', String(p))}
              />
            </>
          )
        )}
      </section>
    </>
  );
}
