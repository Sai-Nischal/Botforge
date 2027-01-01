import { apiFetch } from '../lib/supabase';
import { useCallback, useEffect, useState } from 'react';
import {
  AppRoute,
  BUSINESS_CATEGORIES,
  BusinessProfile,
  FAQItem,
  ServiceEntry,
  UserSession,
  WizardStep,
  formatHoursRange,
  formatPriceRange,
  formatServicesList,
  isValidBotHandle,
  makeBotHandle,
} from '../types';
import { PublicHeader } from '../components/PublicHeader';
import { PublicFooter } from '../components/PublicFooter';
import { QRCodeCard } from '../components/QRCodeCard';
import { FetchedPlaceDetails, MiniPlaceMap } from '../components/MiniPlaceMap';

interface OnboardingWizardPageProps {
  session: UserSession | null;
  onNavigate: (route: AppRoute, sectionId?: string) => void;
  onSaveBusiness: (biz: BusinessProfile) => void;
}

const DEFAULT_DRAFT_FAQS: FAQItem[] = [
  { id: 'draft-1', question: '', answer: '', hits: 0 },
  { id: 'draft-2', question: '', answer: '', hits: 0 },
];

const STEPS: Array<{ n: WizardStep; label: string }> = [
  { n: 1, label: '1. Business Data' },
  { n: 2, label: '2. Review FAQs' },
  { n: 3, label: '3. Telegram Setup' },
  { n: 4, label: '4. URL & QR' },
];

