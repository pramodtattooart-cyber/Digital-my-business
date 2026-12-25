import type { Metadata, Viewport } from 'next';
import { Toaster } from '@/components/ui/toaster';
import './globals.css';
import { ThemeProvider } from '@/components/theme-provider';
import { AppStateProvider } from '@/context/app-state-provider';
import { FirebaseClientProvider } from '@/firebase';
import { GlobalSystemShell } from '@/components/global/global-system-shell';

export const viewport: Viewport = {
  themeColor: '#0284C7',
  width: 'device-width',
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL('https://proshahouse.com'),
  title: 'Digital My Business — Build • Bill • Manage • Grow',
  description: 'Business Profile, Website Builder, Billing Tools (Bill Book), Data Management, and Business Dashboard.',
  alternates: {
    canonical: 'https://proshahouse.com',
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'MyBusiness',
  },
  icons: {
    icon: [
      { url: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' },
      { url: '/pwa-512x512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
  openGraph: {
    type: 'website',
    url: 'https://proshahouse.com',
    siteName: 'Digital My Business',
    title: 'Digital My Business — Build • Bill • Manage • Grow',
    description: 'Manage your business with smart billing, website builder, Google SEO booster, data management, and dashboard.',
    images: ['/pwa-512x512.png'],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Digital My Business — Build • Bill • Manage • Grow',
    description: 'Manage your business with smart billing, website builder, Google SEO booster, and live business dashboard.',
    images: ['/pwa-512x512.png'],
  },
};

const ROOT_JSON_LD = {
  '@context': 'https://schema.org',
  '@type': 'WebApplication',
  name: 'Digital My Business',
  applicationCategory: 'BusinessApplication',
  operatingSystem: 'All',
  url: 'https://proshahouse.com',
  description:
    'Business Profile, Website Builder, Billing Tools (Bill Book), Local Google SEO Booster, and Vendor Management Dashboard.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&family=Bebas+Neue&family=Cinzel:wght@600;700;800&family=DM+Serif+Display&family=Lora:wght@400;600;700&family=Montserrat:wght@400;500;600;700;800&family=Oswald:wght@500;600;700&family=Playfair+Display:wght@600;700;800&family=Poppins:wght@400;500;600;700;800&family=Roboto:wght@400;500;700&display=swap" rel="stylesheet" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(ROOT_JSON_LD) }}
        />
      </head>
      <body suppressHydrationWarning className="font-body antialiased min-h-screen bg-background text-foreground">
        <ThemeProvider
          attribute="class"
          defaultTheme="light"
          enableSystem={false}
        >
          {/* IMPORTANT: FirebaseClientProvider MUST wrap AppStateProvider because AppStateProvider uses useFirebase hooks */}
          <FirebaseClientProvider>
            <AppStateProvider>
              <GlobalSystemShell>
                {children}
              </GlobalSystemShell>
              <Toaster />
            </AppStateProvider>
          </FirebaseClientProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}