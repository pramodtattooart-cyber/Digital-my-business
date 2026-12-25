'use client';

import React, { useMemo } from 'react';
import { useCollection, useFirebase, useMemoFirebase } from '@/firebase';
import { collection, query, orderBy, limit } from 'firebase/firestore';
import {
  ShieldCheck,
  Lock,
  History,
  ShieldAlert,
  Loader2,
  Key,
  UserCheck,
  Users,
} from 'lucide-react';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { cn } from '@/lib/utils';

interface SecurityHubProps {
  vendors?: any[];
}

export function SecurityHub({ vendors = [] }: SecurityHubProps) {
  const { firestore, areServicesAvailable, user } = useFirebase();

  const sessionsRef = useMemoFirebase(() => {
    if (!firestore || !areServicesAvailable) return null;
    return query(collection(firestore, 'admin_sessions'), orderBy('timestamp', 'desc'), limit(50));
  }, [firestore, areServicesAvailable]);

  const adminsRef = useMemoFirebase(() => {
    if (!firestore || !areServicesAvailable) return null;
    return collection(firestore, 'admins');
  }, [firestore, areServicesAvailable]);

  const { data: logs, isLoading } = useCollection<any>(sessionsRef);
  const { data: admins } = useCollection<any>(adminsRef);

  const suspendedCount = useMemo(
    () =>
      vendors.filter((v: any) => {
        const st = String(v.status || v.accountStatus || '').toLowerCase();
        return st === 'suspended' || st === 'blocked' || v.isSuspended === true;
      }).length,
    [vendors]
  );

  return (
    <div className="space-y-6 animate-in fade-in duration-300 pb-20 text-left">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border pb-5">
        <div className="flex items-center gap-4">
          <div className="p-3.5 bg-gradient-to-br from-indigo-600 to-blue-700 rounded-2xl shadow-lg">
            <ShieldCheck className="w-7 h-7 text-white" />
          </div>
          <div>
            <h2 className="text-2xl font-black uppercase tracking-tight text-foreground leading-none">
              Live Security &amp; Access Hub
            </h2>
            <p className="text-xs font-semibold text-muted-foreground mt-1">
              Real Firestore admin sessions, verified admin accounts &amp; vendor access status
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <SecurityStat
          label="Recorded Sessions"
          value={String(logs?.length || 0)}
          icon={Key}
          color="text-sky-600 bg-sky-500/10"
        />
        <SecurityStat
          label="Authorized Admins"
          value={String(admins?.length || 1)}
          icon={Users}
          color="text-indigo-600 bg-indigo-500/10"
        />
        <SecurityStat
          label="Suspended Vendors"
          value={String(suspendedCount)}
          icon={ShieldAlert}
          color={suspendedCount > 0 ? 'text-rose-600 bg-rose-500/10' : 'text-emerald-600 bg-emerald-500/10'}
        />
        <SecurityStat
          label="Active Auth"
          value={user?.emailVerified ? 'Verified' : 'Session'}
          icon={Lock}
          color="text-emerald-600 bg-emerald-500/10"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8">
          <Card className="bg-card border-2 border-border rounded-2xl overflow-hidden shadow-md flex flex-col">
            <CardHeader className="bg-muted/60 p-4 border-b border-border flex flex-row items-center justify-between">
              <div className="flex items-center gap-2.5">
                <History className="w-5 h-5 text-indigo-600" />
                <CardTitle className="text-sm font-black uppercase text-foreground">
                  Live Admin Access Sessions
                </CardTitle>
              </div>
              <Badge className="bg-indigo-600 text-white text-[10px] font-bold">Firestore Live</Badge>
            </CardHeader>
            <ScrollArea className="max-h-[420px]">
              <Table>
                <TableHeader className="bg-muted/40">
                  <TableRow className="border-b border-border hover:bg-transparent">
                    <TableHead className="px-5 py-3 font-black uppercase text-[11px] text-muted-foreground">Timestamp</TableHead>
                    <TableHead className="font-black uppercase text-[11px] text-muted-foreground">Admin</TableHead>
                    <TableHead className="font-black uppercase text-[11px] text-muted-foreground">Action</TableHead>
                    <TableHead className="text-right px-5 font-black uppercase text-[11px] text-muted-foreground">Client</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {isLoading ? (
                    <TableRow>
                      <TableCell colSpan={4} className="h-36 text-center">
                        <Loader2 className="animate-spin mx-auto w-7 h-7 text-indigo-500" />
                      </TableCell>
                    </TableRow>
                  ) : logs && logs.length > 0 ? (
                    logs.map((log: any) => (
                      <TableRow key={log.id} className="border-b border-border hover:bg-accent/40 transition-colors">
                        <TableCell className="px-5 py-3 text-xs font-mono text-muted-foreground">
                          {log.timestamp?.toDate?.()?.toLocaleString('en-IN') || 'Just now'}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <UserCheck className="w-4 h-4 text-indigo-600 shrink-0" />
                            <div>
                              <p className="font-bold text-xs text-foreground">{log.adminName || 'Super Admin'}</p>
                              <p className="text-[10px] text-muted-foreground">{log.adminEmail || ''}</p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="text-[10px] font-bold">
                            {log.action || 'ADMIN_CONSOLE_OPEN'}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right px-5 text-[10px] font-mono text-muted-foreground max-w-[180px] truncate">
                          {log.userAgent || log.ip || 'Web Browser'}
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={4} className="h-36 text-center text-xs font-semibold text-muted-foreground">
                        No admin sessions recorded yet.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </ScrollArea>
          </Card>
        </div>

        <div className="lg:col-span-4 space-y-5">
          <Card className="bg-card border-2 border-border rounded-2xl p-5 shadow-md space-y-4">
            <h4 className="text-xs font-black uppercase tracking-wider text-muted-foreground border-b border-border pb-2.5">
              Registered Admin Accounts ({admins?.length || 0})
            </h4>
            <div className="space-y-2.5">
              {(admins || []).map((a: any) => (
                <div key={a.id} className="p-3 bg-muted/50 rounded-xl border border-border flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-foreground truncate">{a.name || 'Admin'}</p>
                    <p className="text-[10px] text-muted-foreground truncate">{a.email || a.id}</p>
                  </div>
                  <Badge className="bg-emerald-600 text-white text-[10px] uppercase shrink-0">
                    {a.role || 'admin'}
                  </Badge>
                </div>
              ))}
              {(!admins || admins.length === 0) && (
                <p className="text-xs text-muted-foreground">Owner account: {user?.email || 'pramodmehandiarts@gmail.com'}</p>
              )}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

function SecurityStat({
  label,
  value,
  icon: Icon,
  color,
}: {
  label: string;
  value: string;
  icon: React.ComponentType<{ className?: string }>;
  color: string;
}) {
  return (
    <Card className="bg-card border-2 border-border rounded-2xl p-4 shadow-sm text-left">
      <div className="flex items-center gap-3.5">
        <div className={cn('p-2.5 rounded-xl shrink-0', color)}>
          <Icon className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <p className="text-[10px] font-black text-muted-foreground uppercase tracking-wider truncate">{label}</p>
          <h3 className="text-xl font-black font-mono tabular-nums text-foreground truncate">{value}</h3>
        </div>
      </div>
    </Card>
  );
}