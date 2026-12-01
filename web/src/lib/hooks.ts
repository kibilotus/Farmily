import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ApiError } from '../api';
import { useToast } from '../components/Toast';

/**
 * 공통 변경(mutation) 훅.
 * 성공하면 관련 데이터를 다시 불러오고, 실패하면 토스트로 알려준다.
 */
export function useMut<TVars, TData>(
  fn: (vars: TVars) => Promise<TData>,
  options: { invalidate?: string[]; success?: string | ((data: TData, vars: TVars) => string); onDone?: (data: TData, vars: TVars) => void } = {},
) {
  const queryClient = useQueryClient();
  const toast = useToast();

  return useMutation({
    mutationFn: fn,
    onSuccess: (data, vars) => {
      for (const key of ['home', ...(options.invalidate ?? [])]) {
        queryClient.invalidateQueries({ queryKey: [key] });
      }
      if (options.success) {
        toast(typeof options.success === 'function' ? options.success(data, vars) : options.success, 'good');
      }
      options.onDone?.(data, vars);
    },
    onError: (error) => {
      toast(error instanceof ApiError ? error.message : '문제가 생겼어요. 다시 시도해주세요.', 'bad');
    },
  });
}

/** 간단한 확인 창 (브라우저 기본 confirm 을 감싼 것) */
export const confirmAsk = (message: string) => window.confirm(message);
