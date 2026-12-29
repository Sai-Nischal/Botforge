import { apiFetch } from '../lib/supabase';
import { ChangeEvent, FormEvent, useEffect, useRef, useState } from 'react';

interface BotCommand {
  command: string;
  description: string;
}

interface BotProfileEditorProps {
  botHandle: string;
  businessName: string;
  onToast: (message: string) => void;
}

const DEFAULT_COMMANDS: BotCommand[] = [
  { command: 'start', description: 'Welcome message & quick FAQ menu' },
  { command: 'menu', description: 'Browse frequently asked questions' },
  { command: 'help', description: 'How to ask questions' },
];

async function cropImageToSquareJpeg(file: File): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not read the selected image.'));
      el.src = objectUrl;
    });

    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Image processing is not supported in this browser.');
    }

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, size, size);

    const shortest = Math.min(img.width, img.height);
    const sx = (img.width - shortest) / 2;
    const sy = (img.height - shortest) / 2;
    ctx.drawImage(img, sx, sy, shortest, shortest, 0, 0, size, size);

    return canvas.toDataURL('image/jpeg', 0.9);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function BotProfileEditor({ botHandle, businessName, onToast }: BotProfileEditorProps) {
  const cleanHandle = botHandle.replace(/^@/, '');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [loading, setLoading] = useState(true);
  const [connected, setConnected] = useState(false);
  const [disconnectedReason, setDisconnectedReason] = useState<string | null>(null);

  const [displayName, setDisplayName] = useState(businessName);
  const [shortDescription, setShortDescription] = useState('');
  const [description, setDescription] = useState('');
  const [commands, setCommands] = useState<BotCommand[]>(DEFAULT_COMMANDS);

  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [removingPhoto, setRemovingPhoto] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setErrorMsg(null);
    setPhotoPreview(null);

    apiFetch(`/api/telegram/bot-profile?handle=${encodeURIComponent(cleanHandle)}`)
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        if (data?.connected) {
          setConnected(true);
          setDisconnectedReason(null);
          setDisplayName(typeof data.name === 'string' && data.name ? data.name : businessName);
          setShortDescription(typeof data.shortDescription === 'string' ? data.shortDescription : '');
          setDescription(typeof data.description === 'string' ? data.description : '');
          setCommands(
            Array.isArray(data.commands) && data.commands.length > 0
              ? data.commands
              : DEFAULT_COMMANDS
          );
        } else {
          setConnected(false);
          setDisconnectedReason(
            typeof data?.reason === 'string'
              ? data.reason
              : `@${cleanHandle} is not connected to BotForge yet.`
          );
        }
      })
      .catch(() => {
        if (!active) return;
        setConnected(false);
        setErrorMsg('Could not load bot profile from Telegram right now.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [cleanHandle, businessName]);

  const handlePhotoSelected = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setErrorMsg('Please choose a JPG, PNG, or WebP image.');
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setErrorMsg('Image is too large. Please pick a file under 10 MB.');
      return;
    }

    setErrorMsg(null);
    setUploadingPhoto(true);
    try {
      const jpegDataUrl = await cropImageToSquareJpeg(file);
      const res = await apiFetch('/api/telegram/bot-photo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ handle: cleanHandle, photoDataUrl: jpegDataUrl }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'Could not update profile photo.');
      }
      setPhotoPreview(jpegDataUrl);
      onToast(`Updated Telegram profile picture for @${cleanHandle}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Photo upload failed.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleRemovePhoto = async () => {
    setErrorMsg(null);
    setRemovingPhoto(true);
    try {
      const res = await apiFetch(`/api/telegram/bot-photo?handle=${encodeURIComponent(cleanHandle)}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'Could not remove profile photo.');
      }
      setPhotoPreview(null);
      onToast(`Removed profile picture for @${cleanHandle}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not remove photo.');
    } finally {
      setRemovingPhoto(false);
    }
  };

  const handleCommandChange = (idx: number, field: keyof BotCommand, value: string) => {
    setCommands((prev) =>
      prev.map((row, i) =>
        i === idx
          ? {
              ...row,
              [field]:
                field === 'command'
                  ? value.replace(/^\//, '').toLowerCase().replace(/[^a-z0-9_]/g, '')
                  : value,
            }
          : row
      )
    );
  };

  const addCommandRow = () => {
    if (commands.length >= 10) return;
    setCommands((prev) => [...prev, { command: '', description: '' }]);
  };

  const removeCommandRow = (idx: number) => {
    setCommands((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSavingProfile(true);
    try {
      const res = await apiFetch('/api/telegram/bot-profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          handle: cleanHandle,
          name: displayName.trim(),
          shortDescription: shortDescription.trim(),
          description: description.trim(),
          commands: commands.filter((c) => c.command.trim() && c.description.trim()),
        }),
      });
      const data = await res.json();
      if (!res.ok && !data.updated?.length) {
        throw new Error((data.errors && data.errors[0]) || data.error || 'Failed to save bot profile.');
      }
      if (Array.isArray(data.errors) && data.errors.length > 0) {
        setErrorMsg(data.errors.join(' '));
        onToast(`Saved ${data.updated.join(', ')} (with some issues).`);
      } else {
        onToast(`Updated @${cleanHandle} profile on Telegram!`);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not save bot profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const initials = (displayName || businessName || cleanHandle)
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');

  if (loading) {
    return (
      <div className="p-6 text-body-md text-on-surface-variant flex items-center gap-2">
        <span className="material-symbols-outlined text-[18px] animate-spin" aria-hidden="true">
          progress_activity
        </span>
        <span>Loading live profile for @{cleanHandle}…</span>
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} className="p-5 flex flex-col gap-5">
      {!connected && disconnectedReason && (
        <div className="rounded-lg border-2 border-outline-variant bg-warning-container/70 p-4 text-body-sm text-on-warning-container flex items-start gap-2.5">
          <span className="material-symbols-outlined text-[20px] shrink-0" aria-hidden="true">
            info
          </span>
          <span>{disconnectedReason}</span>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="rounded-lg border-2 border-error/50 bg-error-container/40 px-4 py-2.5 text-body-sm text-error"
        >
          {errorMsg}
        </div>
      )}

      {/* Profile Photo Section */}
      <div className="rounded-lg border-2 border-outline-variant bg-surface-container-low p-4 flex flex-col sm:flex-row sm:items-center gap-4">
        <div className="w-20 h-20 rounded-full border-2 border-outline-variant bg-surface-variant overflow-hidden shrink-0 flex items-center justify-center shadow-[2px_2px_0px_#1C1C5E]">
          {photoPreview ? (
            <img
              src={photoPreview}
              alt={`${displayName || cleanHandle} profile preview`}
              className="w-full h-full object-cover"
            />
          ) : (
            <span className="font-headline text-headline-sm text-on-surface">
              {initials || 'BF'}
            </span>
          )}
        </div>

        <div className="flex flex-col gap-2 min-w-0 flex-1">
          <div>
            <h3 className="font-headline text-title-md text-on-surface">Bot Profile Picture</h3>
            <p className="text-body-sm text-on-surface-variant">
              Upload a JPG, PNG, or WebP image. It will be center-cropped to a sharp 512×512 square for Telegram.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handlePhotoSelected}
              className="hidden"
            />
            <button
              type="button"
              disabled={!connected || uploadingPhoto}
              onClick={() => fileInputRef.current?.click()}
              className="riso-btn inline-flex items-center gap-1.5 rounded border-2 border-outline-variant bg-secondary px-3.5 py-1.5 text-on-secondary text-label-md shadow-[2px_2px_0px_#1C1C5E] disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                add_a_photo
              </span>
              <span>{uploadingPhoto ? 'Uploading…' : 'Upload Photo'}</span>
            </button>
            <button
              type="button"
              disabled={!connected || removingPhoto}
              onClick={handleRemovePhoto}
              className="riso-btn inline-flex items-center gap-1.5 rounded border border-outline-variant bg-surface-container-lowest px-3 py-1.5 text-on-surface text-label-md hover:bg-error-container/40 hover:text-error disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                delete
              </span>
              <span>{removingPhoto ? 'Removing…' : 'Remove Photo'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Name, Bio, Description */}
      <div className="grid grid-cols-1 gap-4">
        <label className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-label-md text-on-surface">Bot display name</span>
            <span className="font-mono text-[11px] text-on-surface-variant tabular-nums">
              {displayName.length}/64
            </span>
          </div>
          <input
            type="text"
            maxLength={64}
            disabled={!connected}
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="e.g. The Taj Mahal Palace"
            className="rounded-md border border-outline-variant bg-surface px-3.5 py-2 text-body-md text-on-surface disabled:opacity-60"
          />
          <span className="text-body-sm text-on-surface-variant">
            Username <span className="font-mono text-on-surface">@{cleanHandle}</span> cannot be changed after creation in Telegram.
          </span>
        </label>

        <label className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-label-md text-on-surface">About / short bio</span>
            <span className="font-mono text-[11px] text-on-surface-variant tabular-nums">
              {shortDescription.length}/120
            </span>
          </div>
          <input
            type="text"
            maxLength={120}
            disabled={!connected}
            value={shortDescription}
            onChange={(e) => setShortDescription(e.target.value)}
            placeholder="e.g. Instant answers for hours, bookings, location, and pricing."
            className="rounded-md border border-outline-variant bg-surface px-3.5 py-2 text-body-md text-on-surface disabled:opacity-60"
          />
          <span className="text-body-sm text-on-surface-variant">
            Shown on your bot&apos;s Telegram profile page and in shared link previews.
          </span>
        </label>

        <label className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-label-md text-on-surface">Chat intro description</span>
            <span className="font-mono text-[11px] text-on-surface-variant tabular-nums">
              {description.length}/512
            </span>
          </div>
          <textarea
            rows={3}
            maxLength={512}
            disabled={!connected}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="e.g. Welcome! Tap Start below to ask about opening hours, services, pricing, or directions."
            className="rounded-md border border-outline-variant bg-surface px-3.5 py-2 text-body-md text-on-surface disabled:opacity-60"
          />
          <span className="text-body-sm text-on-surface-variant">
            Shown in the empty chat screen under &quot;What can this bot do?&quot; before a customer taps Start.
          </span>
        </label>
      </div>

      {/* Menu Commands */}
      <div className="flex flex-col gap-2.5 pt-2 border-t border-outline-variant/40">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-label-md text-on-surface">Menu commands</h3>
            <p className="text-body-sm text-on-surface-variant">
              Shown inside Telegram&apos;s <span className="font-mono">/</span> command menu button.
            </p>
          </div>
          <button
            type="button"
            disabled={!connected || commands.length >= 10}
            onClick={addCommandRow}
            className="riso-btn inline-flex items-center gap-1 rounded border-2 border-outline-variant bg-secondary-container px-2.5 py-1 text-on-secondary-container text-label-sm disabled:opacity-50"
          >
            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
              add
            </span>
            <span>Add Command</span>
          </button>
        </div>

        <div className="flex flex-col gap-2">
          {commands.map((row, idx) => (
            <div key={idx} className="grid grid-cols-1 sm:grid-cols-[160px_1fr_auto] gap-2 items-center">
              <div className="flex items-center rounded-md border border-outline-variant bg-surface overflow-hidden">
                <span className="px-2.5 py-2 bg-surface-container-low border-r border-outline-variant font-mono text-body-sm text-on-surface-variant">
                  /
                </span>
                <input
                  type="text"
                  maxLength={32}
                  disabled={!connected}
                  value={row.command}
                  onChange={(e) => handleCommandChange(idx, 'command', e.target.value)}
                  placeholder="start"
                  className="flex-1 min-w-0 border-0 bg-transparent px-2.5 py-2 font-mono text-body-sm text-on-surface focus:outline-none disabled:opacity-60"
                />
              </div>
              <input
                type="text"
                maxLength={256}
                disabled={!connected}
                value={row.description}
                onChange={(e) => handleCommandChange(idx, 'description', e.target.value)}
                placeholder="Short command description"
                className="rounded-md border border-outline-variant bg-surface px-3 py-2 text-body-sm text-on-surface disabled:opacity-60"
              />
              <button
                type="button"
                disabled={!connected}
                onClick={() => removeCommandRow(idx)}
                aria-label={`Remove command ${idx + 1}`}
                className="h-[38px] px-2.5 rounded-md border border-outline-variant bg-surface-container-low text-on-surface-variant hover:text-error hover:border-error disabled:opacity-40 flex items-center justify-center shrink-0"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  delete
                </span>
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="flex justify-end pt-3 border-t border-outline-variant/40">
        <button
          type="submit"
          disabled={!connected || savingProfile}
          className="riso-btn inline-flex items-center gap-2 rounded border-2 border-outline-variant bg-primary px-5 py-2 text-on-primary text-label-md shadow-[2px_2px_0px_#0078BF] disabled:opacity-50"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            save
          </span>
          <span>{savingProfile ? 'Saving to Telegram…' : 'Save Bot Profile'}</span>
        </button>
      </div>
    </form>
  );
}
