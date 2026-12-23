'use client';

import React, { useState, useRef, useMemo, useEffect } from 'react';
import { 
    FileText, 
    FileSpreadsheet, 
    File as FileIcon, 
    Image as ImageIcon, 
    Plus, 
    Search, 
    Star, 
    Clock, 
    Trash2, 
    Folder as FolderIcon, 
    Download, 
    Share2, 
    Zap, 
    ShieldCheck, 
    MoreVertical, 
    ArrowLeft, 
    Save, 
    Edit, 
    PenTool, 
    Type, 
    Grid, 
    Layers, 
    Scissors, 
    Wand2, 
    LayoutGrid, 
    Cloud, 
    Lock, 
    RefreshCw, 
    Loader2, 
    CheckCircle2, 
    X, 
    Settings, 
    Maximize2, 
    FileUp, 
    FileDown, 
    GitFork, 
    Binary, 
    BrainCircuit, 
    Languages, 
    Signature, 
    Stamp, 
    Palette, 
    Table as TableIcon,
    ChevronRight,
    SearchCode,
    Filter,
    Activity,
    Database,
    Presentation,
    Baseline,
    Bold,
    Italic,
    Underline,
    AlignLeft,
    AlignCenter,
    AlignRight,
    List,
    ListOrdered,
    ZoomIn,
    ZoomOut,
    BarChart3,
    Send,
    RotateCcw,
    ShieldAlert,
    ChevronLeft,
    PlaySquare,
    Heading1,
    FileSearch,
    Type as TypeIcon,
    Table,
    Shapes,
    RotateCw,
    Scaling,
    FilePlus,
    FileImage
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogClose } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import Image from 'next/image';
import { Slider } from '@/components/ui/slider';
import { useAppState } from '@/context/app-state-provider';
import jsPDF from 'jspdf';
import { Textarea } from '@/components/ui/textarea';

// --- TYPES ---
type DocumentType = 'PDF' | 'DOCX' | 'XLSX' | 'PPTX' | 'TXT' | 'IMG' | 'OTHER';

interface OfficeFile {
    id: string;
    name: string;
    type: DocumentType;
    size: string;
    date: string;
    url: string;
    starred: boolean;
    folderId: string | null;
    tags: string[];
    content?: string;
    lastAccessed?: number;
    deleted?: boolean;
}

// --- INITIAL MOCK DATA ---
const initialFiles: OfficeFile[] = [
    { id: '1', name: 'Business_Proposal.docx', type: 'DOCX', size: '1.2 MB', date: '2026-04-20', url: '', starred: true, folderId: '1', tags: ['High-Priority'], content: `<div><h1 style="text-align: center; color: #1e40af;">EXECUTIVE SUMMARY</h1><p style="text-align: center; font-weight: bold; color: #64748b;">Document Series: SUP-PRO-2026</p><hr/><h3>1. Core Objectives</h3><p>This professional analysis node establishes the baseline for the Supreme Infrastructure transition. The mission critical signal processing remains the primary directive for all active vendor entities.</p><p>We anticipate a 45% increase in neural throughput following the successful synchronization of the vault system.</p><h3>2. Strategic Directives</h3><ul><li>Phase Alpha: Initial Handshake Protocol</li><li>Phase Beta: Capital Settlement Matrix</li><li>Phase Gamma: Global Distribution Sync</li></ul><p><i>End of Initial Script - Digital My Business</i></p></div>`, lastAccessed: Date.now() },
    { id: '2', name: 'Monthly_Revenue_Q1.xlsx', type: 'XLSX', size: '850 KB', date: '2026-04-18', url: '', starred: false, folderId: '2', tags: ['Finance'], lastAccessed: Date.now() - 86400000, content: JSON.stringify([['Month', 'Revenue', 'Target'], ['Jan', '50000', '45000'], ['Feb', '62000', '48000'], ['Mar', '75000', '52000']]) },
    { id: '3', name: 'Identity_Verification.pdf', type: 'PDF', size: '2.4 MB', date: '2026-04-22', url: '', starred: true, folderId: null, tags: ['Legal'], lastAccessed: Date.now() - 172800000 },
    { id: '4', name: 'Studio_Presentation.pptx', type: 'PPTX', size: '15.6 MB', date: '2026-04-15', url: '', starred: false, folderId: '1', tags: ['Marketing'], lastAccessed: Date.now() - 43200000 },
    { id: '5', name: 'Notes_May.txt', type: 'TXT', size: '12 KB', date: '2026-05-01', url: '', starred: false, folderId: null, tags: ['General'], content: "Meeting notes for May 2026. \n1. Discuss system upgrade.\n2. Verify local node health.\n3. Sync all client identities.", lastAccessed: Date.now() },
];

const fileFolders = [
    { id: '1', name: 'Project Archives', icon: FolderIcon, color: 'text-blue-500' },
    { id: '2', name: 'Finance Vault', icon: Lock, color: 'text-emerald-500' },
    { id: '3', name: 'Client Identity', icon: ShieldCheck, color: 'text-orange-500' },
];

