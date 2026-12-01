import type { ReactNode } from 'react';
import { Avatar, Sprite } from './Pixel';
import type { HomeData } from '../api';
import { prettyDate } from '../lib/format';

/** 모든 탭 위에 올라가는 하늘 + 잔디 헤더 */
export function VillageHeader({ title, icon, subtitle, right, home }: {
  title: string;
  icon: string;
  subtitle?: ReactNode;
  right?: ReactNode;
  home?: HomeData;
}) {
  return (
    <header className="sky-header">
      <div className="sky-header__row">
        <div style={{ minWidth: 0 }}>
          <h1 className="sky-header__title">
            <Sprite name={icon} size={22} /> {title}
          </h1>
          <p className="sky-header__sub">{subtitle ?? (home ? prettyDate(home.date) : '')}</p>
        </div>
        <div className="inline" style={{ gap: 4 }}>
          {right}
          {home?.members.slice(0, 4).map((m) => (
            <Avatar key={m.id} person={m} size="sm" title={m.name} />
          ))}
        </div>
      </div>
    </header>
  );
}
