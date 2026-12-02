import { useQuery } from '@tanstack/react-query';
import { useSession } from './session';
import type { Page } from './domain';

export function useResource<T>(path: string) {
  const { api } = useSession();
  return useQuery({
    queryKey: [path],
    queryFn: ({ signal }) => api<T>(path, { signal }),
  });
}

export function useOptions<T>(
  resource: 'candidates' | 'vacancies' | 'companies',
  enabled = true,
) {
  const { api } = useSession();
  return useQuery({
    queryKey: ['options', resource],
    enabled,
    queryFn: async ({ signal }) => {
      const options: T[] = [];
      for (let page = 0; ; page++) {
        const result = await api<Page<T>>(
          '/' + resource + '?limit=100&page=' + page,
          { signal },
        );
        options.push(...result.data);
        if (!result.data.length || (page + 1) * result.limit >= result.total)
          return options;
      }
    },
  });
}
