import { useEffect, useRef, useState } from 'react';
import { Moon, Sun } from 'lucide-react';

type ThemeMode = 'light' | 'midnight';

function getCurrentTheme(): ThemeMode {
  return document.documentElement.dataset.theme === 'midnight' ? 'midnight' : 'light';
}

export function ThemePicker() {
  const [theme, setTheme] = useState<ThemeMode>(getCurrentTheme);
  const transitionTimer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (transitionTimer.current !== null) {
        window.clearTimeout(transitionTimer.current);
      }
      document.documentElement.classList.remove('theme-transition');
    };
  }, []);

  const toggleTheme = () => {
    const root = document.documentElement;
    const nextTheme: ThemeMode = theme === 'midnight' ? 'light' : 'midnight';

    if (transitionTimer.current !== null) {
      window.clearTimeout(transitionTimer.current);
    }

    root.classList.add('theme-transition');
    // Force style recalc so CSS transitions are active before theme custom properties change.
    void root.offsetWidth;
    root.dataset.theme = nextTheme;

    try {
      localStorage.setItem('botcraft_theme', nextTheme);
    } catch {
      // ignore storage errors
    }

    setTheme(nextTheme);
    transitionTimer.current = window.setTimeout(() => {
      root.classList.remove('theme-transition');
      transitionTimer.current = null;
    }, 320);
  };

  const isDark = theme === 'midnight';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-pressed={isDark}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      className="relative grid size-8 sm:size-9 shrink-0 place-items-center overflow-hidden rounded border-2 border-outline-variant bg-surface-container-lowest text-on-surface hover:bg-secondary-container transition-colors duration-200"
    >
      <Sun
        size={17}
        aria-hidden="true"
        className={`absolute transition-all duration-300 ease-out ${
          isDark ? 'rotate-0 scale-100 opacity-100' : 'rotate-90 scale-0 opacity-0'
        }`}
      />
      <Moon
        size={17}
        aria-hidden="true"
        className={`absolute transition-all duration-300 ease-out ${
          isDark ? '-rotate-90 scale-0 opacity-0' : 'rotate-0 scale-100 opacity-100'
        }`}
      />
    </button>
  );
}
