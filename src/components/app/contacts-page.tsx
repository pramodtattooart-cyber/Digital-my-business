import {
  BookOpen,
  Notebook,
  ListTodo,
  Folder,
  AlarmClock,
  Calendar,
  CloudSun,
  Contact,
  KeyRound,
  Image as ImageIcon,
  Archive,
  Settings,
  Gem,
  Power,
  Receipt,
  PenTool,
  Home,
  Share2,
  Video,
  Calculator,
  Watch,
  LayoutGrid,
  Store,
  Users,
  Warehouse,
  LucideIcon,
  MessageSquare,
  BookHeart,
  MonitorPlay,
  Building,
  FileText,
  Landmark,
  Badge,
} from 'lucide-react';
import HomePage from '@/components/app/home-page';
import BillBookPage from '@/components/app/bill-book-page';
import AutoPostPage from '@/components/app/auto-post-page';
import ClientBookPage from '@/components/app/client-book-page';
import ServiceBookPage from '@/components/app/service-book-page';
import CalendarPage from '@/components/app/calendar-page';
import DiaryPage from '@/components/app/notes-page';
import TasksPage from '@/components/app/tasks-page';
import CatalogPage from '@/components/app/catalog-page';
import DocumentsPage from '@/components/app/documents-page';
import RemindersPage from '@/components/app/reminders-page';
import StockManagementPage from '@/components/app/stock-management-page';
import WeatherPage from '@/components/app/weather-page';
import PasswordsPage from '@/components/app/passwords-page';
import DrawingsPage from '@/components/app/drawings-page';
import CalculatorPage from '@/components/app/calculator-page';
import WatchPage from '@/components/app/watch-page';
import StaffManagementPage from '@/components/app/staff-management-page';
import BackupPage from '@/components/app/backup-page';
import SettingsPage from '@/components/app/settings-page';
import ProVersionPage from '@/components/app/pro-version-page';
import PlaceholderPage from '@/components/app/placeholder-page';
import StudioPage from '@/components/app/studio-page';


export type MenuItem = {
  label: string;
  icon: LucideIcon | React.ComponentType<{ className?: string }>;
  content: React.ComponentType;
};

export const menuItems: MenuItem[] = [
  {
    label: 'Home',
    icon: Home,
    content: HomePage,
  },
  {
    label: 'My Dukaan',
    icon: Store,
    content: StudioPage,
  },
  {
    label: 'Bill Book',
    icon: Receipt,
    content: BillBookPage,
  },
  {
    label: 'Chat',
    icon: MessageSquare,
    content: PlaceholderPage,
  },
  {
    label: 'Multi Social Media Post',
    icon: Share2,
    content: AutoPostPage,
  },
  {
    label: 'Client Book',
    icon: Contact,
    content: ClientBookPage,
  },
  {
    label: 'Consultation',
    icon: Users,
    content: PlaceholderPage,
  },
  {
    label: 'Service Book',
    icon: BookHeart,
    content: ServiceBookPage,
  },
  {
    label: 'Online Classes',
    icon: MonitorPlay,
    content: PlaceholderPage,
  },
  {
    label: 'Offline Classes',
    icon: Building,
    content: PlaceholderPage,
  },
  {
    label: 'Appointments',
    icon: Calendar,
    content: CalendarPage,
  },
  {
    label: 'Daily Report',
    icon: FileText,
    content: PlaceholderPage,
  },
  {
    label: 'Finance',
    icon: Landmark,
    content: PlaceholderPage,
  },
  {
    label: 'ID Card',
    icon: Badge,
    content: PlaceholderPage,
  },
  {
    label: 'Diary / Notes',
    icon: BookOpen,
    content: DiaryPage,
  },
  {
    label: 'Tasks',
    icon: ListTodo,
    content: TasksPage,
  },
  {
    label: 'Catalog',
    icon: LayoutGrid,
    content: CatalogPage,
  },
  {
    label: 'Documents',
    icon: Folder,
    content: DocumentsPage,
  },
  {
    label: 'Reminders',
    icon: AlarmClock,
    content: RemindersPage,
  },
  {
    label: 'Stock Management',
    icon: Warehouse,
    content: StockManagementPage,
  },
  {
    label: 'Weather',
    icon: CloudSun,
    content: WeatherPage,
  },
  {
    label: 'Passwords',
    icon: KeyRound,
    content: PasswordsPage,
  },
  {
    label: 'Drawings',
    icon: PenTool,
    content: DrawingsPage,
  },
  {
    label: 'Calculator',
    icon: Calculator,
    content: CalculatorPage,
  },
  {
    label: 'Watch',
    icon: Watch,
    content: WatchPage,
  },
   {
    label: 'Staff Management',
    icon: Users,
    content: StaffManagementPage,
  },
  {
    label: 'Backup',
    icon: Archive,
    content: BackupPage,
  },
  {
    label: 'Settings',
    icon: Settings,
    content: SettingsPage,
  },
  {
    label: 'PRO version',
    icon: Gem,
    content: ProVersionPage,
  },
  {
    label: 'Exit',
    icon: Power,
    content: () => null, // This won't be rendered, click is handled in sidebar
  },
];