export function OnboardingWizardPage({
  session,
  onNavigate,
  onSaveBusiness,
}: OnboardingWizardPageProps) {
  const [step, setStep] = useState<WizardStep>(1);

  // Step 1 form state (starts blank with placeholders only)
  const [name, setName] = useState('');
  const [category, setCategory] = useState<string>('');
  const [openingTime, setOpeningTime] = useState('');
  const [closingTime, setClosingTime] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [website, setWebsite] = useState('');
  const [serviceItems, setServiceItems] = useState<ServiceEntry[]>([
    { id: 'svc-init-0', service: '', pricing: '' },
  ]);
  const [additionalInfo, setAdditionalInfo] = useState('');
  const [generatingFaqs, setGeneratingFaqs] = useState(false);
  const [stepError, setStepError] = useState<string | null>(null);

  // Step 2 FAQ & welcome state
  const [welcomeMessage, setWelcomeMessage] = useState('');
  const [faqs, setFaqs] = useState<FAQItem[]>(DEFAULT_DRAFT_FAQS);

  // Step 3 Telegram setup state
  const [botHandle, setBotHandle] = useState('');
  const [handshakeStage, setHandshakeStage] = useState<1 | 2 | 3>(1);
  const [manager, setManager] = useState('');
  const [telegramSetupError, setTelegramSetupError] = useState<string | null>(null);
  const [retryingSetup, setRetryingSetup] = useState(false);
  const [claimUrl, setClaimUrl] = useState('');
  const [verifyingBot, setVerifyingBot] = useState(false);
  const [telegramStatus, setTelegramStatus] = useState<{
    configured: boolean;
    connected: boolean;
    managerUsername?: string;
    mode?: 'unconfigured' | 'webhook';
    reason?: string;
  } | null>(null);

  // Step 4 copy state
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [savedBizId] = useState(() => `biz-${Date.now().toString(36)}`);
  const [webhookSlug] = useState(() => `bc_${Math.random().toString(36).slice(2, 6)}`);

  const handlePlaceFetched = useCallback((details: FetchedPlaceDetails) => {
    if (details.name) {
      setName(details.name);
      setBotHandle(makeBotHandle(details.name));
      setWelcomeMessage(
        `Welcome to ${details.name}! Ask me about hours, services, pricing, or tap a quick button below.`
      );
    }
    if (details.category && BUSINESS_CATEGORIES.includes(details.category as (typeof BUSINESS_CATEGORIES)[number])) {
      setCategory(details.category);
    }
    if (details.openingTime) setOpeningTime(details.openingTime);
    if (details.closingTime) setClosingTime(details.closingTime);
    if (details.phone) setPhone(details.phone);
    if (details.address) setAddress(details.address);
    if (details.website) setWebsite(details.website);
    if (details.summary) {
      setAdditionalInfo((prev) => (prev.trim() ? prev : details.summary));
    }
    setStepError(null);
  }, []);

  const addServiceRow = () => {
    setServiceItems((prev) => [
      ...prev,
      { id: `svc-${Date.now()}-${prev.length}`, service: '', pricing: '' },
    ]);
  };

  const updateServiceRow = (id: string, field: 'service' | 'pricing', value: string) => {
    setServiceItems((prev) =>
      prev.map((row) => (row.id === id ? { ...row, [field]: value } : row))
    );
  };

  const removeServiceRow = (id: string) => {
    setServiceItems((prev) =>
      prev.length <= 1 ? [{ id: `svc-${Date.now()}`, service: '', pricing: '' }] : prev.filter((r) => r.id !== id)
    );
  };

  const handleGenerateFaqs = async (advanceToStep2: boolean) => {
    if (!name.trim()) {
      setStepError('Please enter your business name before generating FAQs.');
      return;
    }
    setGeneratingFaqs(true);
    setStepError(null);
    const formattedHours = formatHoursRange(openingTime, closingTime);
    const formattedServices = formatServicesList(serviceItems);
    const priceRange = formatPriceRange(serviceItems);
    try {
      const res = await apiFetch('/api/generate-faqs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          category,
          hours: formattedHours,
          phone,
          address,
          services: formattedServices,
          priceRange,
          website: website.trim() || undefined,
          additionalInfo: additionalInfo.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to generate FAQs.');
      }
      if (data.welcomeMessage) {
        setWelcomeMessage(data.welcomeMessage);
      }
      if (Array.isArray(data.faqs) && data.faqs.length > 0) {
        setFaqs(
          data.faqs.map((item: { question: string; answer: string }, idx: number) => ({
            id: `faq-${Date.now()}-${idx}`,
            question: item.question,
            answer: item.answer,
            hits: 0,
          }))
        );
      }
      setBotHandle((prev) => (prev ? prev : makeBotHandle(name)));
      if (advanceToStep2) {
        setStep(2);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } catch (err) {
      setStepError(
        err instanceof Error
          ? err.message
          : 'FAQ generation failed. You can retry or continue to edit FAQs manually.'
      );
    } finally {
      setGeneratingFaqs(false);
    }
  };

  const addFaqCard = () => {
    setFaqs((prev) => [
      ...prev,
      {
        id: `faq-${Date.now()}`,
        question: '',
        answer: '',
        hits: 0,
      },
    ]);
  };

  const updateFaq = (id: string, field: 'question' | 'answer', value: string) => {
    setFaqs((prev) =>
      prev.map((item) => (item.id === id ? { ...item, [field]: value } : item))
    );
  };

  const removeFaq = (id: string) => {
    setFaqs((prev) => prev.filter((item) => item.id !== id));
  };

  const moveFaq = (index: number, direction: -1 | 1) => {
    setFaqs((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const temp = next[index];
      next[index] = next[target];
      next[target] = temp;
      return next;
    });
  };

  const cleanHandle = botHandle.trim().replace(/^@/, '');
  const handleValidation = isValidBotHandle(cleanHandle);
  const managerBotUsername = (
    manager || telegramStatus?.managerUsername ||
    (import.meta.env.VITE_TELEGRAM_MANAGER_BOT_USERNAME as string | undefined) ||
    ''
  )
    .trim()
    .replace(/^@/, '');
  const deepLink = `https://t.me/newbot/${managerBotUsername}/${cleanHandle || 'my_business_bot'}?name=${encodeURIComponent(name || 'My Business')}`;
  const liveUrl = `https://t.me/${cleanHandle || 'my_business_bot'}`;

  const buildSyncPayload = useCallback(() => {
    const cleanedFaqs = faqs
      .filter((f) => f.question.trim() && f.answer.trim())
      .map((f, idx) => ({
        id: f.id || `faq-${idx}`,
        question: f.question.trim(),
        answer: f.answer.trim(),
      }));
    const cleanedServices = serviceItems
      .map((s) => ({ ...s, service: s.service.trim(), pricing: s.pricing.trim() }))
      .filter((s) => s.service || s.pricing);
    return {
      botHandle: cleanHandle || makeBotHandle(name),
      name: name.trim() || 'New Business',
      category: category || 'Local Retail & Services',
      hours: formatHoursRange(openingTime, closingTime),
      phone: phone.trim(),
      address: address.trim(),
      serviceItems: cleanedServices,
      services: formatServicesList(cleanedServices),
      website: website.trim() || undefined,
      additionalInfo: additionalInfo.trim(),
      welcomeMessage: welcomeMessage.trim(),
      botActive: true,
      faqs: cleanedFaqs,
    };
  }, [
    additionalInfo,
    address,
    category,
    cleanHandle,
    closingTime,
    faqs,
    name,
    openingTime,
    phone,
    serviceItems,
    website,
    welcomeMessage,
  ]);

  const [faqSyncedCount, setFaqSyncedCount] = useState<number>(0);

  const syncDraftToServer = useCallback(async () => {
    const payload = buildSyncPayload();
    if (!handleValidation.valid || payload.faqs.length === 0) {
      setStepError('Choose a valid username and complete at least one FAQ.');
      return false;
    }
    try {
      const resp = await apiFetch('/api/bots/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ business: payload }),
      });
      if (!resp.ok) {
        const result = await resp.json();
        setStepError(result.error || 'Could not save your bot.');
        setFaqSyncedCount(0);
        return false;
      }
      setStepError(null);
      setFaqSyncedCount(payload.faqs.length);
      return true;
    } catch {
      setStepError('Could not save your bot. Check your connection and try again.');
      setFaqSyncedCount(0);
      return false;
    }
  }, [buildSyncPayload, handleValidation.valid]);

  const runTelegramSetup = useCallback(async () => {
    setRetryingSetup(true);
    setTelegramSetupError(null);
    try {
      const response = await apiFetch('/api/telegram/setup', { method: 'POST' });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        const msg =
          typeof result?.error === 'string' && result.error
            ? result.error
            : 'Could not configure Telegram manager.';
        setTelegramSetupError(msg);
        return;
      }
      if (typeof result?.managerUsername === 'string' && result.managerUsername) {
        setManager(result.managerUsername);
        setTelegramSetupError(null);
      } else {
        setTelegramSetupError('Telegram manager username was not returned by the server.');
      }
    } catch {
      setTelegramSetupError('Could not reach Telegram setup endpoint.');
    } finally {
      setRetryingSetup(false);
    }
  }, []);

  useEffect(() => {
    if (step !== 3 || manager) return;
    void runTelegramSetup();
  }, [step, manager, runTelegramSetup]);

  useEffect(() => {
    setClaimUrl('');
    setTelegramStatus(null);
  }, [cleanHandle]);

  useEffect(() => {
    if (step !== 3 && step !== 4) return;
    let active = true;

    const checkStatus = () => {
      const qs = handleValidation.valid ? `?handle=${encodeURIComponent(cleanHandle)}` : '';
      apiFetch(`/api/telegram/status${qs}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (!active || !data) return;
          setTelegramStatus({
            configured: Boolean(data.configured),
            connected: handleValidation.valid && Boolean(data.connected),
            managerUsername: typeof data.managerUsername === 'string' ? data.managerUsername : undefined,
            mode: data.mode,
          });
          if (handleValidation.valid && data.connected) {
            setHandshakeStage(3);
          }
        })
        .catch(() => {});
    };

    checkStatus();
    const interval = step === 3 ? window.setInterval(checkStatus, 3000) : null;

    return () => {
      active = false;
      if (interval) window.clearInterval(interval);
    };
  }, [step, cleanHandle, handleValidation.valid]);

  const triggerHandshake = async () => {
    if (!handleValidation.valid) {
      setStepError(handleValidation.reason || 'Please enter a valid Telegram bot username.');
      return;
    }
    setStepError(null);
    setVerifyingBot(true);
    setHandshakeStage(2);
    try {
      const resp = await apiFetch('/api/telegram/connect-bot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          handle: cleanHandle,
          business: buildSyncPayload(),
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setStepError(data.error || 'Could not verify your bot.');
        setHandshakeStage(1);
        return;
      }
      setClaimUrl(data.claimUrl || '');
      setTelegramStatus({
        configured: Boolean(data.configured),
        connected: handleValidation.valid && Boolean(data.connected),
        mode: data.mode,
        reason: typeof data.reason === 'string' ? data.reason : undefined,
      });
      if (handleValidation.valid && data.connected) {
        setHandshakeStage(3);
      } else {
        setHandshakeStage(data.configured ? 2 : 1);
      }
    } catch {
      setHandshakeStage(1);
      setStepError('Could not reach the server to verify your Telegram connection.');
    } finally {
      setVerifyingBot(false);
    }
  };

  const copyLiveUrl = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(liveUrl).catch(() => {});
    }
    setCopiedUrl(true);
    window.setTimeout(() => setCopiedUrl(false), 1800);
  };

  const finishAndOpenDashboard = () => {
    const cleanedFaqs = faqs
      .filter((f) => f.question.trim() && f.answer.trim())
      .map((f, idx) => ({
        ...f,
        id: f.id || `faq-${idx}`,
        question: f.question.trim(),
        answer: f.answer.trim(),
      }));

    const cleanedServices = serviceItems
      .map((s) => ({ ...s, service: s.service.trim(), pricing: s.pricing.trim() }))
      .filter((s) => s.service || s.pricing);
    const formattedHours = formatHoursRange(openingTime, closingTime);

    const newBiz: BusinessProfile = {
      id: savedBizId,
      name: name.trim() || 'New Business',
      category: category || 'Local Retail & Services',
      hours: formattedHours,
      openingTime: openingTime.trim(),
      closingTime: closingTime.trim(),
      phone: phone.trim(),
      address: address.trim(),
      services: formatServicesList(cleanedServices),
      serviceItems: cleanedServices,
      additionalInfo: additionalInfo.trim(),
      website: website.trim() || undefined,
      welcomeMessage: welcomeMessage.trim(),
      botHandle: cleanHandle || makeBotHandle(name),
      botActive: true,
      webhookEndpoint: `/api/telegram/bot-webhook/${(cleanHandle || webhookSlug).toLowerCase()}`,
      webhookStatus: telegramStatus?.connected
        ? 'Registered (HTTP 200)'
        : telegramStatus?.configured
          ? 'Awaiting Telegram Confirm'
          : 'Pending Manager Token',
      totalQueries30d: 0,
      fallbackQueries30d: 0,
      faqs: cleanedFaqs.length > 0 ? cleanedFaqs : DEFAULT_DRAFT_FAQS,
      recentQueries: [],
    };
    onSaveBusiness(newBiz);
  };

  return (
    <div className="min-h-[100dvh] flex flex-col">
      <PublicHeader currentRoute="onboarding" session={session} onNavigate={onNavigate} />

      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-10 flex flex-col gap-8">
        {/* 4-Step Flow Indicator (Read-only Progress) */}
        <ol aria-label="Setup progress" className="flex items-center gap-2 flex-wrap list-none p-0 m-0">
          {STEPS.map((s, idx) => {
            const isActive = step === s.n;
            const isDone = step > s.n;
            return (
              <li key={s.n} className="flex items-center gap-2">
                <span
                  aria-current={isActive ? 'step' : undefined}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-label-sm whitespace-nowrap shrink-0 select-none ${
                    isActive
                      ? 'border-2 border-outline-variant bg-surface-variant text-on-surface shadow-[2px_2px_0px_#0078BF]'
                      : isDone
                        ? 'border border-outline-variant bg-success-container text-on-success-container'
                        : 'border border-outline-variant bg-surface text-on-surface-variant'
                  }`}
                >
                  {s.label}
                </span>
                {idx < STEPS.length - 1 && (
                  <span className="text-on-surface-variant text-label-sm" aria-hidden="true">
                    →
                  </span>
                )}
              </li>
            );
          })}
        </ol>

        {stepError && (
          <div
            role="alert"
            className="rounded-lg border-2 border-error bg-error-container px-4 py-3 text-body-sm text-on-error-container flex items-center justify-between gap-4"
          >
            <span>{stepError}</span>
            <button
              type="button"
              onClick={() => setStepError(null)}
              aria-label="Dismiss error"
              className="text-on-error-container hover:opacity-70"
            >
              <span className="material-symbols-outlined text-[18px]">close</span>
            </button>
          </div>
        )}

        {/* STEP 1: Business Data & FAQ Generator */}
        {step === 1 && (
          <div className="flex flex-col gap-7 riso-reveal">
            <div className="flex flex-col gap-2 max-w-2xl">
              <span className="font-mono text-label-md uppercase tracking-wider text-secondary">
                Step 1 of 4 · Collect Business Data
              </span>
              <h1 className="font-headline text-headline-lg text-on-surface">
                Tell us about your business
              </h1>
              <p className="text-body-md text-on-surface-variant">
                Enter your hours, services, and contact info—or fetch them from Google Maps—so BotCraft can generate tailored customer FAQs.
              </p>
            </div>

            {/* Live Mini Google Map with Places API (New) Autocomplete */}
            <MiniPlaceMap onPlaceFetched={handlePlaceFetched} />

            {/* Business Details Form */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleGenerateFaqs(true);
              }}
              className="rounded-xl border-2 border-outline-variant bg-surface-container-lowest p-6 md:p-8 shadow-[4px_4px_0px_#1C1C5E] flex flex-col gap-6"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <label className="flex flex-col gap-1.5">
                  <span className="text-label-md text-on-surface">Business Name</span>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Apex Dental Studio"
                    className="w-full rounded border-2 border-outline-variant bg-surface px-3.5 py-2.5 text-body-md text-on-surface placeholder:text-on-surface-variant/50"
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="text-label-md text-on-surface">Category / Industry</span>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full rounded border-2 border-outline-variant bg-surface px-3.5 py-2.5 text-body-md text-on-surface"
                  >
                    <option value="">e.g. Select a category…</option>
                    {BUSINESS_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="flex items-center justify-between gap-2 text-label-md text-on-surface">
                    <span>Opening Time</span>
                    <span className="text-body-sm font-normal text-on-surface-variant/60">
                      e.g. 09:00 AM
                    </span>
                  </span>
                  <input
                    type="time"
                    value={openingTime}
                    onChange={(e) => setOpeningTime(e.target.value)}
                    className="w-full rounded border-2 border-outline-variant bg-surface px-3.5 py-2.5 text-body-md text-on-surface"
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="flex items-center justify-between gap-2 text-label-md text-on-surface">
                    <span>Closing Time</span>
                    <span className="text-body-sm font-normal text-on-surface-variant/60">
                      e.g. 08:00 PM
                    </span>
                  </span>
                  <input
                    type="time"
                    value={closingTime}
                    onChange={(e) => setClosingTime(e.target.value)}
                    className="w-full rounded border-2 border-outline-variant bg-surface px-3.5 py-2.5 text-body-md text-on-surface"
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="text-label-md text-on-surface">Phone</span>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="e.g. +91 80 4123 9980"
                    className="w-full rounded border-2 border-outline-variant bg-surface px-3.5 py-2.5 text-body-md text-on-surface placeholder:text-on-surface-variant/50"
                  />
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="text-label-md text-on-surface">Address</span>
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="e.g. 12th Main Rd, Indiranagar, Bengaluru"
                    className="w-full rounded border-2 border-outline-variant bg-surface px-3.5 py-2.5 text-body-md text-on-surface placeholder:text-on-surface-variant/50"
                  />
                </label>
              </div>

              {/* Dynamic Services & Pricing Rows */}
              <div className="flex flex-col gap-3">
                <span className="text-label-md text-on-surface">Services &amp; Pricing</span>
                <div className="flex flex-col gap-3">
                  {serviceItems.map((row, idx) => (
                    <div
                      key={row.id}
                      className="grid grid-cols-1 sm:grid-cols-[1fr_200px_auto] gap-2.5 items-end"
                    >
                      <label className="flex flex-col gap-1">
                        <span className="text-body-sm text-on-surface-variant">
                          Service {serviceItems.length > 1 ? idx + 1 : ''}
                        </span>
                        <input
                          type="text"
                          value={row.service}
                          onChange={(e) => updateServiceRow(row.id, 'service', e.target.value)}
                          placeholder="e.g. General consultation"
                          className="w-full rounded border-2 border-outline-variant bg-surface px-3.5 py-2.5 text-body-md text-on-surface placeholder:text-on-surface-variant/50"
                        />
                      </label>
                      <label className="flex flex-col gap-1">
                        <span className="text-body-sm text-on-surface-variant">Pricing</span>
                        <input
                          type="text"
                          value={row.pricing}
                          onChange={(e) => updateServiceRow(row.id, 'pricing', e.target.value)}
                          placeholder="e.g. ₹500 or Free"
                          className="w-full rounded border-2 border-outline-variant bg-surface px-3.5 py-2.5 text-body-md text-on-surface placeholder:text-on-surface-variant/50"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => removeServiceRow(row.id)}
                        disabled={serviceItems.length <= 1}
                        aria-label={`Remove service ${idx + 1}`}
                        className="h-[46px] px-3 rounded border-2 border-outline-variant bg-surface-container-low text-on-surface-variant hover:text-error hover:border-error disabled:opacity-40 flex items-center justify-center shrink-0"
                      >
                        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                          delete
                        </span>
                      </button>
                    </div>
                  ))}
                </div>
                <div>
                  <button
                    type="button"
                    onClick={addServiceRow}
                    className="riso-btn inline-flex items-center gap-1.5 rounded border-2 border-outline-variant bg-secondary-container px-3.5 py-2 text-on-secondary-container font-body text-label-md hover:bg-surface-variant whitespace-nowrap"
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      add
                    </span>
                    <span>Add Service</span>
                  </button>
                </div>
              </div>

              <label className="flex flex-col gap-1.5">
                <span className="text-label-md text-on-surface">Additional Information</span>
                <textarea
                  rows={3}
                  value={additionalInfo}
                  onChange={(e) => setAdditionalInfo(e.target.value)}
                  placeholder="e.g. Free parking available, walk-ins welcome, UPI & cards accepted..."
                  className="w-full rounded border-2 border-outline-variant bg-surface px-3.5 py-2.5 text-body-md text-on-surface placeholder:text-on-surface-variant/50"
                />
              </label>

              <div className="pt-4 border-t-2 border-outline-variant flex flex-wrap items-center justify-between gap-4">
                <p className="text-body-sm text-on-surface-variant">
                  Next: Review &amp; customize your 12 generated FAQs and welcome message.
                </p>
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setBotHandle(makeBotHandle(name));
                      setStep(2);
                    }}
                    className="riso-btn inline-flex items-center justify-center rounded border-2 border-outline-variant bg-surface-container-lowest px-4 py-3 text-on-surface font-body text-label-md hover:bg-secondary-container whitespace-nowrap"
                  >
                    Skip AI &amp; Edit Draft
                  </button>
                  <button
                    type="submit"
                    disabled={generatingFaqs}
                    className="riso-btn inline-flex items-center justify-center gap-2 rounded border-2 border-outline-variant bg-primary px-6 py-3 text-on-primary font-body text-label-lg shadow-[3px_3px_0px_#0078BF] hover:bg-primary-container hover:text-on-primary-container disabled:opacity-60 whitespace-nowrap"
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      {generatingFaqs ? 'progress_activity' : 'auto_awesome'}
                    </span>
                    <span>
                      {generatingFaqs ? 'Generating 12 FAQs…' : 'Continue & Generate FAQs'}
                    </span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        )}

        {/* STEP 2: Review FAQs & Welcome Message */}
        {step === 2 && (
          <div className="flex flex-col gap-7 riso-reveal">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="flex flex-col gap-2 max-w-2xl">
                <span className="font-mono text-label-md uppercase tracking-wider text-secondary">
                  Step 2 of 4 · Customize Replies
                </span>
                <h1 className="font-headline text-headline-lg text-on-surface">
                  Review FAQs &amp; custom welcome message
                </h1>
                <p className="text-body-md text-on-surface-variant">
                  Edit any generated question or answer inline, and personalize the greeting customers see when they tap Start.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => handleGenerateFaqs(false)}
                  disabled={generatingFaqs}
                  className="riso-btn inline-flex items-center gap-2 rounded border-2 border-outline-variant bg-surface-container-lowest px-4 py-2.5 text-on-surface font-body text-label-md shadow-[2px_2px_0px_#E63E85] hover:bg-surface-variant disabled:opacity-60 whitespace-nowrap"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    refresh
                  </span>
                  <span>{generatingFaqs ? 'Regenerating…' : 'Replace with AI'}</span>
                </button>
                <button
                  type="button"
                  onClick={addFaqCard}
                  className="riso-btn inline-flex items-center gap-2 rounded border-2 border-outline-variant bg-surface-container-lowest px-4 py-2.5 text-on-surface font-body text-label-md shadow-[2px_2px_0px_#0078BF] hover:bg-secondary-container whitespace-nowrap"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    add
                  </span>
                  <span>Add FAQ</span>
                </button>
              </div>
            </div>

            {/* Custom Welcome Message Card */}
            <section className="rounded-xl border-2 border-outline-variant bg-surface-container-lowest p-6 shadow-[4px_4px_0px_#E63E85] grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-7 flex flex-col gap-2">
                <label htmlFor="welcome-msg" className="font-headline text-headline-sm text-on-surface">
                  Custom Welcome Message
                </label>
                <p className="text-body-sm text-on-surface-variant">
                  Sent automatically when a customer starts a chat with your Telegram bot.
                </p>
                <textarea
                  id="welcome-msg"
                  rows={3}
                  value={welcomeMessage}
                  onChange={(e) => setWelcomeMessage(e.target.value)}
                  placeholder="e.g. Welcome! Ask me about hours, services, pricing, or tap a quick button below."
                  className="w-full rounded border-2 border-outline-variant bg-surface px-3.5 py-2.5 text-body-md text-on-surface placeholder:text-on-surface-variant/50"
                />
              </div>

              <div className="lg:col-span-5 rounded-lg border-2 border-outline-variant bg-surface-container-low p-4 flex flex-col gap-2">
                <span className="font-mono text-label-sm uppercase tracking-wider text-on-surface">
                  Telegram /start Preview
                </span>
                <div className="rounded-lg border border-outline-variant bg-surface-container-lowest p-3 text-body-sm text-on-surface flex flex-col gap-2">
                  <span>{welcomeMessage || 'Your welcome message will appear here.'}</span>
                  <div className="grid grid-cols-2 gap-1">
                    {faqs.slice(0, 4).map((f) => (
                      <span
                        key={f.id}
                        className="rounded-sm bg-surface-variant px-2 py-1 text-[11px] font-semibold text-on-surface truncate"
                      >
                        {f.question || 'Quick question'}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </section>

            {/* Editable FAQ Cards */}
            <section aria-label="Generated FAQs" className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {faqs.map((faq, idx) => {
                const isQuick = idx < 6;
                return (
                  <article
                    key={faq.id}
                    className="rounded-xl border-2 border-outline-variant bg-surface-container-lowest p-5 shadow-[3px_3px_0px_#1C1C5E] flex flex-col gap-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`rounded-full border border-outline-variant px-2.5 py-0.5 text-label-sm ${
                          isQuick
                            ? idx < 2
                              ? 'bg-surface-variant text-on-surface'
                              : 'bg-secondary-container text-on-secondary-container'
                            : 'bg-surface-container-high text-on-surface-variant'
                        }`}
                      >
                        {isQuick ? `Quick Button #${idx + 1}` : `FAQ #${idx + 1}`}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => moveFaq(idx, -1)}
                          disabled={idx === 0}
                          aria-label={`Move FAQ ${idx + 1} up`}
                          className="p-1 rounded text-on-surface-variant hover:text-on-surface disabled:opacity-30"
                        >
                          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                            arrow_upward
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => moveFaq(idx, 1)}
                          disabled={idx === faqs.length - 1}
                          aria-label={`Move FAQ ${idx + 1} down`}
                          className="p-1 rounded text-on-surface-variant hover:text-on-surface disabled:opacity-30"
                        >
                          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                            arrow_downward
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => removeFaq(faq.id)}
                          aria-label={`Remove FAQ ${idx + 1}`}
                          className="p-1 rounded text-on-surface-variant hover:text-primary"
                        >
                          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                            delete
                          </span>
                        </button>
                      </div>
                    </div>
                    <input
                      type="text"
                      value={faq.question}
                      onChange={(e) => updateFaq(faq.id, 'question', e.target.value)}
                      placeholder="e.g. What are your opening hours?"
                      className="w-full rounded border-2 border-outline-variant bg-surface px-3 py-2 text-title-md text-on-surface placeholder:text-on-surface-variant/50"
                    />
                    <textarea
                      rows={2}
                      value={faq.answer}
                      onChange={(e) => updateFaq(faq.id, 'answer', e.target.value)}
                      placeholder="e.g. We are open Monday to Saturday from 9:00 AM to 8:00 PM."
                      className="w-full rounded border-2 border-outline-variant bg-surface px-3 py-2 text-body-sm text-on-surface-variant placeholder:text-on-surface-variant/50"
                    />
                  </article>
                );
              })}
            </section>

            {/* Bottom Navigation */}
            <div className="pt-4 border-t-2 border-outline-variant flex flex-wrap items-center justify-between gap-4">
              <button
                type="button"
                onClick={() => {
                  setStep(1);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="riso-btn inline-flex items-center gap-2 rounded border-2 border-outline-variant bg-surface-container-lowest px-5 py-3 text-on-surface font-body text-label-lg hover:bg-secondary-container"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  arrow_back
                </span>
                <span>Back</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setStep(3);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="riso-btn inline-flex items-center gap-2 rounded border-2 border-outline-variant bg-primary px-7 py-3 text-on-primary font-body text-label-lg shadow-[3px_3px_0px_#0078BF] hover:bg-primary-container hover:text-on-primary-container"
              >
                <span>Continue to Telegram Setup</span>
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  arrow_forward
                </span>
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: Telegram Setup */}
        {step === 3 && (
          <div className="flex flex-col gap-7 riso-reveal">
            <div className="flex flex-col gap-2 max-w-2xl">
              <span className="font-mono text-label-md uppercase tracking-wider text-secondary">
                Step 3 of 4 · Connect Telegram
              </span>
              <h1 className="font-headline text-headline-lg text-on-surface">
                Create your bot in one tap
              </h1>
              <p className="text-body-md text-on-surface-variant">
                Create your bot in Telegram and verify the connection with the same Telegram account.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* 3-Step Automatic Telegram Flow */}
              <section className="lg:col-span-7 flex flex-col gap-4">
                <div className="rounded-xl border-2 border-outline-variant bg-surface-container-lowest p-5 shadow-[3px_3px_0px_#0078BF] flex flex-col gap-3">
                  <label className="flex flex-col gap-1.5">
                    <span className="text-label-md text-on-surface">Choose your Telegram bot username</span>
                    <div className="flex items-center rounded-md border-2 border-outline-variant bg-surface overflow-hidden focus-within:border-primary">
                      <span className="px-3.5 py-2.5 bg-surface-container-low border-r-2 border-outline-variant font-mono text-mono-md text-on-surface-variant">
                        @
                      </span>
                      <input
                        type="text"
                        value={botHandle}
                        onChange={(e) => {
                          setBotHandle(e.target.value.replace(/^@/, ''));
                          setTelegramStatus(null);
                          setHandshakeStage(1);
                          setFaqSyncedCount(0);
                        }}
                        placeholder="e.g. my_business_bot"
                        className="no-riso-hover flex-1 border-0 bg-transparent px-3.5 py-2.5 font-mono text-mono-md text-on-surface placeholder:text-on-surface-variant/50 focus:ring-0 focus:outline-none"
                      />
                    </div>
                    <span
                      className={`text-body-sm ${
                        handleValidation.valid ? 'text-on-surface-variant' : 'text-error'
                      }`}
                    >
                      {handleValidation.valid
                        ? '5–32 characters, letters/numbers/underscores, ends in "bot".'
                        : handleValidation.reason}
                    </span>
                  </label>
                </div>

                <div className="rounded-xl border-2 border-outline-variant bg-surface-container-lowest p-5 shadow-[3px_3px_0px_#0078BF] flex items-start gap-4">
                  <span className="w-8 h-8 shrink-0 rounded-full border-2 border-outline-variant bg-surface-variant flex items-center justify-center font-headline text-label-lg text-on-surface">
                    1
                  </span>
                  <div className="flex flex-col gap-2 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="font-headline text-headline-sm text-on-surface">
                        Open your pre-filled Telegram link
                      </h2>
                      <span className="font-mono text-label-sm text-secondary">
                        BotCraft → You → Telegram
                      </span>
                    </div>
                    <p className="text-body-sm text-on-surface-variant">
                      We generated a special link that opens Telegram with your bot name (
                      <span className="font-medium text-on-surface">{name}</span>) already filled in.
                    </p>
                    <code className="rounded bg-surface-container-low border border-outline-variant px-3 py-1.5 font-mono text-[12px] text-primary break-all">
                      {managerBotUsername ? deepLink : 'Waiting for Telegram manager setup…'}
                    </code>
                    {!managerBotUsername && telegramSetupError && (
                      <div className="rounded-lg border border-error bg-error-container px-3 py-2 text-body-sm text-on-error-container flex flex-wrap items-center justify-between gap-2">
                        <span>{telegramSetupError}</span>
                        <button
                          type="button"
                          disabled={retryingSetup}
                          onClick={() => void runTelegramSetup()}
                          className="rounded border border-outline-variant bg-surface-container-lowest px-2.5 py-1 text-label-sm text-on-surface hover:bg-secondary-container disabled:opacity-60"
                        >
                          {retryingSetup ? 'Retrying…' : 'Retry setup'}
                        </button>
                      </div>
                    )}
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <a
                        href={managerBotUsername && handleValidation.valid ? deepLink : undefined}
                        aria-disabled={!managerBotUsername || !handleValidation.valid}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(event) => {
                          if (!handleValidation.valid) {
                            event.preventDefault();
                            setStepError(handleValidation.reason || 'Choose a valid username.');
                          } else if (!managerBotUsername) {
                            event.preventDefault();
                            setStepError(
                              telegramSetupError ||
                                'Telegram manager bot is not configured yet. Configure TELEGRAM_MANAGER_BOT_TOKEN and APP_URL or set VITE_TELEGRAM_MANAGER_BOT_USERNAME.'
                            );
                          } else {
                            setStepError(null);
                            setHandshakeStage((prev) => (prev === 3 ? 3 : 2));
                            void syncDraftToServer();
                          }
                        }}
                        className={`riso-btn inline-flex items-center gap-2 rounded border-2 border-outline-variant bg-secondary px-4 py-2 text-on-secondary font-body text-label-md shadow-[2px_2px_0px_#1C1C5E] ${
                          !managerBotUsername || !handleValidation.valid ? 'opacity-60 cursor-not-allowed' : ''
                        }`}
                      >
                        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                          open_in_new
                        </span>
                        <span>Open Telegram with Pre-Filled Name</span>
                      </a>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border-2 border-outline-variant bg-surface-container-lowest p-5 shadow-[3px_3px_0px_#1C1C5E] flex items-start gap-4">
                  <span className="w-8 h-8 shrink-0 rounded-full border-2 border-outline-variant bg-secondary-container flex items-center justify-center font-headline text-label-lg text-on-secondary-container">
                    2
                  </span>
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="font-headline text-headline-sm text-on-surface">
                        Tap Confirm in Telegram
                      </h2>
                      <span className="font-mono text-label-sm text-secondary">
                        Telegram → BotCraft
                      </span>
                    </div>
                    <p className="text-body-sm text-on-surface-variant">
                      The moment you tap <span className="font-medium text-on-surface">Confirm</span> inside Telegram, Telegram immediately pings BotCraft to let us know your new bot was just created.
                    </p>
                  </div>
                </div>

                <div className="rounded-xl border-2 border-outline-variant bg-surface-container-lowest p-5 shadow-[3px_3px_0px_#E63E85] flex items-start gap-4">
                  <span className="w-8 h-8 shrink-0 rounded-full border-2 border-outline-variant bg-primary-container flex items-center justify-center font-headline text-label-lg text-on-primary">
                    3
                  </span>
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="font-headline text-headline-sm text-on-surface">
                        Automatic key &amp; webhook handshake
                      </h2>
                      <span className="font-mono text-label-sm text-secondary">
                        BotCraft → Telegram
                      </span>
                    </div>
                    <p className="text-body-sm text-on-surface-variant">
                      Select Verify Telegram Confirmation, then open the private verification link and tap Start in Telegram. This links your bot to your signed-in account.
                    </p>
                  </div>
                </div>
              </section>

              {/* Automatic Handshake Status Card */}
              <aside className="lg:col-span-5 rounded-xl border-2 border-outline-variant bg-surface-container-lowest p-6 shadow-[4px_4px_0px_#1C1C5E] flex flex-col gap-5">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-headline text-headline-sm text-on-surface">Bot Handshake</h2>
                  <span
                    className={`rounded-full border border-outline-variant px-2.5 py-0.5 font-mono text-label-sm ${
                      telegramStatus?.connected
                        ? 'bg-success-container text-on-success-container'
                        : 'bg-warning-container text-on-warning-container'
                    }`}
                  >
                    {telegramStatus?.connected
                      ? 'Auto-Synced'
                      : telegramStatus && !telegramStatus.configured
                        ? 'Token Needed'
                        : 'Pending Confirm'}
                  </span>
                </div>

                <div className="rounded-lg border-2 border-outline-variant bg-surface p-4 flex flex-col gap-1">
                  <span className="font-mono text-label-sm uppercase tracking-wider text-on-surface-variant">
                    Pre-filled Bot Name
                  </span>
                  <span className="font-headline text-title-md text-on-surface break-words">
                    {name} (@{cleanHandle || 'my_business_bot'})
                  </span>
                </div>

                {telegramStatus && !telegramStatus.configured && (
                  <div className="rounded-lg border-2 border-outline-variant bg-warning-container/70 p-3.5 text-body-sm text-on-warning-container">
                    Add <span className="font-mono font-medium">TELEGRAM_MANAGER_BOT_TOKEN</span> in{' '}
                    <span className="font-medium">Cloudflare Pages → Settings → Variables and Secrets</span> so BotCraft can automatically connect @{cleanHandle || 'your_bot'} and reply to customer messages.
                  </div>
                )}

                {telegramStatus?.configured && !telegramStatus.connected && telegramStatus.reason && (
                  <div className="rounded-lg border-2 border-outline-variant bg-surface p-3.5 text-body-sm text-on-surface-variant">
                    {telegramStatus.reason}
                  </div>
                )}

                <ul className="flex flex-col gap-3 text-body-sm text-on-surface">
                  <li className="flex items-center gap-2.5">
                    <span className="material-symbols-outlined text-[18px] text-success" aria-hidden="true">
                      check_circle
                    </span>
                    <span>Special Telegram link ready</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <span
                      className={`material-symbols-outlined text-[18px] ${
                        telegramStatus?.connected
                          ? 'text-success'
                          : handshakeStage >= 2
                            ? 'text-warning'
                            : 'text-on-surface-variant/45'
                      }`}
                      aria-hidden="true"
                    >
                      {telegramStatus?.connected
                        ? 'check_circle'
                        : handshakeStage >= 2
                          ? 'schedule'
                          : 'radio_button_unchecked'}
                    </span>
                    <span>Creation ping received from Telegram</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <span
                      className={`material-symbols-outlined text-[18px] ${
                        telegramStatus?.connected ? 'text-success' : 'text-on-surface-variant/45'
                      }`}
                      aria-hidden="true"
                    >
                      {telegramStatus?.connected ? 'check_circle' : 'radio_button_unchecked'}
                    </span>
                    <span>Secret key &amp; webhook registered</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <span
                      className={`material-symbols-outlined text-[18px] ${
                        faqSyncedCount > 0 ? 'text-success' : 'text-on-surface-variant/45'
                      }`}
                      aria-hidden="true"
                    >
                      {faqSyncedCount > 0 ? 'check_circle' : 'radio_button_unchecked'}
                    </span>
                    <span>
                      {faqSyncedCount > 0
                        ? `${faqSyncedCount} FAQs synced to @${cleanHandle}`
                        : 'Syncing FAQs to bot...'}
                    </span>
                  </li>
                </ul>

                {!telegramStatus?.connected && claimUrl && (
                  <a className="text-secondary underline font-semibold" href={claimUrl} target="_blank" rel="noreferrer">
                    Verify ownership in Telegram · tap Start
                  </a>
                )}
                {!telegramStatus?.connected && (
                  <button
                    type="button"
                    disabled={verifyingBot}
                    onClick={() => void triggerHandshake()}
                    className="riso-btn w-full inline-flex items-center justify-center gap-2 rounded border-2 border-outline-variant bg-surface-variant px-4 py-2.5 text-on-surface font-body text-label-md hover:bg-warning-container/80 disabled:opacity-60"
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      sync
                    </span>
                    <span>{verifyingBot ? 'Checking Telegram...' : 'Verify Telegram Confirmation'}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={async () => {
                    if (!handleValidation.valid) {
                      setStepError(handleValidation.reason || 'Please enter a valid bot username.');
                      return;
                    }
                    if (!(await syncDraftToServer())) return;
                    setStep(4);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="riso-btn w-full inline-flex items-center justify-center gap-2 rounded border-2 border-outline-variant bg-primary px-6 py-3 text-on-primary font-body text-label-lg shadow-[3px_3px_0px_#0078BF] hover:bg-primary-container hover:text-on-primary-container"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    rocket_launch
                  </span>
                  <span>Continue to URL &amp; QR</span>
                </button>
              </aside>
            </div>

            <div className="pt-4 border-t-2 border-outline-variant flex items-center justify-between gap-4">
              <button
                type="button"
                onClick={() => {
                  setStep(2);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="riso-btn inline-flex items-center gap-2 rounded border-2 border-outline-variant bg-surface-container-lowest px-5 py-3 text-on-surface font-body text-label-lg hover:bg-secondary-container"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  arrow_back
                </span>
                <span>Back to FAQs</span>
              </button>
            </div>
          </div>
        )}

        {/* STEP 4: Chatbot URL & QR Code */}
        {step === 4 && (
          <div className="flex flex-col gap-7 riso-reveal">
            <div className="flex flex-col gap-2 max-w-2xl">
              <span
                className={`inline-flex items-center gap-2 self-start rounded-full border-2 border-outline-variant px-3 py-1 text-label-md ${
                  telegramStatus?.connected
                    ? 'bg-success-container text-on-success-container'
                    : 'bg-warning-container text-on-warning-container'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    telegramStatus?.connected ? 'bg-success' : 'bg-warning'
                  }`}
                  aria-hidden="true"
                />
                <span>
                  {telegramStatus?.connected
                    ? 'Webhook Live · Ready for Customers'
                    : telegramStatus?.configured
                      ? 'Awaiting Telegram Confirmation'
                      : 'Setup Pending · Add Manager Token'}
                </span>
              </span>
              <h1 className="font-headline text-headline-lg text-on-surface">
                {telegramStatus?.connected
                  ? 'Your Telegram FAQ bot is live'
                  : 'Your bot link & QR code are ready'}
              </h1>
              <p className="text-body-md text-on-surface-variant">
                {telegramStatus?.connected
                  ? 'Share your direct chatbot link or print the QR code for your counter, receipts, and store window.'
                  : 'Add TELEGRAM_MANAGER_BOT_TOKEN in Settings → Secrets and verify Step 3 to turn on automatic Telegram replies.'}
              </p>
            </div>

            {/* URL & QR Showcase Card */}
            <section className="rounded-2xl border-2 border-outline-variant bg-surface-container-lowest p-6 md:p-8 shadow-[6px_6px_0px_#0078BF] grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
              <div className="md:col-span-7 flex flex-col gap-5">
                <div className="flex flex-col gap-1">
                  <span className="font-mono text-label-md uppercase tracking-wider text-secondary">
                    Chatbot Direct URL
                  </span>
                  <h2 className="font-headline text-headline-md text-on-surface">{name}</h2>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                  <input
                    type="text"
                    readOnly
                    value={liveUrl}
                    className="flex-1 rounded border-2 border-outline-variant bg-surface px-4 py-3 font-mono text-body-md text-on-surface"
                  />
                  <button
                    type="button"
                    onClick={copyLiveUrl}
                    className="riso-btn inline-flex items-center justify-center gap-2 shrink-0 rounded border-2 border-outline-variant bg-surface-variant px-5 py-3 text-on-surface font-body text-label-lg shadow-[2px_2px_0px_#1C1C5E] whitespace-nowrap"
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      {copiedUrl ? 'check' : 'content_copy'}
                    </span>
                    <span>{copiedUrl ? 'Copied!' : 'Copy URL'}</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-4 pt-2">
                  <a
                    href={liveUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="riso-btn inline-flex items-center justify-center gap-2 rounded border-2 border-outline-variant bg-primary px-6 py-3 text-on-primary font-body text-label-lg shadow-[3px_3px_0px_#0078BF] hover:bg-primary-container hover:text-on-primary-container whitespace-nowrap"
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      send
                    </span>
                    <span>Open Chatbot in Telegram</span>
                  </a>
                  <button
                    type="button"
                    onClick={finishAndOpenDashboard}
                    className="riso-btn inline-flex items-center justify-center gap-2 rounded border-2 border-outline-variant bg-surface-container-lowest px-5 py-3 text-on-surface font-body text-label-lg hover:bg-secondary-container whitespace-nowrap"
                  >
                    <span>Save &amp; Go to Dashboard</span>
                  </button>
                </div>
              </div>

              <div className="md:col-span-5 flex flex-col items-center">
                <QRCodeCard url={liveUrl} botHandle={cleanHandle || 'my_business_bot'} showDownload />
              </div>
            </section>

            {/* Live Customer Message Loop */}
            <section
              aria-label="How your bot replies automatically"
              className="rounded-2xl border-2 border-outline-variant bg-surface-container-lowest p-6 shadow-[4px_4px_0px_#1C1C5E] flex flex-col gap-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-headline text-headline-sm text-on-surface">
                  When a customer messages your bot
                </h2>
                <span className="font-mono text-label-sm uppercase tracking-wider text-secondary">
                  Instant Webhook Loop
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="rounded-xl border-2 border-outline-variant bg-surface p-4 flex flex-col gap-1.5">
                  <span className="font-mono text-label-sm text-secondary">
                    1. Telegram → BotCraft
                  </span>
                  <h3 className="font-headline text-title-md text-on-surface">
                    Customer asks a question
                  </h3>
                  <p className="text-body-sm text-on-surface-variant">
                    A customer types{' '}
                    <span className="font-medium text-on-surface">&quot;What are your timings?&quot;</span>{' '}
                    in Telegram, and Telegram forwards it straight to BotCraft.
                  </p>
                </div>

                <div className="rounded-xl border-2 border-outline-variant bg-surface p-4 flex flex-col gap-1.5">
                  <span className="font-mono text-label-sm text-secondary">
                    2. BotCraft Database
                  </span>
                  <h3 className="font-headline text-title-md text-on-surface">
                    Instant FAQ lookup
                  </h3>
                  <p className="text-body-sm text-on-surface-variant">
                    BotCraft matches the question against your saved{' '}
                    <span className="font-mono text-on-surface">faqs</span> database in milliseconds.
                  </p>
                </div>

                <div className="rounded-xl border-2 border-outline-variant bg-surface p-4 flex flex-col gap-1.5">
                  <span className="font-mono text-label-sm text-secondary">
                    3. BotCraft → Telegram
                  </span>
                  <h3 className="font-headline text-title-md text-on-surface">Answer sent back</h3>
                  <p className="text-body-sm text-on-surface-variant">
                    BotCraft tells Telegram to deliver the exact FAQ answer back to that customer automatically.
                  </p>
                </div>
              </div>
            </section>
          </div>
        )}
      </main>

      <PublicFooter onNavigate={onNavigate} />
    </div>
  );
}
