import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { getToken } from './api';

/**
 * 서버에서 보내는 변경 알림(SSE)을 받아 화면을 자동으로 새로고침한다.
 * 가족 중 누군가 글을 올리거나 재고를 바꾸면 다른 사람 화면에도 바로 반영된다.
 */
export function useRealtime(enabled: boolean) {
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!enabled) return;
    const token = getToken();
    if (!token) return;

    let source: EventSource | null = null;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let closed = false;
    let delay = 2000;

    const connect = () => {
      source = new EventSource(`/api/stream?token=${encodeURIComponent(token)}`);

      source.addEventListener('hello', () => { delay = 2000; });

      source.addEventListener('changed', (event) => {
        try {
          const { resource } = JSON.parse((event as MessageEvent).data) as { resource: string };
          queryClient.invalidateQueries({ queryKey: ['home'] });
          if (resource) queryClient.invalidateQueries({ queryKey: [resource] });
        } catch {
          queryClient.invalidateQueries();
        }
      });

      source.onerror = () => {
        source?.close();
        if (closed) return;
        retry = setTimeout(connect, delay);
        delay = Math.min(delay * 2, 30000); // 끊기면 점점 천천히 재시도
      };
    };

    connect();
    const onVisible = () => {
      if (document.visibilityState === 'visible') queryClient.invalidateQueries();
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      closed = true;
      clearTimeout(retry);
      source?.close();
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [enabled, queryClient]);
}
