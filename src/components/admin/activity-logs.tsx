'use client';

import React, { useMemo, useState } from 'react';
import { useCollection, useFirebase, useMemoFirebase } from '@/firebase';
import { collection, limit, orderBy, query } from 'firebase/firestore';
import { Card } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { History, User, Store, Download, Search, Loader2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { cn } from '@/lib/utils';

export function ActivityLogs() {
  const { firestore, areServicesAvailable } = useFirebase();
  const [search, setSearch] = useState('');

  const auditRef = useMemoFirebase(() => {
    if (!firestore || !areServicesAvailable) return null;
    return query(collection(firestore, 'api_audit_logs'), orderBy('createdAt', 'desc'), limit(100));
  }, [firestore, areServicesAvailable]);

  const sessionsRef = useMemoFirebase(() => {
    if (!firestore || !areServicesAvailable) return null;
    return query(collection(firestore, 'admin_sessions'), orderBy('timestamp', 'desc'), limit(50));
  }, [firestore, areServicesAvailable]);

  const { data: auditDocs, isLoading: isAuditLoading } = useCollection<any>(auditRef);
  const { data: sessionDocs, isLoading: isSessionLoading } = useCollection<any>(sessionsRef);

  const combinedLogs = useMemo(() => {
    const toMs = (v: any) => {
      if (!v) return 0;
      if (typeof v?.toDate === 'function') return v.toDate().getTime();
      const parsed = Date.parse(String(v));
      return Number.isNaN(parsed) ? 0 : parsed;
    };

    const audits = (auditDocs || []).map((d: any) => {
      const ms = toMs(d.createdAt || d.timestamp);
      const dt = ms ? new Date(ms) : null;
      return {
        id: `audit-${d.id}`,
        admin: d.adminName || d.adminEmail || 'Super Admin',
        action: d.action || 'ADMIN_ACTION',
        target: d.target || 'System',
        status: d.status || 'SUCCESS',
        ms,
        dateStr: dt ? dt.toLocaleDateString('en-IN') : '—',
        timeStr: dt ? dt.toLocaleTimeString('en-IN') : '',
      };
    });

    const sessions = (sessionDocs || []).map((d: any) => {
      const ms = toMs(d.timestamp || d.createdAt);
      const dt = ms ? new Date(ms) : null;
      return {
        id: `session-${d.id}`,
        admin: d.adminName || d.adminEmail || 'Super Admin',
        action: d.action || 'ADMIN_CONSOLE_OPEN',
        target: d.adminEmail || 'Admin Console',
        status: 'INFO',
        ms,
        dateStr: dt ? dt.toLocaleDateString('en-IN') : '—',
        timeStr: dt ? dt.toLocaleTimeString('en-IN') : '',
      };
    });

    return [...audits, ...sessions].sort((a, b) => b.ms - a.ms);
  }, [auditDocs, sessionDocs]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return combinedLogs;
    return combinedLogs.filter(
      (l) =>
        l.admin.toLowerCase().includes(q) ||
        l.action.toLowerCase().includes(q) ||
        l.target.toLowerCase().includes(q) ||
        l.status.toLowerCase().includes(q)
    );
  }, [combinedLogs, search]);

  const handleExportCsv = () => {
    const headers = ['Date', 'Time', 'Admin', 'Action', 'Target', 'Status'];
    const escapeCell = (v: string) => `"${String(v || '').replace(/"/g, '""')}"`;
    const rows = filtered.map((l) =>
      [l.dateStr, l.timeStr, l.admin, l.action, l.target, l.status].map(escapeCell).join(',')
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `admin-audit-logs-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const isLoading = isAuditLoading && isSessionLoading;

  return (
    <div className="space-y-6 animate-in fade-in duration-300 pb-20 text-left">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border pb-5">
        <div className="flex items-center gap-4">
          <div className="p-3.5 bg-gradient-to-br from-slate-800 to-slate-900 rounded-2xl shadow-lg">
            <History className="w-7 h-7 text-white" />
          </div>
          <div>
            <h2 className="text-2xl font-black uppercase tracking-tight text-foreground leading-none">
              Live Audit Trail
            </h2>
            <p className="text-xs font-semibold text-muted-foreground mt-1">
              Real-time Firestore action &amp; session logs ({combinedLogs.length} events recorded)
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2.5 w-full md:w-auto">
          <div className="relative flex-1 md:w-72">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter by admin, action, target..."
              className="h-10 pl-10 bg-background border-border rounded-xl text-xs font-semibold"
            />
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={handleExportCsv}
            disabled={filtered.length === 0}
            className="h-10 px-4 rounded-xl font-bold text-xs shrink-0"
          >
            <Download className="mr-1.5 w-4 h-4 text-sky-600" /> Export CSV
          </Button>
        </div>
      </div>

      <Card className="bg-card border-2 border-border rounded-2xl overflow-hidden shadow-md">
        <ScrollArea orientation="horizontal" className="w-full">
          <Table className="min-w-[760px]">
            <TableHeader className="bg-muted/60">
              <TableRow className="border-b border-border hover:bg-transparent">
                <TableHead className="px-5 py-3.5 font-black uppercase text-[11px] text-muted-foreground">Timestamp</TableHead>
                <TableHead className="font-black uppercase text-[11px] text-muted-foreground">Admin</TableHead>
                <TableHead className="font-black uppercase text-[11px] text-muted-foreground">Action</TableHead>
                <TableHead className="font-black uppercase text-[11px] text-muted-foreground">Target</TableHead>
                <TableHead className="text-right px-5 font-black uppercase text-[11px] text-muted-foreground">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={5} className="h-36 text-center">
                    <Loader2 className="animate-spin mx-auto w-7 h-7 text-sky-600" />
                  </TableCell>
                </TableRow>
              ) : filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="h-36 text-center text-xs font-semibold text-muted-foreground">
                    No audit events logged yet. Every Admin action (product edits, order updates, broadcasts, settings) logs here live.
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((log) => (
                  <TableRow key={log.id} className="border-b border-border hover:bg-accent/40 transition-colors">
                    <TableCell className="px-5 py-3.5">
                      <div className="flex flex-col leading-tight">
                        <span className="text-xs font-bold text-foreground">{log.dateStr}</span>
                        <span className="text-[10px] font-mono text-muted-foreground">{log.timeStr}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <div className="p-1.5 bg-sky-500/10 text-sky-600 rounded-lg">
                          <User className="w-3.5 h-3.5" />
                        </div>
                        <span className="text-xs font-bold text-foreground">{log.admin}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="font-mono text-[10px] font-bold">
                        {log.action}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2 max-w-[260px]">
                        <Store className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                        <span className="text-xs font-semibold text-foreground truncate">{log.target}</span>
                      </div>
                    </TableCell>
                    <TableCell className="px-5 text-right">
                      <Badge
                        className={cn(
                          'px-2.5 py-0.5 border-none font-bold text-[10px] uppercase text-white',
                          log.status === 'CRITICAL'
                            ? 'bg-rose-600'
                            : log.status === 'WARN'
                            ? 'bg-amber-600'
                            : log.status === 'SUCCESS'
                            ? 'bg-emerald-600'
                            : 'bg-sky-600'
                        )}
                      >
                        {log.status}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </ScrollArea>
      </Card>
    </div>
  );
}
