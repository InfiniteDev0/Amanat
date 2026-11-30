import type { MetadataRoute } from 'next';

// Makes the app installable on a phone (PWA). The browser-tab icons are files
// next to this one (favicon.ico, icon.png, apple-icon.png); these are the
// home-screen icons. The same images serve as "maskable" (Android crops them
// to its own shape).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Amanat',
    short_name: 'Amanat',
    description: 'Daily operations for currency exchange shops.',
    start_url: '/',
    display: 'standalone',
    background_color: '#0a0a0a',
    theme_color: '#0a0a0a',
    icons: [
      // Android (2026-11-30): full-bleed squares in the page's own #0a0a0a, the lettering
      // centred. Maskable keeps it inside the safe circle, so the launcher's shape never
      // cuts it; the splash draws the 'any' one on background_color, so only the lettering shows.
      // The first icons (web-app-manifest-*.png) had transparent corners and lettering to the
      // edges: Android drew a black blob inside its own shape, and cut the lettering.
      { src: '/icons/icon-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/maskable-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
      { src: '/icons/maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
