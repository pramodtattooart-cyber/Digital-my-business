'use client';

import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { 
    ChevronRight,
    Sparkles,
    ShieldCheck,
    Zap,
    Briefcase,
    LayoutGrid,
    TrendingUp,
    Wallet,
    Settings,
    UserCircle2,
    Activity,
    ArrowLeft,
    MapPin,
    ArrowRight
} from 'lucide-react';
import { useAppState } from '@/context/app-state-provider';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { ScrollArea } from '@/components/ui/scroll-area';
import { menuData } from '@/lib/menu-data';
import { Button } from '@/components/ui/button';
import Image from 'next/image';
import placeholderImages from '@/lib/placeholder-images.json';

// --- 🔱 SUPREME COLOR MATRIX SYNC 🔱 ---
const colorMap: Record<string, { bg: string, border: string, icon: string, iconBg: string, shadow: string }> = {
    blue: { bg: 'bg-blue-50/60 dark:bg-blue-500/10', border: 'border-blue-600', icon: 'text-blue-600', iconBg: 'bg-blue-100 dark:bg-blue-900/40', shadow: 'shadow-blue-500/20' },
    sky: { bg: 'bg-sky-50/60 dark:bg-sky-400/10', border: 'border-sky-500', icon: 'text-sky-600', iconBg: 'bg-sky-100 dark:bg-sky-900/40', shadow: 'shadow-sky-400/20' },
    indigo: { bg: 'bg-indigo-50/60 dark:bg-indigo-400/10', border: 'border-indigo-600', icon: 'text-indigo-600', iconBg: 'bg-indigo-100 dark:bg-indigo-900/40', shadow: 'shadow-indigo-500/20' },
    purple: { bg: 'bg-purple-50/60 dark:bg-purple-400/10', border: 'border-purple-600', icon: 'text-purple-600', iconBg: 'bg-purple-100 dark:bg-purple-900/40', shadow: 'shadow-purple-500/20' },
    violet: { bg: 'bg-violet-50/60 dark:bg-violet-400/10', border: 'border-violet-600', icon: 'text-violet-600', iconBg: 'bg-violet-100 dark:bg-violet-900/40', shadow: 'shadow-violet-500/20' },
    fuchsia: { bg: 'bg-fuchsia-50/60 dark:bg-fuchsia-400/10', border: 'border-fuchsia-600', icon: 'text-fuchsia-600', iconBg: 'bg-fuchsia-100 dark:bg-fuchsia-900/40', shadow: 'shadow-fuchsia-500/20' },
    pink: { bg: 'bg-pink-50/60 dark:bg-pink-400/10', border: 'border-pink-600', icon: 'text-pink-600', iconBg: 'bg-pink-100 dark:bg-pink-900/40', shadow: 'shadow-pink-500/20' },
    rose: { bg: 'bg-rose-50/60 dark:bg-rose-400/10', border: 'border-rose-600', icon: 'text-rose-600', iconBg: 'bg-rose-100 dark:bg-rose-900/40', shadow: 'shadow-rose-500/20' },
    red: { bg: 'bg-red-50/60 dark:bg-red-400/10', border: 'border-red-600', icon: 'text-red-600', iconBg: 'bg-red-100 dark:bg-red-900/40', shadow: 'shadow-red-500/20' },
    orange: { bg: 'bg-orange-50/60 dark:bg-orange-400/10', border: 'border-orange-500', icon: 'text-orange-600', iconBg: 'bg-orange-100 dark:bg-orange-900/40', shadow: 'shadow-orange-400/20' },
    amber: { bg: 'bg-amber-50/60 dark:bg-amber-400/10', border: 'border-amber-500', icon: 'text-amber-600', iconBg: 'bg-amber-100 dark:bg-amber-900/40', shadow: 'shadow-amber-400/20' },
    yellow: { bg: 'bg-yellow-50/60 dark:bg-yellow-400/10', border: 'border-yellow-500', icon: 'text-yellow-600', iconBg: 'bg-yellow-100 dark:bg-yellow-900/40', shadow: 'shadow-yellow-400/20' },
    lime: { bg: 'bg-lime-50/60 dark:bg-lime-400/10', border: 'border-lime-500', icon: 'text-lime-600', iconBg: 'bg-lime-100 dark:bg-lime-900/40', shadow: 'shadow-lime-400/20' },
    green: { bg: 'bg-green-50/60 dark:bg-green-400/10', border: 'border-green-600', icon: 'text-green-600', iconBg: 'bg-green-100 dark:bg-green-900/40', shadow: 'shadow-green-500/20' },
    emerald: { bg: 'bg-emerald-50/60 dark:bg-emerald-400/10', border: 'border-emerald-600', icon: 'text-emerald-600', iconBg: 'bg-emerald-100 dark:bg-emerald-900/40', shadow: 'shadow-emerald-500/20' },
    teal: { bg: 'bg-teal-50/60 dark:bg-teal-400/10', border: 'border-teal-600', icon: 'text-teal-600', iconBg: 'bg-teal-100 dark:bg-teal-900/40', shadow: 'shadow-teal-500/20' },
    cyan: { bg: 'bg-cyan-50/60 dark:bg-cyan-400/10', border: 'border-cyan-600', icon: 'text-cyan-600', iconBg: 'bg-cyan-100 dark:bg-cyan-900/40', shadow: 'shadow-cyan-500/20' },
    slate: { bg: 'bg-slate-50/60 dark:bg-slate-400/10', border: 'border-slate-600', icon: 'text-slate-600', iconBg: 'bg-slate-100 dark:bg-slate-900/40', shadow: 'shadow-slate-500/20' },
};

