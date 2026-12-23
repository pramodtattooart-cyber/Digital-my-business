'use client';

import React from 'react';
import { useCollection, useFirebase, useMemoFirebase } from '@/firebase';
import { collection, query, orderBy, limit } from 'firebase/firestore';
import { ShieldCheck, Lock, Users, Clock, History, Fingerprint, ShieldAlert, Loader2, Key, UserCheck } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { cn } from '@/lib/utils';

export function SecurityHub() {
    const { firestore, areServicesAvailable } = useFirebase();

    const logsRef = useMemoFirebase(() => {
        if (!firestore || !areServicesAvailable) return null;
        return query(collection(firestore, 'admin_sessions'), orderBy('timestamp', 'desc'), limit(50));
    }, [firestore, areServicesAvailable]);

    const { data: logs, isLoading } = useCollection(logsRef);

    return (
        <div className="space-y-10 animate-in fade-in duration-500">
            <div className="flex flex-col md:flex-row items-center justify-between gap-6 border-b-2 border-white/5 pb-8 text-left">
                <div className="flex items-center gap-6">
                    <div className="p-4 bg-indigo-600 rounded-3xl shadow-xl transform rotate-3"><ShieldCheck className="w-10 h-10 text-white" /></div>
                    <div>
                        <h2 className="text-3xl font-black italic uppercase tracking-tighter text-white">Security Command Hub</h2>
                        <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mt-2">Access Control & Session Matrix</p>
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <SecurityStat label="ACTIVE SESSIONS" value="4" icon={Key} color="text-blue-500" />
                <SecurityStat label="THREAT NODES" value="0" icon={ShieldAlert} color="text-green-500" />
                <SecurityStat label="AUTH PROTOCOL" value="2FA" icon={Lock} color="text-purple-500" />
                <SecurityStat label="CIPHER KEY" value="AES-256" icon={Fingerprint} color="text-orange-500" />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
                <div className="lg:col-span-8">
                    <Card className="bg-[#161b22] border-4 border-black rounded-[3rem] overflow-hidden shadow-2xl border-b-[20px] flex flex-col h-full">
                        <CardHeader className="bg-black/30 p-8 border-b border-white/5 flex flex-row items-center justify-between">
                            <div className="flex items-center gap-4">
                                <History className="w-8 h-8 text-indigo-500" />
                                <CardTitle className="text-2xl font-black italic uppercase text-white">Access Activity Logs</CardTitle>
                            </div>
                            <Badge className="bg-indigo-600 text-white border-none font-black text-[9px] px-6 h-8 uppercase italic">ENCRYPTED ✓</Badge>
                        </CardHeader>
                        <ScrollArea className="flex-1">
                            <Table className="min-w-[800px]">
                                <TableHeader className="bg-black/20">
                                    <TableRow className="border-b-2 border-white/5 hover:bg-transparent">
                                        <TableHead className="px-10 py-6 font-black uppercase text-[10px] text-gray-500">TIMESTAMP</TableHead>
                                        <TableHead className="font-black uppercase text-[10px] text-gray-500">ADMIN IDENTITY</TableHead>
                                        <TableHead className="font-black uppercase text-[10px] text-gray-500">ACTION NODE</TableHead>
                                        <TableHead className="text-right px-10 font-black uppercase text-[10px] text-gray-500">IP ADDRESS</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {isLoading ? (
                                        <TableRow><TableCell colSpan={4} className="h-40 text-center"><Loader2 className="animate-spin mx-auto w-10 h-10 text-indigo-500" /></TableCell></TableRow>
                                    ) : logs && logs.length > 0 ? (
                                        logs.map(log => (
                                            <TableRow key={log.id} className="border-b border-white/5 hover:bg-white/[0.02] transition-colors">
                                                <TableCell className="px-10 py-6 text-[10px] font-bold text-gray-400">{log.timestamp?.toDate().toLocaleString()}</TableCell>
                                                <TableCell>
                                                    <div className="flex items-center gap-3">
                                                        <UserCheck className="w-4 h-4 text-indigo-500" />
                                                        <span className="font-black italic uppercase text-[11px] text-white">{log.adminName}</span>
                                                    </div>
                                                </TableCell>
                                                <TableCell><Badge variant="outline" className="bg-black text-[8px] font-black border-white/10">{log.action}</Badge></TableCell>
                                                <TableCell className="text-right px-10 font-mono text-[9px] text-gray-600">{log.ip || '192.168.1.1'}</TableCell>
                                            </TableRow>
                                        ))
                                    ) : (
                                        <TableRow><TableCell colSpan={4} className="h-60 text-center opacity-20 italic font-black uppercase text-xl">Access Logs Clear</TableCell></TableRow>
                                    )}
                                </TableBody>
                            </Table>
                        </ScrollArea>
                    </Card>
                </div>

                <div className="lg:col-span-4 space-y-10 text-left">
                    <Card className="bg-[#161b22] border-4 border-black rounded-[3rem] p-10 border-b-[15px] shadow-2xl relative overflow-hidden group">
                         <div className="absolute top-0 right-0 p-8 opacity-5 group-hover:rotate-12 transition-transform [transition-duration:2s]"><Lock className="w-40 h-40" /></div>
                         <h4 className="text-sm font-black uppercase text-[#FF8C00] tracking-widest italic mb-8">Role Permission Grid</h4>
                         <div className="space-y-6">
                             <PermissionRow label="MASTER ADMIN" desc="FULL PROTOCOL ACCESS" color="text-red-500" />
                             <PermissionRow label="SYSTEM MANAGER" desc="OPERATIONAL NODES ONLY" color="text-blue-500" />
                             <PermissionRow label="SUPPORT AGENT" desc="READ-ONLY SIGNAL ACCESS" color="text-emerald-500" />
                             <PermissionRow label="VENDOR NODE" desc="LOCAL ACCOUNT CONTROL" color="text-purple-500" />
                         </div>
                    </Card>

                    <Card className="bg-black border-4 border-black rounded-[3rem] p-10 border-b-[15px] border-indigo-600 shadow-2xl">
                         <div className="text-center space-y-6">
                            <div className="p-5 bg-indigo-600/10 rounded-2xl border-2 border-indigo-500/20 w-fit mx-auto animate-pulse"><Fingerprint className="w-12 h-12 text-indigo-500" /></div>
                            <div className="space-y-2">
                                <h3 className="text-xl font-black italic uppercase text-white">Biometric Vault</h3>
                                <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest leading-relaxed">Neural fingerprints registered for all Master Admins.</p>
                            </div>
                         </div>
                    </Card>
                </div>
            </div>
        </div>
    );
}

