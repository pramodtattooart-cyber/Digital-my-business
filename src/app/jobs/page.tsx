
'use client';

import React from 'react';
import { 
    ChevronRight, 
    Zap, 
    Megaphone, 
    MapPin, 
    GraduationCap, 
    Clock, 
    TrendingUp, 
    CheckCircle2, 
    ArrowRight,
    Sparkles,
    ShieldCheck,
    Smartphone
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import Image from 'next/image';
import placeholderImages from '@/lib/placeholder-images.json';
import { cn } from '@/lib/utils';
import { useRouter } from 'next/navigation';

/**
 * 🔱 JOB RECRUITMENT LANDING PAGE - V1.0
 * A premium public entry point for job seekers.
 */
export default function JobLandingPage() {
    const router = useRouter();
    const dukaangoLogo = placeholderImages.logos[0].src;

    const infoCards = [
        { label: 'Marketing Work', icon: Megaphone, color: 'text-pink-600', bg: 'bg-pink-50' },
        { label: 'Field Work', icon: MapPin, color: 'text-blue-600', bg: 'bg-blue-50' },
        { label: 'Training Support', icon: GraduationCap, color: 'text-purple-600', bg: 'bg-purple-50' },
        { label: 'Flexible Work', icon: Clock, color: 'text-orange-600', bg: 'bg-orange-50' },
        { label: 'Digital Registration', icon: Zap, color: 'text-cyan-600', bg: 'bg-cyan-50' },
        { label: 'Performance Based Earnings', icon: TrendingUp, color: 'text-emerald-600', bg: 'bg-emerald-50' },
    ];

    return (
        <div className="min-h-screen bg-white text-black font-sans selection:bg-blue-500 selection:text-white overflow-x-hidden">
            {/* 🔱 NEURAL GRADIENT BACKGROUND 🔱 */}
            <div className="fixed inset-0 z-0 pointer-events-none opacity-40">
                <div className="absolute top-[-10%] left-[-10%] w-[60%] h-[60%] bg-[#bae6fd] blur-[120px] rounded-full"></div>
                <div className="absolute bottom-[-10%] right-[-10%] w-[60%] h-[60%] bg-[#fbcfe8] blur-[120px] rounded-full"></div>
                <div className="absolute top-[30%] right-[-5%] w-[40%] h-[40%] bg-[#e0f2fe] blur-[100px] rounded-full"></div>
            </div>

            <ScrollArea className="h-screen w-full relative z-10">
                <div className="max-w-5xl mx-auto px-6 pt-10 pb-32 space-y-16">
                    
                    {/* Header Logo */}
                    <div className="flex justify-center animate-in fade-in slide-in-from-top-4 duration-1000">
                        <div className="flex items-center gap-4">
                            <div className="w-16 h-16 relative bg-white rounded-2xl border-[4px] border-black p-1 shadow-xl transform rotate-[-4deg]">
                                <Image src={dukaangoLogo} alt="Logo" fill className="object-contain p-1" unoptimized />
                            </div>
                            <div className="text-left">
                                <h2 className="text-xl font-black italic tracking-tighter uppercase leading-none">BillBook Pro</h2>
                                <p className="text-[7px] font-black text-blue-600 tracking-[0.4em] uppercase mt-1">Authorized Hub</p>
                            </div>
                        </div>
                    </div>

                    {/* Hero Section */}
                    <div className="text-center space-y-8 animate-in fade-in slide-in-from-bottom-6 duration-1000">
                        <div className="space-y-4">
                            <h1 className="text-4xl sm:text-7xl font-black italic uppercase tracking-tighter leading-none drop-shadow-sm">
                                BillBook Pro में <br /> 
                                <span className="text-blue-600">काम करने का अवसर</span>
                            </h1>
                            <p className="text-sm sm:text-2xl font-bold text-gray-500 max-w-2xl mx-auto leading-relaxed italic">
                                अपने शहर और आसपास के क्षेत्र में काम करके कमाई करने के लिए आज ही आवेदन करें।
                            </p>
                        </div>

                        {/* Earnings Card */}
                        <div className="relative group max-w-md mx-auto">
                            <div className="absolute -inset-1 bg-gradient-to-r from-blue-400 via-pink-400 to-orange-400 rounded-[2.5rem] blur opacity-20 group-hover:opacity-40 transition-all"></div>
                            <Card className="relative bg-white border-[4px] border-black rounded-[2.5rem] p-8 sm:p-10 shadow-[0_30px_60px_-15px_rgba(0,0,0,0.2)] border-b-[15px] border-black">
                                <div className="space-y-2">
                                    <p className="text-[10px] font-black text-blue-500 uppercase tracking-[0.4em] mb-2">POTENTIAL MONTHLY EARNINGS</p>
                                    <h3 className="text-4xl sm:text-6xl font-black italic text-black tracking-tighter">₹50,000 – ₹70,000*</h3>
                                    <div className="h-[2px] w-20 bg-pink-500 mx-auto my-4"></div>
                                    <p className="text-[8px] sm:text-[9px] font-bold text-gray-400 uppercase tracking-widest leading-relaxed">
                                        Actual earnings performance और approved work/registrations पर निर्भर करेंगी।
                                    </p>
                                </div>
                            </Card>
                        </div>

                        <Button 
                            onClick={() => router.push('/jobs/personal')}
                            className="h-20 sm:h-24 px-12 sm:px-16 bg-blue-600 hover:bg-blue-700 text-white font-black uppercase italic tracking-[0.1em] text-xl sm:text-2xl rounded-3xl shadow-[0_25px_50px_rgba(37,99,235,0.3)] border-b-[12px] border-blue-950 active:border-b-0 active:translate-y-3 transition-all group"
                        >
                            APPLY FOR JOB <ChevronRight className="ml-3 w-8 h-8 group-hover:translate-x-2 transition-transform" />
                        </Button>
                    </div>

                    {/* Features Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-10 pt-10">
                        {infoCards.map((card, i) => (
                            <Card 
                                key={i} 
                                className="bg-white border-[3px] border-black rounded-[2rem] p-8 shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] hover:translate-x-1 hover:translate-y-1 hover:shadow-none transition-all cursor-default group"
                            >
                                <CardContent className="p-0 space-y-6 flex flex-col items-center text-center">
                                    <div className={cn("p-5 rounded-2xl shadow-inner group-hover:rotate-6 transition-transform", card.bg)}>
                                        <card.icon className={cn("w-10 h-10", card.color)} />
                                    </div>
                                    <h4 className="text-base sm:text-lg font-black uppercase italic tracking-tighter leading-tight">
                                        {card.label}
                                    </h4>
                                </CardContent>
                            </Card>
                        ))}
                    </div>

                    {/* Bottom Section */}
                    <div className="pt-20 text-center space-y-10">
                        <div className="space-y-4">
                            <h2 className="text-3xl sm:text-5xl font-black italic uppercase tracking-tighter">आज ही अपना आवेदन शुरू करें</h2>
                            <div className="flex justify-center gap-3">
                                <div className="h-1.5 w-12 bg-blue-500 rounded-full"></div>
                                <div className="h-1.5 w-6 bg-pink-500 rounded-full"></div>
                            </div>
                        </div>
                        
                        <Button 
                            onClick={() => router.push('/jobs/personal')}
                            className="h-16 sm:h-20 px-10 sm:px-14 bg-black text-white hover:bg-gray-900 font-black uppercase tracking-[0.2em] text-sm sm:text-lg rounded-2xl shadow-2xl border-b-8 border-gray-700 active:border-b-0 active:translate-y-2 transition-all"
                        >
                            REGISTER NOW <ArrowRight className="ml-3 w-6 h-6" />
                        </Button>

                        <div className="flex flex-col items-center gap-6 pt-10 opacity-30 grayscale">
                             <div className="flex items-center gap-6">
                                <ShieldCheck className="w-6 h-6" />
                                <BadgeCheck className="w-6 h-6" />
                                <Zap className="w-6 h-6" />
                             </div>
                             <p className="text-[10px] font-black uppercase tracking-[1em] italic text-gray-500">SUPREME INFRASTRUCTURE</p>
                        </div>
                    </div>
                </div>
            </ScrollArea>
        </div>
    );
}

function BadgeCheck({ className }: { className?: string }) {
    return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className={className}>
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10" />
            <path d="m9 12 2 2 4-4" />
        </svg>
    );
}
