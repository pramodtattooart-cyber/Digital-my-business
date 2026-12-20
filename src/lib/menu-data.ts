
'use client';

import {
  BookOpen,
  ListTodo,
  Calendar,
  Contact,
  FileText,
  Home,
  Share2,
  Calculator,
  LayoutGrid,
  Store,
  Users,
  MessageSquare,
  BookHeart,
  Landmark,
  ShieldCheck,
  Briefcase,
  PenTool,
  BookImage,
  UserCog,
  Binary,
  Wand2,
  Building2,
  FilePlus,
  Rocket,
  Megaphone,
  ShoppingBag,
  Lock,
  Clapperboard,
  Settings,
  Power,
  Receipt,
  UserCheck,
  Wallet,
  User,
  ShoppingCart,
  Scissors,
  Film,
  Globe,
  PlusCircle,
  FileSearch,
  Layout,
  UserCircle2,
  TrendingUp,
  Clock,
  Search,
  Package,
  Utensils,
  CheckCircle2,
  Smartphone,
  BadgeCheck,
  Ruler,
  Archive,
  CloudSun,
  AlarmClock,
  Folder,
  Notebook,
  KeyRound,
  ShieldAlert,
  BarChart3,
  SearchCode,
  Cloud,
  Globe2,
  Link2,
  Bot
} from 'lucide-react';

export type MenuDataItem = {
  label: string;
  icon: any;
  category: string;
  description: string;
  color: string;
};

export const menuData: MenuDataItem[] = [
  // 🔱 TOP PRIORITY NODES - AS PER USER REQUEST 🔱
  { label: 'Bill Book', icon: Receipt, category: 'Core Business Hub', description: 'Invoices & Payments', color: 'blue' },
  { label: 'My Catalogue', icon: ShoppingBag, category: 'AI & Media Hub', description: 'Online Store', color: 'rose' },
  { label: 'Catalog', icon: LayoutGrid, category: 'Core Business Hub', description: 'Catalog Manage', color: 'violet' },
  { label: 'Appointments', icon: Calendar, category: 'Client & Service Hub', description: 'Schedule Slots', color: 'sky' },
  { label: 'Booking', icon: UserCircle2, category: 'Client & Service Hub', description: 'Client Booking Node', color: 'green' }, // Renamed from Consultation
  
  // MAIN HUB NODES
  { label: 'Home', icon: Home, category: 'MAIN HUB', description: 'Return to initial hub', color: 'sky' },
  { label: 'Business Hub', icon: LayoutGrid, category: 'MAIN HUB', description: 'Command Center', color: 'indigo' },
  
  // CORE BUSINESS HUB
  { label: 'Purchase Register', icon: ShoppingCart, category: 'Core Business Hub', description: 'Stock Inflow', color: 'emerald' },
  { label: 'Promotion Hub', icon: Megaphone, category: 'Core Business Hub', description: 'Ads & Offers', color: 'orange' },
  { label: 'Client Book', icon: Contact, category: 'Core Business Hub', description: 'Customer CRM', color: 'pink' },
  
  // AI & MEDIA HUB
  { label: 'Chat', icon: MessageSquare, category: 'AI & Media Hub', description: 'Messenger', color: 'blue' },
  { label: 'AI Design Studio', icon: PenTool, category: 'AI & Media Hub', description: 'Poster Builder', color: 'fuchsia' },
  { label: 'Special Design AI Agent', icon: Bot, category: 'AI & Media Hub', description: 'Special AI Agent', color: 'pink' },
  { label: 'Digital Album', icon: BookImage, category: 'AI & Media Hub', description: 'Flip-Book', color: 'cyan' },
  { label: 'Multi Social Media Post', icon: Share2, category: 'AI & Media Hub', description: 'Broadcast', color: 'amber' },
  
  // SMART BUSINESS HUB
  { label: 'Daily Report', icon: TrendingUp, category: 'Smart Business Hub', description: 'Analytics', color: 'red' },
  { label: 'Finance', icon: Wallet, category: 'Smart Business Hub', description: 'Ledger Hub', color: 'yellow' },
  { label: 'Job House', icon: Briefcase, category: 'Smart Business Hub', description: 'Hiring Hub', color: 'purple' },
  { label: 'Ambassador Dashboard', icon: Rocket, category: 'Smart Business Hub', description: 'Affiliate Hub', color: 'blue' },
  
  // CLIENT & SERVICE HUB
  { label: 'Service Book', icon: Settings, category: 'Client & Service Hub', description: 'Log Book', color: 'pink' },
  { label: 'AI Visual Counter', icon: Binary, category: 'Client & Service Hub', description: 'Neural Counter', color: 'lime' },
  
  // ADVANCED HUB
  { label: 'Diary / Notes', icon: BookOpen, category: 'Advanced Hub', description: 'Journal', color: 'purple' },
  { label: 'Tasks', icon: ListTodo, category: 'Advanced Hub', description: 'To-Do List', color: 'red' },
  { label: 'Calculator', icon: Calculator, category: 'Advanced Hub', description: 'Math Hub', color: 'teal' },
  { label: 'Watch', icon: Clock, category: 'Advanced Hub', description: 'Timers', color: 'blue' },
  { label: 'My Vault', icon: Lock, category: 'Advanced Hub', description: 'Secure Data', color: 'yellow' },
  { label: 'Staff Management', icon: Users, category: 'Advanced Hub', description: 'Team Control', color: 'pink' },
  { label: 'Settings', icon: Settings, category: 'Advanced Hub', description: 'Configuration', color: 'slate' },
  { label: 'Profile', icon: User, category: 'Advanced Hub', description: 'User Node', color: 'blue' },
  
  // WALLET & SUBSCRIPTION
  { label: 'My Wallet', icon: Wallet, category: 'Smart Business Hub', description: 'Earnings & Payouts', color: 'emerald' },
  { label: 'PRO version', icon: BadgeCheck, category: 'Advanced Hub', description: 'Upgrade Plan', color: 'amber' },

  // EXTRA MODULES
  { label: 'Documents', icon: Folder, category: 'Advanced Hub', description: 'File Vault', color: 'cyan' },
  { label: 'Reminders', icon: AlarmClock, category: 'Advanced Hub', description: 'Alerts', color: 'fuchsia' },
  { label: 'Weather', icon: CloudSun, category: 'Advanced Hub', description: 'Live Sync', color: 'sky' },
  { label: 'Backup', icon: Archive, category: 'Advanced Hub', description: 'Data Snap', color: 'indigo' },
  { label: 'Measure', icon: Ruler, category: 'Advanced Hub', description: 'Size Node', color: 'teal' }
];
