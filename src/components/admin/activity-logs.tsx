
'use client';

import React from 'react';
import { 
    Card, 
} from '@/components/ui/card';
import { 
    Table, 
    TableBody, 
    TableCell, 
    TableHead, 
    TableHeader, 
    TableRow 
} from '@/components/ui/table';
import { 
    History, 
    User, 
    Store, 
    Download,
    Search
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { cn } from '@/lib/utils';

// Mock logs
const auditLogs = [
    { id: '1', admin: 'Super Admin', action: 'SUSPEND_VENDOR', target: 'Pramod Tattoo Studio', date: '2026-05-12', time: '14:24:05', status: 'CRITICAL', desc: 'Protocol violation detected.' },
    { id: '2', admin: 'Support Admin 01', action: 'PLAN_UPGRADE', target: 'Ink Master Hub', date: '2026-05-12', time: '12:10:32', status: 'INFO', desc: 'Moved to Yearly Elite.' },
    { id: '3', admin: 'Super Admin', action: 'FEATURE_LOCK', target: 'Global Matrix', date: '2026-05-11', time: '18:55:12', status: 'WARN', desc: 'Locked Social Module for all nodes.' },
    { id: '4', admin: 'Finance Admin', action: 'PAYMENT_VERIFIED', target: 'TR-982736', date: '2026-05-11', time: '11:20:44', status: 'SUCCESS', desc: 'Settlement confirmed.' },
    { id: '5', admin: 'System', action: 'AUTO_BACKUP', target: 'Vault Alpha', date: '2026-05-11', time: '04:00:00', status: 'INFO', desc: 'Cloud sync successful.' },
];

export function ActivityLogs() {
    return (
        <div className="space-y-10 animate-in fade-in duration-700 pb-32">
            <div className="flex flex-col md:flex-row items-center justify-between gap-8 border-b-2 border-slate-100 pb-10">
                <div className="flex items-center gap-6">
                    <div className="p-5 bg-slate-900 rounded-3xl shadow-xl transform rotate-[-3deg] border-2 border-black/10"><History className="w-12 h-12 text-white" /></div>
                    <div className="text-left text-black">
                        <h2 className="text-3xl sm:text-5xl font-black italic uppercase tracking-tighter text-slate-900 leading-none">Audit Trail</h2>
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-3">Immutable System Action Matrix</p>
                    </div>
                </div>
                <div className="flex gap-4 w-full md:w-auto">
                    <div className="relative flex-1 md:w-80 group">
                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 group-focus-within:text-slate-900 transition-colors" />
                        <Input 
                            placeholder="Filter by admin or node..." 
                            className="h-16 pl-12 bg-white border-2 border-slate-100 rounded-2xl font-bold text-xs uppercase"
                        />
                    </div>
                    <Button variant="outline" className="h-16 px-8 border-2 border-slate-100 bg-white font-black uppercase text-[10px] tracking-widest rounded-2xl shadow-sm"><Download className="mr-2 w-5 h-5 text-blue-500" /> EXPORT LOGS</Button>
                </div>
            </div>

            <Card className="border-slate-200 shadow-sm rounded-[3rem] overflow-hidden bg-white border-b-[20px]">
                <ScrollArea orientation="horizontal" className="w-full">
                    <Table className="min-w-[1100px]">
                        <TableHeader className="bg-slate-50 border-b-2 border-slate-100">
                            <TableRow className="hover:bg-transparent">
                                <TableHead className="px-10 py-8 font-black uppercase text-[10px] tracking-widest text-slate-500">TIMESTAMP</TableHead>
                                <TableHead className="font-black uppercase text-[10px] tracking-widest text-slate-500">ADMIN IDENTITY</TableHead>
                                <TableHead className="font-black uppercase text-[10px] tracking-widest text-gray-500">ACTION NODE</TableHead>
                                <TableHead className="font-black uppercase text-[10px] tracking-widest text-slate-500">TARGET SIGNAL</TableHead>
                                <TableHead className="text-right px-10 font-black uppercase text-[10px] tracking-widest text-slate-500">SECURITY STATUS</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {auditLogs.map((log) => (
                                <TableRow key={log.id} className="border-b border-slate-50 hover:bg-slate-50/50 transition-colors group">
                                    <TableCell className="px-10 py-8">
                                        <div className="flex flex-col gap-1 text-left">
                                            <span className="text-[11px] font-black text-slate-900 italic leading-none">{log.date}</span>
                                            <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest leading-none mt-1">{log.time}</span>
                                        </div>
                                    </TableCell>
                                    <TableCell>
                                        <div className="flex items-center gap-3">
                                            <div className="p-2 bg-blue-50 text-blue-600 rounded-lg group-hover:rotate-12 transition-transform"><User className="w-4 h-4" /></div>
                                            <span className="text-[10px] font-black uppercase italic text-slate-900">{log.admin}</span>
                                        </div>
                                    </TableCell>
                                    <TableCell>
                                        <Badge variant="outline" className="border-slate-100 bg-white text-slate-500 font-black text-[8px] px-3 uppercase tracking-tighter shadow-sm">{log.action}</Badge>
                                    </TableCell>
                                    <TableCell>
                                        <div className="flex items-center gap-3 text-left">
                                            <Store className="w-4 h-4 text-slate-300" />
                                            <span className="text-[10px] font-bold text-slate-600 uppercase italic truncate max-w-[150px]">{log.target}</span>
                                        </div>
                                    </TableCell>
                                    <TableCell className="px-10 text-right">
                                        <Badge className={cn(
                                            "px-4 py-1 border-none font-black text-[8px] uppercase shadow-md",
                                            log.status === 'CRITICAL' ? 'bg-red-600' : (log.status === 'SUCCESS' ? 'bg-emerald-600' : 'bg-blue-600')
                                        )}>{log.status}</Badge>
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </ScrollArea>
            </Card>

            <div className="text-center opacity-30 pt-10">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.8em] italic">SUPREME AUDIT TRAIL • VERIFIED NODES ONLY</p>
            </div>
        </div>
    );
}
