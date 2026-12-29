import { ThemePicker } from './ThemePicker';
import { AppRoute, UserSession } from '../types';
import { BotCraftLogo } from './BotCraftLogo';

interface PublicHeaderProps {
  currentRoute: AppRoute;
  session: UserSession | null;
  onNavigate: (route: AppRoute, sectionId?: string) => void;
}

export function PublicHeader({ currentRoute, session, onNavigate }: PublicHeaderProps) {
  const handleAnchor = (sectionId: string) => {
    if (currentRoute !== 'landing') {
      onNavigate('landing', sectionId);
    } else {
      const el = document.getElementById(sectionId);
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <header className="sticky top-0 z-40 px-3 sm:px-6 pt-2 sm:pt-3 pb-1.5 sm:pb-2 bg-surface/85 backdrop-blur-sm">
      <div className="max-w-7xl mx-auto rounded-xl sm:rounded-2xl border-2 border-outline-variant bg-surface-container-lowest px-2.5 sm:px-6 py-1.5 sm:py-2.5 shadow-[3px_3px_0px_#0078BF] sm:shadow-[4px_4px_0px_#0078BF] flex items-center justify-between gap-2 sm:gap-4">
        <button
          type="button"
          onClick={() => onNavigate('landing')}
          className="group flex items-center gap-1.5 sm:gap-2.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary rounded whitespace-nowrap shrink-0"
        >
          <BotCraftLogo className="w-7 h-7 sm:w-9 sm:h-9 shrink-0 transition-transform duration-150 group-hover:scale-105 group-hover:-rotate-6" />
          <span className="public-brand font-headline text-[17px] font-[750] tracking-[-0.04em] leading-none sm:text-[22px] text-on-surface transition-colors duration-150 group-hover:text-primary">
            BotCraft
          </span>
        </button>

        <nav aria-label="Primary" className="hidden lg:flex items-center gap-3">
          <button
            type="button"
            onClick={() => handleAnchor('live-preview')}
            className="px-3 py-1.5 rounded border-2 border-transparent text-body-md font-medium text-on-surface-variant transition-all duration-150 hover:border-outline-variant hover:bg-surface-variant hover:text-on-surface hover:shadow-[2px_2px_0px_#E63E85] whitespace-nowrap shrink-0"
          >
            Live preview
          </button>
          <button
            type="button"
            onClick={() => handleAnchor('features')}
            className="px-3 py-1.5 rounded border-2 border-transparent text-body-md font-medium text-on-surface-variant transition-all duration-150 hover:border-outline-variant hover:bg-surface-variant hover:text-on-surface hover:shadow-[2px_2px_0px_#0078BF] whitespace-nowrap shrink-0"
          >
            Features
          </button>
          <button
            type="button"
            onClick={() => handleAnchor('architecture')}
            className="px-3 py-1.5 rounded border-2 border-transparent text-body-md font-medium text-on-surface-variant transition-all duration-150 hover:border-outline-variant hover:bg-surface-variant hover:text-on-surface hover:shadow-[2px_2px_0px_#00A95C] whitespace-nowrap shrink-0"
          >
            Contact
          </button>
        </nav>

        <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
          <ThemePicker />
          {session ? (
            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              className="riso-btn inline-flex items-center justify-center shrink-0 rounded border-2 border-outline-variant bg-surface-container-lowest px-2.5 sm:px-3.5 py-1.5 sm:py-2 text-on-surface font-body text-[12px] sm:text-label-lg leading-none hover:bg-secondary-container whitespace-nowrap"
            >
              Dashboard
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate('signin')}
              className="riso-btn inline-flex items-center justify-center shrink-0 rounded border-2 border-outline-variant bg-surface-container-lowest px-2.5 sm:px-3.5 py-1.5 sm:py-2 text-on-surface font-body text-[12px] sm:text-label-lg leading-none hover:bg-secondary-container whitespace-nowrap"
            >
              Sign in
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('onboarding')}
            className="riso-btn inline-flex items-center justify-center shrink-0 gap-1 sm:gap-2 rounded border-2 border-outline-variant bg-primary px-2.5 sm:px-4 py-1.5 sm:py-2 text-on-primary font-body text-[12px] sm:text-label-lg leading-none shadow-[2px_2px_0px_#0078BF] sm:shadow-[3px_3px_0px_#0078BF] hover:bg-primary-container hover:text-on-primary-container whitespace-nowrap"
          >
            <span className="public-create-icon material-symbols-outlined text-[14px] sm:text-[16px]" aria-hidden="true">
              rocket_launch
            </span>
            <span>Create Bot</span>
          </button>
        </div>
      </div>
    </header>
  );
}
