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
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { ScrollArea } from '@/components/ui/scroll-area';
import { menuData } from '@/lib/menu-data';
import { Button } from '@/components/ui/button';
import Image from 'next/image';
import placeholderImages from '@/lib/placeholder-images.json';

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

  const dukaangoLogo = placeholderImages.logos[0].src;

  const hubCategories = [
    { title: 'Core Business Hub', icon: Zap, color: 'bg-gradient-to-r from-[#1D4ED8] to-[#2563EB]', borderColor: 'border-[#2563EB]', textColor: 'text-[#2563EB]' },
    { title: 'AI & Media Hub', icon: Sparkles, color: 'bg-gradient-to-r from-[#7C3AED] to-[#EC4899]', borderColor: 'border-[#E11D48]', textColor: 'text-[#E11D48]' },
    { title: 'Smart Business Hub', icon: TrendingUp, color: 'bg-gradient-to-r from-[#0284C7] to-[#059669]', borderColor: 'border-[#059669]', textColor: 'text-[#059669]' },
    { title: 'Client & Service Hub', icon: UserCircle2, color: 'bg-gradient-to-r from-[#9333EA] to-[#F97316]', borderColor: 'border-[#2563EB]', textColor: 'text-[#9333EA]' },
    { title: 'Advanced Hub', icon: Settings, color: 'bg-gradient-to-r from-[#1D4ED8] via-[#7C3AED] to-[#EC4899]', borderColor: 'border-[#2563EB]', textColor: 'text-[#0F172A] dark:text-slate-200' },
  ];

  const renderCategoryRow = (group: any) => {
    const items = menuData.filter(item => item.category === group.title);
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
    <div className="h-full bg-[#F8FAFC] dark:from-[#0d1117] dark:via-[#0d1117] dark:to-[#0d1117] transition-all duration-500 overflow-x-hidden flex flex-col items-center font-sans text-left text-[#0F172A]">
      <ScrollArea className="w-full h-full no-scrollbar">
        <div className="w-full max-w-[1600px] p-3 sm:p-6 lg:p-10 space-y-8 sm:space-y-12 animate-in fade-in duration-700 mx-auto pb-40">
          
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mb-2 px-2">
              <Button 
                onClick={() => setHomeScreen('Home')} 
                variant="outline" 
                className="h-11 sm:h-13 px-5 sm:px-7 border-2 border-[#2563EB] bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#0F172A] dark:bg-black font-black uppercase text-xs sm:text-sm rounded-full shadow-[0_4px_0_#1E3A8A] hover:-translate-y-0.5 active:translate-y-[3px] active:shadow-none transition-all group"
              >
                  <ArrowLeft className="mr-2 w-4 h-4 sm:w-5 sm:h-5 stroke-[2.8] text-[#2563EB] group-hover:-translate-x-1 transition-transform" /> BACK TO OVERVIEW
              </Button>
              <Badge className="bg-gradient-to-r from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] text-white border border-[#1E3A8A] font-black text-[10px] sm:text-xs uppercase tracking-widest px-4 sm:px-6 h-8 rounded-full shadow-[0_4px_0_#1E3A8A]">ALL MODULES · 3D HUB</Badge>
          </div>

          <div className="relative overflow-hidden rounded-[24px] border-2 border-b-[6px] border-[#2563EB] bg-[#EFF6FF] dark:bg-[#142336] p-5 sm:p-9 shadow-[0_6px_0_rgba(37,99,235,0.12)] group flex flex-col md:flex-row items-center justify-between gap-6">
              <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-7 relative z-10 w-full sm:w-auto text-center sm:text-left">
                  <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-[24px] bg-white border-2 border-[#2563EB] p-2 shadow-[0_4px_0_#1E3A8A] flex items-center justify-center shrink-0 relative overflow-hidden">
                      <Image src={businessDetails.logo || dukaangoLogo} alt="Logo" fill className="object-contain p-1.5" unoptimized />
                  </div>
                  <div className="space-y-1.5 overflow-hidden">
                      <div className="flex items-center justify-center sm:justify-start gap-2">
                        <Badge className="bg-gradient-to-r from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] text-white font-black text-[10px] px-3 py-1 rounded-full shadow-[0_2px_0_#1E3A8A]">AUTHORIZED NODE ✓</Badge>
                      </div>
                      <h1 className="text-2xl sm:text-4xl font-black italic uppercase tracking-tight bg-gradient-to-r from-[#0284C7] via-[#9333EA] to-[#F97316] bg-clip-text text-transparent drop-shadow-[0_2px_0_rgba(15,23,42,0.1)] leading-none truncate">{businessDetails.name || 'SUPREME HUB'}</h1>
                      
                      <div className="flex items-center justify-center sm:justify-start gap-2 text-[#0F172A]/80 dark:text-slate-300">
                          <MapPin className="w-4 h-4 text-[#2563EB]" />
                          <span className="text-xs sm:text-sm font-black uppercase tracking-wider truncate">{businessDetails.address || 'Location Node Pending'}</span>
                      </div>
                  </div>
              </div>
              <div className="flex flex-wrap sm:flex-row gap-3 relative z-10 w-full sm:w-auto justify-center">
                  <Button
                    onClick={() => setHomeScreen('Special Design AI Agent')}
                    className="h-14 sm:h-16 px-7 sm:px-9 bg-gradient-to-r from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] hover:brightness-105 text-white font-black uppercase text-sm sm:text-base rounded-full border border-[#1E3A8A] shadow-[0_4px_0_#1E3A8A] active:translate-y-[3px] active:shadow-none transition-all inline-flex items-center gap-2.5"
                  >
                    <Bot className="w-5 h-5 stroke-[2.8] text-[#FACC15]" /> AI AGENT
                  </Button>
                  <Button onClick={() => setHomeScreen('Bill Book')} className="h-14 sm:h-16 px-6 sm:px-8 bg-gradient-to-r from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] hover:brightness-105 text-white font-black uppercase text-xs sm:text-sm rounded-full border border-[#1E3A8A] shadow-[0_4px_0_#1E3A8A] active:translate-y-[3px] active:shadow-none transition-all">NEW BILLING SIGNAL</Button>
              </div>
          </div>

          {/* BIG FEATURED SPECIAL DESIGN AI AGENT 3D PATTI */}
          <button
            type="button"
            onClick={() => setHomeScreen('Special Design AI Agent')}
            className="group w-full rounded-[24px] bg-[#ECFDF5] dark:bg-[#0d261e] border-2 border-b-[6px] border-[#059669] shadow-[0_5px_0_rgba(5,150,105,0.12)] hover:-translate-y-1 active:translate-y-[3px] px-6 py-5 sm:py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-left transition-all"
          >
            <div className="flex items-center gap-4 min-w-0">
              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-br from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] border-2 border-[#1E3A8A] shadow-[0_4px_0_#1E3A8A] flex items-center justify-center shrink-0">
                <Bot className="w-8 h-8 text-[#FACC15] stroke-[2.6]" />
              </div>
              <div className="min-w-0 space-y-1">
                <span className="inline-block px-3 py-0.5 rounded-full bg-gradient-to-r from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] text-white text-[10px] font-black uppercase tracking-[0.15em]">
                  AI AGENT · SPECIAL MODULE
                </span>
                <h2 className="text-xl sm:text-3xl font-black italic uppercase tracking-tight leading-none drop-shadow-[0_2px_0_rgba(15,23,42,0.1)]">
                  <span className="text-[#0284C7]">SPECIAL</span>{' '}
                  <span className="text-[#9333EA]">DESIGN</span>{' '}
                  <span className="text-[#F97316]">AI AGENT</span>
                </h2>
              </div>
            </div>
            <span className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-gradient-to-r from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] text-white border border-[#1E3A8A] shadow-[0_4px_0_#1E3A8A] font-black uppercase text-sm tracking-wider shrink-0">
              OPEN AI AGENT <ChevronRight className="w-5 h-5 stroke-[3] text-[#FACC15]" />
            </span>
          </button>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
              <StatCard label="TODAY REV" value="₹0" color="text-[#2563EB] dark:text-blue-400" bg="bg-[#EFF6FF] border-[#2563EB] shadow-[0_5px_0_#2563EB]" icon={TrendingUp} />
              <StatCard label="WEEKLY RECORD" value="₹0" color="text-[#059669] dark:text-emerald-400" bg="bg-[#ECFDF5] border-[#059669] shadow-[0_5px_0_#059669]" icon={Activity} />
              <StatCard label="MONTH SALES" value="₹0" color="text-[#E11D48] dark:text-rose-400" bg="bg-[#FFF1F2] border-[#E11D48] shadow-[0_5px_0_#E11D48]" icon={Wallet} />
          </div>

          <div className="space-y-10 sm:space-y-14 pt-2 w-full">
            {hubCategories.map(cat => renderCategoryRow(cat))}
          </div>

          <div className="text-center opacity-70 pt-14 border-t-2 border-[#2563EB]/15">
              <p className="text-xs font-black text-[#0F172A] dark:text-gray-400 uppercase tracking-[0.4em] italic leading-none">SUPREME HUB • UNIVERSAL PROTOCOL © 2026</p>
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

            <div className="mt-4 grid grid-cols-2 gap-2 w-full pt-3 border-t-2 border-[#0F172A]/10">
                <Button 
                    variant="ghost" 
                    size="sm" 
                    onClick={(e) => { e.stopPropagation(); setHomeScreen('Home'); }}
                    className="h-9 bg-white dark:bg-white/10 text-[#0F172A] dark:text-white hover:bg-[#EFF6FF] font-black uppercase text-[11px] rounded-full border-2 border-[#2563EB]/30 shadow-[0_2px_0_rgba(15,23,42,0.1)] px-2"
                >
                    BACK
                </Button>
                <Button 
                    size="sm" 
                    onClick={(e) => { e.stopPropagation(); setHomeScreen(item.label); }}
                    className="h-9 bg-gradient-to-r from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] hover:brightness-105 text-white font-black uppercase text-[11px] rounded-full shadow-[0_4px_0_#1E3A8A] px-2"
                >
                    ENTER <ChevronRight className="ml-0.5 w-3.5 h-3.5 stroke-[3] text-[#FACC15]" />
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