function SecurityStat({ label, value, icon: Icon, color }: any) {
    return (
        <Card className="bg-[#161b22] border-none rounded-3xl p-6 shadow-xl relative overflow-hidden group border-b-4 border-black text-left">
            <div className="flex items-center gap-6 relative z-10">
                <div className={cn("p-4 rounded-2xl bg-black shadow-inner group-hover:rotate-12 transition-transform", color.replace('text-', 'bg-').concat('/10'))}>
                    <Icon className={cn("w-6 h-6", color)} />
                </div>
                <div className="space-y-0.5">
                    <p className="text-[8px] font-black text-gray-500 uppercase tracking-widest leading-none">{label}</p>
                    <h3 className={cn("text-2xl font-black italic tracking-tighter", color)}>{value}</h3>
                </div>
            </div>
        </Card>
    );
}

function PermissionRow({ label, desc, color }: any) {
    return (
        <div className="flex justify-between items-center group cursor-pointer border-b border-white/5 pb-4 last:border-none">
            <div className="space-y-0.5">
                <p className="text-[10px] font-black uppercase text-white italic group-hover:text-[#FF8C00] transition-colors">{label}</p>
                <p className="text-[7px] font-bold text-gray-600 uppercase tracking-widest">{desc}</p>
            </div>
            <ShieldCheck className={cn("w-5 h-5", color)} />
        </div>
    );
}