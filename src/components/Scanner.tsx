'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * Camera QR/barcode scanner built on html5-qrcode.
 * Degrades gracefully: if the camera is unavailable or permission is denied,
 * it shows a message and the manual entry next to it keeps working.
 */
export default function Scanner({
  onScan,
  buttonLabel = '📷 Scan with camera',
}: {
  onScan: (text: string) => void;
  buttonLabel?: string;
}) {
  const [active, setActive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const regionId = useRef(`scanner-${Math.random().toString(36).slice(2, 9)}`);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const scannerRef = useRef<any>(null);
  const onScanRef = useRef(onScan);
  onScanRef.current = onScan;

  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    (async () => {
      try {
        const { Html5Qrcode, Html5QrcodeSupportedFormats } = await import('html5-qrcode');
        if (cancelled) return;
        const scanner = new Html5Qrcode(regionId.current, {
          formatsToSupport: [
            Html5QrcodeSupportedFormats.QR_CODE,
            Html5QrcodeSupportedFormats.CODE_128,
            Html5QrcodeSupportedFormats.CODE_39,
            Html5QrcodeSupportedFormats.EAN_13,
            Html5QrcodeSupportedFormats.EAN_8,
            Html5QrcodeSupportedFormats.UPC_A,
            Html5QrcodeSupportedFormats.UPC_E,
          ],
          verbose: false,
        });
        scannerRef.current = scanner;
        await scanner.start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: { width: 250, height: 180 } },
          (decoded: string) => {
            onScanRef.current(decoded.trim());
            setActive(false);
          },
          () => { /* per-frame decode failures are normal */ },
        );
      } catch (e) {
        if (!cancelled) {
          setError('Camera unavailable (no device, permission denied, or insecure context). Manual entry still works.');
          setActive(false);
        }
      }
    })();
    return () => {
      cancelled = true;
      const s = scannerRef.current;
      if (s) {
        scannerRef.current = null;
        s.stop().catch(() => {}).finally(() => s.clear?.());
      }
    };
  }, [active]);

  return (
    <div>
      {!active ? (
        <button type="button" className="btn btn-default" onClick={() => { setError(null); setActive(true); }}>
          {buttonLabel}
        </button>
      ) : (
        <div>
          <div id={regionId.current} className="w-full max-w-md rounded overflow-hidden bg-black/5" />
          <button type="button" className="btn btn-default btn-sm mt-2" onClick={() => setActive(false)}>
            Stop camera
          </button>
        </div>
      )}
      {error && <p className="text-sm text-amber-700 mt-2">⚠️ {error}</p>}
    </div>
  );
}