/**
 * Status Matrix: V71.5 🔱
 * Improved visibility for Feature Boxes in Dark Mode.
 * Sunhara & Sundar colorful UI Protocol.
 */
export default function HomePage() {
  const { setHomeScreen, t, businessDetails } = useAppState();

  const dukaangoLogo = placeholderImages.logos[0].src;

  const hubCategories = [
    { title: 'Core Business Hub', icon: Zap, color: 'bg-blue-600' },
    { title: 'AI & Media Hub', icon: Sparkles, color: 'bg-pink-600' },
    { title: 'Smart Business Hub', icon: TrendingUp, color: 'bg-emerald-600' },
    { title: 'Client & Service Hub', icon: UserCircle2, color: 'bg-purple-600' },
    { title: 'Advanced Hub', icon: Settings, color: 'bg-slate-700' },
  ];

  const renderCategoryRow = (group: any) => {
    const items = menuData.filter(item => item.category === group.title);
    if (items.length === 0) return null;

    return (
        <section key={group.title} className="space-y-6 animate-in fade-in duration-700 w-full text-left">
            <div className="flex items-center gap-3 px-4 sm:px-6">
                <div className={cn("p-2 sm:p-3 rounded-xl shadow-lg text-white border-2 border-black/10", group.color)}>
                    <group.icon className="w-4 h-4 sm:w-6 h-6" />
                </div>
                <h2 className="text-base sm:text-2xl font-black italic uppercase tracking-tighter text-foreground leading-none">{group.title.toUpperCase()}</h2>
            </div>

            <div className="w-full">
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 sm:gap-8 px-4 sm:px-6 py-4">
                    {items.map((item) => (
                        <FeatureCard key={item.label} item={item} t={t} setHomeScreen={setHomeScreen} />
                    ))}
                </div>
            </div>
        </section>
    );
  };

  return (
    <div className="h-full bg-white dark:bg-[#050505] transition-all duration-500 overflow-x-hidden flex flex-col items-center font-sans text-left">
      <ScrollArea className="w-full h-full no-scrollbar">
        <div className="w-full max-w-[1700px] p-2 sm:p-6 lg:p-12 space-y-12 sm:space-y-20 animate-in fade-in duration-700 mx-auto pb-60">
          
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mb-2 sm:mb-4 px-2">
              <Button 
                onClick={() => setHomeScreen('Home')} 
                variant="outline" 
                className="h-10 sm:h-14 px-4 sm:px-8 border-[2px] sm:border-4 border-black bg-white dark:bg-black font-black uppercase text-[8px] sm:text-xs rounded-xl sm:rounded-2xl shadow-xl hover:bg-red-500 hover:text-white transition-all group"
              >
                  <ArrowLeft className="mr-2 w-3.5 h-3.5 sm:w-5 sm:h-5 group-hover:-translate-x-1 transition-transform" /> BACK TO WELCOME
              </Button>
              <Badge className="bg-blue-600/10 text-blue-500 border-none font-black text-[7px] sm:text-[9px] uppercase tracking-widest px-4 sm:px-6 h-7 sm:h-8 rounded-full animate-pulse">CENTRAL HUB v71.5 PRO</Badge>
          </div>

          <div className="relative overflow-hidden rounded-[1.5rem] sm:rounded-[3.5rem] border-[4px] sm:border-[8px] border-blue-600 bg-white dark:bg-[#161b22] p-4 sm:p-12 shadow-[0_40px_80px_-20px_rgba(0,0,0,0.4)] group flex flex-col md:flex-row items-center justify-between gap-6 sm:gap-10 border-b-[20px] sm:border-b-[40px] border-black">
              <div className="absolute inset-0 bg-gradient-to-r from-blue-600/5 to-transparent"></div>
              <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-10 relative z-10 w-full sm:w-auto text-center sm:text-left">
                  <div className="w-20 h-20 sm:w-36 sm:h-36 rounded-[1.5rem] sm:rounded-[3rem] bg-white border-[4px] sm:border-[10px] border-black p-1.5 sm:p-4 shadow-2xl flex items-center justify-center shrink-0 relative overflow-hidden group-hover:rotate-6 transition-transform">
                      <Image src={businessDetails.logo || dukaangoLogo} alt="Logo" fill className="object-contain p-1.5 sm:p-4" unoptimized />
                  </div>
                  <div className="space-y-1 sm:space-y-3 overflow-hidden">
                      <div className="flex items-center justify-center sm:justify-start gap-2 sm:gap-3">
                        <Badge className="bg-[#00c853] text-black border-none font-black text-[6px] sm:text-[10px] px-3 sm:px-5 py-1 sm:py-2 rounded-lg sm:rounded-xl shadow-lg border-2 border-black">AUTHORIZED NODE ✓</Badge>
                      </div>
                      <h1 className="text-xl sm:text-4xl lg:text-6xl font-black italic uppercase tracking-tighter text-foreground leading-none truncate">{businessDetails.name || 'DIGITAL MY BUSINESS'}</h1>
                      
                      <div className="flex items-center justify-center sm:justify-start gap-2 text-gray-500">
                          <MapPin className="w-3 h-3 sm:w-4 h-4 text-blue-500" />
                          <span className="text-[8px] sm:text-sm font-bold uppercase tracking-widest italic truncate">{businessDetails.address || 'Location Node Pending'}</span>
                      </div>
                  </div>
              </div>
              <div className="flex flex-col sm:flex-row gap-3 sm:gap-6 relative z-10 w-full sm:w-auto justify-center">
                  <Button onClick={() => setHomeScreen('Bill Book')} className="h-12 sm:h-20 px-6 sm:px-12 bg-[#e91e63] hover:bg-pink-700 text-white font-black uppercase text-[8px] sm:text-lg rounded-xl sm:rounded-[2rem] shadow-2xl border-b-6 sm:border-b-[15px] border-pink-950 active:border-b-0 active:translate-y-2 transition-all">NEW BILLING SIGNAL</Button>
              </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-12">
              <StatCard label="TODAY REV" value="₹0" color="text-emerald-500" borderColor="border-emerald-500" icon={TrendingUp} />
              <StatCard label="WEEKLY RECORD" value="₹0" color="text-blue-500" borderColor="border-blue-500" icon={Activity} />
              <StatCard label="MONTH SALES" value="₹0" color="text-pink-600" borderColor="border-pink-600" icon={Wallet} />
          </div>

          <div className="space-y-16 sm:space-y-24 pt-4 sm:pt-8 w-full">
            {hubCategories.map(cat => renderCategoryRow(cat))}
          </div>

          <div className="text-center opacity-30 pt-32 border-t-[4px] border-black/5">
              <p className="text-[10px] sm:text-sm font-black text-gray-500 uppercase tracking-[1.5em] italic leading-none">POWERED BY DIGITAL MY BUSINESS © 2026</p>
          </div>
        </div>
      </ScrollArea>
    </div>
  );
}

