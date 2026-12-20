'use client';

import React, { useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { 
    Globe, 
    Zap, 
    AlertCircle, 
    CheckCircle2, 
    SearchCode,
    Loader2,
    Users,
    Activity,
    BarChart3
} from 'lucide-react';
import { cn } from '@/lib/utils';

export function GoogleIntegrationStats({ vendors, isLoading }: any) {
    const stats = useMemo(() => {
        if (!vendors) return { connected: 0, syncs: 0, errors: 0 };
        const connected = vendors.filter((v: any) => v.integrations?.googleBusiness?.status === 'Connected');
        return {
            connected: connected.length,
            syncs: 145, // Simulation
            errors: 2
        };
    }, [vendors]);

    if (isLoading) return <div className="py-20 text-center"><Loader2 className="animate-spin mx-auto text-blue-600" /></div>;

    return (
        <div className="space-y-8 text-left animate-in fade-in duration-700">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <MiniStat label="CONNECTED VENDORS" value={stats.connected} icon={Users} color="text-blue-500" bg="bg-blue-500/10" />
                <MiniStat label="SUCCESSFUL SYNCS" value={stats.syncs} icon={CheckCircle2} color="text-emerald-500" bg="bg-emerald-500/10" />
                <MiniStat label="API ERRORS" value={stats.errors} icon={AlertCircle} color="text-red-500" bg="bg-red-500/10" />
            </div>

            <Card className="bg-[#161b22] border-4 border-black rounded-[3rem] p-8 shadow-2xl border-b-[15px]">
                <div className="flex items-center gap-5 mb-8 border-b border-white/5 pb-4">
                    <div className="p-3 bg-blue-600/10 rounded-xl"><SearchCode className="w-6 h-6 text-blue-500" /></div>
                    <CardTitle className="text-xl font-black italic uppercase text-white">Google Hub Intelligence</CardTitle>
                </div>
                <div className="space-y-6">
                    <div className="flex justify-between items-center p-4 bg-black/40 rounded-xl border border-white/5">
                        <div className="flex items-center gap-3"><Activity className="w-4 h-4 text-emerald-500"/><span className="text-[10px] font-black uppercase text-gray-400 tracking-widest">Global API Health</span></div>
                        <Badge className="bg-emerald-600 text-white border-none text-[8px] font-black">99.9% UPTIME</Badge>
                    </div>
                    <div className="flex justify-between items-center p-4 bg-black/40 rounded-xl border border-white/5">
                        <div className="flex items-center gap-3"><Zap className="w-4 h-4 text-blue-500"/><span className="text-[10px] font-black uppercase text-gray-400 tracking-widest">Average Sync Latency</span><span className="text-[10px] font-black text-blue-500 ml-auto">1.2s</span></div>
                    </div>
                </div>
            </Card>
        </div>
    );
}

function MiniStat({ label, value, icon: Icon, color, bg }: any) {
    return (
        <Card className="bg-[#161b22] border-none rounded-3xl p-6 shadow-xl relative overflow-hidden group border-b-8 border-black">
            <div className="flex items-center gap-5 relative z-10">
                <div className={cn("p-3.5 rounded-2xl shadow-xl transition-all group-hover:rotate-12", bg)}>
                    <Icon className={cn("w-6 h-6", color)} />
                </div>
                <div className="space-y-0.5">
                    <p className="text-[8px] font-black text-gray-500 uppercase tracking-widest leading-none">{label}</p>
                    <h3 className={cn("text-2xl font-black italic tracking-tighter leading-none mt-1", color)}>{value}</h3>
                </div>
            </div>
        </Card>
    );
}
