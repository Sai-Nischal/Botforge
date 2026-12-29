import { useEffect, useRef, useState } from 'react';
import { Check, Moon, Sun } from 'lucide-react';

const themes = [
  ['light', 'Paper', '#FDFBF6', '#C8266B', '#0078BF'],
  ['midnight', 'Midnight', '#0E111B', '#E0367E', '#2298DE'],
  ['pine', 'Deep Pine', '#0B201E', '#66E5BB', '#FFD28B'],
  ['plum', 'Velvet Plum', '#21152B', '#CBA6FF', '#FFAA8C'],
];

export function ThemePicker() {
  const [theme, setTheme] = useState(document.documentElement.dataset.theme || 'light');
  const [open, setOpen] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (!panel.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);

  return (
    <div ref={panel} className="relative shrink-0"
      onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}
      onKeyDown={e => { if (e.key === 'Escape') { setOpen(false); trigger.current?.focus(); } }}>
      <button ref={trigger} type="button" aria-label="Choose theme" title="Choose theme"
        aria-expanded={open} onClick={() => setOpen(!open)}
        className="grid size-8 sm:size-9 place-items-center rounded border-2 border-outline-variant text-on-surface hover:bg-secondary-container">
        {theme === 'light' ? <Moon size={17} /> : <Sun size={17} />}
      </button>
      {open && (
        <div className="theme-panel absolute top-full mt-2 z-50 rounded-xl bg-surface-container-lowest border-2 border-outline-variant p-2 text-on-surface shadow-xl" role="group" aria-label="Appearance">
          {themes.map(([value, name, base, primary, secondary], i) => (
            <div key={value}>
              {i < 2 && <p className="font-mono uppercase text-[11px] tracking-widest px-2 pt-2 pb-1 text-on-surface-variant">{i ? 'Dark' : 'Light'}</p>}
              <button type="button" aria-pressed={theme === value}
                className="flex w-full items-center gap-3 rounded px-2 py-2 text-label-md hover:bg-surface-container-high aria-pressed:bg-secondary-container"
                onClick={() => {
                  document.documentElement.dataset.theme = value;
                  try { localStorage.setItem('botcraft_theme', value); } catch {}
                  setTheme(value);
                  setOpen(false);
                  trigger.current?.focus();
                }}>
                <span className="inline-flex rounded overflow-hidden border border-outline-variant" aria-hidden="true">
                  {[base, primary, secondary].map(color => <span key={color} style={{ background: color }} className="w-3 h-5" />)}
                </span>
                {name}
                {theme === value && <Check className="ml-auto" size={16} />}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