function FeatureCard({ item, t, setHomeScreen }: any) {
    const itemColor = (item as any).color || 'blue';
    const cfg = colorMap[itemColor] || colorMap.blue;

    return (
        <Card 
            onClick={() => setHomeScreen(item.label)}
            className={cn(
                "w-full border-[4px] rounded-[1.8rem] sm:rounded-[2.5rem] overflow-hidden transition-all hover:scale-[1.08] shadow-lg group border-b-[12px] sm:border-b-[20px] flex flex-col items-center p-4 sm:p-8 relative cursor-pointer active:translate-y-2 active:shadow-none",
                cfg.bg,
                cfg.border,
                "rotate-[-1deg] hover:rotate-0" 
            )}
        >
            <div className={cn(
                "p-4 sm:p-7 rounded-2xl sm:rounded-[2rem] transition-transform group-hover:rotate-12 shadow-md border-2 border-black/5 mb-3 sm:mb-6",
                cfg.iconBg
            )}>
                <item.icon className={cn("w-6 h-6 sm:w-12 sm:h-12", cfg.icon)} />
            </div>
            
            <div className="text-center overflow-hidden w-full px-1">
                <h4 className="text-[9px] sm:text-[14px] font-black uppercase italic tracking-tighter text-foreground leading-tight truncate">{t(item.label)}</h4>
                <div className="flex items-center justify-center gap-1.5 mt-2 sm:mt-3">
                    <div className={cn("w-1.5 h-1.5 rounded-full animate-pulse", cfg.bg.includes('dark') ? 'bg-white' : cfg.icon.replace('text-', 'bg-'))}></div>
                    <p className={cn("text-[5px] sm:text-[8px] font-black uppercase tracking-widest opacity-60", cfg.icon)}>NEURAL SYNC</p>
                </div>
            </div>

            <div className="mt-6 sm:mt-10 flex justify-center w-full pt-3 sm:pt-6 border-t-2 border-black/5">
                <div className="h-8 sm:h-12 w-full bg-black/5 dark:bg-white/5 rounded-xl flex items-center justify-center gap-2 group-hover:bg-black/10 transition-colors">
                    <span className="text-[7px] sm:text-[10px] font-black uppercase italic text-gray-500">ENTER HUB</span>
                    <ArrowRight className="w-3 h-3 sm:w-5 sm:h-5 text-gray-400 group-hover:translate-x-1 transition-transform" />
                </div>
            </div>
        </Card>
    );
}