export default function DocumentsHubPage() {
    const { toast } = useToast();
    const [view, setView] = useState<'manager' | 'editor'>('manager');
    const [activeFile, setActiveFile] = useState<OfficeFile | null>(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [filterType, setFilterType] = useState<DocumentType | 'ALL'>('ALL');
    const [currentSidebarFilter, setCurrentSidebarFilter] = useState<string>('all');
    
    const [files, setFiles] = useState<OfficeFile[]>(initialFiles);
    const [isProcessing, setIsProcessing] = useState(false);
    const [isAiPanelOpen, setIsAiPanelOpen] = useState(false);

    // PDF Creator States
    const [isPdfCreatorOpen, setIsPdfCreatorOpen] = useState(false);
    const [pdfQueue, setPdfQueue] = useState<any[]>([]);
    const [pdfBundleName, setPdfBundleName] = useState('Supreme_Bundle');

    const fileInputRef = useRef<HTMLInputElement>(null);
    const pdfCreatorRef = useRef<HTMLInputElement>(null);

    const filteredFiles = useMemo(() => {
        return files.filter(f => {
            const matchesSearch = f.name.toLowerCase().includes(searchQuery.toLowerCase());
            const matchesType = filterType === 'ALL' || f.type === filterType;
            let matchesCategory = true;
            
            if (currentSidebarFilter === 'all') matchesCategory = !f.deleted;
            else if (currentSidebarFilter === 'starred') matchesCategory = f.starred && !f.deleted;
            else if (currentSidebarFilter === 'bin') matchesCategory = !!f.deleted;
            else if (currentSidebarFilter === 'recent') {
                const twoDaysAgo = Date.now() - (86400000 * 2);
                matchesCategory = (f.lastAccessed || 0) > twoDaysAgo && !f.deleted;
            }
            else if (currentSidebarFilter.startsWith('folder-')) {
                const folderId = currentSidebarFilter.replace('folder-', '');
                matchesCategory = f.folderId === folderId && !f.deleted;
            }
            
            return matchesSearch && matchesType && matchesCategory;
        });
    }, [files, searchQuery, filterType, currentSidebarFilter]);

    const handleOpenFile = (file: OfficeFile) => {
        if (file.deleted) {
            toast({ variant: 'destructive', title: "Archive Locked", description: "Restore from Bin to edit this node." });
            return;
        }
        setFiles(prev => prev.map(f => f.id === file.id ? { ...f, lastAccessed: Date.now() } : f));
        setActiveFile(file);
        setView('editor');
        toast({ title: `Synchronizing ${file.type} Master...` });
    };

    const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            setIsProcessing(true);
            const extension = file.name.split('.').pop()?.toUpperCase() || 'OTHER';
            let type: DocumentType = 'OTHER';
            if (['PDF'].includes(extension)) type = 'PDF';
            else if (['DOC', 'DOCX'].includes(extension)) type = 'DOCX';
            else if (['XLS', 'XLSX', 'CSV'].includes(extension)) type = 'XLSX';
            else if (['PPT', 'PPTX'].includes(extension)) type = 'PPTX';
            else if (['TXT', 'RTF'].includes(extension)) type = 'TXT';
            else if (['JPG', 'JPEG', 'PNG', 'WEBP'].includes(extension)) type = 'IMG';

            const reader = new FileReader();
            
            reader.onloadend = () => {
                const result = reader.result as string;
                
                const newFile: OfficeFile = {
                    id: Math.random().toString(36).substr(2, 9),
                    name: file.name,
                    type: type,
                    size: `${(file.size / 1024 / 1024).toFixed(2)} MB`,
                    date: new Date().toISOString().split('T')[0],
                    url: result,
                    starred: false,
                    folderId: currentSidebarFilter.startsWith('folder-') ? currentSidebarFilter.replace('folder-', '') : null,
                    tags: [],
                    lastAccessed: Date.now(),
                    content: ''
                };

                if (type === 'DOCX') {
                    newFile.content = '<div><h1 style="color: #3b82f6;">' + file.name + '</h1><p>Mission protocol initiated. Start typing here...</p></div>';
                } else if (type === 'TXT') {
                    const textReader = new FileReader();
                    textReader.onload = (ev) => {
                        newFile.content = ev.target?.result as string;
                        setFiles(prev => [newFile, ...prev]);
                        setIsProcessing(false);
                        toast({ title: "Document Archived ✓" });
                    };
                    textReader.readAsText(file);
                    return;
                } else if (type === 'XLSX') {
                    newFile.content = JSON.stringify(Array(20).fill(0).map(() => Array(10).fill('')));
                }

                setFiles(prev => [newFile, ...prev]);
                setIsProcessing(false);
                toast({ title: "Document Archived ✓", description: `Node ${file.name} is now safe.` });
            };

            reader.readAsDataURL(file);
        }
        e.target.value = ''; // Reset input
    };

    // PDF Creator Handlers
    const handlePdfQueueFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(e.target.files || []);
        if (files.length === 0) return;

        const promises = files.map(file => {
            return new Promise<any>((resolve) => {
                const reader = new FileReader();
                reader.onloadend = () => resolve({
                    id: Math.random().toString(36).substr(2, 9),
                    name: file.name,
                    url: reader.result as string,
                    type: file.type,
                    fileSize: file.size
                });
                reader.readAsDataURL(file);
            });
        });

        Promise.all(promises).then(results => {
            setPdfQueue(prev => [...prev, ...results]);
            toast({ title: `${results.length} Nodes added to queue.` });
        });
        e.target.value = ''; // Reset
    };

    const handleGeneratePdf = async () => {
        if (pdfQueue.length === 0) {
            toast({ variant: 'destructive', title: "Queue Empty", description: "Add photos or documents to convert." });
            return;
        }

        setIsProcessing(true);
        try {
            const doc = new jsPDF();
            const pw = doc.internal.pageSize.getWidth();
            const ph = doc.internal.pageSize.getHeight();

            for (let i = 0; i < pdfQueue.length; i++) {
                if (i > 0) doc.addPage();
                const item = pdfQueue[i];
                
                if (item.type.startsWith('image/')) {
                    const format = item.type.includes('png') ? 'PNG' : 'JPEG';
                    doc.addImage(item.url, format, 10, 10, pw - 20, ph - 20);
                } else {
                    doc.setFontSize(12);
                    doc.text(`Document Node: ${item.name}`, 15, 20);
                    doc.text(`Generated by Digital My Business`, 15, 30);
                }
            }

            const pdfBlob = doc.output('blob');
            const reader = new FileReader();
            reader.onloadend = () => {
                const dataUrl = reader.result as string;
                const newFile: OfficeFile = {
                    id: Math.random().toString(36).substr(2, 9),
                    name: `${pdfBundleName}.pdf`,
                    type: 'PDF',
                    size: `${(pdfBlob.size / 1024 / 1024).toFixed(2)} MB`,
                    date: new Date().toISOString().split('T')[0],
                    url: dataUrl,
                    starred: false,
                    folderId: null,
                    tags: ['Generated'],
                    lastAccessed: Date.now()
                };
                setFiles(prev => [newFile, ...prev]);
                setIsProcessing(false);
                setIsPdfCreatorOpen(false);
                setPdfQueue([]);
                setPdfBundleName('Supreme_Bundle');
                toast({ title: "PDF Bundle Created ✓", description: "Archived to your master hub." });
            };
            reader.readAsDataURL(pdfBlob);

        } catch (err) {
            console.error("Documents PDF bundle error:", err);
            setIsProcessing(false);
            toast({ variant: 'destructive', title: "PDF Engine Failed" });
        }
    };

    const handleSaveContent = (id: string, newContent: string) => {
        setFiles(prev => prev.map(f => f.id === id ? { ...f, content: newContent, lastAccessed: Date.now() } : f));
    };

    const toggleStar = (e: React.MouseEvent, id: string) => {
        e.stopPropagation();
        setFiles(prev => prev.map(f => f.id === id ? { ...f, starred: !f.starred } : f));
        toast({ title: "Priority Node Updated" });
    };

    const deleteFile = (e: React.MouseEvent, id: string) => {
        e.stopPropagation();
        setFiles(prev => prev.map(f => f.id === id ? { ...f, deleted: true } : f));
        toast({ title: "Moved to Bin Protocol" });
    };

    const restoreFile = (e: React.MouseEvent, id: string) => {
        e.stopPropagation();
        setFiles(prev => prev.map(f => f.id === id ? { ...f, deleted: false } : f));
        toast({ title: "Asset Restored ✓" });
    };

    const purgeFile = (e: React.MouseEvent, id: string) => {
        e.stopPropagation();
        if (confirm("Permanently purge this document signal?")) {
            setFiles(prev => prev.filter(f => f.id !== id));
            toast({ variant: 'destructive', title: "Signal Terminated" });
        }
    };

    const usedSpace = files.length * 0.8; 
    const totalSpace = 15;

    return (
        <div className="h-full bg-white dark:bg-[#0d1117] flex flex-col overflow-hidden selection:bg-[#e91e63] transition-colors duration-500">
            
            <header className="h-16 sm:h-20 bg-white dark:bg-[#161b22] border-b-[4px] border-black flex items-center justify-between px-4 sm:px-10 z-50 shadow-lg shrink-0">
                <div className="flex items-center gap-4">
                    <div className="p-2 sm:p-3 bg-[#e91e63] rounded-xl shadow-xl transform rotate-[-3deg]"><FileText className="w-6 h-6 text-white" /></div>
                    <div className="hidden sm:block">
                        <h1 className="text-xl font-black italic uppercase tracking-tighter leading-none">Supreme Office Hub</h1>
                        <p className="text-[7px] font-bold text-gray-500 uppercase tracking-widest mt-1">Universal Editor v15.0</p>
                    </div>
                </div>
                <div className="flex items-center gap-3">
                    <Button onClick={() => setView('manager')} variant="ghost" size="icon" className={cn("rounded-xl h-10 w-10 border-2 border-transparent transition-all", view === 'manager' && "bg-[#e91e63]/10 border-[#e91e63] text-[#e91e63]")}><LayoutGrid className="w-5 h-5"/></Button>
                    <Button variant="ghost" size="icon" className="rounded-xl h-10 w-10 bg-black/5 dark:bg-white/5 border-2 border-black/5"><Settings className="w-5 h-5 text-gray-500"/></Button>
                </div>
            </header>

            <main className="flex-1 flex overflow-hidden relative">
                <aside className="hidden lg:flex w-72 bg-gray-50 dark:bg-[#0b0e14] border-r-[4px] border-black flex-col p-6 space-y-10 shrink-0 overflow-y-auto">
                    <div className="space-y-4">
                        <Label className="text-[10px] font-black uppercase text-[#e91e63] tracking-widest ml-1">Vault Logic</Label>
                        <div className="grid gap-2">
                            <SidebarLink icon={FileText} label="All Documents" active={currentSidebarFilter === 'all'} onClick={() => setCurrentSidebarFilter('all')} />
                            <SidebarLink icon={Star} label="Starred Nodes" active={currentSidebarFilter === 'starred'} onClick={() => setCurrentSidebarFilter('starred')} />
                            <SidebarLink icon={Clock} label="Recent Signals" active={currentSidebarFilter === 'recent'} onClick={() => setCurrentSidebarFilter('recent')} />
                            <SidebarLink icon={Trash2} label="Bin Protocol" active={currentSidebarFilter === 'bin'} onClick={() => setCurrentSidebarFilter('bin')} />
                        </div>
                    </div>
                    
                    <div className="space-y-4">
                        <div className="flex items-center justify-between px-1">
                            <Label className="text-[10px] font-black uppercase text-blue-500 tracking-widest">Repository Folders</Label>
                            <Plus className="w-3 h-3 text-gray-400 cursor-pointer" />
                        </div>
                        <div className="grid gap-2">
                            {fileFolders.map(folder => (
                                <SidebarLink key={folder.id} icon={folder.icon} label={folder.name} active={currentSidebarFilter === `folder-${folder.id}`} onClick={() => setCurrentSidebarFilter(`folder-${folder.id}`)} color={folder.color} />
                            ))}
                        </div>
                    </div>

                    <div className="mt-auto pt-6 border-t border-black/5 space-y-4">
                        <div className="space-y-2">
                            <div className="flex justify-between text-[8px] font-black uppercase">
                                <span className="text-gray-500">Cloud Sync Active</span>
                                <span className="text-blue-500">{usedSpace.toFixed(1)} GB / {totalSpace} GB</span>
                            </div>
                            <Progress value={(usedSpace / totalSpace) * 100} className="h-2 bg-black/5 dark:bg-white/10" />
                        </div>
                    </div>
                </aside>

                <section className="flex-1 flex flex-col overflow-hidden relative bg-white dark:bg-[#0d1117]">
                    {view === 'manager' ? (
                        <div className="flex-1 flex flex-col animate-in fade-in duration-500 overflow-hidden">
                            <div className="p-4 sm:p-8 bg-white dark:bg-[#0d1117] border-b-[4px] border-black space-y-6 shrink-0">
                                <div className="flex flex-col sm:flex-row items-center justify-between gap-6">
                                    <div className="relative w-full max-w-lg group">
                                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-6 h-6 text-gray-400 group-focus-within:text-blue-600 transition-colors" />
                                        <Input 
                                            placeholder="Deep Signal Search..." 
                                            value={searchQuery}
                                            onChange={e => setSearchQuery(e.target.value)}
                                            className="h-16 pl-14 bg-[#f8f9fa] dark:bg-[#161b22] border-4 border-black rounded-3xl font-black italic text-lg shadow-inner focus-visible:ring-0"
                                        />
                                    </div>
                                    <div className="flex gap-4">
                                        <Button onClick={() => setIsPdfCreatorOpen(true)} variant="outline" className="h-16 px-8 border-4 border-dashed border-red-500/30 text-red-500 font-black uppercase text-[10px] tracking-widest rounded-2xl bg-red-500/5 hover:bg-red-500/10">
                                            <FilePlus className="mr-3 w-6 h-6" /> PDF CREATOR
                                        </Button>
                                        <Button className="h-16 px-10 bg-[#00c853] hover:bg-green-600 text-white font-black uppercase rounded-2xl shadow-xl border-b-8 border-green-950 active:border-b-0 transition-all transform active:scale-95" onClick={() => fileInputRef.current?.click()}>
                                            <FileUp className="mr-3 w-8 h-8" /> ARCHIVE ASSET
                                        </Button>
                                    </div>
                                    <input ref={fileInputRef} type="file" className="hidden" onChange={handleFileUpload} />
                                </div>
                                <div className="flex items-center gap-3 overflow-x-auto pb-2 custom-scrollbar">
                                    <FilterButton label="ALL NODES" active={filterType === 'ALL'} onClick={() => setFilterType('ALL')} />
                                    <FilterButton label="PDF MASTER" active={filterType === 'PDF'} onClick={() => setFilterType('PDF')} color="text-red-500" />
                                    <FilterButton label="DOCX EDITOR" active={filterType === 'DOCX'} onClick={() => setFilterType('DOCX')} color="text-blue-500" />
                                    <FilterButton label="XLSX GRID" active={filterType === 'XLSX'} onClick={() => setFilterType('XLSX')} color="text-emerald-500" />
                                    <FilterButton label="VISUAL ASSETS" active={filterType === 'IMG'} onClick={() => setFilterType('IMG')} color="text-pink-500" />
                                </div>
                            </div>

                            <ScrollArea className="flex-1 bg-[#f1f3f5] dark:bg-black/20">
                                <div className="p-4 sm:p-8 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-6 pb-32">
                                    {filteredFiles.map(file => (
                                        <FileCard 
                                            key={file.id} 
                                            file={file} 
                                            onOpen={() => handleOpenFile(file)} 
                                            onToggleStar={(e: any) => toggleStar(e, file.id)}
                                            onDelete={(e: any) => deleteFile(e, file.id)}
                                            onRestore={(e: any) => restoreFile(e, file.id)}
                                            onPurge={(e: any) => purgeFile(e, file.id)}
                                        />
                                    ))}
                                    {filteredFiles.length === 0 && (
                                        <div className="col-span-full py-40 text-center opacity-20 grayscale flex flex-col items-center gap-6">
                                            <div className="p-10 border-4 border-dashed border-black rounded-full"><Database className="w-20 h-20" /></div>
                                            <p className="text-xl font-black uppercase italic tracking-[0.5em]">No Data Signals Detected</p>
                                        </div>
                                    )}
                                </div>
                            </ScrollArea>
                        </div>
                    ) : (
                        activeFile && (
                            <OfficeEditor 
                                file={activeFile} 
                                onClose={() => { setView('manager'); setActiveFile(null); }} 
                                onSave={handleSaveContent}
                                isAiOpen={isAiPanelOpen} 
                                toggleAi={() => setIsAiPanelOpen(!isAiPanelOpen)}
                            />
                        )
                    )}
                </section>
            </main>

            {/* PDF Creator Dialog */}
            <Dialog open={isPdfCreatorOpen} onOpenChange={setIsPdfCreatorOpen}>
                <DialogContent className="max-w-[95vw] sm:max-w-3xl bg-white dark:bg-[#161b22] border-[6px] border-black rounded-[3rem] p-0 overflow-hidden shadow-2xl m-2 flex flex-col h-[85vh]">
                    <DialogHeader className="p-8 bg-black text-white border-b-[8px] border-red-600 flex flex-row items-center justify-between">
                        <div className="flex items-center gap-5">
                            <div className="p-3 bg-red-600 rounded-2xl shadow-xl"><FilePlus className="w-8 h-8 text-white" /></div>
                            <div>
                                <DialogTitle className="text-2xl font-black italic uppercase tracking-tighter">PDF Synthesis Hub</DialogTitle>
                                <DialogDescription className="text-gray-500 font-bold uppercase text-[9px] tracking-widest">Multi-Asset to PDF Compiler</DialogDescription>
                            </div>
                        </div>
                        <Button variant="ghost" onClick={() => setIsPdfCreatorOpen(false)} className="text-white hover:bg-white/10 rounded-full h-10 w-10 p-0"><X className="w-6 h-6"/></Button>
                    </DialogHeader>

                    <div className="flex-1 flex flex-col overflow-hidden bg-gray-50 dark:bg-black/20">
                        <div className="p-6 border-b-2 border-black/5 space-y-4">
                            <div className="space-y-1.5">
                                <Label className="text-[9px] font-black uppercase text-gray-500 tracking-widest ml-1">Bundle Identity (File Name)</Label>
                                <Input value={pdfBundleName} onChange={e => setPdfBundleName(e.target.value)} className="h-12 bg-white dark:bg-black border-2 border-black rounded-xl font-black italic uppercase" />
                            </div>
                            <Button onClick={() => pdfCreatorRef.current?.click()} className="w-full h-14 bg-white dark:bg-black border-2 border-dashed border-black/20 hover:border-red-500 text-foreground font-black uppercase text-[10px] rounded-xl flex items-center justify-center gap-4 group">
                                <FileImage className="w-6 h-6 text-red-500 group-hover:scale-110 transition-transform" /> SELECT PHOTOS / ASSETS
                            </Button>
                            <input ref={pdfCreatorRef} type="file" multiple accept="image/*,.pdf,.txt" className="hidden" onChange={handlePdfQueueFiles} />
                        </div>

                        <ScrollArea className="flex-1 p-6">
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pb-10">
                                {pdfQueue.map((item, idx) => (
                                    <div key={item.id} className="relative group aspect-square rounded-2xl border-2 border-black/10 bg-white dark:bg-black overflow-hidden shadow-md">
                                        <div className="absolute top-2 left-2 z-10 bg-black/60 text-white text-[8px] font-black px-2 h-4 rounded-md flex items-center">#{idx + 1}</div>
                                        {item.type.startsWith('image/') ? (
                                            <Image src={item.url} alt="p" fill className="object-cover" unoptimized />
                                        ) : (
                                            <div className="flex flex-col items-center justify-center h-full gap-2 p-4 text-center">
                                                <FileIcon className="w-8 h-8 text-gray-400" />
                                                <span className="text-[8px] font-bold uppercase truncate w-full">{item.name}</span>
                                            </div>
                                        )}
                                        <Button 
                                            size="icon" 
                                            variant="destructive" 
                                            className="absolute top-2 right-2 h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
                                            onClick={() => setPdfQueue(prev => prev.filter(p => p.id !== item.id))}
                                        >
                                            <Trash2 className="w-3 h-3" />
                                        </Button>
                                    </div>
                                ))}
                                {pdfQueue.length === 0 && (
                                    <div className="col-span-full py-20 text-center opacity-20 grayscale flex flex-col items-center gap-4">
                                        <Shapes className="w-12 h-12" />
                                        <p className="text-[10px] font-black uppercase italic tracking-widest">Queue is currently empty</p>
                                    </div>
                                )}
                            </div>
                        </ScrollArea>
                    </div>

                    <DialogFooter className="p-8 bg-black border-t-[8px] border-red-600 flex flex-row items-center justify-between gap-6">
                        <div className="flex flex-col">
                            <span className="text-white font-black text-xl italic leading-none">{pdfQueue.length}</span>
                            <span className="text-gray-500 font-bold uppercase text-[7px] tracking-widest">ASSETS INDEXED</span>
                        </div>
                        <Button 
                            onClick={handleGeneratePdf}
                            disabled={pdfQueue.length === 0 || isProcessing}
                            className="flex-1 h-16 bg-red-600 hover:bg-red-700 text-white font-black uppercase tracking-widest text-base rounded-2xl shadow-xl border-b-8 border-red-950 active:border-b-0 active:translate-y-1 transition-all"
                        >
                            {isProcessing ? <Loader2 className="animate-spin mr-3" /> : <Zap className="mr-3 w-6 h-6" />} GENERATE PDF BUNDLE
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {isProcessing && (
                <div className="fixed inset-0 z-[1000] bg-black/60 backdrop-blur-md flex flex-col items-center justify-center space-y-6">
                    <Loader2 className="w-20 h-20 text-white animate-spin" />
                    <p className="text-white font-black uppercase tracking-[0.5em] animate-pulse">Processing Neural Node...</p>
                </div>
            )}
        </div>
    );
}

