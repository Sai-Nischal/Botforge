import { FormEvent, useEffect, useRef, useState } from 'react';
import { AppRoute, UserSession } from '../types';
import { DEMO_LANDING_FAQS } from '../data/seed';
import { matchFaqByCosine } from '../lib/matcher';
import { DottedWavesCanvas } from '../components/DottedWavesCanvas';
import { PublicHeader } from '../components/PublicHeader';
import { PublicFooter } from '../components/PublicFooter';

interface LandingPageProps {
  session: UserSession | null;
  pendingSection: string | null;
  onClearPendingSection: () => void;
  onNavigate: (route: AppRoute, sectionId?: string) => void;
}

interface ChatMessage {
  id: string;
  text: string;
  isUser: boolean;
  meta?: string;
}

export function LandingPage({
  session,
  pendingSection,
  onClearPendingSection,
  onNavigate,
}: LandingPageProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const chatRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (pendingSection) {
      window.setTimeout(() => {
        const el = document.getElementById(pendingSection);
        el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        onClearPendingSection();
      }, 60);
    }
  }, [pendingSection, onClearPendingSection]);

  useEffect(() => {
    if (chatRef.current) {
      chatRef.current.scrollTop = chatRef.current.scrollHeight;
    }
  }, [messages]);

  const sendQuickReply = (question: string, answer: string) => {
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      text: question,
      isUser: true,
    };
    setMessages((prev) => [...prev, userMsg]);
    window.setTimeout(() => {
      setMessages((prev) => [
        ...prev,
        {
          id: `b-${Date.now()}`,
          text: answer,
          isUser: false,
          meta: 'Quick reply · 0.2ms · $0 token cost',
        },
      ]);
    }, 150);
  };

  const handlePreviewSubmit = (e: FormEvent) => {
    e.preventDefault();
    const q = input.trim();
    if (!q) return;
    setInput('');

    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, text: q, isUser: true },
    ]);

    const result = matchFaqByCosine(q, DEMO_LANDING_FAQS);
    window.setTimeout(() => {
      if (result.matched && result.faq) {
        setMessages((prev) => [
          ...prev,
          {
            id: `b-${Date.now()}`,
            text: result.faq!.answer,
            isUser: false,
            meta: `Cosine ${result.score.toFixed(2)} · ${result.elapsedMs}ms · $0 token cost`,
          },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: `b-${Date.now()}`,
            text: 'I can help with opening hours, pricing, booking, or security. Tap one of the quick buttons above!',
            isUser: false,
            meta: `Fallback (score ${result.score.toFixed(2)} < 0.22)`,
          },
        ]);
      }
    }, 180);
  };

  return (
    <div className="min-h-[100dvh] flex flex-col">
      <PublicHeader currentRoute="landing" session={session} onNavigate={onNavigate} />

      <main className="flex-1">
        {/* Hero Section with Blended Dotted Waves */}
        <section id="hero" className="relative overflow-hidden">
          <DottedWavesCanvas />
          <div className="max-w-7xl mx-auto px-6 py-12 sm:py-14 lg:py-20 relative z-10">
            <div className="max-w-3xl flex flex-col gap-6 relative">
              <div className="inline-flex items-center gap-2 self-start rounded border-2 border-outline-variant bg-surface-variant px-3 py-1 text-on-surface shadow-[2px_2px_0px_#E63E85]">
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  print
                </span>
                <span className="text-label-md">Telegram Managed Bots · Zero AI Token Cost</span>
              </div>

              <h1 className="font-headline text-display-lg text-on-surface text-balance">
                Build a custom Telegram FAQ bot for your business in minutes.
              </h1>

              <p className="text-body-lg text-on-surface-variant max-w-prose text-pretty">
                Add your business hours, services, and pricing manually—or fetch them from Google Maps—then refine 12 FAQs and launch your own{' '}
                <span className="font-mono text-mono-md text-secondary">@username</span> bot.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <button
                  type="button"
                  onClick={() => onNavigate('onboarding')}
                  className="riso-btn inline-flex items-center justify-center gap-2 rounded border-2 border-outline-variant bg-primary px-6 py-3 text-on-primary font-body text-label-lg shadow-[3px_3px_0px_#0078BF] hover:bg-primary-container hover:text-on-primary-container whitespace-nowrap"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    rocket_launch
                  </span>
                  <span>Create Telegram Bot</span>
                </button>
                <a
                  href="#how-it-works"
                  className="riso-btn inline-flex items-center justify-center rounded border-2 border-outline-variant bg-surface-container-lowest px-5 py-3 text-on-surface font-body text-label-lg hover:bg-secondary-container whitespace-nowrap"
                >
                  <span>See 3-step setup</span>
                </a>
              </div>

              <div className="grid grid-cols-3 gap-4 pt-4 border-t-2 border-outline-variant max-w-lg">
                <div className="flex flex-col gap-0.5">
                  <span className="font-headline text-headline-sm text-on-surface tabular-nums">
                    3 min
                  </span>
                  <span className="text-body-sm text-on-surface-variant">
                    Setup to live webhook
                  </span>
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="font-headline text-headline-sm text-on-surface tabular-nums">
                    12 FAQs
                  </span>
                  <span className="text-body-sm text-on-surface-variant">
                    Industry-tuned baseline
                  </span>
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="font-headline text-headline-sm text-on-surface tabular-nums">
                    $0 / reply
                  </span>
                  <span className="text-body-sm text-on-surface-variant">
                    Cosine vector matching
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Asymmetric Sketch-Note Workflow Section */}
        <section id="how-it-works" className="border-t-2 border-outline-variant bg-surface-container-low">
          <div className="max-w-7xl mx-auto px-6 py-14 flex flex-col gap-8">
            <div className="flex flex-col gap-2 max-w-2xl">
              <h2 className="font-headline text-headline-lg text-on-surface">
                Three steps from business details to a live bot
              </h2>
              <p className="text-body-md text-on-surface-variant">
                No BotFather copy-pasting or manual webhook scripts. Telegram Managed Bots handles token creation securely in one tap.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-stretch">
              <article className="riso-card md:col-span-5 h-full rounded border-2 border-outline-variant bg-surface-container-lowest p-6 shadow-[3px_3px_0px_#333333] flex flex-col gap-3">
                <div className="w-10 h-10 rounded border border-outline-variant bg-surface-variant text-on-surface flex items-center justify-center">
                  <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                    edit_note
                  </span>
                </div>
                <h3 className="font-headline text-headline-sm text-on-surface">
                  Add your business details
                </h3>
                <p className="text-body-md text-on-surface-variant">
                  Enter your hours, phone, services, and pricing manually—or optionally fetch them from Google Maps in one search.
                </p>
              </article>

              <article className="riso-card md:col-span-7 h-full rounded border-2 border-outline-variant bg-surface-container-lowest p-6 shadow-[3px_3px_0px_#333333] flex flex-col justify-between gap-4">
                <div className="flex flex-col gap-3">
                  <div className="w-10 h-10 rounded border border-outline-variant bg-secondary-container text-on-secondary-container flex items-center justify-center">
                    <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                      quiz
                    </span>
                  </div>
                  <h3 className="font-headline text-headline-sm text-on-surface">
                    Refine 12 generated FAQs
                  </h3>
                  <p className="text-body-md text-on-surface-variant">
                    Review 12 industry-specific Q&amp;A pairs, edit answers inline, reorder priority buttons, or regenerate anytime.
                  </p>
                </div>
                <div className="flex items-center gap-2 text-secondary text-label-md">
                  <svg viewBox="0 0 80 20" className="w-16 h-4 shrink-0" fill="none" aria-hidden="true">
                    <path
                      d="M2 10 Q 35 2, 72 10 M64 4 L74 10 L65 16"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                  <span>Top 6 become instant Telegram quick-reply buttons</span>
                </div>
              </article>

              <article className="riso-card md:col-span-8 h-full rounded border-2 border-outline-variant bg-surface-container-lowest p-6 shadow-[3px_3px_0px_#333333] flex flex-col gap-3">
                <div className="w-10 h-10 rounded border border-outline-variant bg-primary-container text-on-primary flex items-center justify-center">
                  <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                    rocket_launch
                  </span>
                </div>
                <h3 className="font-headline text-headline-sm text-on-surface">
                  Claim @username in Telegram
                </h3>
                <p className="text-body-md text-on-surface-variant">
                  Tap the <span className="font-mono text-mono-md text-secondary">t.me/newbot</span> deep-link. BotForge encrypts your token with AES-256-GCM and registers your live webhook automatically.
                </p>
              </article>

              <aside className="md:col-span-4 rounded border-2 border-outline-variant bg-surface-variant p-6 shadow-[3px_3px_0px_#333333] flex flex-col justify-center gap-2 md:rotate-1">
                <span className="text-label-md text-primary">Sketch Note</span>
                <p className="text-body-md text-on-surface">
                  Zero LLM cost per customer message—cosine similarity matches questions in-memory in &lt;5ms.
                </p>
              </aside>
            </div>
          </div>
        </section>

        {/* Live Preview Section */}
        <section id="live-preview" className="border-t-2 border-outline-variant bg-surface">
          <div className="max-w-7xl mx-auto px-6 py-14 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-5 flex flex-col gap-5">
              <div className="inline-flex items-center gap-2 self-start rounded border-2 border-outline-variant bg-secondary-container px-3 py-1 text-on-secondary-container shadow-[2px_2px_0px_#0078BF]">
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  smart_toy
                </span>
                <span className="text-label-md">Interactive Bot Demo</span>
              </div>
              <h2 className="font-headline text-headline-lg text-on-surface">
                See how your Telegram bot replies in real time
              </h2>
              <p className="text-body-md text-on-surface-variant">
                Customers tap quick-reply buttons or type natural questions. Cosine similarity matches the closest FAQ in-memory in under 5ms—no LLM latency or per-message token bills.
              </p>
              <div className="rounded border-2 border-outline-variant bg-surface-container-lowest p-4 shadow-[3px_3px_0px_#E63E85] flex flex-col gap-2">
                <span className="text-label-md text-primary">Try asking in the preview</span>
                <p className="text-body-sm text-on-surface-variant">
                  Tap a quick button on the right, or type{' '}
                  <span className="font-mono text-secondary">booking</span>,{' '}
                  <span className="font-mono text-secondary">hours</span>, or{' '}
                  <span className="font-mono text-secondary">pricing</span>.
                </p>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="rounded border-2 border-outline-variant bg-surface-container-lowest shadow-[6px_6px_0px_#0078BF] overflow-hidden max-w-lg mx-auto lg:ml-auto">
                {/* Telegram Chat Header */}
                <div className="bg-on-surface px-4 py-3 text-inverse-on-surface flex items-center justify-between border-b-2 border-outline-variant">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 shrink-0 rounded-full bg-surface-variant border-2 border-outline-variant flex items-center justify-center font-headline text-label-lg text-on-surface">
                      BF
                    </div>
                    <div className="flex flex-col min-w-0">
                      <span className="font-body text-title-md text-inverse-on-surface truncate">
                        BotForge Demo Studio
                      </span>
                      <span className="font-mono text-body-sm text-surface-variant truncate">
                        @BotForgeDemoBot · bot
                      </span>
                    </div>
                  </div>
                  <span
                    role="status"
                    className="inline-flex items-center shrink-0 gap-1.5 rounded-full bg-success-container border border-outline-variant px-2.5 py-0.5 text-on-success-container"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-success" aria-hidden="true" />
                    <span className="text-label-sm">Live preview</span>
                  </span>
                </div>

                {/* Chat Messages */}
                <div
                  ref={chatRef}
                  className="bg-surface-container-low p-4 flex flex-col gap-3 min-h-[290px] max-h-[340px] overflow-y-auto"
                >
                  <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-3.5 max-w-[92%] flex flex-col gap-2">
                    <p className="text-title-md text-on-surface">BotForge Demo Studio</p>
                    <p className="text-body-sm text-on-surface-variant">
                      Open Mon–Sat · 9:00 AM – 8:00 PM · Instant FAQ replies
                    </p>
                    <p className="text-body-sm text-on-surface">
                      Tap a quick question below or ask anything in chat:
                    </p>
                    <div className="grid grid-cols-2 gap-1.5 pt-1">
                      {DEMO_LANDING_FAQS.map((faq) => (
                        <button
                          key={faq.id}
                          type="button"
                          onClick={() => sendQuickReply(faq.question, faq.answer)}
                          className="riso-btn rounded-sm bg-surface-variant border border-outline-variant/40 px-2.5 py-1.5 text-left text-label-sm text-on-surface hover:bg-surface-container-high"
                        >
                          {faq.question}
                        </button>
                      ))}
                    </div>
                  </div>

                  {messages.map((msg) => (
                    <div
                      key={msg.id}
                      className={
                        msg.isUser
                          ? 'self-end bg-primary text-on-primary rounded-lg px-3.5 py-2 max-w-[85%] text-body-sm riso-reveal'
                          : 'self-start bg-surface-container-lowest border border-outline-variant text-on-surface rounded-lg px-3.5 py-2.5 max-w-[88%] text-body-sm flex flex-col gap-1 riso-reveal'
                      }
                    >
                      <span>{msg.text}</span>
                      {msg.meta && (
                        <span className="font-mono text-[11px] text-secondary">{msg.meta}</span>
                      )}
                    </div>
                  ))}
                </div>

                {/* Interactive Input Bar */}
                <form
                  onSubmit={handlePreviewSubmit}
                  className="border-t border-outline-variant bg-surface-container-lowest p-3 flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder="Ask @BotForgeDemoBot (e.g. hours, pricing, booking)..."
                    className="flex-1 min-w-0 rounded-md border border-outline-variant bg-surface px-3 py-2 text-body-md text-on-surface placeholder:text-on-surface-variant/70"
                  />
                  <button
                    type="submit"
                    aria-label="Send message to preview bot"
                    className="riso-btn inline-flex items-center justify-center shrink-0 w-10 h-10 rounded-md border border-outline-variant bg-primary text-on-primary hover:bg-primary-container"
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      send
                    </span>
                  </button>
                </form>
              </div>
            </div>
          </div>
        </section>

        {/* Features Section */}
        <section id="features" className="border-t-2 border-outline-variant bg-surface-container-low">
          <div className="max-w-7xl mx-auto px-6 py-14 lg:py-16 flex flex-col gap-10">
            <div className="flex flex-col gap-2 max-w-2xl">
              <div className="inline-flex items-center gap-2 self-start rounded border-2 border-outline-variant bg-surface-variant px-3 py-1 text-on-surface shadow-[2px_2px_0px_#00A95C]">
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  verified
                </span>
                <span className="text-label-md">Built for Local Businesses</span>
              </div>
              <h2 className="font-headline text-headline-lg text-on-surface">
                Free, open source, and secure by default
              </h2>
              <p className="text-body-md text-on-surface-variant">
                Everything you need to run a fast, reliable Telegram FAQ bot without vendor lock-in or surprise API bills.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-stretch">
              <article className="riso-card md:col-span-7 rounded border-2 border-outline-variant bg-surface-container-lowest p-6 shadow-[3px_3px_0px_#333333] flex flex-col justify-between gap-4">
                <div className="flex flex-col gap-3">
                  <div className="w-10 h-10 rounded border border-outline-variant bg-surface-variant text-on-surface flex items-center justify-center">
                    <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                      savings
                    </span>
                  </div>
                  <h3 className="font-headline text-headline-sm text-on-surface">
                    100% Free · Zero Token Cost
                  </h3>
                  <p className="text-body-md text-on-surface-variant">
                    Customer messages are matched against your curated FAQs using lightweight in-memory cosine similarity—no per-reply LLM charges, ever.
                  </p>
                </div>
                <span className="font-mono text-label-sm uppercase tracking-wider text-primary">
                  $0.00 / message · Unlimited replies
                </span>
              </article>

              <article className="riso-card md:col-span-5 rounded border-2 border-outline-variant bg-surface-container-lowest p-6 shadow-[3px_3px_0px_#333333] flex flex-col justify-between gap-4">
                <div className="flex flex-col gap-3">
                  <div className="w-10 h-10 rounded border border-outline-variant bg-tertiary-container text-on-tertiary-container flex items-center justify-center">
                    <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                      code_blocks
                    </span>
                  </div>
                  <h3 className="font-headline text-headline-sm text-on-surface">
                    Open Source Stack
                  </h3>
                  <p className="text-body-md text-on-surface-variant">
                    Inspect the code, customize matching thresholds, or self-host on your own infrastructure anytime.
                  </p>
                </div>
                <span className="font-mono text-label-sm uppercase tracking-wider text-on-tertiary-container">
                  MIT Licensed · Full Transparency
                </span>
              </article>

              <article className="riso-card md:col-span-12 rounded border-2 border-outline-variant bg-surface-container-lowest p-6 shadow-[3px_3px_0px_#333333] flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div className="flex items-start gap-4 max-w-2xl">
                  <div className="w-10 h-10 shrink-0 rounded border border-outline-variant bg-secondary-container text-on-secondary-container flex items-center justify-center">
                    <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                      encrypted
                    </span>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <h3 className="font-headline text-headline-sm text-on-surface">
                      Secure by Design · AES-256-GCM
                    </h3>
                    <p className="text-body-md text-on-surface-variant">
                      Every Telegram bot token is encrypted at rest using AES-256-GCM with strict multi-tenant Row-Level Security so only your workspace can manage your bot.
                    </p>
                  </div>
                </div>
                <span className="self-start md:self-center shrink-0 rounded-full border-2 border-outline-variant bg-success-container px-3 py-1 font-mono text-label-sm text-on-success-container">
                  TLS + AES-256-GCM
                </span>
              </article>
            </div>

            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={() => onNavigate('onboarding')}
                className="riso-btn inline-flex items-center justify-center gap-2 rounded border-2 border-outline-variant bg-primary px-8 py-3.5 text-on-primary font-body text-label-lg shadow-[4px_4px_0px_#0078BF] hover:bg-primary-container hover:text-on-primary-container whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  rocket_launch
                </span>
                <span>Create Bot</span>
              </button>
            </div>
          </div>
        </section>
      </main>

      <PublicFooter onNavigate={onNavigate} />
    </div>
  );
}
