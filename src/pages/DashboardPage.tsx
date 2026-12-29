import { LeadsPanel } from '../components/LeadsPanel';
import { ThemePicker } from '../components/ThemePicker';
import { apiFetch } from '../lib/supabase';
import { FormEvent, useEffect, useState } from 'react';
import {
  AppRoute,
  BUSINESS_CATEGORIES,
  BusinessProfile,
  FAQItem,
  ServiceEntry,
  UserSession,
  formatHoursRange,
  formatPriceRange,
  formatRelativeTime,
  formatServicesList,
  parseHoursFallback,
  parseServicesFallback,
} from '../types';
import { matchFaqByCosine } from '../lib/matcher';
import { BotCraftLogo } from '../components/BotCraftLogo';
import { BotProfileEditor } from '../components/BotProfileEditor';
import { QRCodeCard } from '../components/QRCodeCard';

interface DashboardPageProps {
  businesses: BusinessProfile[];
  activeBusinessId: string;
  session: UserSession | null;
  storageMode: 'supabase' | 'unverified';
  onSelectBusiness: (id: string) => void;
  onUpdateBusiness: (updated: BusinessProfile, persist?: boolean) => void;
  onRefreshBots: () => Promise<void>;
  onNavigate: (route: AppRoute, sectionId?: string) => void;
  onSignOut: () => void;
}

type DashTab = 'leads' | 'faqs' | 'queries' | 'profile' | 'bot';

