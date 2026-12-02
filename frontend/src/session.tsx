import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ApiError, json, request, type RequestApi } from './api';

type User = { id: string; name: string; email: string; role: 'ADMIN' | 'RECRUITER' };
type Session = { accessToken: string; user: User };
function createCache() {
  return new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
}

interface Auth {
  user?: User;
  login(email: string, password: string): Promise<void>;
  logout(): void;
  api: RequestApi;
}

const Context = createContext<Auth | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState(() => ({ session: null as Session | null, cache: createCache() }));
  const { session, cache } = state;
  function logout() {
    cache.clear();
    setState({ session: null, cache: createCache() });
  }
  async function login(email: string, password: string) {
    const next = await request<Session>('/auth/login', undefined, json('POST', { email, password }));
    cache.clear();
    setState({ session: next, cache: createCache() });
  }
  const api: RequestApi = useCallback(async <T,>(path: string, init?: RequestInit) => {
    try {
      return await request<T>(path, session?.accessToken, init);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401 && session) {
        cache.clear();
        setState(current => current.session === session ? { session: null, cache: createCache() } : current);
      }
      throw error;
    }
  }, [session, cache]);
  return <Context.Provider value={{ user: session?.user, api, login, logout }}>
    <QueryClientProvider client={cache}>{children}</QueryClientProvider>
  </Context.Provider>;
}

export function useSession() {
  const value = useContext(Context);
  if (!value) throw new Error('Session provider is missing');
  return value;
}
