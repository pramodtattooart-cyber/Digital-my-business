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
    Bot
} from 'lucide-react';
import { useAppState } from '@/context/app-state-provider';
import { useGlobalNavigation } from '@/context/global-navigation-provider';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { ScrollArea } from '@/components/ui/scroll-area';
import { menuData } from '@/lib/menu-data';
import { Button } from '@/components/ui/button';
import Image from 'next/image';
import placeholderImages from '@/lib/placeholder-images.json';
import { isSidebarFeatureVisible } from '@/lib/feature-visibility';

const HUB_PASTEL_TONES = [
  'bg-[#EFF6FF] border-[#2563EB] shadow-[0_5px_0_#2563EB] dark:bg-[#141f33]',
  'bg-[#ECFDF5] border-[#059669] shadow-[0_5px_0_#059669] dark:bg-[#0d261e]',
  'bg-[#FFF1F2] border-[#E11D48] shadow-[0_5px_0_#E11D48] dark:bg-[#261623]',
];

/**
 * Status Matrix: V70.5 🔱
 * Responsive optimized for Mobile, Tab, and Laptop.
 */
export default function HomePage() {
  const { setHomeScreen, t, businessDetails } = useAppState();
  const { goBack } = useGlobalNavigation();

  const dukaangoLogo = placeholderImages.logos[0].src;

  const hubCategories = [
    { title: 'Core Business Hub', icon: Zap, color: 'bg-gradient-to-r from-[#1D4ED8] to-[#2563EB]', borderColor: 'border-[#2563EB]', textColor: 'text-[#2563EB]' },
    { title: 'AI & Media Hub', icon: Sparkles, color: 'bg-gradient-to-r from-[#7C3AED] to-[#EC4899]', borderColor: 'border-[#E11D48]', textColor: 'text-[#E11D48]' },
    { title: 'Smart Business Hub', icon: TrendingUp, color: 'bg-gradient-to-r from-[#0284C7] to-[#059669]', borderColor: 'border-[#059669]', textColor: 'text-[#059669]' },
    { title: 'Client & Service Hub', icon: UserCircle2, color: 'bg-gradient-to-r from-[#9333EA] to-[#F97316]', borderColor: 'border-[#2563EB]', textColor: 'text-[#9333EA]' },
    { title: 'Advanced Hub', icon: Settings, color: 'bg-gradient-to-r from-[#1D4ED8] via-[#7C3AED] to-[#EC4899]', borderColor: 'border-[#2563EB]', textColor: 'text-[#0F172A] dark:text-slate-200' },
  ];

  const renderCategoryRow = (group: any) => {
    const items = menuData.filter(
      (item) =>
        item.category === group.title &&
        isSidebarFeatureVisible(businessDetails?.featureVisibility, item.label)
    );
    if (items.length === 0) return null;

    return (
        <section key={group.title} className="space-y-5 animate-in fade-in duration-700 w-full text-left">
            <div className="flex items-center gap-3 px-2 sm:px-4">
                <div className={cn("p-2.5 sm:p-3 rounded-full border-2 border-white shadow-[0_4px_0_#1E3A8A] text-[#FACC15]", group.color)}>
                    <group.icon className="w-5 h-5 sm:w-6 sm:h-6 stroke-[2.5]" />
                </div>
                <h2 className="text-lg sm:text-2xl font-black italic uppercase tracking-tight text-[#0F172A] dark:text-white leading-none">{group.title.toUpperCase()}</h2>
            </div>

            <div className="w-full">
                {/* 🔱 ADAPTIVE MATRIX GRID - FITS ALL SCREENS 🔱 */}
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4 sm:gap-5 px-2 sm:px-4 py-3">
                    {items.map((item, idx) => (
                        <FeatureCard key={item.label} item={item} group={group} idx={idx} t={t} setHomeScreen={setHomeScreen} />
                    ))}
                </div>
            </div>
        </section>
    );
  };

  return (
    <div className="h-full theme-page-bg transition-all duration-500 overflow-x-hidden flex flex-col items-center font-sans text-left text-foreground">
      <ScrollArea className="w-full h-full no-scrollbar">
        <div className="w-full max-w-[1600px] p-3 sm:p-6 lg:p-10 space-y-8 sm:space-y-12 animate-in fade-in duration-700 mx-auto pb-40">
          
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mb-2 px-2">
              <Button 
                onClick={goBack} 
                variant="outline" 
                className="h-11 sm:h-13 px-5 sm:px-7 theme-btn-3d-soft font-black uppercase text-xs sm:text-sm rounded-full group"
              >
                  <ArrowLeft className="mr-2 w-4 h-4 sm:w-5 sm:h-5 stroke-[2.8] text-primary group-hover:-translate-x-1 transition-transform" /> BACK
              </Button>
              <Badge className="theme-btn-3d border-0 font-black text-[10px] sm:text-xs uppercase tracking-widest px-4 sm:px-6 h-8 rounded-full">BUSINESS HUB</Badge>
          </div>

          <div className="relative overflow-hidden rounded-[24px] theme-card-3d p-5 sm:p-9 group flex flex-col md:flex-row items-center justify-between gap-6">
              <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-7 relative z-10 w-full sm:w-auto text-center sm:text-left">
                  <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-[24px] bg-card border-2 border-primary/40 p-2 shadow-md flex items-center justify-center shrink-0 relative overflow-hidden">
                      <Image src={businessDetails.logo || dukaangoLogo} alt="Logo" fill className="object-contain p-1.5" unoptimized />
                  </div>
                  <div className="space-y-1.5 overflow-hidden">
                      <div className="flex items-center justify-center sm:justify-start gap-2">
                        <Badge className="theme-btn-3d border-0 font-black text-[10px] px-3 py-1 rounded-full">AUTHORIZED NODE ✓</Badge>
                      </div>
                      <h1 className="text-2xl sm:text-4xl font-black italic uppercase tracking-tight theme-gradient-text leading-none truncate">{businessDetails.name || 'DIGITAL MY BUSINESS'}</h1>
                      
                      <div className="flex items-center justify-center sm:justify-start gap-2 text-muted-foreground">
                          <MapPin className="w-4 h-4 text-primary" />
                          <span className="text-xs sm:text-sm font-black uppercase tracking-wider truncate">{businessDetails.address || 'Location Node Pending'}</span>
                      </div>
                  </div>
              </div>
              <div className="flex flex-wrap sm:flex-row gap-3 relative z-10 w-full sm:w-auto justify-center">
                  {isSidebarFeatureVisible(businessDetails?.featureVisibility, 'Special Design AI Agent') && (
                    <Button
                      onClick={() => setHomeScreen('Special Design AI Agent')}
                      className="h-14 sm:h-16 px-7 sm:px-9 theme-btn-3d font-black uppercase text-sm sm:text-base rounded-full inline-flex items-center gap-2.5"
                    >
                      <Bot className="w-5 h-5 stroke-[2.8] text-amber-200" /> AI AGENT
                    </Button>
                  )}
                  {isSidebarFeatureVisible(businessDetails?.featureVisibility, 'Bill Book') && (
                    <Button onClick={() => setHomeScreen('Bill Book')} className="h-14 sm:h-16 px-6 sm:px-8 theme-btn-3d-soft font-black uppercase text-xs sm:text-sm rounded-full">NEW BILLING SIGNAL</Button>
                  )}
              </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
              <StatCard label="TODAY REV" value="₹0" color="text-[#2563EB] dark:text-blue-400" bg="bg-[#EFF6FF] border-[#2563EB] shadow-[0_5px_0_#2563EB]" icon={TrendingUp} />
              <StatCard label="WEEKLY RECORD" value="₹0" color="text-[#059669] dark:text-emerald-400" bg="bg-[#ECFDF5] border-[#059669] shadow-[0_5px_0_#059669]" icon={Activity} />
              <StatCard label="MONTH SALES" value="₹0" color="text-[#E11D48] dark:text-rose-400" bg="bg-[#FFF1F2] border-[#E11D48] shadow-[0_5px_0_#E11D48]" icon={Wallet} />
          </div>

          <div className="space-y-10 sm:space-y-14 pt-2 w-full">
            {hubCategories.map(cat => renderCategoryRow(cat))}
          </div>

          <div className="text-center opacity-70 pt-14 border-t-2 border-[#2563EB]/15">
              <p className="text-xs font-black text-[#0F172A] dark:text-gray-400 uppercase tracking-[0.4em] italic leading-none">POWERED BY DIGITAL MY BUSINESS © 2026</p>
          </div>
        </div>
      </ScrollArea>
    </div>
  );
}

