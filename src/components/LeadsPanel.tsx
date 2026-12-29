import { useCallback, useEffect, useRef, useState } from 'react';
import { Bell, Download, PhoneCall, RefreshCw, Settings2, Trash2 } from 'lucide-react';
import { apiFetch } from '../lib/supabase';
import type { BusinessProfile } from '../types';
import type { Lead, Settings } from '../lead-types';

type Options = Omit<Settings, 'notify_chat'>;
type Inbox = { settings: Options; linked: boolean; local: boolean; leads: Lead[] };
const statuses = ['New', 'Contacted', 'Converted', 'Closed'];
const control =
  'rounded-md border border-outline-variant bg-surface-container-lowest px-2.5 py-2 text-label-md text-on-surface min-w-0';
const button =
  control +
  ' inline-flex items-center justify-center gap-1.5 hover:bg-secondary-container disabled:opacity-50';
const primary =
  'riso-btn inline-flex items-center justify-center gap-2 rounded-md border-2 border-outline-variant bg-primary text-on-primary hover:bg-primary-container hover:text-on-primary-container px-4 py-2 text-label-md disabled:opacity-50';
const dateKey = (date: string) => {
  const d = new Date(date);
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('-');
};

async function exportRows(rows: Lead[], handle: string, excel: boolean) {
  const data = [
    ['Name', 'Phone', 'Telegram', 'Service', 'Status', 'Consent time (UTC)', 'Consent wording'],
    ...rows.map((l) => [
      l.name ?? '',
      l.phone,
      l.username ? '@' + l.username : '',
      l.service ?? '',
      l.status,
      new Date(l.consent_at).toISOString(),
      l.consent_text,
    ]),
  ];
  if (excel) {
    const { default: writeXlsxFile } = await import('write-excel-file');
    await writeXlsxFile(
      data.map((row, i) =>
        row.map((value) => ({
          type: String,
          value,
          fontWeight: i === 0 ? ('bold' as const) : undefined,
        })),
      ),
      {
        columns: [25, 21, 24, 30, 16, 30, 65].map((width) => ({ width })),
        sheet: 'Leads',
        fileName: handle + '-leads.xlsx',
      },
    );
    return;
  }
  const csv = data
    .map((row) =>
      row
        .map((value) => {
          const safe = /^\s*[=+@-]|^[\t\r\n]/.test(value) ? "'" + value : value;
          return '"' + safe.replaceAll('"', '""') + '"';
        })
        .join(','),
    )
    .join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
  a.download = handle + '-leads.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export function LeadsPanel({ business }: { business: BusinessProfile }) {
  const handle = business.botHandle.replace(/^@/, '').toLowerCase();
  const [inbox, setInbox] = useState<Inbox>();
  const [draft, setDraft] = useState<Options>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [link, setLink] = useState('');
  const [service, setService] = useState('');
  const [status, setStatus] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [notice, setNotice] = useState('');
  const version = useRef(0);
  const request = useCallback(
    async (method = 'GET', body?: object) => {
      const response = await apiFetch('/api/bots/' + encodeURIComponent(handle) + '/leads', {
        method,
        cache: 'no-store',
        headers: body ? { 'Content-Type': 'application/json' } : {},
        body: JSON.stringify(body),
      });
      const data = await response.json();
      if (!response.ok) throw Error(data.error || 'Unable to access leads.');
      return data;
    },
    [handle],
  );
  const refresh = useCallback(async () => {
    const id = ++version.current;
    try {
      const next: Inbox = await request();
      if (id !== version.current) return;
      setInbox(next);
      setError('');
      if (next.linked) setLink('');
    } catch (e) {
      if (id === version.current) {
        setInbox(undefined);
        setError(e instanceof Error ? e.message : 'Unable to load leads.');
      }
    }
  }, [request]);
  useEffect(() => {
    void refresh();
    const timer = setInterval(() => {
      if (!document.hidden) void refresh();
    }, 15000);
    return () => {
      clearInterval(timer);
      version.current++;
    };
  }, [refresh]);
  async function change(method: string, body: object, message: string) {
    setBusy(true);
    setNotice('');
    try {
      const result = await request(method, body);
      if (result.url) setLink(result.url);
      if (method === 'PUT') setDraft(undefined);
      if (method === 'POST' && !result.url) setLink('');
      await refresh();
      setNotice(message);
    } catch (e) {
      setNotice(e instanceof Error ? e.message : 'Unable to save changes.');
    } finally {
      setBusy(false);
    }
  }
  if (!inbox)
    return (
      <div className="p-6 text-body-md" role="status">
        {error || 'Loading leads…'}{' '}
        {error && (
          <button className={button} onClick={() => void refresh()}>
            Retry
          </button>
        )}
      </div>
    );
  const settings = inbox.settings;
  const services = [
    ...new Set(inbox.leads.map((l) => l.service).filter((s): s is string => !!s)),
  ].sort();
  const visible = inbox.leads.filter(
    (l) =>
      (!service || l.service === service) &&
      (!status || l.status === status) &&
      (!from || dateKey(l.consent_at) >= from) &&
      (!to || dateKey(l.consent_at) <= to),
  );
  const filtered = !!(service || status || from || to);
  return (
    <section aria-label="Lead collection" className="flex flex-col gap-5 p-4 sm:p-5 text-on-surface">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <div className="flex gap-2 items-center">
            <h2 className="text-headline-sm">Callback requests</h2>
            <span
              className={
                'rounded-full text-label-sm px-2 py-0.5 ' +
                (settings.enabled
                  ? 'bg-success-container text-on-success-container'
                  : 'bg-surface-container-high text-on-surface-variant')
              }
            >
              {settings.enabled ? 'On' : 'Off'}
            </span>
          </div>
          <p className="mt-1 text-body-sm text-on-surface-variant">
            @{handle} · {inbox.leads.filter((l) => l.status === 'New').length} new · {inbox.leads.length}{' '}
            total
          </p>
        </div>
        <button
          className={button}
          onClick={() => setDraft(draft ? undefined : { ...settings })}
          aria-expanded={!!draft}
        >
          <Settings2 size={16} /> Settings
        </button>
      </div>
      {inbox.local && (
        <p className="text-body-sm bg-warning-container text-on-warning-container rounded-md p-3">
          Local testing only. Use fictional contacts here. Configure Supabase before collecting customer
          details.
        </p>
      )}
      {notice && (
        <p
          role="status"
          className="rounded-md bg-secondary-container text-on-secondary-container p-3 text-body-sm"
        >
          {notice}
        </p>
      )}
      {draft && (
        <div className="rounded-lg border border-outline-variant bg-surface-container-low p-4 flex flex-col gap-3">
          <label className="flex gap-3 items-center text-title-md">
            <input
              type="checkbox"
              className="size-5 accent-primary"
              checked={draft.enabled}
              onChange={(e) => setDraft({ ...draft, enabled: e.target.checked })}
            />
            Offer callbacks in private Telegram chats
          </label>
          <p className="text-body-sm text-on-surface-variant">
            Customers must share their own phone number after reading the consent message. Choose what
            else to save.
          </p>
          <div className="flex gap-4 flex-wrap">
            {(
              [
                ['collect_name', 'Name'],
                ['collect_username', 'Telegram username'],
                ['collect_service', 'Service of interest'],
              ] as const
            ).map(([field, label]) => (
              <label key={field} className="text-label-md flex gap-2 items-center">
                <input
                  type="checkbox"
                  className="accent-primary size-4"
                  checked={draft[field]}
                  onChange={(e) => setDraft({ ...draft, [field]: e.target.checked })}
                />
                {label}
              </label>
            ))}
          </div>
          {draft.collect_service && (
            <p className="text-body-sm">
              Customers choose from Business Profile services or General enquiry.
            </p>
          )}
          <div className="flex gap-2">
            <button
              disabled={busy}
              className={primary}
              onClick={() => void change('PUT', draft, 'Lead settings saved.')}
            >
              Save settings
            </button>
            <button className={button} onClick={() => setDraft(undefined)}>
              Cancel
            </button>
          </div>
        </div>
      )}
      {settings.enabled && (
        <div className="rounded-lg border border-outline-variant p-3 flex flex-col gap-2">
          <div className="flex flex-wrap gap-2 justify-between items-center">
            <h3 className="flex items-center gap-2 text-label-lg">
              <Bell size={16} />
              Telegram alerts
            </h3>
            {inbox.linked ? (
              <button
                disabled={busy}
                className={button}
                onClick={() => void change('POST', { action: 'unlink' }, 'Alerts disconnected.')}
              >
                Disconnect
              </button>
            ) : (
              <button
                disabled={busy || !business.connected || !business.botActive}
                className={button}
                onClick={() => void change('POST', { action: 'link' }, '')}
              >
                {link ? 'Renew link' : 'Connect alerts'}
              </button>
            )}
          </div>
          <p className="text-body-sm text-on-surface-variant">
            {!business.connected || !business.botActive
              ? 'Connect and activate this bot to receive requests and alerts.'
              : inbox.linked
                ? 'Connected. New lead alerts contain no customer contact details.'
                : 'Get notified when a customer requests a callback.'}
          </p>
          {link && (
            <p className="text-body-sm">
              <a
                target="_blank"
                rel="noreferrer"
                href={link}
                className="text-secondary underline font-bold"
              >
                Open Telegram and tap Start
              </a>{' '}
              using your own account. This private link expires in 10 minutes. Do not forward it.
            </p>
          )}
        </div>
      )}
      {inbox.leads.length === 0 ? (
        <div className="text-center py-7 flex flex-col items-center gap-3">
          <span className="rounded-full bg-secondary-container text-on-secondary-container p-3">
            <PhoneCall size={24} />
          </span>
          <h3 className="text-title-md">
            {settings.enabled ? 'No requests yet' : 'Let customers request a callback'}
          </h3>
          <p className="max-w-sm text-body-md text-on-surface-variant">
            {settings.enabled
              ? 'In a private chat with your bot, send /callback to try the consent flow.'
              : 'Add a callback button to your Telegram FAQ replies. Customers decide whether to share their contact.'}
          </p>
          {!settings.enabled && !draft && (
            <button className={primary} onClick={() => setDraft({ ...settings, enabled: true })}>
              Set up lead collection
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <label className="grid gap-1 text-label-sm min-w-0">
              From
              <input
                className={control}
                type="date"
                value={from}
                max={to}
                onChange={(e) => setFrom(e.target.value)}
              />
            </label>
            <label className="grid gap-1 text-label-sm min-w-0">
              Through
              <input
                className={control}
                type="date"
                value={to}
                min={from}
                onChange={(e) => setTo(e.target.value)}
              />
            </label>
            <label className="grid gap-1 text-label-sm min-w-0">
              Service
              <select className={control} value={service} onChange={(e) => setService(e.target.value)}>
                <option value="">All services</option>
                {services.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <label className="grid gap-1 text-label-sm min-w-0">
              Status
              <select className={control} value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="">All statuses</option>
                {statuses.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-label-md mr-auto">
              {visible.length} of {inbox.leads.length} leads
            </span>
            {filtered && (
              <button
                className="text-label-md underline"
                onClick={() => {
                  setFrom('');
                  setTo('');
                  setService('');
                  setStatus('');
                }}
              >
                Clear filters
              </button>
            )}
            <button className={button} aria-label="Refresh leads" onClick={() => void refresh()}>
              <RefreshCw size={15} />
            </button>
            {['CSV', 'Excel'].map((format) => (
              <button
                key={format}
                className={button}
                disabled={!visible.length}
                onClick={() =>
                  void exportRows(visible, handle, format === 'Excel').catch(() =>
                    setNotice('Export failed. Try again.'),
                  )
                }
              >
                <Download size={15} />
                {format}
              </button>
            ))}
          </div>
          {!visible.length && <p className="text-body-md">No leads match these filters.</p>}
          <div className="divide-y divide-outline-variant/40">
            {visible.map((l) => (
              <article key={l.id} className="flex flex-wrap items-center gap-3 py-4">
                <div className="flex-1 min-w-36 break-words">
                  <h3 className="text-title-md">{l.name || 'Callback request'}</h3>
                  <a className="text-secondary font-mono text-body-sm underline" href={'tel:' + l.phone}>
                    {l.phone}
                  </a>
                  {l.username && <span className="text-body-sm"> · @{l.username}</span>}
                  <p className="text-body-sm mt-1">{l.service}</p>
                  <details className="text-body-sm text-on-surface-variant mt-1">
                    <summary className="cursor-pointer">
                      Consented {new Date(l.consent_at).toLocaleString()}
                    </summary>
                    {l.consent_text}
                  </details>
                </div>
                <select
                  aria-label={'Status for ' + (l.name || l.phone)}
                  className={control}
                  value={l.status}
                  disabled={busy}
                  onChange={(e) =>
                    void change('PATCH', { id: l.id, status: e.target.value }, 'Status updated.')
                  }
                >
                  {statuses.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
                <button
                  className="text-error p-2"
                  aria-label={'Delete lead ' + (l.name || l.phone)}
                  disabled={busy}
                  onClick={() => {
                    if (confirm('Permanently delete this callback request and its contact details?'))
                      void change('DELETE', { id: l.id }, 'Lead deleted.');
                  }}
                >
                  <Trash2 size={17} />
                </button>
              </article>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
