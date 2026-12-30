import { AppRoute, UserSession } from '../types';
import { PublicHeader } from '../components/PublicHeader';
import { PublicFooter } from '../components/PublicFooter';
import { EFFECTIVE_DATE, PRIVACY_SECTIONS, TERMS_SECTIONS } from '../data/legalContent';

interface LegalPageProps {
  doc: 'privacy' | 'terms';
  session: UserSession | null;
  onNavigate: (route: AppRoute, sectionId?: string) => void;
}

export function LegalPage({ doc, session, onNavigate }: LegalPageProps) {
  const isPrivacy = doc === 'privacy';
  const title = isPrivacy ? 'Privacy Policy' : 'Terms of Service';
  const otherDoc: 'privacy' | 'terms' = isPrivacy ? 'terms' : 'privacy';
  const otherLabel = isPrivacy ? 'Terms of Service' : 'Privacy Policy';
  const sections = isPrivacy ? PRIVACY_SECTIONS : TERMS_SECTIONS;

  const scrollToSection = (id: string) => {
    const el = document.getElementById(`legal-${id}`);
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="min-h-[100dvh] flex flex-col">
      <PublicHeader currentRoute={doc} session={session} onNavigate={onNavigate} />

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-12">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <button
            type="button"
            onClick={() => onNavigate('landing')}
            className="inline-flex items-center gap-1.5 text-label-md text-on-surface-variant hover:text-primary transition-colors"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              arrow_back
            </span>
            <span>Back to Home</span>
          </button>

          <div className="inline-flex items-center gap-2 rounded-lg border-2 border-outline-variant bg-surface-container-lowest p-1">
            <a
              href="/privacy"
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                e.preventDefault();
                onNavigate('privacy');
              }}
              aria-current={isPrivacy ? 'page' : undefined}
              className={`px-3 py-1 rounded text-label-md transition-colors ${
                isPrivacy
                  ? 'bg-primary text-on-primary'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              Privacy Policy
            </a>
            <a
              href="/terms"
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                e.preventDefault();
                onNavigate('terms');
              }}
              aria-current={!isPrivacy ? 'page' : undefined}
              className={`px-3 py-1 rounded text-label-md transition-colors ${
                !isPrivacy
                  ? 'bg-primary text-on-primary'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              Terms of Service
            </a>
          </div>
        </div>

        <article className="rounded-2xl border-2 border-outline-variant bg-surface-container-lowest p-6 sm:p-10 shadow-[4px_4px_0px_#0078BF] flex flex-col gap-8 riso-reveal">
          <header className="border-b-2 border-outline-variant pb-5 flex flex-col gap-2">
            <span className="font-mono text-label-sm uppercase tracking-widest text-secondary">
              BotCraft Legal
            </span>
            <h1 className="font-headline text-display-sm sm:text-headline-lg text-on-surface">
              {title}
            </h1>
            <p className="text-body-sm text-on-surface-variant">
              Effective date: {EFFECTIVE_DATE} · {sections.length} sections
            </p>
          </header>

          <nav
            aria-label="Table of contents"
            className="rounded-xl border-2 border-outline-variant bg-surface-container-low p-4 sm:p-5"
          >
            <p className="font-mono text-label-sm uppercase tracking-wider text-on-surface mb-3">
              Contents
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5">
              {sections.map((section) => (
                <button
                  key={section.id}
                  type="button"
                  onClick={() => scrollToSection(section.id)}
                  className="text-left text-body-sm text-on-surface-variant hover:text-primary transition-colors py-0.5"
                >
                  {section.heading}
                </button>
              ))}
            </div>
          </nav>

          <div className="flex flex-col gap-7">
            {sections.map((section) => (
              <section
                key={section.id}
                id={`legal-${section.id}`}
                className="scroll-mt-24 flex flex-col gap-3"
              >
                <h2 className="font-headline text-title-lg text-on-surface">
                  {section.heading}
                </h2>
                {section.paragraphs.map((text, idx) => (
                  <p key={idx} className="text-body-md text-on-surface-variant leading-relaxed">
                    {text}
                  </p>
                ))}
                {section.bullets && (
                  <ul className="list-disc pl-5 flex flex-col gap-2 text-body-md text-on-surface-variant leading-relaxed">
                    {section.bullets.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                )}
              </section>
            ))}
          </div>

          <footer className="border-t-2 border-outline-variant pt-5 flex flex-wrap items-center justify-between gap-3 text-body-sm text-on-surface-variant">
            <span>
              Also review our{' '}
              <a
                href={`/${otherDoc}`}
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                  e.preventDefault();
                  onNavigate(otherDoc);
                }}
                className="text-primary font-semibold hover:underline"
              >
                {otherLabel}
              </a>
              .
            </span>
            <button
              type="button"
              onClick={() => onNavigate('landing')}
              className="riso-btn rounded border-2 border-outline-variant bg-surface-container-lowest px-4 py-2 text-on-surface text-label-md hover:bg-secondary-container"
            >
              Return to BotCraft
            </button>
          </footer>
        </article>
      </main>

      <PublicFooter onNavigate={onNavigate} />
    </div>
  );
}
