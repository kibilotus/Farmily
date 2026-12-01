import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Sprite } from './Pixel';

/** 아래에서 올라오는 바텀 시트 (모바일 친화적인 모달) */
export function Sheet({ open, onClose, title, icon, children }: {
  open: boolean; onClose: () => void; title: ReactNode; icon?: string; children: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <div className="sheet-backdrop" onClick={onClose} role="presentation">
      <div className="sheet" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={typeof title === 'string' ? title : undefined}>
        <div className="sheet__grip" />
        <h2 className="sheet__title">
          {icon && <Sprite name={icon} size={22} />}
          {title}
          <span className="panel__spacer" />
          <button type="button" className="btn btn--xs" onClick={onClose} aria-label="닫기">✕</button>
        </h2>
        {children}
      </div>
    </div>,
    document.body,
  );
}
