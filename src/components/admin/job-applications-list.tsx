'use client';

import React, { useState, useMemo } from 'react';
import { useCollection, useFirebase, useMemoFirebase } from '@/firebase';
import { collection, query, orderBy, limit } from 'firebase/firestore';
import { 
    Search, 
    Filter, 
    MoreVertical, 
    Eye, 
    UserPlus, 
    CheckCircle2, 
    XCircle, 
    Clock, 
    History, 
    Download, 
    RefreshCw, 
    Loader2, 
    Smartphone, 
    MapPin, 
    GraduationCap, 
    Briefcase,
    ChevronLeft,
    ChevronRight,
    LayoutGrid,
    Users,
    Trash2,
    ShieldCheck,
    AlertCircle,
    UserCheck,
    ArrowUpDown,
    Zap,
    FileSearch,
    ShieldAlert
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { 
    Table, 
    TableBody, 
    TableCell, 
    TableHead, 
    TableHeader, 
    TableRow 
} from '@/components/ui/table';
import { 
    Select, 
    SelectContent, 
    SelectItem, 
    SelectTrigger, 
    SelectValue 
} from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Skeleton } from '@/components/ui/skeleton';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';

const statusConfig: any = {
    'New': { label: 'NEW', color: 'bg-blue-600', icon: Zap },
    'Under Review': { label: 'UNDER REVIEW', color: 'bg-orange-500', icon: Clock },
    'Shortlisted': { label: 'SHORTLISTED', color: 'bg-green-600', icon: UserCheck },
    'Rejected': { label: 'REJECTED', color: 'bg-red-600', icon: XCircle },
};

interface JobApplicationsListProps {
    onViewDetail: (id: string) => void;
}

