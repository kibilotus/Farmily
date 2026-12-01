import { NavLink, Route, Routes } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api, type HomeData } from './api';
import { useAuth } from './auth';
import { useRealtime } from './realtime';
import { Sprite } from './components/Pixel';
import EnterVillage from './pages/EnterVillage';
import Hall from './pages/Hall';
import Food from './pages/Food';
import Storage from './pages/Storage';
import Board from './pages/Board';
import Office from './pages/Office';

const TABS = [
  { to: '/', icon: 'house', label: '마을회관', full: '마을 회관', end: true },
  { to: '/food', icon: 'pin', label: '맛집탐방', full: '맛집 탐방', end: false },
  { to: '/storage', icon: 'crate', label: '창고', full: '우리 집 창고', end: false },
  { to: '/board', icon: 'mailbox', label: '게시판', full: '주민 게시판', end: false },
  { to: '/office', icon: 'sign', label: '관리소', full: '마을 관리소', end: false },
];

function Splash() {
  return (
    <div className="app" style={{ alignItems: 'center', justifyContent: 'center', gap: 12 }}>
      <img src="/sprites/house.svg" width={72} height={72} alt="" style={{ animation: 'bob 2s ease-in-out infinite' }} />
      <p className="pixel-text muted">마을로 가는 길…</p>
    </div>
  );
}

export default function App() {
  const { status } = useAuth();
  useRealtime(status === 'active');

  const { data: home } = useQuery({
    queryKey: ['home'],
    queryFn: () => api<HomeData>('/home'),
    enabled: status === 'active',
    refetchInterval: 60_000,
  });

  if (status === 'loading') return <Splash />;
  if (status !== 'active') return <EnterVillage />;

  const badges: Record<string, number> = {
    '/storage': home?.questOpenCount ?? 0,
    '/office': home?.pendingCount ?? 0,
  };

  return (
    <div className="app">
      <Routes>
        <Route path="/" element={<Hall />} />
        <Route path="/food" element={<Food />} />
        <Route path="/storage" element={<Storage />} />
        <Route path="/board" element={<Board />} />
        <Route path="/office" element={<Office />} />
        <Route path="*" element={<Hall />} />
      </Routes>

      <nav className="tabbar" aria-label="마을 둘러보기">
        {TABS.map((tab) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            end={tab.end}
            className={({ isActive }) => `tab${isActive ? ' is-active' : ''}`}
            aria-label={tab.full}
          >
            <Sprite name={tab.icon} size={26} />
            <span>{tab.label}</span>
            {badges[tab.to] > 0 && (
              <span className="tab__dot" aria-label={`새로운 알림 ${badges[tab.to]}개`}>{badges[tab.to]}</span>
            )}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
