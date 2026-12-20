
'use client';

import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Lock, Crown, Zap, ShieldAlert, ChevronRight, Sparkles } from 'lucide-react';
import { useAppState } from '@/context/app-state-provider';
import { cn } from '@/lib/utils';
import { Badge } from '../ui/badge';

interface FeatureLockProps {
  featureLabel: string;
  children: React.ReactNode;
}

export default function FeatureLock({ featureLabel, children }: FeatureLockProps) {
    const { checkFeatureAccess, setHomeScreen, t } = useAppState();
    const hasAccess = checkFeatureAccess(featureLabel);

    if (hasAccess) return <>{children}</>;

    return (
        <div className="h-full bg-[#050505] flex items-center justify-center p-6 animate-in fade-in zoom-in duration-500">
            <Card className="max-w-xl w-full bg-[#161b22] border-[6px] border-black rounded-[4rem] shadow-[0_50px_100px_rgba(0,0,0,0.8)] overflow-hidden border-b-[25px] border-black relative">
                <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/carbon-fibre.png')] opacity-10"></div>
                <CardContent className="p-12 sm:p-16 text-center space-y-10 relative z-10">
                    <div className="relative inline-block">
                        <div className="absolute -inset-10 bg-yellow-500 blur-[80px] opacity-10 animate-pulse rounded-full"></div>
                        <div className="relative w-28 h-28 sm:w-36 sm:h-36 bg-gradient-to-br from-yellow-400 to-orange-600 rounded-[3rem] flex items-center justify-center shadow-2xl mx-auto border-[6px] border-black rotate-[-6deg] group hover:rotate-0 transition-transform duration-500">
                            <Lock className="w-14 h-14 sm:w-20 sm:h-20 text-black" />
                        </div>
                    </div>
                    
                    <div className="space-y-4">
                        <Badge className="bg-yellow-500 text-black font-black uppercase text-[10px] px-8 h-8 rounded-xl shadow-xl animate-bounce">PREMIUM FEATURE</Badge>
                        <h2 className="text-3xl sm:text-5xl font-black italic uppercase tracking-tighter text-white leading-none">Access Restricted</h2>
                        <p className="text-gray-500 font-black uppercase text-[9px] sm:text-xs tracking-[0.4em] leading-relaxed max-w-sm mx-auto">
                            The "{featureLabel}" module is a high-level neural component. Synchronize your account with a Supreme Plan to unlock.
                        </p>
                    </div>

                    <div className="p-6 bg-black/60 rounded-[2.5rem] border-4 border-black shadow-inner space-y-6">
                        <div className="flex items-center gap-4 text-left group">
                            <div className="p-3 bg-yellow-500/10 rounded-xl group-hover:scale-110 transition-transform"><Crown className="w-6 h-6 text-yellow-500" /></div>
                            <div className="space-y-0.5">
                                <p className="text-[11px] font-black text-white uppercase italic">Supreme Pro Unlocks:</p>
                                <p className="text-[9px] font-bold text-gray-500 uppercase tracking-widest">Full AI Tools • Advanced Reports • 24/7 Sync</p>
                            </div>
                        </div>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-5">
                        <Button 
                            onClick={() => setHomeScreen('PRO version')} 
                            className="flex-1 h-18 sm:h-22 bg-white hover:bg-yellow-500 text-black font-black uppercase tracking-[0.2em] text-sm sm:text-lg rounded-3xl shadow-2xl border-b-[12px] border-gray-300 active:border-b-0 active:translate-y-2 transition-all group"
                        >
                            VIEW PLANS <ChevronRight className="ml-2 w-6 h-6 group-hover:translate-x-1 transition-transform" />
                        </Button>
                        <Button 
                            onClick={() => setHomeScreen('Home')}
                            variant="ghost" 
                            className="h-18 sm:h-22 px-10 text-gray-500 font-black uppercase italic tracking-widest text-[10px] hover:text-white"
                        >
                            ABORT
                        </Button>
                    </div>

                    <div className="flex items-center justify-center gap-3 pt-6 opacity-30">
                        <ShieldAlert className="w-4 h-4 text-red-500" />
                        <span className="text-[8px] font-black uppercase tracking-[0.3em] text-gray-500">Security Clearance Level 0 Required</span>
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}
