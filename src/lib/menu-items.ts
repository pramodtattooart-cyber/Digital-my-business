
'use client';

import dynamic from 'next/dynamic';
import { menuData } from './menu-data';
import React from 'react';

function isChunkLoadError(err: unknown): boolean {
  const msg = String((err as any)?.message || err || '');
  return (
    msg.includes('Failed to load chunk') ||
    msg.includes('ChunkLoadError') ||
    msg.includes('Loading chunk') ||
    msg.includes('dynamically imported module')
  );
}

function retryImport<T>(loader: () => Promise<T>, retries = 2, delayMs = 400): () => Promise<T> {
  return async () => {
    let lastError: unknown;
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        return await loader();
      } catch (err) {
        lastError = err;
        if (attempt < retries) {
          await new Promise((resolve) => setTimeout(resolve, delayMs * (attempt + 1)));
        }
      }
    }
    if (typeof window !== 'undefined' && isChunkLoadError(lastError)) {
      try {
        const key = 'dmb_chunk_reload_ts';
        const lastTs = Number(window.sessionStorage.getItem(key) || '0');
        if (Date.now() - lastTs > 15000) {
          window.sessionStorage.setItem(key, String(Date.now()));
          window.location.reload();
          return new Promise<T>(() => {});
        }
      } catch {
        // Fall through to error boundary if storage is unavailable
      }
    }
    throw lastError;
  };
}

// Dynamic imports to prevent circular dependency issues and maintain performance
const HomePage = dynamic(retryImport(() => import('@/components/app/home-page')), { ssr: false });
const IntroScreen = dynamic(retryImport(() => import('@/components/app/intro-screen')), { ssr: false });
const AiChatPage = dynamic(retryImport(() => import('@/components/app/ai-chat-page')), { ssr: false });
const BillBookPage = dynamic(retryImport(() => import('@/components/app/bill-book-page')), { ssr: false });
const PurchaseRegisterPage = dynamic(retryImport(() => import('@/components/app/purchase-register-page')), { ssr: false });
const CatalogPage = dynamic(retryImport(() => import('@/components/app/catalog-page')), { ssr: false });
const ClientBookPage = dynamic(retryImport(() => import('@/components/app/client-book-page')), { ssr: false });
const DailyReportPage = dynamic(retryImport(() => import('@/components/app/daily-report-page')), { ssr: false });
const FinancePage = dynamic(retryImport(() => import('@/components/app/finance-page')), { ssr: false });
const StudioPage = dynamic(retryImport(() => import('@/components/app/studio-page')), { ssr: false });
const DrawingsPage = dynamic(retryImport(() => import('@/components/app/drawings-page')), { ssr: false });
const DigitalAlbumPage = dynamic(retryImport(() => import('@/components/app/digital-album-page')), { ssr: false });
const AutoPostPage = dynamic(retryImport(() => import('@/components/app/auto-post-page')), { ssr: false });
const ConsultationPage = dynamic(retryImport(() => import('@/components/app/consultation-page')), { ssr: false });
const ServiceBookPage = dynamic(retryImport(() => import('@/components/app/service-book-page')), { ssr: false });
const CalendarPage = dynamic(retryImport(() => import('@/components/app/calendar-page')), { ssr: false });
const NotesPage = dynamic(retryImport(() => import('@/components/app/notes-page')), { ssr: false });
const TasksPage = dynamic(retryImport(() => import('@/components/app/tasks-page')), { ssr: false });
const CalculatorPage = dynamic(retryImport(() => import('@/components/app/calculator-page')), { ssr: false });
const WatchPage = dynamic(retryImport(() => import('@/components/app/watch-page')), { ssr: false });
const PasswordsPage = dynamic(retryImport(() => import('@/components/app/passwords-page')), { ssr: false });
const StaffManagementPage = dynamic(retryImport(() => import('@/components/app/staff-management-page')), { ssr: false });
const SettingsPage = dynamic(retryImport(() => import('@/components/app/settings-page')), { ssr: false });
const ProVersionPage = dynamic(retryImport(() => import('@/components/app/pro-version-page')), { ssr: false });
const VendorPromoPage = dynamic(retryImport(() => import('@/components/app/vendor-promo-page')), { ssr: false });
const VisualCounterPage = dynamic(retryImport(() => import('@/components/app/visual-counter-page')), { ssr: false });
const ChatPage = dynamic(retryImport(() => import('@/components/app/chat-page')), { ssr: false });
const WorkerDashboardPage = dynamic(retryImport(() => import('@/components/app/worker-dashboard')), { ssr: false });
const ProfilePage = dynamic(retryImport(() => import('@/app/profile/page')), { ssr: false });
const VendorWalletPage = dynamic(retryImport(() => import('@/components/app/vendor-wallet-page')), { ssr: false });
const FeatureLock = dynamic(retryImport(() => import('@/components/app/feature-lock')), { ssr: false });
const DukaangoHubPage = dynamic(retryImport(() => import('@/components/app/dukaango-hub-page')), { ssr: false });
const SpecialDesignAiAgentPage = dynamic(retryImport(() => import('@/components/app/special-design-ai-agent-page')), { ssr: false });
const JobHousePage = dynamic(retryImport(() => import('@/components/app/job-house-page')), { ssr: false });

