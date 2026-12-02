import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  interviewKinds,
  stageNames,
  stages,
  type ApplicationDetail,
  type ApplicationSummary,
  type Candidate,
  type Interview,
  type Page,
  type Vacancy,
} from './domain';
import { useResource, useOptions } from './data';
import { useSession } from './session';
import { json } from './api';
import { dateTime, Field, Loading, Notice, Pager } from './ui';

export function Applications() {
  const [page, setPage] = useState(0);
  const [stage, setStage] = useState('');
  const query = useResource<Page<ApplicationSummary>>(
    '/applications?limit=20&page=' + page + (stage ? '&stage=' + stage : ''),
  );
  return (
    <>
      <div className="heading">
        <h1>Applications</h1>
        <Link className="button primary" to="/applications/new">
          New application
        </Link>
      </div>
      <div className="board-filter field">
        <label htmlFor="application-stage">Stage</label>
        <select
          id="application-stage"
          value={stage}
          onChange={(e) => {
            setStage(e.target.value);
            setPage(0);
          }}
        >
          <option value="">All stages</option>
          {stages.map((s) => (
            <option value={s} key={s}>
              {stageNames[s]}
            </option>
          ))}
        </select>
      </div>
      <Notice error={query.error} />
      {query.isPending ? (
        <Loading />
      ) : (
        query.data && (
          <section className="panel">
            {query.data.data.length ? (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Candidate</th>
                      <th>Vacancy</th>
                      <th>Stage</th>
                      <th>Score</th>
                    </tr>
                  </thead>
                  <tbody>
                    {query.data.data.map((a) => (
                      <tr key={a.id}>
                        <td>
                          <Link to={'/applications/' + a.id}>
                            {a.candidate.name}
                          </Link>
                        </td>
                        <td>{a.vacancy.title}</td>
                        <td>{stageNames[a.stage]}</td>
                        <td>{a.score}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p>No applications found.</p>
            )}
            <Pager
              page={page}
              change={setPage}
              total={query.data.total}
              limit={query.data.limit}
            />
          </section>
        )
      )}
    </>
  );
}

export function NewApplication() {
  const candidates = useOptions<Candidate>('candidates');
  const vacancies = useOptions<Vacancy>('vacancies');
  const { api } = useSession();
  const navigate = useNavigate();
  const cache = useQueryClient();
  const create = useMutation({
    mutationFn: (body: FormData) =>
      api<ApplicationSummary>(
        '/applications',
        json('POST', Object.fromEntries(body)),
      ),
    onSuccess: (data) => {
      void cache.invalidateQueries();
      navigate('/applications/' + data.id);
    },
  });
  return (
    <>
      <h1>New application</h1>
      <Notice error={candidates.error || vacancies.error} />
      {candidates.isPending || vacancies.isPending ? (
        <Loading />
      ) : (
        <form
          className="panel editor"
          onSubmit={(e) => {
            e.preventDefault();
            create.mutate(new FormData(e.currentTarget));
          }}
        >
          <Field name="candidateId" label="Candidate" error={create.error}>
            {(props) => (
              <select {...props} defaultValue="" required>
                <option value="" disabled>
                  Select a candidate
                </option>
                {candidates.data?.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} · {c.email}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field name="vacancyId" label="Vacancy" error={create.error}>
            {(props) => (
              <select {...props} defaultValue="" required>
                <option value="" disabled>
                  Select a vacancy
                </option>
                {vacancies.data?.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.title} · {v.companyName} ({v.status.toLowerCase()})
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Notice error={create.error} />
          <div className="actions">
            <button className="primary" disabled={create.isPending}>
              Create application
            </button>
            <Link to="/applications">Cancel</Link>
          </div>
        </form>
      )}
    </>
  );
}

function InterviewForm({
  applicationId,
  interview,
  close,
}: {
  applicationId: string;
  interview?: Interview;
  close: () => void;
}) {
  const { api } = useSession();
  const cache = useQueryClient();
  const save = useMutation({
    mutationFn: (data: FormData) => {
      const body = {
        notes: data.get('notes') || '',
        rating: data.get('rating') ? Number(data.get('rating')) : null,
      };
      if (interview)
        return api('/interviews/' + interview.id, json('PATCH', body));
      return api(
        '/applications/' + applicationId + '/interviews',
        json('POST', {
          ...body,
          scheduledAt: new Date(String(data.get('scheduledAt'))).toISOString(),
          kind: data.get('kind'),
        }),
      );
    },
    onSuccess: async () => {
      await cache.invalidateQueries();
      close();
    },
  });
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    save.mutate(new FormData(e.currentTarget));
  }
  return (
    <form className="panel editor" onSubmit={submit}>
      <h3>{interview ? 'Edit interview' : 'Schedule interview'}</h3>
      {!interview && (
        <>
          <Field
            name="scheduledAt"
            label="Scheduled time (local)"
            error={save.error}
          >
            {(p) => <input {...p} type="datetime-local" required />}
          </Field>
          <Field name="kind" label="Interview type" error={save.error}>
            {(p) => (
              <select {...p}>
                {interviewKinds.map((k) => (
                  <option value={k} key={k}>
                    {k.toLowerCase()}
                  </option>
                ))}
              </select>
            )}
          </Field>
        </>
      )}
      <Field name="notes" label="Notes" error={save.error}>
        {(p) => (
          <textarea
            {...p}
            maxLength={4000}
            defaultValue={interview?.notes || ''}
          />
        )}
      </Field>
      <Field name="rating" label="Rating" error={save.error}>
        {(p) => (
          <select {...p} defaultValue={interview?.rating ?? ''}>
            <option value="">Unrated</option>
            {[1, 2, 3, 4, 5].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        )}
      </Field>
      <Notice error={save.error} />
      <div className="actions">
        <button className="primary" disabled={save.isPending}>
          Save interview
        </button>
        <button type="button" disabled={save.isPending} onClick={close}>
          Cancel
        </button>
      </div>
    </form>
  );
}

export function Detail() {
  const { id } = useParams();
  const query = useResource<ApplicationDetail>('/applications/' + id);
  const [edit, setEdit] = useState<Interview | 'new' | null>(null);
  if (query.isPending) return <Loading />;
  if (!query.data) return <Notice error={query.error} />;
  const detail = query.data;
  return (
    <>
      <Link to="/applications">Back to applications</Link>
      <div className="heading">
        <h1>{detail.candidate.name}</h1>
        <span className="pill">{stageNames[detail.stage]}</span>
      </div>
      <Notice error={query.error} />
      <section className="panel">
        <h2>{detail.vacancy.title}</h2>
        <p>
          {detail.vacancy.companyName} · {detail.vacancy.status.toLowerCase()}
        </p>
        <p>{detail.candidate.headline}</p>
        <strong>Score {detail.score}</strong>
        <small>Applied {dateTime(detail.createdAt)}</small>
      </section>
      <section className="panel">
        <h2>Stage history</h2>
        {detail.history.length ? (
          <ol>
            {detail.history.map((h) => (
              <li key={h.id}>
                {h.fromStage ? stageNames[h.fromStage] + ' → ' : ''}
                {stageNames[h.toStage]} · {h.byUserName} ·{' '}
                {dateTime(h.createdAt)}
                {h.note && <p>{h.note}</p>}
              </li>
            ))}
          </ol>
        ) : (
          <p>No stage history yet.</p>
        )}
      </section>
      <section className="panel">
        <div className="heading">
          <h2>Interviews</h2>
          <button disabled={!!edit} onClick={() => setEdit('new')}>
            Schedule interview
          </button>
        </div>
        {!detail.interviews.length && <p>No interviews scheduled.</p>}
        {detail.interviews.map((i) => (
          <article className="panel" key={i.id}>
            <strong>{i.kind.toLowerCase()} interview</strong>
            <p>
              {dateTime(i.scheduledAt)} · {i.byUserName}
            </p>
            {i.notes && <p>{i.notes}</p>}
            <p>Rating {i.rating ?? '—'}</p>
            <div>
              <button disabled={!!edit} onClick={() => setEdit(i)}>
                Edit interview
              </button>
            </div>
          </article>
        ))}
        {edit && (
          <InterviewForm
            applicationId={detail.id}
            interview={edit === 'new' ? undefined : edit}
            close={() => setEdit(null)}
          />
        )}
      </section>
    </>
  );
}