function SidebarLink({ icon: Icon, label, active, onClick, color = "text-gray-400" }: any) {
    return (
        <div onClick={onClick} className={cn("flex items-center gap-4 p-3 rounded-xl cursor-pointer transition-all border-2 border-transparent", active ? "bg-white dark:bg-white/5 border-black shadow-lg scale-105" : "hover:bg-white/50 dark:hover:bg-white/5")}>
            <Icon className={cn("w-5 h-5", active ? "text-[#e91e63]" : color)} />
            <span className={cn("text-[10px] font-black uppercase tracking-tight", active ? "text-foreground" : "text-gray-500")}>{label}</span>
        </div>
    );
}

function FilterButton({ label, active, onClick, color = "text-gray-500" }: any) {
    return (
        <Button variant="outline" size="sm" onClick={onClick} className={cn("h-10 px-6 rounded-xl border-4 border-black/5 font-black uppercase text-[9px] transition-all", active ? "bg-black text-white scale-105 shadow-lg" : "bg-white dark:bg-[#161b22]")}>
            <span className={cn("mr-2", color)}>●</span> {label}
        </Button>
    );
}

function FileCard({ file, onOpen, onToggleStar, onDelete, onRestore, onPurge }: any) {
    const Icon = file.type === 'PDF' ? FileText : file.type === 'XLSX' ? FileSpreadsheet : file.type === 'DOCX' ? FileText : file.type === 'PPTX' ? Presentation : file.type === 'IMG' ? ImageIcon : FileIcon;
    const colorClass = file.type === 'PDF' ? 'bg-red-600' : file.type === 'XLSX' ? 'bg-emerald-600' : file.type === 'DOCX' ? 'bg-blue-600' : file.type === 'PPTX' ? 'bg-orange-600' : file.type === 'IMG' ? 'bg-pink-600' : 'bg-gray-600';

    return (
        <Card onClick={onOpen} className={cn("bg-white dark:bg-[#161b22] border-4 border-black rounded-[2rem] overflow-hidden group hover:border-[#e91e63] transition-all border-b-[15px] shadow-xl flex flex-col h-full cursor-pointer relative", file.deleted && "opacity-60")}>
            <div className="p-6 flex-1 flex flex-col items-center justify-center gap-6 relative">
                <div className="absolute top-2 right-2 p-1 opacity-0 group-hover:opacity-100 transition-opacity z-20 flex gap-1">
                    {!file.deleted ? (
                        <Button variant="ghost" size="icon" className="h-8 w-8 bg-white/10 backdrop-blur-md rounded-lg text-red-500 hover:bg-red-500 hover:text-white" onClick={onDelete}><Trash2 className="w-4 h-4" /></Button>
                    ) : (
                        <>
                            <Button variant="ghost" size="icon" className="h-8 w-8 bg-white/10 backdrop-blur-md rounded-lg text-green-500 hover:bg-green-500 hover:text-white" onClick={onRestore}><RotateCcw className="w-4 h-4" /></Button>
                            <Button variant="ghost" size="icon" className="h-8 w-8 bg-white/10 backdrop-blur-md rounded-lg text-red-700 hover:bg-red-700 hover:text-white" onClick={onPurge}><X className="w-4 h-4" /></Button>
                        </>
                    )}
                </div>
                <div className={cn("p-6 rounded-3xl shadow-2xl transition-transform group-hover:rotate-6", colorClass)}><Icon className="w-10 h-10 text-white" /></div>
                <div className="text-center w-full overflow-hidden">
                    <h3 className="font-black italic uppercase text-xs truncate leading-none mb-1">{file.name}</h3>
                    <p className="text-[8px] font-bold text-gray-500 uppercase tracking-widest">{file.size}</p>
                </div>
            </div>
            <div className="p-3 bg-black/5 flex justify-between items-center border-t border-black/5">
                 <Badge className="bg-black text-white border-none font-black text-[7px] h-5 px-2 uppercase">{file.type}</Badge>
                 {!file.deleted && (
                     <Button variant="ghost" size="icon" className="h-6 w-6" onClick={onToggleStar}>
                         <Star className={cn("w-4 h-4 transition-all", file.starred ? "text-yellow-500 fill-current scale-110" : "text-gray-300")} />
                     </Button>
                 )}
            </div>
        </Card>
    );
}

