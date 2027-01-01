import { useState } from 'react';
import { AppRoute } from '../types';

interface PublicFooterProps {
  onNavigate: (route: AppRoute, sectionId?: string) => void;
}

interface InfoModalContent {
  title: string;
  body: string;
}

const INFO_MODALS: Record<string, InfoModalContent> = {
  help: {
    title: 'Help Center',
    body: 'Start by adding your business hours, address, and services in Step 1. Gemini generates 12 tailored FAQs grounded in your profile, and the top 6 become instant Telegram quick-reply buttons. Edit them anytime inside your Dashboard.',
  },
  contact: {
    title: 'Contact BotCraft',
    body: 'Have a question about launching your Telegram FAQ bot, privacy, or your BotCraft account? Email sainischal04@gmail.com or reach out via the social links in the footer.',
  },
  guide: {
    title: 'Telegram Setup Guide',
    body: 'In Step 3, choose a unique bot username ending in "bot" (5–32 characters). Open the generated t.me/newbot deep-link, confirm inside Telegram, and your bot connects automatically via Managed Bots with zero manual token pasting.',
  },
  status: {
    title: 'System Status',
    body: 'All FAQ matching runs locally in memory via cosine similarity with sub-5ms response times. Gemini FAQ generation endpoints and webhook health checks are operational.',
  },
  security: {
    title: 'Security & AES-256-GCM',
    body: 'BotCraft is designed to encrypt Telegram bot tokens at rest with AES-256-GCM and keep multi-tenant workspaces strictly isolated. API credentials remain server-side only.',
  },
};