export function JobApplicationsList({ onViewDetail }: JobApplicationsListProps) {
    const { firestore, areServicesAvailable } = useFirebase();
    const { toast } = useToast();
    
    // --- UI STATES ---
    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState('ALL');
    const [sortOrder, setSortOrder] = useState<'newest' | 'oldest' | 'name-az' | 'name-za'>('newest');
    const [pageSize, setPageSize] = useState('25');
    const [currentPage, setCurrentPage] = useState(1);

    // --- DATA FETCHING ---
    const applicationsRef = useMemoFirebase(() => {
        if (!firestore || !areServicesAvailable) return null;
        return query(collection(firestore, 'job_applications'), orderBy('createdAt', 'desc'), limit(500));
    }, [firestore, areServicesAvailable]);

    const { data: applications, isLoading, error } = useCollection(applicationsRef);

    // --- LOGIC: FILTER & SORT ---
    const filteredAndSorted = useMemo(() => {
        if (!applications) return [];
        
        let result = applications.filter(app => {
            const matchesSearch = 
                app.personal?.fullName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                app.personal?.mobile?.includes(searchQuery) ||
                app.id?.toLowerCase().includes(searchQuery.toLowerCase());
            
            const matchesStatus = statusFilter === 'ALL' || app.status === statusFilter;
            
            return matchesSearch && matchesStatus;
        });

        // Sorting
        result.sort((a, b) => {
            if (sortOrder === 'newest') return (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0);
            if (sortOrder === 'oldest') return (a.createdAt?.seconds || 0) - (b.createdAt?.seconds || 0);
            if (sortOrder === 'name-az') return (a.personal?.fullName || '').localeCompare(b.personal?.fullName || '');
            if (sortOrder === 'name-za') return (b.personal?.fullName || '').localeCompare(a.personal?.fullName || '');
            return 0;
        });

        return result;
    }, [applications, searchQuery, statusFilter, sortOrder]);

    const stats = useMemo(() => {
        if (!applications) return { total: 0, new: 0, review: 0, shortlist: 0, rejected: 0 };
        return {
            total: applications.length,
            new: applications.filter(a => a.status === 'New').length,
            review: applications.filter(a => a.status === 'Under Review').length,
            shortlist: applications.filter(a => a.status === 'Shortlisted').length,
            rejected: applications.filter(a => a.status === 'Rejected').length,
        };
    }, [applications]);

    const paginatedData = useMemo(() => {
        const size = parseInt(pageSize);
        const start = (currentPage - 1) * size;
        return filteredAndSorted.slice(start, start + size);
    }, [filteredAndSorted, pageSize, currentPage]);

    const handleReset = () => {
        setSearchQuery('');
        setStatusFilter('ALL');
        setSortOrder('newest');
        setCurrentPage(1);
    };

    if (error) {
        return (
            <div className="py-20 text-center space-y-6">
                <div className="p-10 bg-red-50 dark:bg-red-900/10 rounded-full w-fit mx-auto border-2 border-dashed border-red-200">
                    <ShieldAlert className="w-20 h-20 text-red-500 opacity-40" />
                </div>
                <div className="space-y-2">
                    <h2 className="text-2xl font-black italic uppercase text-slate-900 dark:text-white">Neural Hub Error</h2>
                    <p className="text-gray-500 font-bold uppercase text-[10px] tracking-widest">Unable to synchronize with the application database node.</p>
                </div>
                <Button onClick={() => window.location.reload()} className="bg-blue-600 text-white font-black uppercase rounded-xl h-14 px-10 border-b-8 border-blue-900 active:border-b-0">RE-INITIATE SYNC</Button>
            </div>
        );
    }

    return (
        <div className="space-y-10 animate-in fade-in duration-700 pb-32 text-left">
            
            {/* PAGE HEADER */}
            <div className="flex flex-col md:flex-row items-center justify-between gap-8 border-b-2 border-black/5 pb-10">
                <div className="flex items-center gap-6">
                    <div className="p-5 bg-blue-600 rounded-3xl shadow-xl transform rotate-[-3deg] border-2 border-black/10">
                        <Users className="w-12 h-12 text-white" />
                    </div>
                    <div className="text-left">
                        <h2 className="text-3xl sm:text-5xl font-black italic uppercase tracking-tighter text-slate-900 dark:text-white leading-none">Job Applicants</h2>
                        <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mt-3">Universal Recruitment Registry Matrix</p>
                    </div>
                </div>
                <div className="flex flex-col items-center sm:items-end">
                    <span className="text-5xl font-black italic text-blue-600 leading-none">{stats.total}</span>
                    <span className="text-[10px] font-black text-gray-400 uppercase tracking-[0.4em] mt-1">TOTAL NODES INDEXED</span>
                </div>
            </div>

            {/* SUMMARY CARDS */}
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 sm:gap-6">
                <StatCard label="Total Applications" value={stats.total} icon={LayoutGrid} color="text-blue-500" bg="bg-blue-500/10" />
                <StatCard label="New Arrivals" value={stats.new} icon={Zap} color="text-orange-500" bg="bg-orange-500/10" />
                <StatCard label="Under Review" value={stats.review} icon={Clock} color="text-purple-500" bg="bg-purple-500/10" />
                <StatCard label="Shortlisted" value={stats.shortlist} icon={UserCheck} color="text-green-500" bg="bg-green-500/10" />
                <StatCard label="Rejected Nodes" value={stats.rejected} icon={XCircle} color="text-red-500" bg="bg-red-500/10" />
            </div>

            {/* FILTERS & SEARCH */}
            <Card className="bg-white dark:bg-[#161b22] border-4 border-black rounded-[2.5rem] p-6 sm:p-10 shadow-xl border-b-[15px] border-black">
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-end">
                    <div className="xl:col-span-4 space-y-3">
                        <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-2">Neural Search Node</Label>
                        <div className="relative group">
                            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 group-focus-within:text-blue-600 transition-colors" />
                            <Input 
                                placeholder="Search Name, Mobile or ID..." 
                                value={searchQuery}
                                onChange={e => setSearchQuery(e.target.value)}
                                className="h-14 bg-black/5 dark:bg-black/40 border-none rounded-xl pl-12 font-black italic uppercase text-sm shadow-inner focus-visible:ring-0"
                            />
                        </div>
                    </div>

                    <div className="xl:col-span-8 grid grid-cols-2 md:grid-cols-4 gap-4">
                        <div className="space-y-2">
                            <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Status Protocol</Label>
                            <Select value={statusFilter} onValueChange={setStatusFilter}>
                                <SelectTrigger className="h-14 bg-black/5 dark:bg-black/40 border-none rounded-xl font-black uppercase text-[10px]"><SelectValue /></SelectTrigger>
                                <SelectContent className="bg-white dark:bg-[#161b22] border-4 border-black text-foreground">
                                    <SelectItem value="ALL" className="font-black uppercase text-[10px]">ALL STATUS</SelectItem>
                                    <SelectItem value="New" className="font-black uppercase text-[10px]">NEW</SelectItem>
                                    <SelectItem value="Under Review" className="font-black uppercase text-[10px]">UNDER REVIEW</SelectItem>
                                    <SelectItem value="Shortlisted" className="font-black uppercase text-[10px]">SHORTLISTED</SelectItem>
                                    <SelectItem value="Rejected" className="font-black uppercase text-[10px]">REJECTED</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="space-y-2">
                            <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Sorting Logic</Label>
                            <Select value={sortOrder} onValueChange={(v: any) => setSortOrder(v)}>
                                <SelectTrigger className="h-14 bg-black/5 dark:bg-black/40 border-none rounded-xl font-black uppercase text-[10px]"><SelectValue /></SelectTrigger>
                                <SelectContent className="bg-white dark:bg-[#161b22] border-4 border-black text-foreground">
                                    <SelectItem value="newest" className="font-black uppercase text-[10px]">NEWEST FIRST</SelectItem>
                                    <SelectItem value="oldest" className="font-black uppercase text-[10px]">OLDEST FIRST</SelectItem>
                                    <SelectItem value="name-az" className="font-black uppercase text-[10px]">NAME (A-Z)</SelectItem>
                                    <SelectItem value="name-za" className="font-black uppercase text-[10px]">NAME (Z-A)</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="space-y-2">
                            <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Matrix Size</Label>
                            <Select value={pageSize} onValueChange={setPageSize}>
                                <SelectTrigger className="h-14 bg-black/5 dark:bg-black/40 border-none rounded-xl font-black uppercase text-[10px]"><SelectValue /></SelectTrigger>
                                <SelectContent className="bg-white dark:bg-[#161b22] border-4 border-black text-foreground">
                                    <SelectItem value="10" className="font-black uppercase text-[10px]">10 PER PAGE</SelectItem>
                                    <SelectItem value="25" className="font-black uppercase text-[10px]">25 PER PAGE</SelectItem>
                                    <SelectItem value="50" className="font-black uppercase text-[10px]">50 PER PAGE</SelectItem>
                                    <SelectItem value="100" className="font-black uppercase text-[10px]">100 PER PAGE</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="flex items-end">
                            <Button onClick={handleReset} variant="outline" className="w-full h-14 border-4 border-black/5 bg-black/5 dark:bg-black/20 rounded-xl font-black uppercase text-[10px] hover:bg-red-500 hover:text-white transition-all shadow-md">
                                <RefreshCw className="mr-2 h-4 w-4" /> RESET FILTERS
                            </Button>
                        </div>
                    </div>
                </div>
            </Card>

            {/* DATA TABLE / GRID */}
            <Card className="bg-white dark:bg-[#161b22] border-4 border-black rounded-[3rem] overflow-hidden shadow-2xl border-b-[30px] border-black">
                <div className="hidden lg:block overflow-x-auto">
                    <Table>
                        <TableHeader className="bg-black text-white">
                            <TableRow className="hover:bg-transparent border-none">
                                <TableHead className="px-10 py-8 font-black uppercase text-[10px] tracking-widest text-white italic">CANDIDATE IDENTITY</TableHead>
                                <TableHead className="font-black uppercase text-[10px] tracking-widest text-white">LOCATION HUB</TableHead>
                                <TableHead className="font-black uppercase text-[10px] tracking-widest text-white">QUALIFICATION</TableHead>
                                <TableHead className="font-black uppercase text-[10px] tracking-widest text-white">EXPERIENCE</TableHead>
                                <TableHead className="font-black uppercase text-[10px] tracking-widest text-white">PROTOCOL STATUS</TableHead>
                                <TableHead className="text-right px-10 font-black uppercase text-[10px] tracking-widest text-white">ACTIONS</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {isLoading ? (
                                Array(5).fill(0).map((_, i) => (
                                    <TableRow key={i} className="border-b-2 border-black/5">
                                        <TableCell className="px-10 py-10"><div className="flex items-center gap-4"><Skeleton className="w-14 h-14 rounded-2xl" /><div className="space-y-2"><Skeleton className="w-32 h-5 rounded-lg" /><Skeleton className="w-24 h-3 rounded-lg" /></div></div></TableCell>
                                        <TableCell><Skeleton className="w-24 h-4 rounded-lg" /></TableCell>
                                        <TableCell><Skeleton className="w-24 h-4 rounded-lg" /></TableCell>
                                        <TableCell><Skeleton className="w-24 h-4 rounded-lg" /></TableCell>
                                        <TableCell><Skeleton className="w-20 h-6 rounded-full" /></TableCell>
                                        <TableCell className="text-right px-10"><Skeleton className="w-24 h-10 rounded-xl ml-auto" /></TableCell>
                                    </TableRow>
                                ))
                            ) : paginatedData.map((app) => (
                                <TableRow key={app.id} className="group border-b-2 border-black/5 hover:bg-blue-50/30 dark:hover:bg-white/[0.02] transition-colors">
                                    <TableCell className="px-10 py-10">
                                        <div className="flex items-center gap-6">
                                            <div className="relative shrink-0">
                                                <div className="absolute -inset-1 bg-blue-500 blur-md opacity-20 group-hover:opacity-40 rounded-2xl transition-opacity animate-pulse"></div>
                                                <Avatar className="w-14 h-14 sm:w-16 sm:h-16 rounded-[1.2rem] border-[3px] border-black bg-white shadow-xl relative z-10">
                                                    <AvatarImage src={app.documents?.profilePhoto} className="object-cover" />
                                                    <AvatarFallback className="bg-blue-600 text-white font-black text-lg uppercase italic">{app.personal?.fullName?.[0]}</AvatarFallback>
                                                </Avatar>
                                            </div>
                                            <div className="flex flex-col text-left overflow-hidden">
                                                <span className="text-base sm:text-lg font-black uppercase italic text-foreground leading-none truncate max-w-[200px]">{app.personal?.fullName}</span>
                                                <div className="flex items-center gap-2 mt-2">
                                                    <Smartphone className="w-3 h-3 text-emerald-500" />
                                                    <span className="text-[10px] font-bold text-gray-500 tracking-widest">{app.personal?.mobile}</span>
                                                </div>
                                            </div>
                                        </div>
                                    </TableCell>
                                    <TableCell>
                                        <div className="flex items-center gap-3 text-left">
                                            <MapPin className="w-4 h-4 text-red-500" />
                                            <div className="flex flex-col">
                                                <span className="text-[11px] font-black uppercase italic text-foreground leading-none">{app.location?.currentCity || 'GLOBAL'}</span>
                                                <span className="text-[7px] font-bold text-gray-400 uppercase tracking-widest mt-1">{app.location?.currentState}</span>
                                            </div>
                                        </div>
                                    </TableCell>
                                    <TableCell>
                                        <div className="flex items-center gap-3 text-left">
                                            <GraduationCap className="w-4 h-4 text-blue-500" />
                                            <span className="text-[10px] font-black uppercase italic text-gray-600">{app.education?.highestQual || 'NOT_SYNCED'}</span>
                                        </div>
                                    </TableCell>
                                    <TableCell>
                                        <div className="flex items-center gap-3 text-left">
                                            <Briefcase className="w-4 h-4 text-purple-500" />
                                            <Badge variant="outline" className="bg-black/5 dark:bg-white/5 border-black/10 text-[8px] font-black uppercase h-5 px-3">{app.experience?.expStatus || 'FRESHER'}</Badge>
                                        </div>
                                    </TableCell>
                                    <TableCell>
                                        {(() => {
                                            const cfg = statusConfig[app.status] || statusConfig['New'];
                                            return (
                                                <Badge className={cn("px-4 py-1.5 border-none font-black text-[8px] uppercase shadow-lg rounded-full animate-in zoom-in duration-300", cfg.color)}>
                                                    <cfg.icon className="w-3 h-3 mr-1.5 fill-current" /> {cfg.label}
                                                </Badge>
                                            );
                                        })()}
                                    </TableCell>
                                    <TableCell className="px-10 text-right">
                                        <Button 
                                            onClick={() => onViewDetail(app.id)}
                                            className="bg-black dark:bg-white dark:text-black text-white font-black uppercase text-[9px] h-11 px-8 rounded-xl shadow-xl border-b-6 border-gray-700 active:border-b-0 transition-all transform group-hover:scale-105"
                                        >
                                            VIEW APPLICATION <ChevronRight className="ml-2 w-4 h-4" />
                                        </Button>
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </div>

                {/* MOBILE VIEW CARD LIST */}
                <div className="lg:hidden p-4 space-y-4">
                    {paginatedData.map((app) => {
                         const cfg = statusConfig[app.status] || statusConfig['New'];
                         return (
                            <Card key={app.id} className="bg-white dark:bg-black/40 border-4 border-black rounded-[2rem] p-6 shadow-xl border-b-[10px] relative overflow-hidden active:scale-95 transition-all text-left">
                                <div className="absolute top-0 right-0 p-3">
                                    <Badge className={cn("px-3 py-1 border-none font-black text-[7px] uppercase", cfg.color)}>{cfg.label}</Badge>
                                </div>
                                <div className="flex items-center gap-5 mb-6">
                                    <Avatar className="w-16 h-16 rounded-[1.2rem] border-[3px] border-black bg-white shadow-lg">
                                        <AvatarImage src={app.documents?.profilePhoto} className="object-cover" />
                                        <AvatarFallback className="bg-blue-600 text-white font-black italic">{app.personal?.fullName?.[0]}</AvatarFallback>
                                    </Avatar>
                                    <div className="space-y-1">
                                        <h4 className="font-black italic uppercase text-lg leading-none">{app.personal?.fullName}</h4>
                                        <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">ID: {app.id.slice(0, 10).toUpperCase()}</p>
                                    </div>
                                </div>
                                <div className="grid grid-cols-2 gap-4 pb-6 border-b-2 border-black/5">
                                    <div className="space-y-1"><p className="text-[7px] font-black text-gray-400 uppercase">MOBILE</p><p className="text-[10px] font-bold tracking-widest">{app.personal?.mobile}</p></div>
                                    <div className="space-y-1"><p className="text-[7px] font-black text-gray-400 uppercase">CITY HUB</p><p className="text-[10px] font-black italic uppercase">{app.location?.currentCity || 'GLOBAL'}</p></div>
                                    <div className="space-y-1"><p className="text-[7px] font-black text-gray-400 uppercase">EDUCATION</p><p className="text-[9px] font-black text-blue-500 uppercase italic truncate">{app.education?.highestQual}</p></div>
                                    <div className="space-y-1"><p className="text-[7px] font-black text-gray-400 uppercase">EXP STATUS</p><p className="text-[9px] font-black text-purple-500 uppercase italic">{app.experience?.expStatus}</p></div>
                                </div>
                                <Button onClick={() => onViewDetail(app.id)} className="w-full h-14 mt-6 bg-blue-600 text-white font-black uppercase text-xs rounded-2xl shadow-xl border-b-6 border-blue-900 active:border-b-0">VIEW MISSION LOG</Button>
                            </Card>
                         )
                    })}
                </div>

                {/* EMPTY STATE */}
                {!isLoading && filteredAndSorted.length === 0 && (
                    <div className="py-40 text-center space-y-6 opacity-30 grayscale flex flex-col items-center">
                        <div className="p-12 border-4 border-dashed border-black rounded-[4rem]"><FileSearch className="w-24 h-24" /></div>
                        <div className="space-y-2">
                             <p className="text-2xl font-black italic uppercase tracking-widest">No Applications Indexed</p>
                             <p className="text-[10px] font-bold uppercase tracking-[0.4em]">Awaiting inbound recruitment signals...</p>
                        </div>
                    </div>
                )}
            </Card>

            {/* PAGINATION HUB */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-6 px-4">
                <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">Showing {paginatedData.length} of {filteredAndSorted.length} Node Identifiers</p>
                <div className="flex items-center gap-3">
                    <Button 
                        variant="ghost" 
                        size="icon" 
                        disabled={currentPage === 1}
                        onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                        className="h-12 w-12 rounded-xl bg-black/5 dark:bg-white/5 border-2 border-black/5"
                    >
                        <ChevronLeft className="w-5 h-5" />
                    </Button>
                    <div className="flex items-center gap-2">
                         <div className="h-12 px-6 bg-blue-600 text-white rounded-xl flex items-center justify-center font-black italic text-sm shadow-xl border-b-4 border-blue-900">{currentPage}</div>
                    </div>
                    <Button 
                        variant="ghost" 
                        size="icon" 
                        disabled={currentPage >= Math.ceil(filteredAndSorted.length / parseInt(pageSize))}
                        onClick={() => setCurrentPage(p => p + 1)}
                        className="h-12 w-12 rounded-xl bg-black/5 dark:bg-white/5 border-2 border-black/5"
                    >
                        <ChevronRight className="w-5 h-5" />
                    </Button>
                </div>
            </div>

            <div className="text-center opacity-30 pt-20">
                <p className="text-[10px] font-black text-gray-500 uppercase tracking-[1em] italic">SUPREME RECRUITMENT • VERIFIED ARCHIVES ONLY</p>
            </div>
        </div>
    );
}

function StatCard({ label, value, icon: Icon, color, bg }: any) {
    return (
        <Card className="bg-[#161b22] border-none rounded-3xl p-6 shadow-xl relative overflow-hidden group border-b-[8px] border-black transition-all hover:-translate-y-1">
            <div className={cn("absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r", color.replace('text-', 'from-').concat(' to-transparent'))}></div>
            <div className="flex flex-col items-center text-center space-y-4 relative z-10">
                <div className={cn("p-3.5 rounded-2xl shadow-xl transition-all group-hover:rotate-12 group-hover:scale-110", bg)}>
                    <Icon className={cn("w-6 h-6", color)} />
                </div>
                <div className="space-y-0.5">
                    <p className="text-[8px] font-black text-gray-500 uppercase tracking-widest leading-none">{label}</p>
                    <h3 className={cn("text-3xl font-black italic tracking-tighter leading-none mt-1", color)}>{value}</h3>
                </div>
            </div>
        </Card>
    );
}
