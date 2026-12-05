import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { getSource } from '@/sources';
import { useAtualizacaoAtiva } from '@/store/settings';

export function useRootId(): string | null {
  return useAtualizacaoAtiva()?.pastaId ?? null;
}

export function folderQuery(rootId: string, folderId: string) {
  return {
    queryKey: ['pasta', rootId, folderId] as const,
    queryFn: () => getSource(rootId).listFolder(folderId),
  };
}

export function useFolder(folderId: string | undefined) {
  const rootId = useRootId();
  return useQuery({
    ...folderQuery(rootId ?? '', folderId ?? ''),
    enabled: !!rootId && !!folderId,
  });
}

export function useFolderMeta(folderId: string | undefined) {
  const rootId = useRootId();
  return useQuery({
    queryKey: ['meta', rootId, folderId],
    queryFn: () => getSource(rootId!).getFolder(folderId!),
    enabled: !!rootId && !!folderId,
    staleTime: Infinity,
  });
}

/** Caminho da raiz até a pasta (para o breadcrumb). */
export function useBreadcrumb(folderId: string | undefined) {
  const rootId = useRootId();
  return useQuery({
    queryKey: ['trilha', rootId, folderId],
    enabled: !!rootId && !!folderId,
    staleTime: Infinity,
    queryFn: async () => {
      const src = getSource(rootId!);
      const trilha: { id: string; name: string }[] = [];
      let atual: string | null = folderId!;
      for (let i = 0; atual && i < 20; i++) {
        const f = await src.getFolder(atual);
        trilha.unshift({ id: f.id, name: f.name });
        if (atual === rootId) break;
        atual = f.parentId;
      }
      return trilha;
    },
  });
}

export function usePrefetchFolder() {
  const qc = useQueryClient();
  const rootId = useRootId();
  return useCallback(
    (folderId: string) => {
      if (rootId) qc.prefetchQuery(folderQuery(rootId, folderId));
    },
    [qc, rootId],
  );
}