function StatCard({ label, value, color, borderColor, icon: Icon }: any) {
    return (
        <Card className={cn(
            "bg-white dark:bg-slate-900/60 border-[4px] border-black rounded-2xl sm:rounded-[3rem] p-6 sm:p-12 shadow-2xl border-b-[15px] sm:border-b-[25px] transition-all hover:scale-[1.03] group overflow-hidden relative text-left h-32 sm:h-56 flex flex-col justify-center",
            borderColor,
            "rotate-[0.5deg] hover:rotate-0"
        )}>
            <div className="absolute top-0 right-0 p-4 sm:p-10 opacity-5 group-hover:opacity-10 transition-opacity"><Icon className="w-20 h-20 sm:w-40 sm:h-40" /></div>
            <div className="space-y-2 sm:space-y-4 relative z-10">
                <p className="text-[8px] sm:text-xs font-black text-gray-500 uppercase tracking-[0.4em] leading-none">{label}</p>
                <h3 className={cn("text-2xl sm:text-6xl font-black italic tracking-tighter leading-none", color)}>{value}</h3>
                <div className="flex items-center gap-2 pt-1 sm:pt-2">
                    <div className="w-2 h-2 sm:w-3 sm:h-3 rounded-full bg-emerald-500 animate-pulse shadow-[0_0_15px_rgba(16,185,129,1)]"></div>
                    <p className="text-[6px] sm:text-[11px] font-black text-emerald-500 uppercase tracking-widest italic">NEURAL SIGNAL ACTIVE</p>
                </div>
            </div>
        </Card>
    );
}
