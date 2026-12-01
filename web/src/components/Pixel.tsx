import type { CSSProperties, ReactNode } from 'react';
import { characterSrc, spriteSrc } from '../lib/icons';
import type { Person } from '../api';

export function Sprite({ name, size = 20, alt = '', style, className }: {
  name: string; size?: number; alt?: string; style?: CSSProperties; className?: string;
}) {
  return (
    <img
      src={spriteSrc(name)}
      width={size}
      height={size}
      alt={alt}
      aria-hidden={alt ? undefined : true}
      className={className}
      style={{ imageRendering: 'pixelated', flex: '0 0 auto', ...style }}
    />
  );
}

export function Avatar({ person, size = 'md', title }: {
  person?: Person | { character?: string; name?: string } | null;
  size?: 'sm' | 'md' | 'lg';
  title?: string;
}) {
  const cls = size === 'sm' ? 'avatar avatar--sm' : size === 'lg' ? 'avatar avatar--lg' : 'avatar';
  return (
    <img
      className={cls}
      src={characterSrc(person?.character)}
      alt={person?.name ? `${person.name} 캐릭터` : '주민 캐릭터'}
      title={title ?? person?.name ?? undefined}
    />
  );
}

export function Panel({ title, icon, action, children, variant = 'paper', className = '' }: {
  title?: ReactNode; icon?: string; action?: ReactNode; children: ReactNode;
  variant?: 'paper' | 'cream' | 'wood'; className?: string;
}) {
  return (
    <section className={`panel panel--${variant} ${className}`}>
      {(title || action) && (
        <header className="panel__head">
          {icon && <Sprite name={icon} size={22} />}
          <h2 className="panel__title">{title}</h2>
          <span className="panel__spacer" />
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

export function EmptyState({ image = 'empty_crate', text, action }: {
  image?: string; text: ReactNode; action?: ReactNode;
}) {
  return (
    <div className="empty">
      <img src={spriteSrc(image)} alt="" />
      <p className="empty__text">{text}</p>
      {action}
    </div>
  );
}

export function Badge({ children, tone = 'default' }: {
  children: ReactNode; tone?: 'default' | 'warn' | 'danger' | 'ok' | 'info';
}) {
  return <span className={`badge${tone === 'default' ? '' : ` badge--${tone}`}`}>{children}</span>;
}
