import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { useSession } from './session';
import { json } from './api';
import { useOptions } from './data';
import {
  stacks,
  type Company,
  type Vacancy,
  type Candidate,
  type CompanyRequest,
  type CandidateRequest,
  type VacancyRequest,
} from './domain';
import { Field, Notice } from './ui';

export type Catalog = 'candidates' | 'vacancies' | 'companies';
export type Row = Candidate | Vacancy | Company;
export const singular = {
  candidates: 'candidate',
  companies: 'company',
  vacancies: 'vacancy',
} as const;
export function rowName(row: Row) {
  return 'title' in row ? row.title : row.name;
}

export function CatalogForm({
  kind,
  row,
  close,
}: {
  kind: Catalog;
  row?: Row;
  close: () => void;
}) {
  const { api } = useSession();
  const cache = useQueryClient();
  const companies = useOptions<Company>('companies', kind === 'vacancies');
  const candidate = row && 'email' in row ? row : undefined;
  const company = row && 'industry' in row ? row : undefined;
  const vacancy = row && 'title' in row ? row : undefined;
  const [companyId, setCompanyId] = useState(vacancy?.companyId ?? '');
  const save = useMutation({
    mutationFn: (data: FormData) => {
      const text = (key: string) => String(data.get(key) ?? '');
      const selected = data.getAll('stacks');
      const selectedStacks = stacks.filter((stack) => selected.includes(stack));
      let body: CandidateRequest | VacancyRequest | CompanyRequest;
      switch (kind) {
        case 'companies':
          body = { name: text('name'), industry: text('industry') };
          break;
        case 'candidates':
          body = {
            name: text('name'),
            email: text('email'),
            headline: text('headline'),
            yearsExperience: Number(data.get('yearsExperience')),
            extraSkills: text('extraSkills'),
            stacks: selectedStacks,
          };
          break;
        case 'vacancies':
          body = {
            companyId,
            title: text('title'),
            seniorityYears: Number(data.get('seniorityYears')),
            status: text('status') === 'CLOSED' ? 'CLOSED' : 'OPEN',
            stacks: selectedStacks,
          };
          break;
      }
      return api(
        '/' + kind + (row ? '/' + row.id : ''),
        json(row ? 'PATCH' : 'POST', body),
      );
    },
    onSuccess: async () => {
      await cache.invalidateQueries();
      close();
    },
  });
  function input(
    label: string,
    name: string,
    value?: string | number | null,
    type = 'text',
  ) {
    return (
      <Field label={label} name={name} error={save.error}>
        {(p) => (
          <input
            {...p}
            defaultValue={value ?? ''}
            type={type}
            min={type === 'number' ? 0 : undefined}
            autoFocus={name === 'name' || name === 'title'}
          />
        )}
      </Field>
    );
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    save.mutate(new FormData(e.currentTarget));
  }
  return (
    <form className="panel editor" noValidate onSubmit={submit}>
      <h2>
        {row ? 'Edit' : 'New'} {singular[kind]}
      </h2>
      {kind !== 'vacancies' &&
        input('Name', 'name', candidate?.name || company?.name)}
      {kind === 'companies' && input('Industry', 'industry', company?.industry)}
      {kind === 'candidates' && (
        <>
          {input('Email', 'email', candidate?.email, 'email')}
          {input('Headline', 'headline', candidate?.headline)}
          {input(
            'Years of experience',
            'yearsExperience',
            candidate?.yearsExperience ?? 0,
            'number',
          )}
          {input('Additional skills', 'extraSkills', candidate?.extraSkills)}
        </>
      )}
      {kind === 'vacancies' && (
        <>
          {input('Job title', 'title', vacancy?.title)}
          <Field name="companyId" label="Company" error={save.error}>
            {(p) => (
              <select
                {...p}
                value={companyId}
                onChange={(e) => setCompanyId(e.target.value)}
              >
                <option value="">Select a company</option>
                {companies.data?.map((c) => (
                  <option value={c.id} key={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            )}
          </Field>
          {input(
            'Required experience (years)',
            'seniorityYears',
            vacancy?.seniorityYears ?? 0,
            'number',
          )}
          <Field name="status" label="Vacancy status" error={save.error}>
            {(p) => (
              <select {...p} defaultValue={vacancy?.status || 'OPEN'}>
                <option value="OPEN">Open</option>
                <option value="CLOSED">Closed</option>
              </select>
            )}
          </Field>
        </>
      )}
      {kind !== 'companies' && (
        <Field name="stacks" label="Technology stacks" error={save.error}>
          {(p) => (
            <select
              {...p}
              multiple
              size={5}
              defaultValue={candidate?.stacks || vacancy?.stacks || []}
            >
              {stacks.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          )}
        </Field>
      )}
      <Notice error={save.error || (kind === 'vacancies' && companies.error)} />
      <div className="actions">
        <button
          disabled={save.isPending || (kind === 'vacancies' && !companies.data)}
          className="primary"
        >
          Save {singular[kind]}
        </button>
        <button type="button" disabled={save.isPending} onClick={close}>
          Cancel
        </button>
      </div>
    </form>
  );
}
