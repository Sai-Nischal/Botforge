import { useEffect, useState } from 'react';

export function RisoChrome() {
  const [loaderPhase, setLoaderPhase] = useState<'visible' | 'fading' | 'done'>('visible');

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (reduced) {
      setLoaderPhase('done');
    } else {
      const t1 = window.setTimeout(() => setLoaderPhase('fading'), 140);
      const t2 = window.setTimeout(() => setLoaderPhase('done'), 420);
      return () => {
        window.clearTimeout(t1);
        window.clearTimeout(t2);
      };
    }

    return undefined;
  }, []);

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const onClick = (e: MouseEvent) => {
      if (reduced) return;
      const r = document.createElement('span');
      r.className = 'riso-ripple';
      r.style.left = `${e.clientX}px`;
      r.style.top = `${e.clientY}px`;
      document.body.appendChild(r);
      window.setTimeout(() => r.remove(), 440);
    };

    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, []);

  return (
    <>
      {loaderPhase !== 'done' && (
        <div
          role="status"
          aria-live="polite"
          aria-label="Loading BotForge"
          className={`fixed inset-0 z-[9999] bg-surface riso-paper flex flex-col items-center justify-center gap-4 transition-opacity duration-200 ${
            loaderPhase === 'fading' ? 'opacity-0 pointer-events-none' : 'opacity-100'
          }`}
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded border-2 border-outline-variant bg-on-surface flex items-center justify-center shadow-[3px_3px_0px_#E63E85]">
              <span className="material-symbols-outlined text-[22px] text-inverse-primary" aria-hidden="true">
                print
              </span>
            </div>
            <span className="font-headline text-headline-md text-on-surface">Inking BotForge…</span>
          </div>
          <div className="w-56 h-2.5 rounded-full border-2 border-outline-variant bg-surface-container-lowest overflow-hidden relative">
            <div className="riso-loader-bar absolute inset-y-0 w-24 rounded-full bg-gradient-to-r from-primary via-secondary to-tertiary" />
          </div>
        </div>
      )}

    </>
  );
}