/**
 * WrapLock - Higher Order Component pattern using React.createElement
 * This avoids JSX syntax in a .ts file, preventing build errors.
 */
const WrapLock = (component: any, label: string) => {
    return function WrappedComponent() {
        return React.createElement(
            FeatureLock,
            { featureLabel: label },
            React.createElement(component, null)
        );
    };
};

const componentMap: Record<string, React.ComponentType> = {
  'Home': IntroScreen,
  'Business Hub': HomePage,
  'Dukaango Cloud Hub': DukaangoHubPage,
  'Supreme AI Assistant': WrapLock(AiChatPage, 'Supreme AI Assistant'),
  'Bill Book': BillBookPage,
  'Purchase Register': WrapLock(PurchaseRegisterPage, 'Purchase Register'),
  'Catalog': CatalogPage,
  'Promotion Hub': WrapLock(VendorPromoPage, 'Promotion Hub'),
  'Client Book': ClientBookPage,
  'Daily Report': WrapLock(DailyReportPage, 'Daily Report'),
  'Finance': WrapLock(FinancePage, 'Finance'),
  'Job House': JobHousePage,
  'My Catalogue': StudioPage,
  'AI Design Studio': WrapLock(DrawingsPage, 'AI Design Studio'),
  'Special Design AI Agent': SpecialDesignAiAgentPage,
  'Digital Album': DigitalAlbumPage,
  'Multi Social Media Post': WrapLock(AutoPostPage, 'Multi Social Media Post'),
  'Booking': WrapLock(ConsultationPage, 'Booking'), // Updated key from Consultation to Booking
  'Service Book': ServiceBookPage,
  'Appointments': CalendarPage,
  'Diary / Notes': NotesPage,
  'Tasks': TasksPage,
  'Documents': dynamic(retryImport(() => import('@/components/app/documents-page')), { ssr: false }),
  'Reminders': dynamic(retryImport(() => import('@/components/app/reminders-page')), { ssr: false }),
  'Stock Management': dynamic(retryImport(() => import('@/components/app/stock-management-page')), { ssr: false }),
  'Weather': dynamic(retryImport(() => import('@/components/app/weather-page')), { ssr: false }),
  'Calculator': CalculatorPage,
  'Watch': WatchPage,
  'My Vault': PasswordsPage,
  'Staff Management': StaffManagementPage,
  'Settings': SettingsPage,
  'AI Visual Counter': WrapLock(VisualCounterPage, 'AI Visual Counter'),
  'PRO version': ProVersionPage,
  'Chat': ChatPage,
  'Profile': ProfilePage,
  'Worker Hub': WorkerDashboardPage,
  'My Wallet': VendorWalletPage,
  'Logout': () => null,
};

export type MenuItem = {
  label: string;
  icon: any;
  content: React.ComponentType;
  category: string;
};

export const menuItems: MenuItem[] = menuData.map(item => ({
  ...item,
  content: componentMap[item.label] || (() => null)
}));
