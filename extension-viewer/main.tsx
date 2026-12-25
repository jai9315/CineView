import React from 'react';
import { createRoot } from 'react-dom/client';
import EmbedApp from '../src/components/embed/EmbedApp';

// This allowlist limits which parent origins can drive the existing bridge.
// The page-world capture bridge is still forgeable by the booking page itself.
function allowedParent(): string[] {
  const candidate = new URLSearchParams(location.search).get('parentOrigin');
  if (!candidate) return [];
  try {
    const url = new URL(candidate);
    if (url.origin !== candidate || url.username || url.password) return [];
    const host = url.hostname.toLowerCase();
    const bms = /(^|\.)bookmyshow\.com$/.test(host) && ['http:', 'https:'].includes(url.protocol);
    const district = /(^|\.)district\.in$/.test(host) && url.protocol === 'https:';
    // Explicitly limited to the optional synthetic fixture server.
    const fixture = ['localhost', '127.0.0.1'].includes(host) && url.protocol === 'http:';
    return bms || district || fixture ? [candidate] : [];
  } catch { return []; }
}
const allowedOrigins = allowedParent();
const root = document.getElementById('root');
if (!root) throw new Error('Viewer root is missing');
createRoot(root).render(<EmbedApp allowedOrigins={allowedOrigins} />);