function FeatureCard({ item, group, idx, t, setHomeScreen }: any) {
    const pastelBg = HUB_PASTEL_TONES[idx % HUB_PASTEL_TONES.length];
    return (
        <Card 
            onClick={() => setHomeScreen(item.label)}
            className={cn(
                "w-full cursor-pointer border-2 border-b-[6px] rounded-[24px] overflow-hidden transition-all duration-150 hover:-translate-y-1 active:translate-y-[3px] active:shadow-none group/card flex flex-col items-center p-4 sm:p-5 relative",
                pastelBg
            )}
        >
            <div className="w-13 h-13 sm:w-14 sm:h-14 rounded-2xl bg-white dark:bg-[#0f1419] border-2 border-[#2563EB]/30 shadow-[0_3px_0_rgba(15,23,42,0.12)] flex items-center justify-center transition-transform group-hover/card:scale-105 mb-3">
                <item.icon className={cn("w-6 h-6 sm:w-7 sm:h-7 stroke-[2.6]", group.textColor)} />
            </div>
            
            <div className="text-center overflow-hidden w-full px-1">
                <h4 className="text-[15px] sm:text-[16px] font-black uppercase tracking-[0.02em] text-[#0F172A] dark:text-white leading-tight line-clamp-2">
                    {t(item.label)}
                </h4>
                <div className="flex items-center justify-center gap-1.5 mt-1.5">
                    <div className={cn("w-1.5 h-1.5 rounded-full animate-pulse", group.color)}></div>
                    <p className="text-[10px] font-black uppercase tracking-wider text-[#0F172A]/70 dark:text-slate-300">READY</p>
                </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2 w-full pt-3 border-t border-border/60">
                <Button 
                    variant="ghost" 
                    size="sm" 
                    onClick={(e) => { e.stopPropagation(); setHomeScreen('Home'); }}
                    className="h-9 theme-btn-3d-soft font-black uppercase text-[11px] rounded-full px-2"
                >
                    BACK
                </Button>
                <Button 
                    size="sm" 
                    onClick={(e) => { e.stopPropagation(); setHomeScreen(item.label); }}
                    className="h-9 theme-btn-3d font-black uppercase text-[11px] rounded-full px-2"
                >
                    ENTER <ChevronRight className="ml-0.5 w-3.5 h-3.5 stroke-[3]" />
                </Button>
            </div>
        </Card>
    );
}

function StatCard({ label, value, color, bg, icon: Icon }: any) {
    return (
        <Card className={cn(
            "border-2 border-b-[6px] rounded-[24px] p-5 sm:p-6 transition-all hover:-translate-y-1 group overflow-hidden relative text-left flex flex-col justify-center",
            bg
        )}>
            <div className="absolute top-0 right-0 p-4 opacity-10"><Icon className="w-16 h-16 text-[#0F172A] dark:text-white" /></div>
            <div className="space-y-1.5 relative z-10">
                <p className="text-xs font-black text-[#0F172A]/75 dark:text-slate-300 uppercase tracking-wider leading-none">{label}</p>
                <h3 className={cn("text-2xl sm:text-4xl font-black italic tracking-tight leading-none", color)}>{value}</h3>
                <div className="flex items-center gap-1.5 pt-0.5">
                    <div className="w-2 h-2 rounded-full bg-[#059669]"></div>
                    <p className="text-[10px] font-black text-[#0F172A]/70 dark:text-emerald-400 uppercase tracking-wider">LIVE METRIC</p>
                </div>
            </div>
        </Card>
    );
}