export function PublicFooter({ onNavigate }: PublicFooterProps) {
  const [modalKey, setModalKey] = useState<string | null>(null);
  const activeModal = modalKey ? INFO_MODALS[modalKey] : null;

  return (
    <>
      <footer id="architecture" className="border-t-2 border-outline-variant bg-surface">
        <div className="max-w-7xl mx-auto px-6 pt-10 pb-8 flex flex-col gap-5">
          <div className="rounded-3xl border-2 border-outline-variant bg-surface-container-lowest shadow-[4px_4px_0px_#0078BF] overflow-hidden">
            <div className="px-8 md:px-12 pt-10 md:pt-12 pb-8">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
                {/* Brand + Follow Us */}
                <div className="md:col-span-5 flex flex-col gap-4">
                  <button
                    type="button"
                    onClick={() => onNavigate('landing')}
                    className="group inline-flex items-center gap-2.5 self-start transition-transform duration-150 hover:-translate-y-0.5"
                  >
                    <span className="font-headline text-headline-sm text-on-surface transition-colors duration-150 group-hover:text-primary">
                      BotCraft
                    </span>
                    <span className="rounded-full bg-surface-variant border border-outline-variant px-2 py-0.5 text-label-sm text-on-surface transition-transform duration-150 group-hover:-rotate-2 group-hover:shadow-[2px_2px_0px_#0078BF]">
                      Telegram FAQ SaaS
                    </span>
                  </button>
                  <p className="text-body-sm text-on-surface-variant max-w-sm">
                    Launch a custom Telegram FAQ bot for your local business in minutes—zero AI token cost per customer reply, AES-256-GCM encrypted tokens.
                  </p>
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <span className="text-label-md text-on-surface">Follow us on</span>
                    <div className="flex items-center gap-2.5">
                      <a
                        href="https://www.linkedin.com"
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label="Follow Sai Nischal on LinkedIn"
                        className="group riso-social inline-flex items-center justify-center w-9 h-9 rounded border-2 border-outline-variant bg-surface-container-lowest text-on-surface shadow-[2px_2px_0px_#0078BF] hover:bg-secondary-container hover:border-secondary hover:text-secondary hover:shadow-[4px_4px_0px_#0078BF]"
                      >
                        <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current transition-transform duration-150 group-hover:scale-110 group-hover:-rotate-6" aria-hidden="true">
                          <path d="M19 3A2 2 0 0 1 21 5V19A2 2 0 0 1 19 21H5A2 2 0 0 1 3 19V5A2 2 0 0 1 5 3H19M18.5 18.5V13.2A3.26 3.26 0 0 0 15.24 9.94C14.39 9.94 13.4 10.46 12.92 11.24V10.13H10.13V18.5H12.92V13.57C12.92 12.8 13.54 12.17 14.31 12.17A1.4 1.4 0 0 1 15.71 13.57V18.5H18.5M6.88 8.56A1.68 1.68 0 0 0 8.56 6.88C8.56 5.95 7.81 5.19 6.88 5.19A1.69 1.69 0 0 0 5.19 6.88C5.19 7.81 5.95 8.56 6.88 8.56M8.27 18.5V10.13H5.5V18.5H8.27Z" />
                        </svg>
                      </a>
                      <a
                        href="https://www.instagram.com"
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label="Follow Sai Nischal on Instagram"
                        className="group riso-social inline-flex items-center justify-center w-9 h-9 rounded border-2 border-outline-variant bg-surface-container-lowest text-on-surface shadow-[2px_2px_0px_#E63E85] hover:bg-error-container hover:border-primary hover:text-primary hover:shadow-[4px_4px_0px_#E63E85]"
                      >
                        <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current transition-transform duration-150 group-hover:scale-110 group-hover:rotate-6" aria-hidden="true">
                          <path d="M7.8 2H16.2C19.4 2 22 4.6 22 7.8V16.2A5.8 5.8 0 0 1 16.2 22H7.8C4.6 22 2 19.4 2 16.2V7.8A5.8 5.8 0 0 1 7.8 2M7.6 4A3.6 3.6 0 0 0 4 7.6V16.4C4 18.39 5.61 20 7.6 20H16.4A3.6 3.6 0 0 0 20 16.4V7.6C20 5.61 18.39 4 16.4 4H7.6M17.25 5.5A1.25 1.25 0 0 1 18.5 6.75A1.25 1.25 0 0 1 17.25 8A1.25 1.25 0 0 1 16 6.75A1.25 1.25 0 0 1 17.25 5.5M12 7A5 5 0 0 1 17 12A5 5 0 0 1 12 17A5 5 0 0 1 7 12A5 5 0 0 1 12 7M12 9A3 3 0 0 0 9 12A3 3 0 0 0 12 15A3 3 0 0 0 15 12A3 3 0 0 0 12 9Z" />
                        </svg>
                      </a>
                      <a
                        href="https://github.com"
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label="Follow Sai Nischal on GitHub"
                        className="group riso-social inline-flex items-center justify-center w-9 h-9 rounded border-2 border-outline-variant bg-surface-container-lowest text-on-surface shadow-[2px_2px_0px_#00A95C] hover:bg-tertiary-container hover:border-tertiary hover:text-tertiary hover:shadow-[4px_4px_0px_#00A95C]"
                      >
                        <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current transition-transform duration-150 group-hover:scale-110 group-hover:-rotate-6" aria-hidden="true">
                          <path d="M12 2A10 10 0 0 0 2 12C2 16.42 4.87 20.17 8.84 21.5C9.34 21.58 9.5 21.27 9.5 21C9.5 20.77 9.5 20.14 9.5 19.31C6.73 19.91 6.14 17.97 6.14 17.97C5.68 16.81 5.03 16.5 5.03 16.5C4.12 15.88 5.1 15.9 5.1 15.9C6.1 15.97 6.63 16.93 6.63 16.93C7.5 18.45 8.97 18 9.54 17.76C9.63 17.11 9.89 16.67 10.17 16.42C7.95 16.17 5.62 15.31 5.62 11.5C5.62 10.39 6 9.5 6.65 8.79C6.55 8.54 6.2 7.5 6.75 6.15C6.75 6.15 7.59 5.88 9.5 7.17C10.29 6.95 11.15 6.84 12 6.84C12.85 6.84 13.71 6.95 14.5 7.17C16.41 5.88 17.25 6.15 17.25 6.15C17.8 7.5 17.45 8.54 17.35 8.79C18 9.5 18.38 10.39 18.38 11.5C18.38 15.32 16.04 16.16 13.81 16.41C14.17 16.72 14.5 17.33 14.5 18.26C14.5 19.6 14.5 20.68 14.5 21C14.5 21.27 14.66 21.59 15.17 21.5C19.14 20.16 22 16.42 22 12A10 10 0 0 0 12 2Z" />
                        </svg>
                      </a>
                    </div>
                  </div>
                </div>

                {/* Product Column */}
                <div className="md:col-span-2 flex flex-col gap-3">
                  <h3 className="text-label-md text-on-surface uppercase tracking-wider">Product</h3>
                  <ul className="flex flex-col gap-2 text-body-sm text-on-surface-variant">
                    <li>
                      <button type="button" onClick={() => onNavigate('landing', 'how-it-works')} className="hover:text-primary transition-colors">
                        How it works
                      </button>
                    </li>
                    <li>
                      <button type="button" onClick={() => onNavigate('landing', 'live-preview')} className="hover:text-primary transition-colors">
                        Live preview
                      </button>
                    </li>
                    <li>
                      <button type="button" onClick={() => onNavigate('onboarding')} className="hover:text-primary transition-colors">
                        Launch a bot
                      </button>
                    </li>
                    <li>
                      <button type="button" onClick={() => onNavigate('signin')} className="hover:text-primary transition-colors">
                        Sign in
                      </button>
                    </li>
                  </ul>
                </div>

                {/* Support Column */}
                <div className="md:col-span-3 flex flex-col gap-3">
                  <h3 className="text-label-md text-on-surface uppercase tracking-wider">Support</h3>
                  <ul className="flex flex-col gap-2 text-body-sm text-on-surface-variant">
                    <li>
                      <button type="button" onClick={() => setModalKey('help')} className="hover:text-primary transition-colors">
                        Help Center
                      </button>
                    </li>
                    <li>
                      <button type="button" onClick={() => setModalKey('contact')} className="hover:text-primary transition-colors">
                        Contact Us
                      </button>
                    </li>
                    <li>
                      <button type="button" onClick={() => setModalKey('guide')} className="hover:text-primary transition-colors">
                        Telegram Setup Guide
                      </button>
                    </li>
                    <li>
                      <button type="button" onClick={() => setModalKey('status')} className="inline-flex items-center gap-1.5 hover:text-primary transition-colors">
                        <span className="w-2 h-2 rounded-full bg-success" aria-hidden="true" />
                        <span>System Status</span>
                      </button>
                    </li>
                  </ul>
                </div>

                {/* Legal Column */}
                <div className="md:col-span-2 flex flex-col gap-3">
                  <h3 className="text-label-md text-on-surface uppercase tracking-wider">Legal</h3>
                  <ul className="flex flex-col gap-2 text-body-sm text-on-surface-variant">
                    <li>
                      <a
                        href="/privacy"
                        onClick={(e) => {
                          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                          e.preventDefault();
                          onNavigate('privacy');
                        }}
                        className="hover:text-primary transition-colors"
                      >
                        Privacy Policy
                      </a>
                    </li>
                    <li>
                      <a
                        href="/terms"
                        onClick={(e) => {
                          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                          e.preventDefault();
                          onNavigate('terms');
                        }}
                        className="hover:text-primary transition-colors"
                      >
                        Terms of Service
                      </a>
                    </li>
                    <li>
                      <button type="button" onClick={() => setModalKey('security')} className="hover:text-primary transition-colors">
                        Security &amp; AES-256
                      </button>
                    </li>
                  </ul>
                </div>
              </div>
            </div>

            {/* Oversized Bottom-Cropped Wordmark with Risograph Blending */}
            <div className="relative w-full overflow-hidden pt-4 px-6 select-none pointer-events-none riso-wordmark-mask" aria-label="SAI NISCHAL">
              <p aria-hidden="true" className="font-poster uppercase text-[#0078BF]/55 mix-blend-multiply text-[clamp(3rem,9.2vw,7.5rem)] leading-[0.82] tracking-[0.03em] whitespace-nowrap text-center translate-y-[0.14em] translate-x-[4px]">
                SAI NISCHAL
              </p>
              <p aria-hidden="true" className="absolute inset-x-6 top-4 font-poster uppercase text-[#E63E85]/50 mix-blend-multiply text-[clamp(3rem,9.2vw,7.5rem)] leading-[0.82] tracking-[0.03em] whitespace-nowrap text-center translate-y-[0.14em] -translate-x-[3px]">
                SAI NISCHAL
              </p>
              <p className="absolute inset-x-6 top-4 font-poster uppercase text-on-surface/90 mix-blend-multiply text-[clamp(3rem,9.2vw,7.5rem)] leading-[0.82] tracking-[0.03em] whitespace-nowrap text-center translate-y-[0.14em]">
                SAI NISCHAL
              </p>
            </div>
          </div>

          {/* Slim Bottom Bar */}
          <div className="px-2 flex flex-col sm:flex-row items-center justify-between gap-3 text-body-sm text-on-surface-variant">
            <p>© 2026 BotCraft · Text-only business FAQ bots · Contact: sainischal04@gmail.com</p>
            <p className="font-mono text-label-sm uppercase tracking-wider">
              AES-256-GCM Encrypted · Zero-Cost Matching
            </p>
          </div>
        </div>
      </footer>

      {activeModal && (
        <div
          className="fixed inset-0 z-50 bg-on-surface/40 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="info-modal-title"
          onClick={() => setModalKey(null)}
        >
          <div
            className="w-full max-w-md rounded-xl border-2 border-outline-variant bg-surface-container-lowest p-6 shadow-[6px_6px_0px_#0078BF] flex flex-col gap-4 riso-reveal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <h2 id="info-modal-title" className="font-headline text-headline-sm text-on-surface">
                {activeModal.title}
              </h2>
              <button
                type="button"
                onClick={() => setModalKey(null)}
                aria-label="Close dialog"
                className="p-1 rounded hover:bg-surface-container-low text-on-surface-variant hover:text-on-surface"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>
            <p className="text-body-md text-on-surface-variant">{activeModal.body}</p>
            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setModalKey(null)}
                className="riso-btn rounded border-2 border-outline-variant bg-primary px-4 py-2 text-on-primary text-label-md shadow-[2px_2px_0px_#0078BF]"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
