import { QueryClient } from '@tanstack/react-query';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { kvDel, kvGet, kvSet } from '@/db/db';

export const DIA = 24 * 60 * 60 * 1000;

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 10 * 60 * 1000, // revalida em segundo plano depois de 10 min
      gcTime: DIA,
      retry: 1,
      refetchOnWindowFocus: false,
      networkMode: 'offlineFirst',
    },
  },
});

/** Catálogo de pastas persistido no IndexedDB, com validade de 24 horas. */
export const persister = createAsyncStoragePersister({
  storage: {
    getItem: async (k) => (await kvGet<string>(`rq:${k}`)) ?? null,
    setItem: (k, v) => kvSet(`rq:${k}`, v),
    removeItem: (k) => kvDel(`rq:${k}`),
  },
  throttleTime: 2000,
});
