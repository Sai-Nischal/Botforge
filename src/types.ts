export type AppRoute = 'landing' | 'signin' | 'onboarding' | 'dashboard' | 'privacy' | 'terms';

export type WizardStep = 1 | 2 | 3 | 4;

export interface FAQItem {
  id: string;
  question: string;
  answer: string;
  hits: number;
}

export interface QueryLogItem {
  id: string;
  query: string;
  matchedFaqId: string | null;
  matchedQuestion: string | null;
  score: number;
  timestamp: string;
  source?: 'telegram' | 'simulator' | 'button';
}

export interface ServiceEntry {
  id: string;
  service: string;
  pricing: string;
}

export interface BusinessProfile {
  id: string;
  name: string;
  category: string;
  hours: string;
  openingTime?: string;
  closingTime?: string;
  phone: string;
  address: string;
  services: string;
  serviceItems?: ServiceEntry[];
  additionalInfo?: string;
  website?: string;
  welcomeMessage: string;
  botHandle: string;
  botActive: boolean;
  connected?: boolean;
  webhookEndpoint: string;
  webhookStatus: string;
  totalQueries30d: number;
  fallbackQueries30d: number;
  faqs: FAQItem[];
  recentQueries: QueryLogItem[];
}

export function formatRelativeTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const diffSec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (diffSec < 45) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) return `${diffDay}d ago`;
  return date.toLocaleDateString();
}

export function formatTime12h(time24: string): string {
  const match = /^(\d{1,2}):(\d{2})$/.exec(time24.trim());
  if (!match) return time24.trim();
  let h = Number(match[1]);
  const m = match[2];
  const suffix = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${h}:${m} ${suffix}`;
}

export function formatHoursRange(openingTime: string, closingTime: string): string {
  const open = openingTime.trim();
  const close = closingTime.trim();
  if (open && close) {
    return `${formatTime12h(open)} – ${formatTime12h(close)}`;
  }
  if (open) return `Opens at ${formatTime12h(open)}`;
  if (close) return `Closes at ${formatTime12h(close)}`;
  return '';
}

export function formatServicesList(items: ServiceEntry[]): string {
  return items
    .map((item) => {
      const s = item.service.trim();
      const p = item.pricing.trim();
      if (!s) return '';
      return p ? `${s} (${p})` : s;
    })
    .filter(Boolean)
    .join(', ');
}

export function formatPriceRange(items: ServiceEntry[]): string {
  const prices = items.map((item) => item.pricing.trim()).filter(Boolean);
  if (prices.length === 0) return '';
  if (prices.length === 1) return prices[0];
  return prices.join(', ');
}

export function parseServicesFallback(servicesText: string): ServiceEntry[] {
  const parts = servicesText
    .split(/,(?![^(]*\))/)
    .map((part) => part.trim())
    .filter(Boolean);

  if (parts.length === 0) {
    return [{ id: 'svc-init-0', service: '', pricing: '' }];
  }

  return parts.map((part, idx) => {
    const match = /^(.*?)\s*\(([^)]+)\)\s*$/.exec(part);
    if (match) {
      return {
        id: `svc-parsed-${idx}`,
        service: match[1].trim(),
        pricing: match[2].trim(),
      };
    }
    return {
      id: `svc-parsed-${idx}`,
      service: part,
      pricing: '',
    };
  });
}

export function parseHoursFallback(hoursText: string): { openingTime: string; closingTime: string } {
  const to24 = (raw: string): string => {
    const m = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(raw.trim());
    if (!m) return '';
    let h = Number(m[1]);
    const min = m[2];
    const isPm = m[3].toUpperCase() === 'PM';
    if (isPm && h < 12) h += 12;
    if (!isPm && h === 12) h = 0;
    return `${String(h).padStart(2, '0')}:${min}`;
  };
  const matches = hoursText.match(/\d{1,2}:\d{2}\s*(?:AM|PM)/gi);
  if (matches && matches.length >= 2) {
    return { openingTime: to24(matches[0]), closingTime: to24(matches[1]) };
  }
  return { openingTime: '09:00', closingTime: '20:00' };
}

export interface UserSession {
  email: string;
  name: string;
  initials: string;
  provider: 'password' | 'google';
}

export const BUSINESS_CATEGORIES = [
  'Restaurant / Cafe',
  'Clinic & Dental',
  'Salon & Spa',
  'Fitness & Yoga Studio',
  'Local Retail & Services',
] as const;

export function makeBotHandle(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 24);
  if (!slug) return 'my_business_bot';
  return slug.endsWith('bot') ? slug : `${slug}_bot`;
}

export function isValidBotHandle(handle: string): { valid: boolean; reason?: string } {
  const clean = handle.trim().replace(/^@/, '');
  if (clean.length < 5 || clean.length > 32) {
    return { valid: false, reason: 'Handle must be between 5 and 32 characters.' };
  }
  if (!/^[a-zA-Z0-9_]+$/.test(clean)) {
    return { valid: false, reason: 'Only letters, numbers, and underscores are allowed.' };
  }
  if (!clean.toLowerCase().endsWith('bot')) {
    return { valid: false, reason: 'Telegram bot usernames must end with "bot".' };
  }
  return { valid: true };
}
