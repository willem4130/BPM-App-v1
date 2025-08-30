import type { Metadata, Viewport } from 'next'
import { Inter } from 'next/font/google'
import InstallPrompt from '@/components/InstallPrompt'
import './globals.css'

const inter = Inter({ subsets: ['latin'] })

export const metadata: Metadata = {
  title: 'BPM Drummer App - Real-time Tempo Detection',
  description: 'Professional BPM detection and drum tempo tracking for musicians. Real-time audio processing with <50ms latency.',
  generator: 'Next.js',
  applicationName: 'BPM Drummer App',
  referrer: 'origin-when-cross-origin',
  keywords: ['BPM', 'drummer', 'tempo', 'music', 'audio', 'detection', 'real-time'],
  authors: [{ name: 'BPM App Team' }],
  creator: 'BPM App Team',
  publisher: 'BPM App Team',
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  metadataBase: new URL('https://bpm-app.com'),
  alternates: {
    canonical: '/',
  },
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: 'https://bpm-app.com',
    title: 'BPM Drummer App - Real-time Tempo Detection',
    description: 'Professional BPM detection and drum tempo tracking for musicians. Real-time audio processing with <50ms latency.',
    siteName: 'BPM Drummer App',
    images: [
      {
        url: '/og-image.png',
        width: 1200,
        height: 630,
        alt: 'BPM Drummer App Interface',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'BPM Drummer App - Real-time Tempo Detection',
    description: 'Professional BPM detection and drum tempo tracking for musicians.',
    images: ['/twitter-image.png'],
    creator: '@bpmapp',
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  manifest: '/manifest.json',
  icons: {
    icon: [
      { url: '/icon-192x192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icon-512x512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [
      { url: '/icon-192x192.png', sizes: '192x192', type: 'image/png' },
    ],
    other: [
      { rel: 'mask-icon', url: '/safari-pinned-tab.svg', color: '#1f2937' },
    ],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'BPM App',
    startupImage: [
      {
        url: '/apple-touch-startup-image-768x1004.png',
        media: '(device-width: 768px) and (device-height: 1024px)',
      },
      {
        url: '/apple-touch-startup-image-1536x2008.png',
        media: '(device-width: 768px) and (device-height: 1024px) and (-webkit-device-pixel-ratio: 2)',
      },
    ],
  },
  other: {
    'msapplication-TileColor': '#1f2937',
    'msapplication-config': '/browserconfig.xml',
  },
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#1f2937' },
  ],
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" className="h-full">
      <head>
        {/* PWA Meta Tags */}
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="apple-mobile-web-app-title" content="BPM App" />
        <meta name="application-name" content="BPM App" />
        
        {/* Windows Tile */}
        <meta name="msapplication-TileColor" content="#1f2937" />
        <meta name="msapplication-tap-highlight" content="no" />
        
        {/* Preload critical resources */}
        <link rel="preload" href="/manifest.json" as="fetch" crossOrigin="anonymous" />
        
        {/* DNS prefetch for performance */}
        <link rel="dns-prefetch" href="//fonts.googleapis.com" />
        <link rel="dns-prefetch" href="//fonts.gstatic.com" />
        
        {/* Security headers */}
        <meta httpEquiv="X-Content-Type-Options" content="nosniff" />
        <meta httpEquiv="Referrer-Policy" content="origin-when-cross-origin" />
      </head>
      <body className={`${inter.className} h-full bg-gray-50 dark:bg-gray-900`}>
        <div className="min-h-full">
          <main className="relative">
            {children}
          </main>
          
          {/* Install prompt for PWA */}
          <InstallPrompt />
          
          {/* Offline status indicator */}
          <div id="offline-indicator" className="hidden fixed top-0 left-0 right-0 bg-yellow-500 text-black text-center py-2 z-50">
            <span className="text-sm font-medium">You are offline. Some features may be limited.</span>
          </div>
        </div>
        
        {/* Service Worker Registration */}
        <script
          dangerouslySetInnerHTML={{
            __html: `
              if ('serviceWorker' in navigator) {
                window.addEventListener('load', function() {
                  navigator.serviceWorker.register('/sw.js')
                    .then(function(registration) {
                      console.log('SW registered: ', registration);
                      
                      // Check for updates
                      registration.addEventListener('updatefound', function() {
                        const newWorker = registration.installing;
                        if (newWorker) {
                          newWorker.addEventListener('statechange', function() {
                            if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                              // Show update notification
                              if (confirm('New version available! Reload to update?')) {
                                newWorker.postMessage({ type: 'SKIP_WAITING' });
                                window.location.reload();
                              }
                            }
                          });
                        }
                      });
                    })
                    .catch(function(registrationError) {
                      console.log('SW registration failed: ', registrationError);
                    });
                });
                
                // Handle offline/online status
                function updateOnlineStatus() {
                  const indicator = document.getElementById('offline-indicator');
                  if (navigator.onLine) {
                    indicator?.classList.add('hidden');
                  } else {
                    indicator?.classList.remove('hidden');
                  }
                }
                
                window.addEventListener('online', updateOnlineStatus);
                window.addEventListener('offline', updateOnlineStatus);
                updateOnlineStatus();
              }
            `,
          }}
        />
      </body>
    </html>
  )
}