function OfficeEditor({ file, onClose, onSave, isAiOpen, toggleAi }: any) {
    const { toast } = useToast();
    const [zoom, setZoom] = useState([100]);
    const [isSaving, setIsSaving] = useState(false);
    const [fileContent, setFileContent] = useState(file.content || '');
    const [xlsxGrid, setXlsxGrid] = useState<string[][]>(() => {
        try {
            if (file.type === 'XLSX' && file.content) return JSON.parse(file.content);
        } catch (e) {
            console.error("Failed to parse XLSX grid content:", e);
        }
        return Array(20).fill(0).map(() => Array(10).fill(''));
    });

    const canvasRef = useRef<HTMLDivElement>(null);
    const imageInserterRef = useRef<HTMLInputElement>(null);

    const handleFormat = (command: string, value?: string) => {
        document.execCommand(command, false, value);
        if (canvasRef.current) setFileContent(canvasRef.current.innerHTML);
        toast({ title: "Command Active ✓" });
    };

    const handleXlsxCellChange = (r: number, c: number, val: string) => {
        const newData = [...xlsxGrid];
        newData[r][c] = val;
        setXlsxGrid(newData);
        setFileContent(JSON.stringify(newData));
    };

    const handleSave = () => {
        setIsSaving(true);
        setTimeout(() => {
            onSave(file.id, fileContent);
            setIsSaving(false);
            toast({ title: "Neural State Archived ✓" });
        }, 1500);
    };

    const handleInsertLocalImage = (e: React.ChangeEvent<HTMLInputElement>) => {
        const f = e.target.files?.[0];
        if (f) {
            const r = new FileReader();
            r.onload = (ev) => {
                const url = ev.target?.result as string;
                handleFormat('insertHTML', `<img src="${url}" style="max-width: 100%; border-radius: 12px; border: 4px solid black;" />`);
            };
            r.readAsDataURL(f);
        }
        e.target.value = ''; // Reset
    };

    return (
        <div className="absolute inset-0 z-[100] bg-[#f0f2f5] dark:bg-black flex flex-col animate-in slide-in-from-bottom duration-500 overflow-hidden">
            <header className="h-16 sm:h-20 bg-white dark:bg-[#161b22] border-b-[6px] border-black flex items-center justify-between px-4 sm:px-10 shrink-0 shadow-2xl relative z-50">
                <div className="flex items-center gap-6">
                    <Button onClick={onClose} variant="ghost" size="icon" className="rounded-xl h-10 w-10 bg-black/5 hover:bg-black/10"><ArrowLeft className="w-5 h-5"/></Button>
                    <div className="flex flex-col overflow-hidden max-w-[150px] sm:max-w-md">
                        <h2 className="text-sm sm:text-lg font-black italic uppercase leading-none truncate">{file.name}</h2>
                        <div className="flex items-center gap-2 mt-1">
                            <Badge className="bg-[#e91e63] text-white font-black text-[7px] h-4 uppercase">{file.type} MASTER</Badge>
                        </div>
                    </div>
                </div>
                <div className="flex items-center gap-3">
                    <div className="hidden md:flex items-center gap-2 bg-black/5 dark:bg-white/5 p-1 px-3 rounded-full border border-black/5 mr-4">
                        <ZoomOut className="w-4 h-4 text-gray-400" />
                        <Slider value={zoom} onValueChange={setZoom} min={25} max={200} className="w-24" />
                        <ZoomIn className="w-4 h-4 text-blue-500" />
                    </div>
                    <Button onClick={toggleAi} variant={isAiOpen ? 'default' : 'outline'} className={cn("h-10 px-5 rounded-xl font-black uppercase text-[10px] tracking-widest border-2 transition-all", isAiOpen ? "bg-purple-600 text-white border-black" : "border-black/10")}><BrainCircuit className="w-4 h-4 mr-2" /> AI PANEL</Button>
                    <Button onClick={handleSave} disabled={isSaving} className="h-10 px-6 sm:px-8 bg-[#00c853] hover:bg-green-600 text-white font-black uppercase text-[10px] rounded-xl shadow-lg border-b-4 border-green-950 active:translate-y-1 transition-all">
                        {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4 mr-2" />} SAVE
                    </Button>
                </div>
            </header>

            <div className="flex-1 flex overflow-hidden">
                <div className="w-16 sm:w-20 bg-white dark:bg-[#161b22] border-r-[4px] border-black flex flex-col items-center py-8 gap-6 shrink-0 z-40 shadow-2xl relative">
                    {file.type === 'DOCX' && <WordTools onCommand={handleFormat} onImageClick={() => imageInserterRef.current?.click()} />}
                    {file.type === 'PDF' && <PdfTools onCommand={handleFormat} />}
                    {file.type === 'XLSX' && <ExcelTools onCommand={handleFormat} />}
                    {file.type === 'PPTX' && <PptxTools onCommand={handleFormat} />}
                    {file.type === 'TXT' && <TxtTools onCommand={handleFormat} />}
                    <div className="mt-auto pb-4 space-y-6">
                        <ToolIcon icon={Signature} label="Sign" color="text-blue-500" onClick={() => handleFormat('insertHTML', '<div style="font-family: cursive; border-bottom: 3px solid blue; display: inline-block; padding: 10px; color: blue; font-size: 24px; rotate: -4deg; user-select: none;">Supreme Authorized Hub</div>')} />
                        <ToolIcon icon={Share2} label="Broadcast" color="text-pink-600" onClick={() => toast({title: "Signal Broadcasting..."})} />
                    </div>
                </div>

                <div className="flex-1 flex overflow-hidden relative bg-[#808080] dark:bg-[#1c1c1c] pattern-grid">
                    <ScrollArea className="flex-1 h-full">
                        <div className="p-4 sm:p-16 flex justify-center">
                            <div 
                                style={{ transform: `scale(${zoom[0] / 100})`, transformOrigin: 'top center' }}
                                className={cn("bg-white text-black shadow-2xl transition-all duration-300 relative", file.type === 'DOCX' ? "w-full max-w-[850px] min-h-[1100px] p-20" : "w-full max-w-[1000px] min-h-[800px]")}
                            >
                                {file.type === 'DOCX' ? (
                                    <div className="h-full flex flex-col">
                                        <div 
                                            ref={canvasRef}
                                            contentEditable
                                            onInput={(e: any) => setFileContent(e.currentTarget.innerHTML)}
                                            className="flex-1 outline-none text-lg leading-[1.8] min-h-[800px]"
                                            dangerouslySetInnerHTML={{ __html: fileContent }}
                                        />
                                        <input ref={imageInserterRef} type="file" className="hidden" accept="image/*" onChange={handleInsertLocalImage} />
                                    </div>
                                ) : file.type === 'XLSX' ? (
                                    <div className="p-0 h-full flex flex-col">
                                        <div className="bg-emerald-600 text-white p-4 font-black uppercase italic tracking-widest flex items-center gap-3"><FileSpreadsheet className="w-6 h-6" /> SUPREME DATA GRID</div>
                                        <div className="grid grid-cols-10 border-collapse">
                                            {Array.from({ length: 10 }).map((_, c) => (
                                                <div key={`head-${c}`} className="h-10 bg-black/5 border border-black/10 flex items-center justify-center font-black text-[10px] uppercase">{String.fromCharCode(65 + c)}</div>
                                            ))}
                                            {xlsxGrid.map((row, r) => (
                                                <React.Fragment key={`row-${r}`}>
                                                    {row.map((cell, c) => (
                                                        <input 
                                                            key={`cell-${r}-${c}`}
                                                            className="h-10 border border-black/10 outline-none px-2 text-[10px] font-bold hover:bg-emerald-50 focus:bg-white focus:ring-2 focus:ring-emerald-500 transition-all" 
                                                            value={cell} 
                                                            onChange={(e) => handleXlsxCellChange(r, c, e.target.value)}
                                                        />
                                                    ))}
                                                </React.Fragment>
                                            ))}
                                        </div>
                                    </div>
                                ) : file.type === 'PDF' ? (
                                    <div className="h-full w-full bg-[#323639] flex flex-col overflow-hidden">
                                        <div className="bg-[#161b22] text-white p-3 flex items-center justify-between px-6 border-b border-white/5">
                                            <div className="flex items-center gap-4">
                                                <FileText className="w-5 h-5 text-red-500" />
                                                <span className="text-[10px] font-black uppercase tracking-widest">SUPREME PDF MASTER</span>
                                            </div>
                                            <div className="flex gap-4">
                                                 <Badge className="bg-red-600 text-white border-none font-black text-[9px] px-3 h-5 rounded-md uppercase">VERIFIED NODE</Badge>
                                            </div>
                                        </div>
                                        <div className="flex-1 overflow-hidden relative">
                                            {file.url ? (
                                                <iframe 
                                                    src={file.url} 
                                                    className="w-full h-full border-none"
                                                    title="PDF Viewer"
                                                />
                                            ) : (
                                                <div className="h-full flex flex-col items-center justify-center p-12 text-center space-y-6 opacity-30 grayscale">
                                                    <div className="p-10 border-4 border-dashed border-white rounded-full"><FileText className="w-20 h-20 text-white" /></div>
                                                    <div className="space-y-2">
                                                        <h4 className="text-2xl font-black italic uppercase text-white">No PDF Signal</h4>
                                                        <p className="text-sm font-bold text-gray-400 uppercase tracking-widest">Upload a valid PDF to initiate the reader logic.</p>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                ) : file.type === 'PPTX' ? (
                                    <div className="h-full w-full bg-slate-100 flex flex-col">
                                        <div className="bg-orange-600 text-white p-4 font-black uppercase italic tracking-widest flex items-center gap-3"><Presentation className="w-6 h-6" /> SUPREME SLIDE VIEW</div>
                                        <div className="flex-1 p-10 flex items-center justify-center">
                                            <div className="aspect-video w-full max-w-4xl bg-white shadow-2xl rounded-xl p-12 border-[6px] border-black flex flex-col items-center justify-center text-center space-y-6">
                                                <h1 className="text-5xl font-black italic uppercase text-orange-600 tracking-tighter">Presentation Node</h1>
                                                <p className="text-xl font-bold text-gray-500 uppercase tracking-widest">Master Slide v1.0</p>
                                                <div className="w-20 h-2 bg-orange-600 rounded-full"></div>
                                                <p className="text-sm font-medium leading-relaxed max-w-md">Visual assets and mission directives are synchronized for global presentation. Neural transitions active.</p>
                                            </div>
                                        </div>
                                    </div>
                                ) : file.type === 'TXT' ? (
                                    <div className="h-full flex flex-col p-10 space-y-6">
                                        <textarea 
                                            value={fileContent}
                                            onChange={(e) => setFileContent(e.target.value)}
                                            className="flex-1 w-full bg-transparent border-none outline-none font-mono text-base leading-relaxed resize-none p-4 rounded-xl bg-slate-50"
                                            placeholder="Initialize raw text entry..."
                                        />
                                    </div>
                                ) : (
                                    <div className="h-full flex flex-col items-center justify-center opacity-10 pointer-events-none select-none p-10 gap-8">
                                        <div className="p-16 border-8 border-dashed border-black rounded-full"><Plus className="w-32 h-32" /></div>
                                        <span className="text-4xl font-black uppercase tracking-[0.5em]">{file.type} Canvas Synchronized</span>
                                    </div>
                                )}
                            </div>
                        </div>
                    </ScrollArea>

                    {isAiOpen && (
                        <aside className="w-80 sm:w-96 bg-white dark:bg-[#161b22] border-l-[6px] border-black flex flex-col shrink-0 animate-in slide-in-from-right duration-300 z-50 shadow-2xl">
                            <div className="p-6 border-b-4 border-black bg-purple-600 text-white flex items-center justify-between">
                                <div className="flex items-center gap-3"><BrainCircuit className="w-6 h-6 animate-pulse" /><h4 className="font-black italic uppercase text-sm tracking-widest">Neural AI</h4></div>
                                <Button variant="ghost" size="icon" onClick={toggleAi} className="h-8 w-8 text-white hover:bg-white/20 rounded-full"><X className="w-5 h-5"/></Button>
                            </div>
                            <ScrollArea className="flex-1 p-6 space-y-6">
                                <AiCommand icon={Zap} label="Deep Summary" desc="Extract 5 key mission nodes" onClick={() => toast({title: "Neural Analysis Initiated..."})} />
                                <AiCommand icon={Languages} label="Universal Sync" desc="Translate to 40+ signals" onClick={() => toast({title: "Linguistic Sync Ready"})} />
                                <AiCommand icon={SearchCode} label="Verify Logic" desc="Check node consistency" onClick={() => toast({title: "Logic Pulse Active"})} />
                            </ScrollArea>
                            <div className="p-6 bg-gray-50 dark:bg-black/20 border-t-4 border-black">
                                <div className="relative">
                                    <Input placeholder="Command AI..." className="h-14 bg-white dark:bg-black border-2 border-black rounded-xl pr-14 font-bold text-xs" />
                                    <Button size="icon" className="absolute right-2 top-2 h-10 w-10 bg-purple-600 text-white rounded-lg shadow-lg hover:scale-105 transition-all"><Send className="w-5 h-5"/></Button>
                                </div>
                            </div>
                        </aside>
                    )}
                </div>
            </div>
        </div>
    );
}

function WordTools({ onCommand, onImageClick }: any) {
    return (
        <div className="flex flex-col gap-4 items-center">
            <ToolIcon icon={Bold} label="Bold" onClick={() => onCommand('bold')} />
            <ToolIcon icon={Italic} label="Italic" onClick={() => onCommand('italic')} />
            <ToolIcon icon={Underline} label="Underline" onClick={() => onCommand('underline')} />
            <div className="h-[2px] w-8 bg-black/10 dark:bg-white/10"></div>
            <ToolIcon icon={AlignLeft} label="Left" onClick={() => onCommand('justifyLeft')} />
            <ToolIcon icon={AlignCenter} label="Center" onClick={() => onCommand('justifyCenter')} />
            <ToolIcon icon={AlignRight} label="Right" onClick={() => onCommand('justifyRight')} />
            <div className="h-[2px] w-8 bg-black/10 dark:bg-white/10"></div>
            <ToolIcon icon={List} label="Bullets" onClick={() => onCommand('insertUnorderedList')} />
            <ToolIcon icon={TableIcon} label="Table" onClick={() => onCommand('insertHTML', '<table border="4" style="width:100%; border-collapse: collapse; margin: 10px 0; border: 4px solid black;"><tr><td style="padding: 10px; border: 2px solid black;">Node 1</td><td style="padding: 10px; border: 2px solid black;">Node 2</td></tr></table>')} />
            <ToolIcon icon={ImageIcon} label="Image" onClick={onImageClick} />
        </div>
    );
}

function PdfTools({ onCommand }: any) { 
    return (
        <div className="flex flex-col gap-4 items-center">
            <ToolIcon icon={Maximize2} label="Full View" />
            <ToolIcon icon={PenTool} label="Annotate" color="text-red-500" />
            <ToolIcon icon={TypeIcon} label="Text Box" />
            <ToolIcon icon={RotateCw} label="Rotate" />
            <ToolIcon icon={Scaling} label="Fit View" />
        </div>
    );
}

function ExcelTools({ onCommand }: any) { 
    return (
        <div className="flex flex-col gap-4 items-center">
            <ToolIcon icon={Grid} label="Sheet Hub" />
            <ToolIcon icon={Binary} label="Formula Logic" color="text-emerald-500" />
            <ToolIcon icon={BarChart3} label="Data Matrix" />
            <ToolIcon icon={Filter} label="Sort" />
            <ToolIcon icon={RefreshCw} label="Re-Sync" />
        </div>
    ); 
}

function PptxTools({ onCommand }: any) { 
    return (
        <div className="flex flex-col gap-4 items-center">
            <ToolIcon icon={Plus} label="New Slide" color="text-orange-500" />
            <ToolIcon icon={Presentation} label="Start Show" />
            <ToolIcon icon={ImageIcon} label="Add Asset" />
            <ToolIcon icon={Shapes} label="Shape Matrix" />
            <ToolIcon icon={PlaySquare} label="Animate" />
        </div>
    ); 
}

function TxtTools({ onCommand }: any) { 
    return (
        <div className="flex flex-col gap-4 items-center">
            <ToolIcon icon={Baseline} label="Clear Format" color="text-gray-400" />
            <ToolIcon icon={FileSearch} label="Search Node" />
            <ToolIcon icon={Wand2} label="AI Refine" color="text-blue-500" />
        </div>
    ); 
}

function ToolIcon({ icon: Icon, label, active, onClick, color = "text-gray-500" }: any) {
    return (
        <div className="group relative">
            <Button variant="ghost" size="icon" onClick={onClick} className={cn("w-12 h-12 rounded-2xl transition-all duration-300 transform active:scale-90", active ? "bg-[#e91e63] text-white shadow-xl" : cn("hover:bg-black/5 dark:hover:bg-white/5", color))}><Icon className="w-5 h-5" /></Button>
            <div className="absolute left-full ml-4 px-3 py-1.5 bg-black text-white text-[8px] font-black uppercase tracking-widest rounded-lg opacity-0 group-hover:opacity-100 transition-all pointer-events-none z-[100] whitespace-nowrap shadow-2xl">{label}</div>
        </div>
    );
}

function AiCommand({ icon: Icon, label, desc, onClick }: any) {
    return (
        <div onClick={onClick} className="p-4 bg-white dark:bg-black/40 rounded-2xl border-2 border-black/5 hover:border-purple-600/40 cursor-pointer transition-all active:scale-95 group">
            <div className="flex items-center gap-4">
                <div className="p-3 bg-purple-600/10 rounded-xl group-hover:scale-110 transition-transform"><Icon className="w-5 h-5 text-purple-600" /></div>
                <div className="overflow-hidden">
                    <p className="text-[10px] font-black uppercase leading-none mb-1 tracking-tighter">{label}</p>
                    <p className="text-[8px] text-gray-500 font-bold uppercase truncate tracking-widest">{desc}</p>
                </div>
            </div>
        </div>
    );
}