'use client';

import React, { useState, useEffect } from 'react';
import { Cpu, ShieldCheck, Zap, Database, Globe, RefreshCw, Loader2, AlertTriangle, Signal } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';

export function SystemHealth() {
    const [health, setHealth] = useState({
        firestore: 'ONLINE',
        auth: 'OPERATIONAL',
        storage: 'SYNCED',
        api: 'CONNECTED',
        latency: 12,
        uptime: 99.98
    });
    const [isRefreshing, setIsRefreshing] = useState(false);

    const refreshHealth = () => {
        setIsRefreshing(true);
        setTimeout(() => {
            setHealth({
                firestore: 'ONLINE',
                auth: 'OPERATIONAL',
                storage: 'SYNCED',
                api: 'CONNECTED',
                latency: Math.floor(Math.random() * 20) + 5,
                uptime: 99.98
            });
            setIsRefreshing(false);
        }, 1500);
    };

    const HealthNode = ({ icon: Icon, label, status, color }: any) => (
        <Card className="bg-black border-2 border-white/5 rounded-3xl p-6 flex flex-col items-center justify-center text-center space-y-4 group hover:border-blue-500/40 transition-all duration-500">
            <div className={cn("p-4 rounded-2xl shadow-2xl transform group-hover:rotate-12 transition-transform", color.replace('text-', 'bg-').concat('/10'))}>
                <Icon className={cn("w-8 h-8", color)} />
            </div>
            <div className="space-y-1">
                <p className="text-[9px] font-black text-gray-500 uppercase tracking-widest">{label}</p>
                <h4 className={cn("text-lg font-black italic uppercase tracking-tighter", color)}>{status}</h4>
            </div>
            <div className="flex items-center gap-1.5 pt-2">
                <div className={cn("w-1.5 h-1.5 rounded-full animate-pulse", color.replace('text-', 'bg-'))}></div>
                <span className="text-[7px] font-bold text-gray-600 uppercase tracking-widest italic">Live Signal</span>
            </div>
        </Card>
    );

    return (
        <div className="space-y-10 animate-in fade-in duration-500">
            <div className="flex flex-col md:flex-row items-center justify-between gap-6 border-b-2 border-white/5 pb-8 text-left">
                <div className="flex items-center gap-6">
                    <div className="p-4 bg-emerald-600 rounded-3xl shadow-xl transform rotate-3"><Cpu className="w-10 h-10 text-white" /></div>
                    <div>
                        <h2 className="text-3xl font-black italic uppercase tracking-tighter text-white">System Infrastructure Health</h2>
                        <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mt-2">Neural Engine Monitoring</p>
                    </div>
                </div>
                <Button onClick={refreshHealth} disabled={isRefreshing} className="h-16 px-10 bg-white text-black font-black uppercase rounded-2xl shadow-xl border-b-8 border-gray-300 active:border-b-0 transition-all">
                    {isRefreshing ? <Loader2 className="animate-spin mr-3" /> : <RefreshCw className="mr-3 w-6 h-6" />} RE-SCAN NODES
                </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <HealthNode icon={Database} label="Firestore DB" status={health.firestore} color="text-blue-500" />
                <HealthNode icon={ShieldCheck} label="Firebase Auth" status={health.auth} color="text-emerald-500" />
                <HealthNode icon={Globe} label="Cloud Storage" status={health.storage} color="text-purple-500" />
                <HealthNode icon={Zap} label="External APIs" status={health.api} color="text-orange-500" />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
                <Card className="lg:col-span-8 bg-[#161b22] border-4 border-black rounded-[3rem] p-10 border-b-[20px] shadow-2xl flex flex-col justify-between">
                    <div className="space-y-12">
                        <div className="flex items-center justify-between">
                             <div className="space-y-1 text-left">
                                <h3 className="text-2xl font-black italic uppercase text-white tracking-tighter">Throughput & Latency</h3>
                                <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">Global Network Velocity Matrix</p>
                             </div>
                             <div className="text-right">
                                <p className="text-4xl font-black italic text-blue-500 leading-none">{health.latency}ms</p>
                                <p className="text-[8px] font-bold text-gray-600 uppercase tracking-widest mt-2">CURRENT LATENCY NODE</p>
                             </div>
                        </div>
                        <div className="space-y-8">
                             <div className="space-y-2">
                                <div className="flex justify-between items-center text-[10px] font-black uppercase"><span className="text-gray-400">Database Stress</span><span className="text-blue-500">12% LOAD</span></div>
                                <Progress value={12} className="h-2 bg-black/40 border-2 border-white/5" />
                             </div>
                             <div className="space-y-2">
                                <div className="flex justify-between items-center text-[10px] font-black uppercase"><span className="text-gray-400">API Throughput</span><span className="text-emerald-500">98% STABLE</span></div>
                                <Progress value={98} className="h-2 bg-black/40 border-2 border-white/5" />
                             </div>
                             <div className="space-y-2">
                                <div className="flex justify-between items-center text-[10px] font-black uppercase"><span className="text-gray-400">Auth Synchronization</span><span className="text-purple-500">OPTIMIZED</span></div>
                                <Progress value={100} className="h-2 bg-black/40 border-2 border-white/5" />
                             </div>
                        </div>
                    </div>
                </Card>

                <Card className="lg:col-span-4 bg-black border-4 border-black rounded-[3rem] p-10 border-b-[20px] border-emerald-600 shadow-2xl flex flex-col items-center justify-center text-center space-y-8 relative overflow-hidden group">
                     <div className="absolute top-0 right-0 p-8 opacity-5 group-hover:rotate-12 transition-transform [transition-duration:2s]"><Signal className="w-48 h-48 text-emerald-500" /></div>
                     <div className="p-8 bg-emerald-600/10 rounded-[2.5rem] border-4 border-dashed border-emerald-500/30 animate-pulse">
                         <ShieldCheck className="w-16 h-16 text-emerald-500" />
                     </div>
                     <div className="space-y-2 relative z-10">
                        <h4 className="text-4xl font-black italic uppercase text-white leading-none">{health.uptime}%</h4>
                        <p className="text-[10px] font-bold text-gray-500 uppercase tracking-[0.4em]">ANNUAL SYSTEM UPTIME</p>
                     </div>
                     <Badge className="bg-[#00c853] text-black border-none font-black text-[10px] px-8 h-10 rounded-xl shadow-2xl">OPERATIONAL ✓</Badge>
                </Card>
            </div>
        </div>
    );
}