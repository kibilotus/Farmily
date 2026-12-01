import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, clearToken, setToken, getToken, type Member } from './api';

type Status = 'loading' | 'anonymous' | 'pending' | 'active';

interface AuthValue {
  status: Status;
  member: Member | null;
  villageName: string;
  isAdmin: boolean;
  enter: (input: { name: string; inviteCode: string; character?: string }) => Promise<Member>;
  createVillage: (input: { name: string; villageName: string; motto: string; character: string }) => Promise<Member>;
  refresh: () => Promise<void>;
  leave: () => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('AuthProvider 안에서만 사용할 수 있어요.');
  return value;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>(getToken() ? 'loading' : 'anonymous');
  const [member, setMember] = useState<Member | null>(null);
  const [villageName, setVillageName] = useState('우리들의 작은 시골마을');

  const applyMember = useCallback((m: Member, village?: string) => {
    setMember(m);
    if (village) setVillageName(village);
    setStatus(m.status === 'pending' ? 'pending' : 'active');
    return m;
  }, []);

  const refresh = useCallback(async () => {
    if (!getToken()) {
      setStatus('anonymous');
      setMember(null);
      return;
    }
    try {
      const me = await api<{ member: Member; villageName: string }>('/auth/me');
      applyMember(me.member, me.villageName);
    } catch {
      clearToken();
      setMember(null);
      setStatus('anonymous');
    }
  }, [applyMember]);

  useEffect(() => { void refresh(); }, [refresh]);

  const enter = useCallback<AuthValue['enter']>(async (input) => {
    const res = await api<{ token: string; member: Member }>('/auth/login', { method: 'POST', body: input, auth: false });
    setToken(res.token);
    return applyMember(res.member);
  }, [applyMember]);

  const createVillage = useCallback<AuthValue['createVillage']>(async (input) => {
    const res = await api<{ token: string; member: Member; inviteCode: string }>('/auth/setup', {
      method: 'POST', body: input, auth: false,
    });
    setToken(res.token);
    setVillageName(input.villageName);
    return applyMember(res.member);
  }, [applyMember]);

  const leave = useCallback(async () => {
    try { await api('/auth/logout', { method: 'POST' }); } catch { /* 이미 끊겼으면 그대로 진행 */ }
    clearToken();
    setMember(null);
    setStatus('anonymous');
  }, []);

  const value = useMemo<AuthValue>(() => ({
    status,
    member,
    villageName,
    isAdmin: member?.role === 'admin',
    enter,
    createVillage,
    refresh,
    leave,
  }), [status, member, villageName, enter, createVillage, refresh, leave]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
