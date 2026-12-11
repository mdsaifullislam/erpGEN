'use client';

import { useEffect } from 'react';
import { clearNewApiTokenCookieAction } from '@/lib/actions/modules';

/**
 * Shows a freshly created API token once, then clears the flash cookie on
 * mount so a refresh (or the next user on a shared browser) cannot re-read
 * the plaintext token.
 */
export default function NewApiTokenFlash({ token }: { token: string }) {
  useEffect(() => {
    void clearNewApiTokenCookieAction();
  }, []);
  return (
    <div className="bg-yellow-50 border border-yellow-300 rounded p-4 mb-4">
      <p className="text-sm font-semibold mb-1">Your new token (shown once — copy it now):</p>
      <code className="block bg-white border rounded px-3 py-2 font-mono text-sm break-all">{token}</code>
      <p className="text-xs text-gray-500 mt-2">Use it as <code>Authorization: Bearer &lt;token&gt;</code> against /api/v1/hardware, /api/v1/licenses, /api/v1/accessories, /api/v1/users.</p>
    </div>
  );
}