export function DashboardPage({
  businesses,
  activeBusinessId,
  session,
  storageMode,
  onSelectBusiness,
  onUpdateBusiness,
  onRefreshBots,
  onNavigate,
  onSignOut,
}: DashboardPageProps) {
  const business = businesses.find((b) => b.id === activeBusinessId) ?? businesses[0];

  const [tab, setTab] = useState<DashTab>('faqs');
  const [verification, setVerification] = useState<{handle:string; url:string} | null>(null);
  const [accountOpen, setAccountOpen] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [regenerating, setRegenerating] = useState(false);

  // Add/Edit FAQ modal state
  const [editingFaq, setEditingFaq] = useState<FAQItem | null>(null);
  const [faqModalOpen, setFaqModalOpen] = useState(false);
  const [draftQuestion, setDraftQuestion] = useState('');
  const [draftAnswer, setDraftAnswer] = useState('');

  // Top queries interactive tester
  const [testQuery, setTestQuery] = useState('');
  const [lastTestResult, setLastTestResult] = useState<{
    query: string;
    answer: string;
    score: number;
    matched: boolean;
    elapsedMs: number;
  } | null>(null);

  // Business profile editor state
  const buildDraft = (biz: BusinessProfile) => {
    const fallbackHours = parseHoursFallback(biz.hours || '');
    return {
      name: biz.name,
      category: biz.category,
      openingTime: biz.openingTime || fallbackHours.openingTime,
      closingTime: biz.closingTime || fallbackHours.closingTime,
      phone: biz.phone,
      address: biz.address,
      serviceItems:
        biz.serviceItems && biz.serviceItems.length > 0
          ? biz.serviceItems.map((s) => ({ ...s }))
          : parseServicesFallback(biz.services || ''),
      additionalInfo: biz.additionalInfo || '',
      welcomeMessage: biz.welcomeMessage,
    };
  };

  const [profileDraft, setProfileDraft] = useState(() =>
    business
      ? buildDraft(business)
      : {
          name: '',
          category: 'Local Retail & Services',
          openingTime: '09:00',
          closingTime: '20:00',
          phone: '',
          address: '',
          serviceItems: [{ id: 'svc-init-0', service: '', pricing: '' }],
          additionalInfo: '',
          welcomeMessage: '',
        }
  );

  useEffect(() => {
    if (!business) return;
    setProfileDraft(buildDraft(business));
    setLastTestResult(null);
  }, [business?.id]);

  // Poll live Telegram stats & recent queries every 5 seconds
  useEffect(() => {
    void onRefreshBots();
    const interval = window.setInterval(() => {
      void onRefreshBots();
    }, 5000);
    return () => window.clearInterval(interval);
  }, [onRefreshBots]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2800);
  };

  if (!business) {
    return (
      <div className="min-h-[100dvh] flex flex-col">
        <header className="border-b-2 border-outline-variant bg-surface-container-lowest sticky top-0 z-30">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => onNavigate('landing')}
              className="flex items-center gap-2 shrink-0 group"
            >
              <BotCraftLogo className="w-8 h-8 shrink-0" />
              <span className="font-headline text-headline-sm text-on-surface">BotCraft</span>
            </button>
            <div className="ml-auto"><ThemePicker /></div>
            <button
              type="button"
              onClick={onSignOut}
              className="rounded border border-outline-variant bg-surface-container-lowest px-3 py-1.5 text-label-md text-on-surface hover:bg-surface-container-low"
            >
              Sign out
            </button>
          </div>
        </header>
        <main className="flex-1 flex items-center justify-center p-6">
          <section className="max-w-md w-full rounded-xl border-2 border-outline-variant bg-surface-container-lowest p-8 shadow-[6px_6px_0px_#0078BF] text-center flex flex-col items-center gap-4">
            <div className="w-14 h-14 rounded-full border-2 border-outline-variant bg-surface-variant flex items-center justify-center">
              <span className="material-symbols-outlined text-[28px] text-on-surface" aria-hidden="true">
                smart_toy
              </span>
            </div>
            <h1 className="font-headline text-headline-md text-on-surface">No bots created yet</h1>
            <p className="text-body-md text-on-surface-variant">
              Create your first Telegram FAQ bot to start tracking live customer questions, match rates, and top FAQs.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('onboarding')}
              className="riso-btn inline-flex items-center gap-2 rounded border-2 border-outline-variant bg-primary px-6 py-3 text-on-primary text-label-lg shadow-[3px_3px_0px_#0078BF]"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                add
              </span>
              <span>Create Your First Bot</span>
            </button>
          </section>
        </main>
      </div>
    );
  }

  const totalQueries = business.totalQueries30d;
  const fallbackQueries = business.fallbackQueries30d;
  const matchedQueries = Math.max(0, totalQueries - fallbackQueries);
  const matchRate = totalQueries > 0 ? (matchedQueries / totalQueries) * 100 : 100;
  const fallbackRate = totalQueries > 0 ? (fallbackQueries / totalQueries) * 100 : 0;

  const openAddFaq = () => {
    setEditingFaq(null);
    setDraftQuestion('');
    setDraftAnswer('');
    setFaqModalOpen(true);
  };

  const openEditFaq = (faq: FAQItem) => {
    setEditingFaq(faq);
    setDraftQuestion(faq.question);
    setDraftAnswer(faq.answer);
    setFaqModalOpen(true);
  };

  const handleSaveFaq = (e: FormEvent) => {
    e.preventDefault();
    const q = draftQuestion.trim();
    const a = draftAnswer.trim();
    if (!q || !a) return;

    if (editingFaq) {
      onUpdateBusiness({
        ...business,
        faqs: business.faqs.map((f) =>
          f.id === editingFaq.id ? { ...f, question: q, answer: a } : f
        ),
      });
      showToast('FAQ updated.');
    } else {
      const nextFaq: FAQItem = {
        id: `faq-${Date.now().toString(36)}`,
        question: q,
        answer: a,
        hits: 0,
      };
      onUpdateBusiness({
        ...business,
        faqs: [...business.faqs, nextFaq],
      });
      showToast('New FAQ added to bot.');
    }
    setFaqModalOpen(false);
  };

  const handleDeleteFaq = (id: string) => {
    onUpdateBusiness({
      ...business,
      faqs: business.faqs.filter((f) => f.id !== id),
    });
    showToast('FAQ removed.');
  };

  const handleMoveFaq = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= business.faqs.length) return;
    const next = [...business.faqs];
    const tmp = next[index];
    next[index] = next[target];
    next[target] = tmp;
    onUpdateBusiness({ ...business, faqs: next });
  };

  const handleRegenerateFaqs = async () => {
    setRegenerating(true);
    try {
      const res = await apiFetch('/api/generate-faqs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: business.name,
          category: business.category,
          hours: business.hours,
          phone: business.phone,
          address: business.address,
          services: business.services,
          priceRange: business.serviceItems
            ? formatPriceRange(business.serviceItems)
            : undefined,
          website: business.website || undefined,
          additionalInfo: business.additionalInfo || '',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not regenerate FAQs.');
      }
      if (Array.isArray(data.faqs) && data.faqs.length > 0) {
        onUpdateBusiness({
          ...business,
          welcomeMessage: data.welcomeMessage || business.welcomeMessage,
          faqs: data.faqs.map((item: { question: string; answer: string }, i: number) => ({
            id: `regen-${Date.now()}-${i}`,
            question: item.question,
            answer: item.answer,
            hits: 0,
          })),
        });
        showToast(
          data.source === 'fallback'
            ? `Regenerated ${data.faqs.length} FAQs using the category template fallback.`
            : `Regenerated ${data.faqs.length} FAQs with Gemini.`
        );
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Regeneration failed.');
    } finally {
      setRegenerating(false);
    }
  };

  const handleTestQuery = (e: FormEvent) => {
    e.preventDefault();
    const q = testQuery.trim();
    if (!q) return;
    setTestQuery('');

    const result = matchFaqByCosine(q, business.faqs);
    const answer =
      result.matched && result.faq
        ? result.faq.answer
        : 'No close FAQ match found. Try adding an FAQ for this question so future customers get an instant reply.';

    setLastTestResult({
      query: q,
      answer,
      score: result.score,
      matched: result.matched,
      elapsedMs: result.elapsedMs,
    });

    const updatedFaqs = result.matched && result.faq
      ? business.faqs.map((f) =>
          f.id === result.faq!.id ? { ...f, hits: f.hits + 1 } : f
        )
      : business.faqs;

    onUpdateBusiness({
      ...business,
      totalQueries30d: business.totalQueries30d + 1,
      fallbackQueries30d: result.matched
        ? business.fallbackQueries30d
        : business.fallbackQueries30d + 1,
      faqs: updatedFaqs,
      recentQueries: [
        {
          id: `log-${Date.now().toString(36)}`,
          query: q,
          matchedFaqId: result.faq?.id ?? null,
          matchedQuestion: result.faq?.question ?? null,
          score: result.score,
          timestamp: new Date().toISOString(),
          source: 'simulator' as const,
        },
        ...business.recentQueries,
      ].slice(0, 12),
    }, false);

    const handleForLog = business.botHandle.replace(/^@/, '').toLowerCase();
    void apiFetch(`/api/bots/${encodeURIComponent(handleForLog)}/query-log`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: q,
        matchedFaqId: result.faq?.id ?? null,
        score: result.score,
      }),
    }).catch(() => {});
  };

  const addProfileService = () => {
    setProfileDraft((p) => ({
      ...p,
      serviceItems: [
        ...p.serviceItems,
        { id: `svc-${Date.now()}-${p.serviceItems.length}`, service: '', pricing: '' },
      ],
    }));
  };

  const updateProfileService = (id: string, field: 'service' | 'pricing', value: string) => {
    setProfileDraft((p) => ({
      ...p,
      serviceItems: p.serviceItems.map((row: ServiceEntry) =>
        row.id === id ? { ...row, [field]: value } : row
      ),
    }));
  };

  const removeProfileService = (id: string) => {
    setProfileDraft((p) => ({
      ...p,
      serviceItems:
        p.serviceItems.length <= 1
          ? [{ id: `svc-${Date.now()}`, service: '', pricing: '' }]
          : p.serviceItems.filter((r) => r.id !== id),
    }));
  };

  const handleSaveProfile = (e: FormEvent) => {
    e.preventDefault();
    const cleanedServices = profileDraft.serviceItems
      .map((s) => ({ ...s, service: s.service.trim(), pricing: s.pricing.trim() }))
      .filter((s) => s.service || s.pricing);
    const formattedHours =
      formatHoursRange(profileDraft.openingTime, profileDraft.closingTime) || business.hours;

    onUpdateBusiness({
      ...business,
      name: profileDraft.name.trim() || business.name,
      category: profileDraft.category,
      hours: formattedHours,
      openingTime: profileDraft.openingTime,
      closingTime: profileDraft.closingTime,
      phone: profileDraft.phone.trim(),
      address: profileDraft.address.trim(),
      services: formatServicesList(cleanedServices),
      serviceItems: cleanedServices,
      additionalInfo: profileDraft.additionalInfo.trim(),
      welcomeMessage: profileDraft.welcomeMessage.trim(),
    });
    showToast('Business profile saved.');
  };

  const handleSyncName = async () => {
    try {
      const res = await apiFetch('/api/telegram/bot-profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ handle: business.botHandle, name: business.name }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(
          (Array.isArray(data.errors) && data.errors[0]) ||
            data.error ||
            'Could not sync bot name.'
        );
      }
      showToast(`Bot display name synced to "${business.name}" on Telegram.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not sync bot name.');
    }
  };

  const handleVerifyWebhook = async () => {
    const handle = business.botHandle.replace(/^@/, '').toLowerCase();
    try {
      const res = await apiFetch('/api/telegram/connect-bot', {
        method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({handle}),
      });
      const data = await res.json();
      if (!res.ok) { showToast(data.error || 'Verification failed.'); return; }
      setVerification(data.claimUrl ? {handle, url:data.claimUrl} : null);
      await onRefreshBots();
      showToast(data.connected ? `@${handle} is connected by webhook.` : 'Open the verification link and tap Start.');
    } catch {
      showToast('Could not reach the server to verify connection.');
    }
  };

  const cleanHandle = business.botHandle.replace(/^@/, '');
  const botUrl = `https://t.me/${cleanHandle}`;

  return (
    <div className="min-h-[100dvh] flex flex-col">
      {/* App Shell Header */}
      <header className="border-b-2 border-outline-variant bg-surface-container-lowest sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2 sm:py-3 flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => onNavigate('landing')}
              className="flex items-center gap-1.5 sm:gap-2 shrink-0 group"
            >
              <BotCraftLogo className="w-7 h-7 sm:w-8 sm:h-8 shrink-0 transition-transform duration-150 group-hover:-rotate-6" />
              <span className="hidden sm:inline font-headline text-headline-sm text-on-surface group-hover:text-primary transition-colors">
                BotCraft
              </span>
            </button>

            <span className="text-outline-variant hidden sm:inline" aria-hidden="true">
              /
            </span>

            {/* Multi-Business Switcher */}
            <label className="flex items-center min-w-0 flex-1 sm:flex-none">
              <span className="sr-only">Active business</span>
              <select
                aria-label="Switch business and bot"
                value={business.id}
                onChange={(e) => onSelectBusiness(e.target.value)}
                className="w-full sm:w-auto rounded border-2 border-outline-variant bg-surface-container-low px-2 sm:px-2.5 py-1 sm:py-1.5 text-[12px] sm:text-label-md text-on-surface max-w-[180px] sm:max-w-none truncate"
              >
                {businesses.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} (@{b.botHandle.replace(/^@/, '')})
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0 relative">
            <ThemePicker />
            <button
              type="button"
              onClick={() => onNavigate('onboarding')}
              className="riso-btn inline-flex items-center shrink-0 gap-1 sm:gap-1.5 rounded border-2 border-outline-variant bg-primary px-2.5 sm:px-3.5 py-1.5 sm:py-2 text-on-primary text-[12px] sm:text-label-md leading-none shadow-[2px_2px_0px_#0078BF] sm:shadow-[3px_3px_0px_#0078BF] hover:bg-primary-container hover:text-on-primary-container whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[15px] sm:text-[16px]" aria-hidden="true">
                add
              </span>
              <span className="hidden sm:inline">New Business</span>
              <span className="sm:hidden">New</span>
            </button>

            <button
              type="button"
              onClick={() => setAccountOpen((prev) => !prev)}
              aria-label="Account menu"
              className="riso-btn w-8 h-8 sm:w-9 sm:h-9 shrink-0 rounded-full border-2 border-outline-variant bg-surface-variant text-on-surface font-headline text-[12px] sm:text-label-md flex items-center justify-center"
            >
              {session?.initials || 'AR'}
            </button>

            {accountOpen && (
              <div
                className="absolute right-0 top-12 z-40 w-56 rounded-lg border-2 border-outline-variant bg-surface-container-lowest shadow-[4px_4px_0px_#1C1C5E] p-2 flex flex-col gap-1"
                onMouseLeave={() => setAccountOpen(false)}
              >
                <div className="px-3 py-2 border-b border-outline-variant/30">
                  <p className="text-label-md text-on-surface truncate">
                    {session?.name || 'Account'}
                  </p>
                  <p className="text-body-sm text-on-surface-variant truncate">
                    {session?.email || 'Not signed in'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setAccountOpen(false);
                    onNavigate('landing');
                  }}
                  className="text-left px-3 py-2 rounded text-body-sm text-on-surface hover:bg-surface-container-low"
                >
                  Landing Page
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAccountOpen(false);
                    onSignOut();
                  }}
                  className="text-left px-3 py-2 rounded text-body-sm text-primary font-semibold hover:bg-error-container/40"
                >
                  Sign out
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 flex flex-col gap-6">
        {toast && (
          <div
            role="status"
            className="rounded-lg border-2 border-outline-variant bg-surface-variant px-4 py-2.5 text-label-md text-on-surface shadow-[3px_3px_0px_#0078BF] flex items-center justify-between gap-3 riso-reveal"
          >
            <span>{toast}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Dismiss notification"
              className="text-on-surface hover:opacity-70"
            >
              <span className="material-symbols-outlined text-[18px]">close</span>
            </button>
          </div>
        )}

        {/* Top Metrics Row */}
        <section aria-label="Bot metrics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <article className="rounded border-2 border-outline-variant bg-surface-container-lowest p-4 shadow-[3px_3px_0px_#0078BF] flex flex-col gap-1">
            <span className="text-label-md text-on-surface-variant">Total Queries (30d)</span>
            <span className="font-headline text-headline-lg text-on-surface tabular-nums">
              {totalQueries.toLocaleString()}
            </span>
            <span className="inline-block self-start rounded bg-success-container px-2 py-0.5 text-body-sm text-on-success-container">
              {totalQueries > 0 ? 'Live recorded count' : 'No messages yet'}
            </span>
          </article>

          <article className="rounded-lg border border-outline-variant bg-surface-container-lowest p-4 shadow-sm flex flex-col gap-1">
            <span className="text-label-md text-on-surface-variant">Zero-Cost Match Rate</span>
            <span className="font-headline text-headline-lg text-on-surface tabular-nums">
              {totalQueries > 0 ? `${matchRate.toFixed(1)}%` : '—'}
            </span>
            <span className="text-body-sm text-on-surface-variant">
              {totalQueries > 0 ? `${matchedQueries} matched FAQs` : 'Updates on first message'}
            </span>
          </article>

          <article className="rounded-lg border border-outline-variant bg-surface-container-lowest p-4 shadow-sm flex flex-col gap-1">
            <span className="text-label-md text-on-surface-variant">Active FAQs</span>
            <span className="font-headline text-headline-lg text-on-surface tabular-nums">
              {business.faqs.length}
            </span>
            <span className="text-body-sm text-on-surface-variant">Top 6 shown on /start</span>
          </article>

          <article className="rounded-lg border border-outline-variant bg-surface-container-lowest p-4 shadow-sm flex flex-col gap-1">
            <span className="text-label-md text-on-surface-variant">Fallback Rate</span>
            <span className="font-headline text-headline-lg text-on-surface tabular-nums">
              {fallbackRate.toFixed(1)}%
            </span>
            <span className="text-body-sm text-on-surface-variant tabular-nums">
              {fallbackQueries} unmatched queries
            </span>
          </article>
        </section>

        {/* Main Operational Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left 8 Cols: FAQ Manager, Top Queries & Business Profile */}
          <section className="lg:col-span-8 rounded-lg border-2 border-outline-variant bg-surface-container-lowest shadow-[4px_4px_0px_#1C1C5E] overflow-hidden">
            <div className="px-5 py-4 border-b border-outline-variant flex flex-wrap items-center justify-between gap-4">
              <div
                role="tablist"
                aria-label="Dashboard sections"
                className="inline-flex flex-wrap items-center gap-1 rounded-md bg-surface-container-low p-1 border border-outline-variant"
              >
                <button
                  role="tab"
                  type="button"
                  aria-selected={tab === 'faqs'}
                  onClick={() => setTab('faqs')}
                  className={`rounded-sm px-3.5 py-1.5 text-label-md transition-colors whitespace-nowrap ${
                    tab === 'faqs'
                      ? 'bg-surface-container-lowest text-on-surface shadow-sm'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  FAQs ({business.faqs.length})
                </button>
                <button
                  role="tab"
                  type="button"
                  aria-selected={tab === 'queries'}
                  onClick={() => setTab('queries')}
                  className={`rounded-sm px-3.5 py-1.5 text-label-md transition-colors whitespace-nowrap ${
                    tab === 'queries'
                      ? 'bg-surface-container-lowest text-on-surface shadow-sm'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  Top Queries
                </button>
                <button
                  role="tab"
                  type="button"
                  aria-selected={tab === 'leads'}
                  onClick={() => setTab('leads')}
                  className={`rounded-sm px-3.5 py-1.5 text-label-md transition-colors whitespace-nowrap ${
                    tab === 'leads'
                      ? 'bg-surface-container-lowest text-on-surface shadow-sm'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  Leads
                </button>
                <button
                  role="tab"
                  type="button"
                  aria-selected={tab === 'profile'}
                  onClick={() => setTab('profile')}
                  className={`rounded-sm px-3.5 py-1.5 text-label-md transition-colors whitespace-nowrap ${
                    tab === 'profile'
                      ? 'bg-surface-container-lowest text-on-surface shadow-sm'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  Business Profile
                </button>
                <button
                  role="tab"
                  type="button"
                  aria-selected={tab === 'bot'}
                  onClick={() => setTab('bot')}
                  className={`rounded-sm px-3.5 py-1.5 text-label-md transition-colors whitespace-nowrap ${
                    tab === 'bot'
                      ? 'bg-surface-container-lowest text-on-surface shadow-sm'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  Bot Profile
                </button>
              </div>

              {tab === 'faqs' && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleRegenerateFaqs}
                    disabled={regenerating}
                    className="riso-btn inline-flex items-center gap-1.5 rounded-md border border-outline-variant bg-surface-container-lowest px-3 py-1.5 text-on-surface text-label-md hover:bg-surface-container-low disabled:opacity-60 whitespace-nowrap"
                  >
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                      refresh
                    </span>
                    <span>{regenerating ? 'Generating…' : 'Regenerate'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={openAddFaq}
                    className="riso-btn inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-on-primary text-label-md hover:bg-primary-container whitespace-nowrap"
                  >
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                      add
                    </span>
                    <span>Add FAQ</span>
                  </button>
                </div>
              )}
            </div>

            {tab === 'leads' && <LeadsPanel key={business.botHandle} business={business} />}

            {/* FAQs Tab */}
            {tab === 'faqs' && (
              <div className="divide-y divide-outline-variant/40">
                {business.faqs.length === 0 ? (
                  <div className="p-8 text-center flex flex-col items-center gap-3">
                    <p className="text-body-md text-on-surface-variant">
                      No FAQs yet for {business.name}.
                    </p>
                    <button
                      type="button"
                      onClick={openAddFaq}
                      className="riso-btn rounded border-2 border-outline-variant bg-primary px-4 py-2 text-on-primary text-label-md"
                    >
                      Add your first FAQ
                    </button>
                  </div>
                ) : (
                  business.faqs.map((faq, idx) => (
                    <div
                      key={faq.id}
                      className="px-5 py-3.5 flex items-start justify-between gap-4 hover:bg-surface-container-low/50 transition-colors"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="flex flex-col items-center shrink-0 pt-0.5">
                          <button
                            type="button"
                            onClick={() => handleMoveFaq(idx, -1)}
                            disabled={idx === 0}
                            aria-label={`Move FAQ ${idx + 1} up`}
                            className="text-on-surface-variant hover:text-on-surface disabled:opacity-25 leading-none"
                          >
                            <span className="material-symbols-outlined text-[16px]">
                              arrow_drop_up
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMoveFaq(idx, 1)}
                            disabled={idx === business.faqs.length - 1}
                            aria-label={`Move FAQ ${idx + 1} down`}
                            className="text-on-surface-variant hover:text-on-surface disabled:opacity-25 leading-none -mt-1.5"
                          >
                            <span className="material-symbols-outlined text-[16px]">
                              arrow_drop_down
                            </span>
                          </button>
                        </div>
                        <div className="flex flex-col gap-0.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-body text-title-md text-on-surface">
                              {faq.question}
                            </span>
                            <span className="rounded-full bg-surface-variant px-2 py-0.5 text-label-sm text-on-surface tabular-nums">
                              {faq.hits} hits
                            </span>
                            {idx < 6 && (
                              <span className="font-mono text-[11px] text-secondary">
                                /start #{idx + 1}
                              </span>
                            )}
                          </div>
                          <p className="text-body-sm text-on-surface-variant">{faq.answer}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditFaq(faq)}
                          aria-label={`Edit FAQ: ${faq.question}`}
                          className="p-1.5 rounded-sm text-on-surface-variant hover:text-on-surface hover:bg-surface-container"
                        >
                          <span className="material-symbols-outlined text-[18px]">edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteFaq(faq.id)}
                          aria-label={`Delete FAQ: ${faq.question}`}
                          className="p-1.5 rounded-sm text-on-surface-variant hover:text-error hover:bg-error-container/30"
                        >
                          <span className="material-symbols-outlined text-[18px]">delete</span>
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* Top Queries Tab + Live Cosine Matcher Simulator */}
            {tab === 'queries' && (
              <div className="p-5 flex flex-col gap-5">
                <form
                  onSubmit={handleTestQuery}
                  className="rounded-lg border-2 border-outline-variant bg-surface-container-low p-4 flex flex-col gap-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-headline text-label-lg text-on-surface">
                      Test @{cleanHandle} matcher live
                    </span>
                    <span className="font-mono text-[12px] text-secondary">
                      In-memory cosine similarity · threshold 0.22
                    </span>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={testQuery}
                      onChange={(e) => setTestQuery(e.target.value)}
                      placeholder="Type a customer message (e.g. open sunday?, parking, oat milk)..."
                      className="flex-1 rounded border border-outline-variant bg-surface-container-lowest px-3.5 py-2 text-body-md text-on-surface"
                    />
                    <button
                      type="submit"
                      className="riso-btn rounded border-2 border-outline-variant bg-primary px-4 py-2 text-on-primary text-label-md shadow-[2px_2px_0px_#0078BF] whitespace-nowrap"
                    >
                      Test Reply
                    </button>
                  </div>
                  {lastTestResult && (
                    <div className="rounded border border-outline-variant bg-surface-container-lowest p-3 flex flex-col gap-1 riso-reveal">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-label-sm">
                        <span className="text-on-surface-variant">
                          Query: <span className="text-on-surface">{lastTestResult.query}</span>
                        </span>
                        <span
                          className={`font-mono ${
                            lastTestResult.matched ? 'text-success' : 'text-error'
                          }`}
                        >
                          {lastTestResult.matched ? 'Matched' : 'Fallback'} · score{' '}
                          {lastTestResult.score.toFixed(2)} · {lastTestResult.elapsedMs}ms
                        </span>
                      </div>
                      <p className="text-body-sm text-on-surface">{lastTestResult.answer}</p>
                    </div>
                  )}
                </form>

                <div className="flex flex-col gap-2">
                  <h3 className="text-label-md text-on-surface">Recent Customer Queries</h3>
                  {business.recentQueries.length === 0 ? (
                    <p className="text-body-sm text-on-surface-variant py-4">
                      No queries recorded yet. Use the tester above to simulate customer messages.
                    </p>
                  ) : (
                    <div className="divide-y divide-outline-variant/30 border border-outline-variant rounded-md overflow-hidden">
                      {business.recentQueries.map((entry) => (
                        <div
                          key={entry.id}
                          className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 bg-surface-container-lowest"
                        >
                          <div className="flex flex-col min-w-0">
                            <span className="text-body-md text-on-surface font-medium truncate">
                              &quot;{entry.query}&quot;
                            </span>
                            <span className="text-body-sm text-on-surface-variant">
                              {entry.matchedQuestion
                                ? `Matched: ${entry.matchedQuestion}`
                                : 'No FAQ matched (sent fallback)'}
                            </span>
                          </div>
                          <div className="flex items-center gap-3 shrink-0 font-mono text-label-sm tabular-nums">
                            <span
                              className={
                                entry.matchedFaqId ? 'text-success' : 'text-error'
                              }
                            >
                              {entry.score.toFixed(2)}
                            </span>
                            <span className="text-on-surface-variant">
                              {formatRelativeTime(entry.timestamp)}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Business Profile Tab */}
            {tab === 'profile' && (
              <form onSubmit={handleSaveProfile} className="p-5 flex flex-col gap-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="flex flex-col gap-1.5">
                    <span className="text-label-md text-on-surface">Business name</span>
                    <input
                      type="text"
                      value={profileDraft.name}
                      onChange={(e) =>
                        setProfileDraft((p) => ({ ...p, name: e.target.value }))
                      }
                      className="rounded-md border border-outline-variant bg-surface px-3.5 py-2 text-body-md text-on-surface"
                    />
                  </label>
                  <label className="flex flex-col gap-1.5">
                    <span className="text-label-md text-on-surface">Category</span>
                    <select
                      value={profileDraft.category}
                      onChange={(e) =>
                        setProfileDraft((p) => ({ ...p, category: e.target.value }))
                      }
                      className="rounded-md border border-outline-variant bg-surface px-3.5 py-2 text-body-md text-on-surface"
                    >
                      {BUSINESS_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex flex-col gap-1.5">
                    <span className="text-label-md text-on-surface">Opening time</span>
                    <input
                      type="time"
                      value={profileDraft.openingTime}
                      onChange={(e) =>
                        setProfileDraft((p) => ({ ...p, openingTime: e.target.value }))
                      }
                      className="rounded-md border border-outline-variant bg-surface px-3.5 py-2 text-body-md text-on-surface"
                    />
                  </label>
                  <label className="flex flex-col gap-1.5">
                    <span className="text-label-md text-on-surface">Closing time</span>
                    <input
                      type="time"
                      value={profileDraft.closingTime}
                      onChange={(e) =>
                        setProfileDraft((p) => ({ ...p, closingTime: e.target.value }))
                      }
                      className="rounded-md border border-outline-variant bg-surface px-3.5 py-2 text-body-md text-on-surface"
                    />
                  </label>
                  <label className="flex flex-col gap-1.5">
                    <span className="text-label-md text-on-surface">Phone</span>
                    <input
                      type="text"
                      value={profileDraft.phone}
                      onChange={(e) =>
                        setProfileDraft((p) => ({ ...p, phone: e.target.value }))
                      }
                      className="rounded-md border border-outline-variant bg-surface px-3.5 py-2 text-body-md text-on-surface"
                    />
                  </label>
                  <label className="flex flex-col gap-1.5">
                    <span className="text-label-md text-on-surface">Address</span>
                    <input
                      type="text"
                      value={profileDraft.address}
                      onChange={(e) =>
                        setProfileDraft((p) => ({ ...p, address: e.target.value }))
                      }
                      className="rounded-md border border-outline-variant bg-surface px-3.5 py-2 text-body-md text-on-surface"
                    />
                  </label>

                  <div className="sm:col-span-2 flex flex-col gap-2.5 pt-1">
                    <span className="text-label-md text-on-surface">Services &amp; pricing</span>
                    {profileDraft.serviceItems.map((row, idx) => (
                      <div
                        key={row.id}
                        className="grid grid-cols-1 sm:grid-cols-[1fr_180px_auto] gap-2 items-end"
                      >
                        <label className="flex flex-col gap-1">
                          <span className="text-body-sm text-on-surface-variant">
                            Service {profileDraft.serviceItems.length > 1 ? idx + 1 : ''}
                          </span>
                          <input
                            type="text"
                            value={row.service}
                            onChange={(e) =>
                              updateProfileService(row.id, 'service', e.target.value)
                            }
                            placeholder="e.g. Specialty pour-over"
                            className="rounded-md border border-outline-variant bg-surface px-3.5 py-2 text-body-md text-on-surface"
                          />
                        </label>
                        <label className="flex flex-col gap-1">
                          <span className="text-body-sm text-on-surface-variant">Pricing</span>
                          <input
                            type="text"
                            value={row.pricing}
                            onChange={(e) =>
                              updateProfileService(row.id, 'pricing', e.target.value)
                            }
                            placeholder="e.g. ₹220 or Free"
                            className="rounded-md border border-outline-variant bg-surface px-3.5 py-2 text-body-md text-on-surface"
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() => removeProfileService(row.id)}
                          disabled={profileDraft.serviceItems.length <= 1}
                          aria-label={`Remove service ${idx + 1}`}
                          className="h-[42px] px-2.5 rounded-md border border-outline-variant bg-surface-container-low text-on-surface-variant hover:text-error hover:border-error disabled:opacity-40 flex items-center justify-center shrink-0"
                        >
                          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                            delete
                          </span>
                        </button>
                      </div>
                    ))}
                    <div>
                      <button
                        type="button"
                        onClick={addProfileService}
                        className="riso-btn inline-flex items-center gap-1.5 rounded border-2 border-outline-variant bg-secondary-container px-3 py-1.5 text-on-secondary-container text-label-md hover:bg-surface-variant whitespace-nowrap"
                      >
                        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                          add
                        </span>
                        <span>Add Service</span>
                      </button>
                    </div>
                  </div>

                  <label className="sm:col-span-2 flex flex-col gap-1.5">
                    <span className="text-label-md text-on-surface">Additional information</span>
                    <textarea
                      rows={3}
                      value={profileDraft.additionalInfo}
                      onChange={(e) =>
                        setProfileDraft((p) => ({ ...p, additionalInfo: e.target.value }))
                      }
                      placeholder="Parking, Wi-Fi, booking rules, delivery, payment options, or special notes..."
                      className="rounded-md border border-outline-variant bg-surface px-3.5 py-2 text-body-md text-on-surface"
                    />
                  </label>
                  <label className="sm:col-span-2 flex flex-col gap-1.5">
                    <span className="text-label-md text-on-surface">Telegram /start welcome message</span>
                    <textarea
                      rows={2}
                      value={profileDraft.welcomeMessage}
                      onChange={(e) =>
                        setProfileDraft((p) => ({ ...p, welcomeMessage: e.target.value }))
                      }
                      className="rounded-md border border-outline-variant bg-surface px-3.5 py-2 text-body-md text-on-surface"
                    />
                  </label>
                </div>
                <div className="flex justify-end pt-2 border-t border-outline-variant/40">
                  <button
                    type="submit"
                    className="riso-btn rounded border-2 border-outline-variant bg-primary px-5 py-2 text-on-primary text-label-md shadow-[2px_2px_0px_#0078BF]"
                  >
                    Save Profile Changes
                  </button>
                </div>
              </form>
            )}

            {/* Edit Telegram Bot Profile Tab */}
            {tab === 'bot' && (
              <BotProfileEditor
                botHandle={cleanHandle}
                businessName={business.name}
                onToast={showToast}
              />
            )}
          </section>

          {/* Right 4 Cols: Live Bot Status & Webhook Health */}
          <aside className="lg:col-span-4 flex flex-col gap-4">
            <article className="riso-card rounded-lg border-2 border-outline-variant bg-surface-container-lowest p-5 shadow-[4px_4px_0px_#0078BF] flex flex-col gap-4">
              <header className="flex items-start justify-between gap-3">
                <div className="flex flex-col gap-0.5 min-w-0">
                  <h2 className="font-headline text-headline-sm text-on-surface">Telegram Bot</h2>
                  <span className="font-mono text-mono-md text-primary truncate">
                    @{cleanHandle}
                  </span>
                </div>
                <span
                  role="status"
                  className={`inline-flex items-center shrink-0 gap-1.5 rounded-full px-3 py-1 ${
                    business.connected
                      ? 'bg-success-container text-on-success-container'
                      : 'bg-warning-container text-on-warning-container'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      business.connected ? 'bg-success' : 'bg-warning'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="text-label-sm">
                    {business.connected ? 'Live' : 'Not Connected'}
                  </span>
                </span>
              </header>

              <div className="rounded-md bg-surface-container-low border border-outline-variant p-3.5 flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2 text-body-sm">
                  <span className="text-on-surface-variant">Connection</span>
                  <span
                    className={`rounded px-2 py-0.5 font-semibold text-right ${
                      business.connected
                        ? 'bg-success-container text-on-success-container'
                        : 'bg-warning-container text-on-warning-container'
                    }`}
                  >
                    {business.webhookStatus}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 text-body-sm">
                  <span className="text-on-surface-variant">Database</span>
                  <span className="text-on-surface font-mono text-[12px]">
                    {storageMode === 'supabase' ? 'Supabase Postgres' : 'Connection unverified'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 text-body-sm">
                  <span className="text-on-surface-variant">Endpoint</span>
                  <span className="text-on-surface font-mono truncate">
                    {business.webhookEndpoint}
                  </span>
                </div>
              </div>

              <footer className="flex flex-col gap-2 pt-2 border-t border-outline-variant">
                {!business.connected && verification?.handle === cleanHandle.toLowerCase() && (
                  <a className="text-secondary underline font-semibold" href={verification.url} target="_blank" rel="noreferrer">Verify ownership in Telegram · tap Start</a>
                )}
                <a
                  href={botUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="riso-btn w-full inline-flex items-center justify-center gap-2 rounded-md border-2 border-outline-variant bg-primary px-4 py-2 text-on-primary text-label-md hover:bg-primary-container"
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    open_in_new
                  </span>
                  <span className="truncate">Open t.me/{cleanHandle}</span>
                </a>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleSyncName}
                    className="riso-btn inline-flex items-center justify-center gap-1.5 rounded-md border border-outline-variant bg-surface-container-lowest px-3 py-2 text-on-surface text-label-sm hover:bg-surface-container-low whitespace-nowrap"
                  >
                    <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                      sync
                    </span>
                    <span>Sync Name</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleVerifyWebhook}
                    className="riso-btn inline-flex items-center justify-center gap-1.5 rounded-md border border-outline-variant bg-surface-container-lowest px-3 py-2 text-on-surface text-label-sm hover:bg-surface-container-low whitespace-nowrap"
                  >
                    <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                      health_and_safety
                    </span>
                    <span>Verify Webhook</span>
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setQrOpen(true)}
                  className="riso-btn w-full inline-flex items-center justify-center gap-1.5 rounded-md border border-outline-variant bg-surface-variant px-3 py-2 text-on-surface text-label-sm hover:bg-warning-container/80"
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    qr_code_2
                  </span>
                  <span>Show Printable QR Code</span>
                </button>
              </footer>
            </article>
          </aside>
        </div>
      </main>

      {/* Add/Edit FAQ Modal */}
      {faqModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-on-surface/40 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setFaqModalOpen(false)}
        >
          <form
            onSubmit={handleSaveFaq}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-xl border-2 border-outline-variant bg-surface-container-lowest p-6 shadow-[6px_6px_0px_#0078BF] flex flex-col gap-4 riso-reveal"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-headline text-headline-sm text-on-surface">
                {editingFaq ? 'Edit FAQ' : 'Add New FAQ'}
              </h2>
              <button
                type="button"
                onClick={() => setFaqModalOpen(false)}
                aria-label="Close modal"
                className="p-1 rounded hover:bg-surface-container-low text-on-surface-variant"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>
            <label className="flex flex-col gap-1.5">
              <span className="text-label-md text-on-surface">Question</span>
              <input
                type="text"
                required
                value={draftQuestion}
                onChange={(e) => setDraftQuestion(e.target.value)}
                placeholder="e.g. Do you offer gift cards?"
                className="rounded border-2 border-outline-variant bg-surface px-3.5 py-2 text-body-md text-on-surface"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-label-md text-on-surface">Answer</span>
              <textarea
                rows={3}
                required
                value={draftAnswer}
                onChange={(e) => setDraftAnswer(e.target.value)}
                placeholder="Write a clear, friendly 1–2 sentence reply..."
                className="rounded border-2 border-outline-variant bg-surface px-3.5 py-2 text-body-md text-on-surface"
              />
            </label>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setFaqModalOpen(false)}
                className="rounded border border-outline-variant bg-surface-container-lowest px-4 py-2 text-label-md text-on-surface hover:bg-surface-container-low"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="riso-btn rounded border-2 border-outline-variant bg-primary px-5 py-2 text-on-primary text-label-md shadow-[2px_2px_0px_#0078BF]"
              >
                {editingFaq ? 'Save Changes' : 'Add FAQ'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Printable QR Modal */}
      {qrOpen && (
        <div
          className="fixed inset-0 z-50 bg-on-surface/40 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setQrOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl border-2 border-outline-variant bg-surface-container-lowest p-6 shadow-[6px_6px_0px_#E63E85] flex flex-col items-center gap-4 riso-reveal"
          >
            <div className="w-full flex items-center justify-between">
              <h2 className="font-headline text-headline-sm text-on-surface truncate">
                {business.name}
              </h2>
              <button
                type="button"
                onClick={() => setQrOpen(false)}
                aria-label="Close QR code"
                className="p-1 rounded hover:bg-surface-container-low text-on-surface-variant"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>
            <QRCodeCard url={botUrl} botHandle={cleanHandle} size={200} showDownload />
            <p className="text-body-sm text-on-surface-variant text-center">
              Print this QR code for table tents, receipts, or your storefront window.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
