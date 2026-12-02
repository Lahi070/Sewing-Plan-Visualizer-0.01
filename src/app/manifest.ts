import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Sewing Module Readiness Tracker',
    short_name: 'Sew Readiness',
    description:
      'Automated 3-day prerequisite verification: Sewing Plan vs Knitting WIP & Trims Readiness.',
    start_url: '/',
    display: 'standalone',
    background_color: '#060B18',
    theme_color: '#060B18',
    icons: [
      {
        src: '/icon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
      },
      {
        src: '/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'maskable',
      },
      {
        src: '/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
    ],
  };
}
