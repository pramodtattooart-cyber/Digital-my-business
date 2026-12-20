
'use client';

import React, { useState, useMemo } from 'react';
import { 
    Card, 
    CardHeader,
    CardTitle,
    CardContent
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
    Search, 
    Filter, 
    MoreVertical, 
    Eye, 
    Ban, 
    CheckCircle2, 
    Trash2, 
    Mail, 
    Smartphone,
    Loader2,
    Store,
    Settings,
    Zap,
    Globe
} from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { 
    DropdownMenu, 
    DropdownMenuContent, 
    DropdownMenuItem, 
    DropdownMenuTrigger,
    DropdownMenuSeparator
} from '@/components/ui/dropdown-menu';
import { useFirebase } from '@/firebase';
import { doc, updateDoc, serverTimestamp, deleteDoc } from 'firebase/firestore';
import { useToast } from '@/hooks/use-toast';
import { VendorManagementDialog } from './vendor-detail-dialog';
import { cn } from '@/lib/utils';
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError, type SecurityRuleContext } from '@/firebase/errors';

export function VendorManagement({ vendors, isLoading }: any) {
    const { firestore } = useFirebase();
    const { toast } = useToast();
    const [search, setSearch] = useState('');
    const [selectedVendor, setSelectedVendor] = useState<any>(null);
    const [isDetailOpen, setIsDetailOpen] = useState(false);

    const filtered = useMemo(() => {
        if (!vendors) return [];
        return vendors.filter((v: any) => 
            (v.businessDetails?.name?.toLowerCase() || '').includes(search.toLowerCase()) ||
            (v.email?.toLowerCase() || '').includes(search.toLowerCase()) ||
            v.uid?.includes(search)
        );
    }, [vendors, search]);

    const handleStatusUpdate = (vendorId: string, status: string) => {
        if (!firestore) return;
        if (!confirm(`Confirm status change to ${status.toUpperCase()}?`)) return;

        const vendorRef = doc(firestore, 'users', vendorId);
        const updateData = {
            'businessDetails.accountStatus': status,
            updatedAt: serverTimestamp()
        };

        // 🔱 NON-BLOCKING MUTATION 🔱
        updateDoc(vendorRef, updateData)
            .then(() => {
                toast({ title: `Signal Updated ✓`, description: `Vendor status shifted to ${status}.` });
            })
            .catch(async (error) => {
                console.error("Update vendor status error:", error);
                const permissionError = new FirestorePermissionError({
                    path: vendorRef.path,
                    operation: 'update',
                    requestResourceData: updateData,
                } satisfies SecurityRuleContext);
                errorEmitter.emit('permission-error', permissionError);
            });
    };

    const handleDeleteVendor = (vendorId: string) => {
        if (!firestore) return;
        if (!confirm("🔱 CRITICAL: Permanently purge this vendor node? All data will be lost.")) return;

        const vendorRef = doc(firestore, 'users', vendorId);
        deleteDoc(vendorRef)
            .then(() => {
                toast({ title: "Node Purged", variant: 'destructive' });
            })
            .catch(async (error) => {
                console.error("Delete vendor error:", error);
                const permissionError = new FirestorePermissionError({
                    path: vendorRef.path,
                    operation: 'delete',
                } satisfies SecurityRuleContext);
                errorEmitter.emit('permission-error', permissionError);
            });
    }

    if (isLoading) {
        return (
            <div className="py-40 text-center space-y-4">
                <Loader2 className="w-16 h-16 text-primary animate-spin mx-auto" />
                <p className="text-[10px] font-black uppercase text-muted-foreground tracking-[0.4em]">Synchronizing Registry Matrix...</p>
            </div>
        );
    }

    return (
        <div className="space-y-10 animate-in fade-in duration-500 pb-20 text-left">
            <div className="flex flex-col md:flex-row items-center justify-between gap-6 border-b-2 border-border pb-8">
                <div className="space-y-2 text-center md:text-left">
                    <h2 className="text-3xl sm:text-5xl font-black italic uppercase tracking-tighter text-foreground leading-none">Vendor Registry</h2>
                    <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mt-2">Managing {vendors?.length || 0} Unified Identity Nodes</p>
                </div>
                <div className="flex items-center gap-4 w-full md:w-auto">
                    <div className="relative flex-1 md:w-[400px] group">
                        <Search className="absolute left-6 top-1/2 -translate-y-1/2 w-6 h-6 text-muted-foreground group-focus-within:text-primary transition-colors" />
                        <Input 
                            placeholder="SEARCH BY IDENTITY OR NODE_ID..." 
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="h-16 bg-accent/50 border-2 border-border rounded-2xl pl-16 font-black italic text-sm uppercase focus-visible:ring-1 focus-visible:ring-primary/30"
                        />
                    </div>
                    <Button variant="outline" className="h-16 w-16 rounded-2xl border-2 border-border bg-card shadow-md"><Filter className="w-6 h-6 text-muted-foreground" /></Button>
                </div>
            </div>

            <Card className="bg-card border-2 border-border rounded-[3rem] overflow-hidden shadow-xl border-b-[20px] border-b-border">
                <div className="overflow-x-auto">
                    <Table>
                        <TableHeader className="bg-muted">
                            <TableRow className="hover:bg-transparent border-none">
                                <TableHead className="px-10 py-8 font-black uppercase text-[10px] tracking-widest text-foreground italic">IDENTITY NODE</TableHead>
                                <TableHead className="font-black uppercase text-[10px] tracking-widest text-foreground">COMMUNICATIONS</TableHead>
                                <TableHead className="font-black uppercase text-[10px] tracking-widest text-foreground">LOCATION</TableHead>
                                <TableHead className="font-black uppercase text-[10px] tracking-widest text-foreground">STATUS</TableHead>
                                <TableHead className="text-right px-10 font-black uppercase text-[10px] tracking-widest text-foreground">MASTER ACTIONS</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {filtered.map((vendor: any) => (
                                <TableRow key={vendor.id} className="group border-b border-border hover:bg-accent/50 transition-colors">
                                    <TableCell className="px-10 py-10">
                                        <div className="flex items-center gap-6">
                                            <div className="w-16 h-16 rounded-[1.5rem] bg-background border-2 border-border shadow-md flex items-center justify-center overflow-hidden shrink-0 group-hover:rotate-3 transition-all">
                                                {vendor.businessDetails?.logo ? (
                                                    <img src={vendor.businessDetails.logo} className="object-contain p-2" alt="logo" />
                                                ) : (
                                                    <Store className="w-8 h-8 text-muted-foreground/30" />
                                                )}
                                            </div>
                                            <div className="flex flex-col text-left">
                                                <span className="text-lg font-black uppercase italic text-foreground leading-none truncate">{vendor.businessDetails?.name || 'UNNAMED NODE'}</span>
                                                <span className="text-[10px] font-bold text-primary uppercase tracking-widest mt-2 flex items-center gap-2">
                                                    <Zap className="w-3 h-3" /> ID: {vendor.id.slice(0, 12).toUpperCase()}
                                                </span>
                                            </div>
                                        </div>
                                    </TableCell>
                                    <TableCell>
                                        <div className="flex flex-col gap-2 text-left">
                                            <div className="flex items-center gap-3 text-[11px] font-bold text-muted-foreground"><Mail className="w-4 h-4 text-primary" /> {vendor.email}</div>
                                            <div className="flex items-center gap-3 text-[11px] font-black text-foreground tracking-widest italic"><Smartphone className="w-4 h-4 text-emerald-500" /> {vendor.businessDetails?.phone || 'NULL'}</div>
                                        </div>
                                    </TableCell>
                                    <TableCell>
                                        <div className="flex items-center gap-3 text-left">
                                            <Globe className="w-4 h-4 text-primary/50" />
                                            <span className="text-[11px] font-black uppercase italic text-muted-foreground">{vendor.businessDetails?.city || 'GLOBAL'}</span>
                                        </div>
                                    </TableCell>
                                    <TableCell>
                                        <Badge className={cn(
                                            "px-6 py-2 border-none font-black text-[9px] uppercase shadow-md rounded-full",
                                            vendor.businessDetails?.accountStatus === 'suspended' ? "bg-destructive text-destructive-foreground" : "bg-green-600 text-white"
                                        )}>
                                            {vendor.businessDetails?.accountStatus === 'suspended' ? 'SUSPENDED' : 'ACTIVE ✓'}
                                        </Badge>
                                    </TableCell>
                                    <TableCell className="px-10 text-right">
                                        <div className="flex justify-end gap-3">
                                            <Button 
                                                onClick={() => { setSelectedVendor(vendor); setIsDetailOpen(true); }}
                                                className="bg-primary hover:opacity-90 text-primary-foreground font-black uppercase text-[10px] h-12 px-6 rounded-xl shadow-md transition-all group"
                                            >
                                                <Settings className="w-4 h-4 mr-2 group-hover:rotate-90 transition-transform" /> MANAGE
                                            </Button>
                                            <DropdownMenu>
                                                <DropdownMenuTrigger asChild>
                                                    <Button variant="ghost" size="icon" className="rounded-xl h-12 w-12 bg-accent border-2 border-border"><MoreVertical className="w-6 h-6 text-muted-foreground" /></Button>
                                                </DropdownMenuTrigger>
                                                <DropdownMenuContent align="end" className="w-64 bg-card border-2 border-border rounded-2xl p-3 shadow-2xl z-[100]">
                                                    <DropdownMenuItem onClick={() => { setSelectedVendor(vendor); setIsDetailOpen(true); }} className="p-4 font-black uppercase text-[10px] rounded-xl cursor-pointer"><Eye className="w-5 h-5 mr-3" /> MASTER VIEW</DropdownMenuItem>
                                                    <DropdownMenuSeparator />
                                                    {vendor.businessDetails?.accountStatus === 'suspended' ? (
                                                        <DropdownMenuItem onClick={() => handleStatusUpdate(vendor.id, 'active')} className="p-4 font-black uppercase text-[10px] rounded-xl text-green-600 cursor-pointer"><CheckCircle2 className="w-5 h-5 mr-3" /> REACTIVATE</DropdownMenuItem>
                                                    ) : (
                                                        <DropdownMenuItem onClick={() => handleStatusUpdate(vendor.id, 'suspended')} className="p-4 font-black uppercase text-[10px] rounded-xl text-destructive cursor-pointer"><Ban className="w-5 h-5 mr-3" /> SUSPEND SIGNAL</DropdownMenuItem>
                                                    )}
                                                    <DropdownMenuItem className="p-4 font-black uppercase text-[10px] rounded-xl text-destructive cursor-pointer" onClick={() => handleDeleteVendor(vendor.id)}><Trash2 className="w-5 h-5 mr-3" /> TERMINATE DATA</DropdownMenuItem>
                                                </DropdownMenuContent>
                                            </DropdownMenu>
                                        </div>
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </div>
            </Card>

            <VendorManagementDialog 
                isOpen={isDetailOpen} 
                onOpenChange={setIsDetailOpen} 
                vendor={selectedVendor} 
            />

            <div className="text-center opacity-30 pt-20">
                <p className="text-[12px] font-black text-muted-foreground uppercase tracking-[1em] italic">SUPREME REGISTRY • SECURITY ARCHIVE</p>
            </div>
        </div>
    );
}
