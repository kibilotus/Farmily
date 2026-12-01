import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { Sprite } from './Pixel';

type Tone = 'good' | 'bad' | 'info';
type Item = { id: number; text: string; tone: Tone };

const ToastContext = createContext<(text: string, tone?: Tone) => void>(() => {});
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Item[]>([]);

  const push = useCallback((text: string, tone: Tone = 'info') => {
    const id = Date.now() + Math.random();
    setItems((prev) => [...prev, { id, text, tone }]);
    setTimeout(() => setItems((prev) => prev.filter((i) => i.id !== id)), 2800);
  }, []);

  const value = useMemo(() => push, [push]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toasts" aria-live="polite">
        {items.map((item) => (
          <div key={item.id} className={`toast${item.tone === 'info' ? '' : ` toast--${item.tone}`}`}>
            <Sprite name={item.tone === 'bad' ? 'bubble' : item.tone === 'good' ? 'star' : 'heart'} size={16} />
            <span>{item.text}</span>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
