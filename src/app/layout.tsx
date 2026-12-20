import type { Metadata } from 'next';
import { Toaster } from '@/components/ui/toaster';
import './globals.css';
import { ThemeProvider } from '@/components/theme-provider';
import { AppStateProvider } from '@/context/app-state-provider';
import { FirebaseClientProvider } from '@/firebase';

export const metadata: Metadata = {
  metadataBase: new URL('https://proshahouse.com'),
  title: 'Digital My Business — Build • Bill • Manage • Grow',
  description: 'Business Profile, Website Builder, Billing Tools (Bill Book), Data Management, and Business Dashboard.',
  alternates: {
    canonical: 'https://proshahouse.com',
  },
  icons: {
    icon: '/assets/aistudio/c299568e-4e7b-4333-b4bf-97e7e6fbcdbe_ddf81ac2.png',
    apple: '/assets/aistudio/c299568e-4e7b-4333-b4bf-97e7e6fbcdbe_ddf81ac2.png',
  },
  openGraph: {
    url: 'https://proshahouse.com',
    siteName: 'Prosha House — Digital My Business',
    title: 'Digital My Business — Build • Bill • Manage • Grow',
    description: 'Manage your business with smart billing, website builder, data management, and dashboard.',
    images: ['/assets/aistudio/c299568e-4e7b-4333-b4bf-97e7e6fbcdbe_ddf81ac2.png'],
  },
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
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;700;900&display=swap" rel="stylesheet" />
        <link href="https://fonts.googleapis.com/css2?family=Roboto:wght@400;500;700;900&display=swap" rel="stylesheet" />
      </head>
      <body className="font-body antialiased min-h-screen bg-background text-foreground">
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          enableSystem
        >
          {/* IMPORTANT: FirebaseClientProvider MUST wrap AppStateProvider because AppStateProvider uses useFirebase hooks */}
          <FirebaseClientProvider>
            <AppStateProvider>
              {children}
              <Toaster />
            </AppStateProvider>
          </FirebaseClientProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}