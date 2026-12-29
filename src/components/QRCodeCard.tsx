import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

interface QRCodeCardProps {
  url: string;
  botHandle: string;
  size?: number;
  showDownload?: boolean;
}

export function QRCodeCard({ url, botHandle, size = 180, showDownload = false }: QRCodeCardProps) {
  const [dataUrl, setDataUrl] = useState<string>('');

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(url, {
      width: size * 2,
      margin: 1,
      color: {
        dark: '#1C1C5E',
        light: '#FFFFFF',
      },
      errorCorrectionLevel: 'M',
    })
      .then((res) => {
        if (active) setDataUrl(res);
      })
      .catch(() => {
        if (active) setDataUrl('');
      });

    return () => {
      active = false;
    };
  }, [url, size]);

  const handleDownload = () => {
    if (!dataUrl) return;
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `${botHandle.replace(/^@/, '')}-qr.png`;
    link.click();
  };

  return (
    <div className="rounded-xl border-2 border-outline-variant bg-surface p-5 shadow-[4px_4px_0px_#E63E85] flex flex-col items-center gap-3">
      <div
        className="rounded-lg border border-outline-variant bg-white flex items-center justify-center overflow-hidden p-2"
        style={{ width: size, height: size }}
      >
        {dataUrl ? (
          <img
            src={dataUrl}
            alt={`QR code for ${url}`}
            className="w-full h-full object-contain"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-body-sm text-on-surface-variant font-mono">
            Generating…
          </div>
        )}
      </div>
      <span className="font-mono text-label-sm text-on-surface text-center break-all">
        Scan to chat with @{botHandle.replace(/^@/, '')}
      </span>
      {showDownload && dataUrl && (
        <button
          type="button"
          onClick={handleDownload}
          className="riso-btn inline-flex items-center gap-1.5 rounded border-2 border-outline-variant bg-surface-container-lowest px-3.5 py-1.5 text-label-sm text-on-surface hover:bg-secondary-container whitespace-nowrap shrink-0"
        >
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
            download
          </span>
          <span>Download PNG</span>
        </button>
      )}
    </div>
  );
}
