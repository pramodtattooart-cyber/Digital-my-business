
'use client';

import dynamic from 'next/dynamic';
import { menuData } from './menu-data';
import React from 'react';

// Dynamic imports to prevent circular dependency issues and maintain performance
const HomePage = dynamic(() => import('@/components/app/home-page'), { ssr: false });
const IntroScreen = dynamic(() => import('@/components/app/intro-screen'), { ssr: false });
const AiChatPage = dynamic(() => import('@/components/app/ai-chat-page'), { ssr: false });
const BillBookPage = dynamic(() => import('@/components/app/bill-book-page'), { ssr: false });
const PurchaseRegisterPage = dynamic(() => import('@/components/app/purchase-register-page'), { ssr: false });
const CatalogPage = dynamic(() => import('@/components/app/catalog-page'), { ssr: false });
const ClientBookPage = dynamic(() => import('@/components/app/client-book-page'), { ssr: false });
const DailyReportPage = dynamic(() => import('@/components/app/daily-report-page'), { ssr: false });
const FinancePage = dynamic(() => import('@/components/app/finance-page'), { ssr: false });
const JobHousePage = dynamic(() => import('@/components/app/job-house-page'), { ssr: false });
const AmbassadorDashboardPage = dynamic(() => import('@/components/app/ambassador-dashboard'), { ssr: false });
const StudioPage = dynamic(() => import('@/components/app/studio-page'), { ssr: false });
const DrawingsPage = dynamic(() => import('@/components/app/drawings-page'), { ssr: false });
const DigitalAlbumPage = dynamic(() => import('@/components/app/digital-album-page'), { ssr: false });
const AutoPostPage = dynamic(() => import('@/components/app/auto-post-page'), { ssr: false });
const ConsultationPage = dynamic(() => import('@/components/app/consultation-page'), { ssr: false });
const ServiceBookPage = dynamic(() => import('@/components/app/service-book-page'), { ssr: false });
const CalendarPage = dynamic(() => import('@/components/app/calendar-page'), { ssr: false });
const NotesPage = dynamic(() => import('@/components/app/notes-page'), { ssr: false });
const TasksPage = dynamic(() => import('@/components/app/tasks-page'), { ssr: false });
const CalculatorPage = dynamic(() => import('@/components/app/calculator-page'), { ssr: false });
const WatchPage = dynamic(() => import('@/components/app/watch-page'), { ssr: false });
const PasswordsPage = dynamic(() => import('@/components/app/passwords-page'), { ssr: false });
const StaffManagementPage = dynamic(() => import('@/components/app/staff-management-page'), { ssr: false });
const SettingsPage = dynamic(() => import('@/components/app/settings-page'), { ssr: false });
const ProVersionPage = dynamic(() => import('@/components/app/pro-version-page'), { ssr: false });
const VendorPromoPage = dynamic(() => import('@/components/app/vendor-promo-page'), { ssr: false });
const VisualCounterPage = dynamic(() => import('@/components/app/visual-counter-page'), { ssr: false });
const ChatPage = dynamic(() => import('@/components/app/chat-page'), { ssr: false });
const WorkerDashboardPage = dynamic(() => import('@/components/app/worker-dashboard'), { ssr: false });
const ProfilePage = dynamic(() => import('@/app/profile/page'), { ssr: false });
const VendorWalletPage = dynamic(() => import('@/components/app/vendor-wallet-page'), { ssr: false });
const FeatureLock = dynamic(() => import('@/components/app/feature-lock'), { ssr: false });
const DukaangoHubPage = dynamic(() => import('@/components/app/dukaango-hub-page'), { ssr: false });
const SpecialDesignAiAgentPage = dynamic(() => import('@/components/app/special-design-ai-agent-page'), { ssr: false });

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
  'Ambassador Dashboard': AmbassadorDashboardPage,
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
  'Documents': dynamic(() => import('@/components/app/documents-page'), { ssr: false }),
  'Reminders': dynamic(() => import('@/components/app/reminders-page'), { ssr: false }),
  'Stock Management': dynamic(() => import('@/components/app/stock-management-page'), { ssr: false }),
  'Weather': dynamic(() => import('@/components/app/weather-page'), { ssr: false }),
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
