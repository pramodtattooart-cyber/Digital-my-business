
'use client';

import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import { 
    Plus, 
    Trash2, 
    Upload, 
    X, 
    ImageIcon, 
    History,
    Download,
    Share2,
    Loader2,
    FileDown,
    Zap,
    LayoutGrid,
    ChevronRight,
    Palette,
    IndianRupee,
    Book as BookIcon,
    ArrowLeft,
    ArrowRight,
    Sparkles,
    Utensils,
    Package,
    CheckCircle2,
    ShieldCheck,
    BookOpen,
    Play,
    Pause,
    Video,
    ZoomIn,
    ZoomOut,
    QrCode,
    Edit,
    ArrowDown,
    Layers,
    Maximize2,
    Minimize2,
    Scaling,
    Save,
    Layout,
    Frame,
    Crop,
    Move
} from 'lucide-react';
import { useAppState, type Album, type AlbumPhoto } from '@/context/app-state-provider';
import { useToast } from '@/hooks/use-toast';
import { useFirebase, useUser, useCollection, useMemoFirebase, deleteDocumentNonBlocking } from '@/firebase';
import { collection, addDoc, query, orderBy, where, deleteDoc, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import Image from 'next/image';
import { cn } from '@/lib/utils';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import jsPDF from 'jspdf';
import { useSearchParams } from 'next/navigation';
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError, type SecurityRuleContext } from '@/firebase/errors';
import { Slider } from '@/components/ui/slider';

const studioCategories = [
    { id: 'album', label: 'Album Builder', icon: ImageIcon, color: 'text-pink-500', desc: 'Photos & Art' },
    { id: 'menu', label: 'Menu Builder', icon: Utensils, color: 'text-orange-500', desc: 'Food & Pricing' },
    { id: 'catalog', label: 'Catalog Builder', icon: Package, color: 'text-blue-500', desc: 'Product Hub' },
];

const pageLayouts = [
    { id: 'full', label: 'Full Canvas', icon: Maximize2 },
    { id: 'modern', label: 'Modern Padded', icon: Layers },
    { id: 'classic', label: 'Classic Border', icon: Frame },
    { id: 'cinematic', label: 'Cinematic', icon: Play },
];

const borderColors = [
    { id: 'black', value: '#000000', label: 'Solid Black' },
    { id: 'white', value: '#ffffff', label: 'Pure White' },
    { id: 'pink', value: '#e91e63', label: 'Supreme Pink' },
    { id: 'blue', value: '#3b82f6', label: 'Neural Blue' },
    { id: 'orange', value: '#FF8C00', label: 'Brand Orange' },
    { id: 'emerald', value: '#10b981', label: 'Green Signal' },
];

const assemblyProtocols = [
    { step: 1, label: 'Assets', icon: Zap, color: 'text-purple-400' },
    { step: 2, label: 'Indexing', icon: ImageIcon, color: 'text-emerald-400' },
    { step: 3, label: 'Styling', icon: Palette, color: 'text-blue-400' },
];

const pageSizeAspects: Record<string, string> = {
    'A4': 'aspect-[1/1.414]',
    'A5': 'aspect-[1/1.414]',
    'Square': 'aspect-square',
    'Landscape': 'aspect-video'
};

type OnboardingStep = 1 | 2 | 3;

export default function DigitalAlbumPage() {
    const { firestore, areServicesAvailable } = useFirebase();
    const { user } = useUser();
    const { businessDetails, currentUser, activeOperator } = useAppState();
    const { toast } = useToast();
    const searchParams = useSearchParams();
    const urlAlbumId = searchParams.get('albumId');

    // System States
    const [isCreating, setIsCreating] = useState(false);
    const [creationStep, setCreationStep] = useState<OnboardingStep>(1);
    const [activeAlbum, setActiveAlbum] = useState<Album | null>(null);
    const [editingAlbumId, setEditingAlbumId] = useState<string | null>(null);
    
    // Form States
    const [category, setCategory] = useState<string>('album');
    const [newAlbumTitle, setNewAlbumTitle] = useState('');
    const [tempPhotos, setTempPhotos] = useState<any[]>([]);
    
    // Design States
    const [pageSize, setPageSize] = useState<'A4' | 'A5' | 'Square' | 'Landscape'>('A4');
    const [fontStyle, setFontStyle] = useState<'Sans' | 'Serif' | 'Mono'>('Sans');
    const [primaryColor, setPrimaryColor] = useState('#FF8C00');

    // View Mode State
    const [viewMode, setViewMode] = useState<'flip' | 'vertical'>('flip');
    const [globalFit, setGlobalFit] = useState<'cover' | 'contain'>('cover');

    // UI States
    const [isExporting, setIsExporting] = useState(false);
    const [isPublishing, setIsPublishing] = useState(false);
    const [currentFlipPage, setCurrentFlipPage] = useState(0);
    const [isAutoPlaying, setIsAutoPlaying] = useState(false);
    const [activeZoom, setActiveZoom] = useState(1);
    const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });
    
    const imageInputRef = useRef<HTMLInputElement>(null);
    const videoInputRef = useRef<HTMLInputElement>(null);
    const swipeStartX = useRef(0);
    const lastTouchDistance = useRef(0);
    const lastTouchPos = useRef({ x: 0, y: 0 });

    // --- FIRESTORE DATA ---
    const albumsQuery = useMemoFirebase(() => {
        if (!firestore || !user) return null;
        return query(collection(firestore, 'albums'), where('ownerId', '==', user.uid));
    }, [firestore, user?.uid]);

    const { data: albumsData, isLoading: isAlbumsLoading } = useCollection<Album>(albumsQuery);
    const albums = useMemo(() => {
        const list = albumsData ? [...albumsData] : [];
        return list.sort((a: any, b: any) => {
            const ta = a?.createdAt?.seconds ?? 0;
            const tb = b?.createdAt?.seconds ?? 0;
            return tb - ta;
        });
    }, [albumsData]);

    // --- AUTO-OPEN DEEP LINK ---
    useEffect(() => {
        if (urlAlbumId && albums.length > 0 && !activeAlbum) {
            const album = albums.find(a => a.id === urlAlbumId);
            if (album) {
                setActiveAlbum(album);
                setCurrentFlipPage(0);
            }
        }
    }, [urlAlbumId, albums, activeAlbum]);

    // --- AUTO-PLAY LOGIC ---
    useEffect(() => {
        let interval: NodeJS.Timeout;
        if (isAutoPlaying && activeAlbum && viewMode === 'flip') {
            interval = setInterval(() => {
                if (currentFlipPage < activeAlbum.photos.length - 1) {
                    setCurrentFlipPage(prev => prev + 1);
                } else {
                    setIsAutoPlaying(false);
                    setCurrentFlipPage(0);
                }
            }, 3500);
        }
        return () => clearInterval(interval);
    }, [isAutoPlaying, currentFlipPage, activeAlbum, viewMode]);

    // --- TOUCH GESTURE PROTOCOL (V1012.0) ---
    const handleTouchStart = (e: React.TouchEvent) => {
        if (e.touches.length === 2) {
            // Initialize Pinch
            const dx = e.touches[0].clientX - e.touches[1].clientX;
            const dy = e.touches[0].clientY - e.touches[1].clientY;
            lastTouchDistance.current = Math.sqrt(dx * dx + dy * dy);
        } else if (e.touches.length === 1) {
            // Initialize Pan or Swipe
            swipeStartX.current = e.touches[0].clientX;
            lastTouchPos.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
        }
    };

    const handleTouchMove = (e: React.TouchEvent) => {
        if (e.touches.length === 2) {
            // Pinch to Zoom Logic
            const dx = e.touches[0].clientX - e.touches[1].clientX;
            const dy = e.touches[0].clientY - e.touches[1].clientY;
            const distance = Math.sqrt(dx * dx + dy * dy);
            
            if (lastTouchDistance.current > 0) {
                const delta = (distance - lastTouchDistance.current) * 0.01;
                setActiveZoom(prev => Math.max(1, Math.min(4, prev + delta)));
            }
            lastTouchDistance.current = distance;
            e.preventDefault(); 
        } else if (e.touches.length === 1 && activeZoom > 1) {
            // Pan Zoomed Image
            const dx = e.touches[0].clientX - lastTouchPos.current.x;
            const dy = e.touches[0].clientY - lastTouchPos.current.y;
            
            setPanOffset(prev => ({
                x: prev.x + dx,
                y: prev.y + dy
            }));
            
            lastTouchPos.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
            e.preventDefault();
        }
    };

    const handleTouchEnd = (e: React.TouchEvent) => {
        if (viewMode !== 'flip' || activeZoom > 1) {
            lastTouchDistance.current = 0;
            return;
        }
        
        // Handle Swipe for page flip (only if not zoomed)
        const endX = e.changedTouches[0].clientX;
        const diff = swipeStartX.current - endX;
        
        if (Math.abs(diff) > 70) {
            if (diff > 0) handleFlipNext();
            else handleFlipPrev();
        }
        
        lastTouchDistance.current = 0;
    };

    // --- IMAGE COMPRESSION LOGIC ---
    const compressImage = (base64Str: string): Promise<string> => {
        return new Promise((resolve) => {
            const img = new window.Image();
            img.src = base64Str;
            img.onload = () => {
                const canvas = document.createElement('canvas');
                let width = img.width;
                let height = img.height;
                const MAX_SIZE = 800; 
                if (width > height) { if (width > MAX_SIZE) { height *= MAX_SIZE / width; width = MAX_SIZE; } }
                else { if (height > MAX_SIZE) { width *= MAX_SIZE / height; height = MAX_SIZE; } }
                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');
                ctx?.drawImage(img, 0, 0, width, height);
                resolve(canvas.toDataURL('image/jpeg', 0.7)); 
            };
        });
    };

    const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>, isVideo: boolean = false) => {
        const files = Array.from(e.target.files || []);
        if (files.length === 0) return;

        toast({ title: "Neural Processing...", description: "Optimizing assets for cloud sync." });
        
        const newPhotosPromises = files.map(file => {
            return new Promise<any>((resolve) => {
                const reader = new FileReader();
                reader.onloadend = async () => {
                    const dataUrl = reader.result as string;
                    const finalUrl = isVideo ? dataUrl : await compressImage(dataUrl);
                    resolve({
                        id: Math.random().toString(36).substr(2, 9),
                        url: finalUrl,
                        type: isVideo ? 'video' : 'image',
                        caption: '',
                        details: '',
                        price: '',
                        rating: 5,
                        date: new Date().toISOString().split('T')[0],
                        zoom: 1,
                        offsetX: 0,
                        offsetY: 0,
                        borderColor: '#000000',
                        objectFit: 'cover',
                        layoutStyle: 'full' 
                    });
                };
                reader.readAsDataURL(file);
            });
        });

        const newPhotos = await Promise.all(newPhotosPromises);
        setTempPhotos(prev => [...prev, ...newPhotos]);
        setCreationStep(2); 
        toast({ title: `${newPhotos.length} Asset(s) Optimized ✓` });
    };

    const handleCreateAlbum = () => {
        if (!user || !firestore) {
            toast({ variant: 'destructive', title: 'Registration Required', description: 'Please login to publish.' });
            return;
        }
        if (tempPhotos.length === 0 && creationStep === 1) {
            toast({ variant: 'destructive', title: 'Empty Workspace', description: 'Upload assets before proceeding.' });
            return;
        }

        if (creationStep < 3) {
            setCreationStep(prev => (prev + 1) as OnboardingStep);
            return;
        }

        setIsPublishing(true);
        const albumData = {
            title: (newAlbumTitle || 'Untitled Project').toUpperCase(),
            type: (category === 'album' ? 'Tattoo' : category === 'menu' ? 'Hotel Menu' : category === 'catalog' ? 'Product' : 'Other'),
            pageSize,
            fontStyle,
            primaryColor,
            photos: tempPhotos,
            ownerId: user.uid,
            userId: user.uid,
            isPublic: true,
            ownerName: businessDetails.name || user.displayName || 'Supreme Master'
        };

        if (editingAlbumId) {
            const albumRef = doc(firestore, 'albums', editingAlbumId);
            updateDoc(albumRef, { ...albumData, updatedAt: serverTimestamp() })
                .then(() => {
                    setIsCreating(false);
                    resetForm();
                    toast({ title: 'PROJECT UPDATED ✓' });
                })
                .finally(() => setIsPublishing(false));
        } else {
            const colRef = collection(firestore, 'albums');
            addDoc(colRef, { ...albumData, createdAt: serverTimestamp() })
                .then(() => {
                    setIsCreating(false);
                    resetForm();
                    toast({ title: 'MISSION ACCOMPLISHED! 🔱' });
                })
                .finally(() => {
                    setIsPublishing(false);
                });
        }
    };

    const handleEditAlbum = (album: Album) => {
        setEditingAlbumId(album.id);
        setNewAlbumTitle(album.title);
        setTempPhotos(album.photos);
        setPageSize(album.pageSize);
        setFontStyle(album.fontStyle);
        setPrimaryColor(album.primaryColor);
        
        const type = album.type;
        if (type === 'Hotel Menu') setCategory('menu');
        else if (type === 'Product') setCategory('catalog');
        else setCategory('album');

        setIsCreating(true);
        setCreationStep(2);
    };

    const handleDeleteAlbum = async (albumId: string) => {
        if (!firestore || !user) return;
        if (!window.confirm("Purge this project from global archives?")) return;
        
        const albumRef = doc(firestore, 'albums', albumId);
        deleteDocumentNonBlocking(albumRef);
        toast({ title: 'Project Purged', variant: 'destructive' });
    };

    const resetForm = () => {
        setNewAlbumTitle('');
        setTempPhotos([]);
        setCreationStep(1);
        setEditingAlbumId(null);
        setIsCreating(false);
    };

    const handleFlipNext = () => {
        if (activeAlbum && currentFlipPage < activeAlbum.photos.length - 1) {
            setCurrentFlipPage(prev => prev + 1);
            setActiveZoom(1); 
            setPanOffset({ x: 0, y: 0 });
        }
    };

    const handleFlipPrev = () => {
        if (currentFlipPage > 0) {
            setCurrentFlipPage(prev => prev - 1);
            setActiveZoom(1); 
            setPanOffset({ x: 0, y: 0 });
        }
    };

    const generateProfessionalPdf = async (album: Album) => {
        setIsExporting(true);
        toast({ title: "Generating PDF...", description: "Please wait while we render your project." });
        try {
            const doc = new jsPDF();
            const pw = doc.internal.pageSize.getWidth();
            const ph = doc.internal.pageSize.getHeight();
            
            // Cover Page
            doc.setFillColor(22, 27, 34);
            doc.rect(0, 0, pw, ph, 'F');
            doc.setTextColor(255, 140, 0);
            doc.setFontSize(35);
            doc.text(album.title, pw/2, ph/2 - 20, { align: 'center' });
            doc.setFontSize(14);
            doc.setTextColor(150, 150, 150);
            doc.text(`Digital Catalog (${album.pageSize}) by ${album.ownerName}`, pw/2, ph/2 + 20, { align: 'center' });

            for (let i = 0; i < album.photos.length; i++) {
                const photo = album.photos[i];
                doc.addPage();
                try {
                    const format = photo.url.startsWith('data:image/png') ? 'PNG' : 'JPEG';
                    doc.addImage(photo.url, format, 15, 20, pw - 30, 180, undefined, 'MEDIUM');
                } catch (e) {
                    console.error("PDF addImage error:", e);
                    doc.text("Media Node", pw/2, ph/2, { align: 'center' });
                }
                doc.setFillColor(245, 245, 245);
                doc.rect(15, ph - 45, pw - 30, 30, 'F');
                doc.setDrawColor(0, 0, 0);
                doc.rect(15, ph - 45, pw - 30, 30, 'S');
                doc.setTextColor(0, 0, 0);
                doc.setFontSize(16);
                doc.text(photo.caption.toUpperCase() || 'DESIGN', 20, ph - 35);
                doc.setFontSize(10);
                doc.setTextColor(80, 80, 80);
                const splitDesc = doc.splitTextToSize(photo.details || 'Professional Index.', pw - 40);
                doc.text(splitDesc, 20, ph - 25);
                if (photo.price) {
                    doc.setTextColor(233, 30, 99);
                    doc.setFontSize(18);
                    doc.text(`₹${photo.price}`, pw - 20, ph - 30, { align: 'right' });
                }
                doc.setFontSize(8);
                doc.setTextColor(150, 150, 150);
                doc.text(`Page ${i + 1} / ${album.photos.length}`, pw - 20, 10, { align: 'right' });
            }
            
            const pdfBlob = doc.output('blob');
            const blobUrl = URL.createObjectURL(pdfBlob);
            
            const tempLink = document.createElement('a');
            tempLink.href = blobUrl;
            tempLink.target = '_blank';
            tempLink.rel = 'noopener noreferrer';
            document.body.appendChild(tempLink);
            tempLink.click();
            document.body.removeChild(tempLink);

            toast({ title: "PDF Synced ✓", description: "Direct view triggered." });
            setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
        } catch (err) {
            console.error("Digital album PDF export error:", err);
            toast({ variant: 'destructive', title: "Export Error", description: "Could not synchronize PDF data." });
        } finally {
            setIsExporting(false);
        }
    };

    const startCreationWithCategory = (catId: string) => {
        setCategory(catId);
        setIsCreating(true);
        setCreationStep(1);
    };

    const togglePhotoFit = (id: string) => {
        setTempPhotos(prev => prev.map(p => {
            if (p.id === id) {
                return { ...p, objectFit: p.objectFit === 'contain' ? 'cover' : 'contain' };
            }
            return p;
        }));
    };

    const updatePhotoParam = (id: string, field: string, value: any) => {
        setTempPhotos(prev => prev.map(p => p.id === id ? { ...p, [field]: value } : p));
    };

    const handleShareAlbum = (albumId: string) => {
        const shareUrl = `${window.location.origin}${window.location.pathname}?albumId=${albumId}`;
        const shareText = `🔱 *SUPREME DIGITAL ALBUM* 🔱\n\nCheck out our latest portfolio/menu node: *${activeAlbum?.title || 'Creative Project'}*\n\n👇 View live in browser:\n${shareUrl}`;
        
        if (navigator.share) {
            navigator.share({
                title: activeAlbum?.title || 'Digital Album',
                text: shareText,
                url: shareUrl
            }).catch((error) => {
                console.error("Navigator share album error:", error);
                navigator.clipboard.writeText(shareText);
                toast({ title: "Link Copied ✓", description: "Share manually via WhatsApp." });
            });
        } else {
            navigator.clipboard.writeText(shareText);
            toast({ title: "Link Copied ✓", description: "Share manually via WhatsApp." });
        }
    };

    if (isCreating) {
        return (
            <div className="h-full bg-background text-foreground flex flex-col lg:flex-row animate-in slide-in-from-right duration-500 overflow-hidden relative transition-colors duration-500">
                <aside className="hidden lg:flex w-full lg:w-80 bg-card border-r-[10px] border-black p-6 flex flex-col justify-between shadow-2xl z-50 overflow-y-auto">
                    <div className="space-y-8">
                        <div className="text-center space-y-4">
                            <div className="p-4 bg-gradient-to-br from-[#FF8C00] to-red-600 rounded-3xl w-fit mx-auto shadow-2xl">
                                <BookIcon className="w-10 h-10 text-white" />
                            </div>
                            <h2 className="text-2xl font-black italic uppercase text-[#FF8C00] tracking-tighter">Creation Hub</h2>
                        </div>
                        <div className="space-y-3">
                            <Label className="text-[10px] font-black uppercase text-muted-foreground">Protocol Select</Label>
                            <div className="grid grid-cols-2 gap-3">
                                {studioCategories.map((cat) => (
                                    <div key={cat.id} onClick={() => setCategory(cat.id)} className={cn("p-4 rounded-2xl border-b-4 border-black flex flex-col items-center justify-center gap-2 cursor-pointer transition-all", category === cat.id ? "bg-[#FF8C00] text-black" : "bg-muted/50 hover:bg-muted")}>
                                        <cat.icon className="w-5 h-5" />
                                        <span className="text-[8px] font-black uppercase">{cat.id}</span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                    <div className="flex flex-col gap-3 text-left">
                        <Button onClick={handleCreateAlbum} disabled={isPublishing || (creationStep === 1 && tempPhotos.length === 0)} className="h-16 bg-green-600 hover:bg-green-700 text-white font-black uppercase rounded-2xl shadow-xl border-b-8 border-green-950 active:border-b-0 active:translate-y-1">
                            {isPublishing ? <Loader2 className="animate-spin mr-2" /> : creationStep === 3 ? 'FINALIZE & SAVE' : 'NEXT STEP'}
                        </Button>
                        <Button onClick={resetForm} variant="outline" className="h-12 border-2 border-black bg-muted/50 text-muted-foreground font-black uppercase text-[10px]">CANCEL</Button>
                    </div>
                </aside>

                <div className="flex-1 flex flex-col relative overflow-hidden">
                    <header className="h-16 sm:h-20 bg-card border-b-[6px] sm:border-b-[10px] border-black p-4 flex items-center justify-center gap-4 sm:gap-6 shadow-2xl z-40">
                         <Button variant="ghost" size="icon" onClick={resetForm} className="absolute left-4 h-10 w-10 sm:h-12 sm:w-12 rounded-xl bg-white/5 border-2 border-black/10">
                            <ArrowLeft className="w-5 h-5 sm:w-6 h-6" />
                         </Button>
                         {assemblyProtocols.map((s) => (
                            <div key={s.step} onClick={() => setCreationStep(s.step as any)} className={cn("px-3 sm:px-6 py-1.5 sm:py-2 rounded-xl border-b-[3px] sm:border-b-[4px] border-black flex items-center gap-2 cursor-pointer transition-all", creationStep === s.step ? "bg-blue-600 text-white scale-105" : "bg-muted opacity-50")}>
                                <s.icon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                                <span className="text-[7px] sm:text-[9px] font-black uppercase tracking-widest">{s.label}</span>
                            </div>
                        ))}
                    </header>

                    <ScrollArea className="flex-1 bg-background">
                        <div className="p-4 sm:p-10 max-w-5xl mx-auto space-y-8 pb-48">
                            {creationStep === 1 && (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                                    <Card className="bg-card p-10 sm:p-20 rounded-[2rem] sm:rounded-[3rem] border-4 border-dashed border-blue-500/20 hover:border-blue-500 transition-all cursor-pointer flex flex-col items-center gap-6 text-center shadow-xl" onClick={() => imageInputRef.current?.click()}>
                                        <div className="p-5 bg-blue-500/10 rounded-full"><ImageIcon className="w-12 h-12 text-blue-500" /></div>
                                        <span className="text-sm sm:text-xl font-black uppercase italic text-blue-500">UPLOAD PHOTOS</span>
                                    </Card>
                                    <Card className="bg-card p-10 sm:p-20 rounded-[2rem] sm:rounded-[3rem] border-4 border-dashed border-red-500/20 hover:border-red-500 transition-all cursor-pointer flex flex-col items-center gap-6 text-center shadow-xl" onClick={() => videoInputRef.current?.click()}>
                                        <div className="p-5 bg-red-500/10 rounded-full"><Video className="w-12 h-12 text-red-500" /></div>
                                        <span className="text-sm sm:text-xl font-black uppercase italic text-red-500">UPLOAD VIDEOS</span>
                                    </Card>
                                    <input ref={imageInputRef} type="file" multiple accept="image/*" className="hidden" onChange={(e) => handleFileSelect(e, false)} />
                                    <input ref={videoInputRef} type="file" multiple accept="video/*" className="hidden" onChange={(e) => handleFileSelect(e, true)} />
                                </div>
                            )}
                            {creationStep === 2 && (
                                <div className="space-y-6">
                                    <div className="flex justify-between items-center bg-card p-4 rounded-2xl border border-border">
                                        <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">ASSETS INDEXED: {tempPhotos.length}</p>
                                        <Button size="sm" variant="ghost" onClick={() => imageInputRef.current?.click()} className="text-[9px] font-black uppercase text-blue-500 hover:text-blue-600"><Plus className="w-4 h-4 mr-1" /> ADD MORE</Button>
                                    </div>
                                    {tempPhotos.map((photo, idx) => (
                                        <Card key={photo.id} className="bg-card border-b-[10px] border-black rounded-[2.5rem] p-5 sm:p-8 overflow-hidden relative group shadow-2xl text-left">
                                            <div className="absolute top-0 left-0 w-12 h-12 bg-blue-600 flex items-center justify-center font-black text-xl italic text-white rounded-br-[1.5rem] z-10 shadow-lg">{idx + 1}</div>
                                            <div className="flex flex-col md:flex-row gap-6 sm:gap-10">
                                                <div className="space-y-4 shrink-0">
                                                    <div 
                                                        className="relative w-full md:w-48 lg:w-56 aspect-square rounded-2xl overflow-hidden border-4 border-black bg-black group/img shadow-xl cursor-move touch-none"
                                                        onMouseDown={(e) => {
                                                            const startX = e.clientX;
                                                            const startY = e.clientY;
                                                            const initialX = photo.offsetX || 0;
                                                            const initialY = photo.offsetY || 0;
                                                            
                                                            const onMouseMove = (moveEvent: MouseEvent) => {
                                                                const dx = moveEvent.clientX - startX;
                                                                const dy = moveEvent.clientY - startY;
                                                                updatePhotoParam(photo.id, 'offsetX', initialX + dx);
                                                                updatePhotoParam(photo.id, 'offsetY', initialY + dy);
                                                            };
                                                            
                                                            const onMouseUp = () => {
                                                                window.removeEventListener('mousemove', onMouseMove);
                                                                window.removeEventListener('mouseup', onMouseUp);
                                                            };
                                                            
                                                            window.addEventListener('mousemove', onMouseMove);
                                                            window.addEventListener('mouseup', onMouseUp);
                                                        }}
                                                        onTouchStart={(e) => {
                                                            if (e.touches.length === 2) {
                                                                const dx = e.touches[0].clientX - e.touches[1].clientX;
                                                                const dy = e.touches[0].clientY - e.touches[1].clientY;
                                                                (e as any).initialDistance = Math.sqrt(dx * dx + dy * dy);
                                                                (e as any).initialZoom = photo.zoom || 1;
                                                            } else {
                                                                const startX = e.touches[0].clientX;
                                                                const startY = e.touches[0].clientY;
                                                                const initialX = photo.offsetX || 0;
                                                                const initialY = photo.offsetY || 0;
                                                                
                                                                const onTouchMove = (moveEvent: TouchEvent) => {
                                                                    if (moveEvent.touches.length === 2) {
                                                                        const dx = moveEvent.touches[0].clientX - moveEvent.touches[1].clientX;
                                                                        const dy = moveEvent.touches[0].clientY - moveEvent.touches[1].clientY;
                                                                        const distance = Math.sqrt(dx * dx + dy * dy);
                                                                        const initialDist = (e as any).initialDistance;
                                                                        if (initialDist) {
                                                                            const newZoom = (e as any).initialZoom * (distance / initialDist);
                                                                            updatePhotoParam(photo.id, 'zoom', Math.max(0.5, Math.min(5, newZoom)));
                                                                        }
                                                                    } else {
                                                                        const dx = moveEvent.touches[0].clientX - startX;
                                                                        const dy = moveEvent.touches[0].clientY - startY;
                                                                        updatePhotoParam(photo.id, 'offsetX', initialX + dx);
                                                                        updatePhotoParam(photo.id, 'offsetY', initialY + dy);
                                                                    }
                                                                };
                                                                
                                                                const onTouchEnd = () => {
                                                                    window.removeEventListener('touchmove', onTouchMove);
                                                                    window.removeEventListener('touchend', onTouchEnd);
                                                                };
                                                                
                                                                window.addEventListener('touchmove', onTouchMove);
                                                                window.addEventListener('touchend', onTouchEnd);
                                                            }
                                                        }}
                                                    >
                                                        {photo.type === 'video' ? <video src={photo.url} className="w-full h-full object-cover" muted autoPlay loop /> : (
                                                            <div className="relative w-full h-full overflow-hidden flex items-center justify-center">
                                                                <Image 
                                                                    src={photo.url} 
                                                                    alt="p" 
                                                                    fill 
                                                                    className={cn("transition-all duration-300 pointer-events-none select-none", photo.objectFit === 'cover' ? 'object-cover' : 'object-contain p-2')} 
                                                                    style={{ 
                                                                        transform: `translate(${photo.offsetX || 0}px, ${photo.offsetY || 0}px) scale(${photo.zoom || 1})`,
                                                                    }}
                                                                    unoptimized 
                                                                />
                                                            </div>
                                                        )}
                                                        <div className="absolute inset-0 border-[10px] pointer-events-none transition-colors" style={{ borderColor: photo.borderColor || '#000000' }}></div>
                                                        <div className="absolute inset-0 bg-black/20 opacity-40 flex items-center justify-center pointer-events-none group-hover/img:opacity-0 transition-opacity">
                                                            <Move className="w-8 h-8 text-white animate-pulse" />
                                                        </div>
                                                        <div className="absolute bottom-2 right-2 flex flex-col gap-2 opacity-100 sm:opacity-0 sm:group-hover/img:opacity-100 transition-opacity">
                                                            <Button 
                                                                onClick={(e) => { e.stopPropagation(); togglePhotoFit(photo.id); }}
                                                                size="icon" 
                                                                className="bg-black/60 text-white rounded-lg h-9 w-9 border border-white/20"
                                                            >
                                                                <Scaling className="w-4 h-4" />
                                                            </Button>
                                                        </div>
                                                    </div>
                                                    
                                                    <div className="space-y-2">
                                                        <Label className="text-[8px] font-black uppercase text-gray-500 tracking-widest text-center block">Border DNA</Label>
                                                        <div className="flex gap-2 flex-wrap justify-center bg-muted p-2 rounded-xl">
                                                            {borderColors.map(c => (
                                                                <div 
                                                                    key={c.id} 
                                                                    onClick={() => updatePhotoParam(photo.id, 'borderColor', c.value)}
                                                                    className={cn("w-5 h-5 rounded-full border-2 cursor-pointer transition-all hover:scale-110", photo.borderColor === c.value ? "border-white ring-2 ring-black" : "border-black/10")}
                                                                    style={{ backgroundColor: c.value }}
                                                                />
                                                            ))}
                                                        </div>
                                                    </div>
                                                </div>

                                                <div className="flex-1 space-y-4">
                                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                                        <div className="space-y-1.5">
                                                            <Label className="text-[9px] font-black uppercase text-muted-foreground tracking-widest ml-1">Asset Identity*</Label>
                                                            <Input value={photo.caption} onChange={e => updatePhotoParam(photo.id, 'caption', e.target.value)} className="h-11 bg-muted border-none rounded-xl font-black italic uppercase text-xs" placeholder="ENTER NAME" />
                                                        </div>
                                                        <div className="space-y-1.5">
                                                            <Label className="text-[9px] font-black uppercase text-muted-foreground tracking-widest ml-1">Magnitude (₹)</Label>
                                                            <Input type="number" value={photo.price} onChange={e => updatePhotoParam(photo.id, 'price', e.target.value)} className="h-11 bg-muted border-none rounded-xl font-black text-[#00c853] text-sm" placeholder="PRICE" />
                                                        </div>
                                                    </div>
                                                    
                                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                                        <div className="space-y-2">
                                                            <Label className="text-[9px] font-black uppercase text-blue-500 tracking-widest ml-1">Layout Style</Label>
                                                            <div className="flex gap-2 bg-muted p-1 rounded-xl border border-black/5">
                                                                {pageLayouts.map(layout => (
                                                                    <Button 
                                                                        key={layout.id} 
                                                                        variant="ghost" 
                                                                        size="icon" 
                                                                        onClick={() => updatePhotoParam(photo.id, 'layoutStyle', layout.id)}
                                                                        className={cn("h-8 w-8 rounded-lg", photo.layoutStyle === layout.id ? "bg-blue-600 text-white" : "text-gray-400")}
                                                                        title={layout.label}
                                                                    >
                                                                        <layout.icon className="w-4 h-4" />
                                                                    </Button>
                                                                ))}
                                                            </div>
                                                        </div>
                                                        <div className="space-y-2">
                                                            <div className="flex justify-between items-center">
                                                                <Label className="text-[9px] font-black uppercase text-orange-500 tracking-widest ml-1">Adjust Scale (Zoom)</Label>
                                                                <span className="text-[8px] font-black">{Math.round((photo.zoom || 1) * 100)}%</span>
                                                            </div>
                                                            <Slider 
                                                                value={[photo.zoom || 1]} 
                                                                min={0.5} 
                                                                max={3} 
                                                                step={0.1} 
                                                                onValueChange={(v) => updatePhotoParam(photo.id, 'zoom', v[0])} 
                                                                className="py-2"
                                                            />
                                                        </div>
                                                    </div>

                                                    <div className="space-y-1.5">
                                                        <Label className="text-[9px] font-black uppercase text-muted-foreground tracking-widest ml-1">Asset Narrative</Label>
                                                        <Textarea value={photo.details} onChange={e => updatePhotoParam(photo.id, 'details', e.target.value)} className="bg-muted border-none rounded-xl font-bold text-[10px] h-20" placeholder="Brief description of design node..." />
                                                    </div>
                                                    <div className="flex justify-between items-center pt-2">
                                                        <div className="flex items-center gap-2">
                                                            <Button size="sm" variant="outline" className="h-8 text-[7px] font-black uppercase px-3" onClick={() => { updatePhotoParam(photo.id, 'offsetX', 0); updatePhotoParam(photo.id, 'offsetY', 0); }}>RESET POS</Button>
                                                        </div>
                                                        <Button size="sm" variant="ghost" className="text-red-500 hover:bg-red-500/10 font-black uppercase text-[9px] h-8 rounded-lg" onClick={() => setTempPhotos(prev => prev.filter(p => p.id !== photo.id))}>
                                                            <Trash2 className="w-3.5 h-3.5 mr-1.5" /> REMOVE NODE
                                                        </Button>
                                                    </div>
                                                </div>
                                            </div>
                                        </Card>
                                    ))}
                                    <Button onClick={() => setCreationStep(3)} className="w-full h-16 sm:h-20 bg-blue-600 text-white font-black uppercase text-base sm:text-xl rounded-2xl sm:rounded-[2rem] shadow-xl border-b-8 border-blue-900 active:border-b-0 transition-all transform hover:scale-[1.01]">CONTINUE TO FINALIZE</Button>
                                </div>
                            )}
                            {creationStep === 3 && (
                                <div className="space-y-10 animate-in slide-in-from-bottom-5 duration-500">
                                    <Card className="bg-card border-b-[15px] sm:border-b-[20px] border-black rounded-[3rem] p-6 sm:p-12 space-y-10 shadow-2xl overflow-hidden relative group text-left">
                                        <div className="absolute top-0 right-0 p-10 opacity-5 group-hover:rotate-12 transition-transform duration-700"><Palette className="w-40 h-40" /></div>
                                        
                                        <div className="space-y-4 relative z-10">
                                            <Label className="text-[10px] font-black uppercase text-[#FF8C00] tracking-[0.4em] ml-2">PROJECT MASTER IDENTITY*</Label>
                                            <Input 
                                                value={newAlbumTitle} 
                                                onChange={e => setNewAlbumTitle(e.target.value)} 
                                                placeholder="ENTER PROJECT TITLE" 
                                                className="h-16 sm:h-24 bg-background border-none rounded-[1.5rem] sm:rounded-[2.5rem] font-black italic uppercase text-xl sm:text-4xl text-foreground px-8 sm:px-12 focus-visible:ring-2 focus-visible:ring-[#FF8C00] shadow-inner" 
                                            />
                                        </div>

                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-10 relative z-10">
                                            <div className="space-y-6">
                                                <Label className="text-[10px] font-black uppercase text-muted-foreground tracking-widest ml-2">Size Protocol</Label>
                                                <div className="grid grid-cols-2 gap-3">
                                                    {['A4', 'A5', 'Square', 'Landscape'].map(s => (
                                                        <Button 
                                                            key={s} 
                                                            variant={pageSize === s ? 'default' : 'outline'} 
                                                            onClick={() => setPageSize(s as any)} 
                                                            className={cn(
                                                                "h-12 sm:h-14 text-[9px] font-black uppercase tracking-widest border-2 transition-all",
                                                                pageSize === s ? "bg-[#FF8C00] text-black border-black shadow-lg scale-105" : "border-border bg-background text-muted-foreground hover:bg-muted"
                                                            )}
                                                        >
                                                            {s} FORMAT
                                                        </Button>
                                                    ))}
                                                </div>
                                            </div>

                                            <div className="space-y-6">
                                                <Label className="text-[10px] font-black uppercase text-muted-foreground tracking-widest ml-2">Brand DNA Color</Label>
                                                <div className="flex gap-4 flex-wrap bg-muted/50 p-5 rounded-[1.5rem] border border-border">
                                                    {['#FF8C00', '#2563EB', '#10B981', '#E11D48', '#9333EA', '#000000'].map(c => (
                                                        <div 
                                                            key={c} 
                                                            onClick={() => setPrimaryColor(c)} 
                                                            className={cn(
                                                                "w-10 h-10 sm:w-12 sm:h-12 rounded-full cursor-pointer border-4 transition-all hover:scale-110", 
                                                                primaryColor === c ? "border-white shadow-[0_0_20px_rgba(255,255,255,0.4)]" : "border-transparent"
                                                            )} 
                                                            style={{ backgroundColor: c }}
                                                        ></div>
                                                    ))}
                                                </div>
                                            </div>
                                        </div>

                                        <div className="pt-10 border-t border-border flex flex-col gap-5 relative z-10">
                                            <Button 
                                                onClick={handleCreateAlbum} 
                                                disabled={isPublishing} 
                                                className="w-full h-20 sm:h-24 bg-[#00c853] hover:bg-green-600 text-white font-black uppercase text-xl sm:text-2xl rounded-[1.5rem] sm:rounded-[2.5rem] shadow-2xl border-b-[12px] border-green-950 active:border-b-0 active:translate-y-3 transition-all group overflow-hidden relative"
                                            >
                                                {isPublishing ? (
                                                    <>
                                                        <Loader2 className="w-8 h-8 animate-spin mr-4" />
                                                        SYNCHRONIZING EMPIRE...
                                                    </>
                                                ) : (
                                                    <>
                                                        <ShieldCheck className="w-8 h-8 mr-4" />
                                                        FINALIZE & SAVE PROJECT
                                                    </>
                                                )}
                                            </Button>
                                            <Button onClick={resetForm} variant="ghost" className="h-14 font-black uppercase text-[10px] tracking-widest text-muted-foreground hover:text-foreground">ABORT CREATION</Button>
                                        </div>
                                    </Card>
                                </div>
                            )}
                        </div>
                    </ScrollArea>
                </div>
            </div>
        );
    }

    return (
        <div className="h-full bg-background text-foreground overflow-hidden selection:bg-blue-600 transition-colors duration-500">
            <ScrollArea className="flex-1 h-full">
                <div className="p-4 sm:p-10 max-w-7xl mx-auto space-y-12 pb-32">
                    
                    <div className="flex flex-col lg:flex-row items-center justify-between gap-8 border-b border-border pb-8">
                        <div className="flex items-center gap-6">
                            <div className="p-4 sm:p-5 bg-gradient-to-br from-blue-600 to-indigo-600 rounded-[1.5rem] sm:rounded-[2rem] shadow-2xl">
                                <BookIcon className="w-10 h-10 sm:w-12 sm:h-12 text-white" />
                            </div>
                            <div className="text-left">
                                <h1 className="text-3xl sm:text-6xl font-black italic uppercase tracking-tighter text-foreground">ALABOOM Studio</h1>
                                <p className="text-[10px] font-black text-muted-foreground uppercase tracking-[0.6em] mt-3">Professional Digital Catalog V8.6</p>
                            </div>
                        </div>
                        <Button onClick={() => setIsCreating(true)} className="w-full lg:w-auto h-16 sm:h-20 px-8 sm:px-12 bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-black uppercase text-base sm:text-lg rounded-2xl shadow-xl border-b-8 border-blue-950 active:border-b-0">
                            <Plus className="mr-3 w-6 h-6 sm:w-8 sm:h-8" /> ASSEMBLE NEW BOOK
                        </Button>
                    </div>

                    <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
                        {studioCategories.map((cat) => (
                            <Card key={cat.id} onClick={() => startCreationWithCategory(cat.id)} className="bg-card border-border rounded-2xl sm:rounded-3xl border-b-8 border-black p-6 sm:p-8 text-center space-y-4 hover:border-[#FF8C00] transition-all cursor-pointer group">
                                <div className="p-3 sm:p-4 bg-muted/50 rounded-2xl w-fit mx-auto group-hover:scale-110 transition-transform"><cat.icon className={cn("w-8 h-8 sm:w-10 sm:h-10", cat.color)} /></div>
                                <h3 className="text-sm sm:text-lg font-black italic uppercase tracking-tighter">{cat.label}</h3>
                            </Card>
                        ))}
                    </div>

                    <div className="pt-10 space-y-8">
                        <div className="flex items-center gap-3 px-2">
                            <History className="w-6 h-6 text-blue-500" />
                            <h2 className="text-xl sm:text-2xl font-black italic uppercase tracking-tighter">Project Archives</h2>
                        </div>

                        {isAlbumsLoading ? (
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                                {[1,2,3].map(i => <div key={i} className="h-64 bg-muted animate-pulse rounded-3xl"></div>)}
                            </div>
                        ) : albums.length > 0 ? (
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                                {albums.map((album) => (
                                    <Card key={album.id} className="bg-card border-border rounded-[2rem] sm:rounded-[2.5rem] overflow-hidden border-b-[10px] sm:border-b-[15px] border-black group cursor-pointer hover:-translate-y-2 transition-all relative h-full flex flex-col">
                                        <div className="relative aspect-[16/10]" onClick={() => { setActiveAlbum(album); setCurrentFlipPage(0); }}>
                                            <Image src={album.photos[0]?.url || "https://picsum.photos/seed/a/800/600"} alt="p" fill className="object-cover opacity-50" unoptimized />
                                            <div className="absolute inset-0 bg-gradient-to-t from-black via-transparent to-transparent p-6 sm:p-8 flex flex-col justify-end text-left">
                                                <div className="flex items-center gap-2 mb-2">
                                                    <Badge className="bg-blue-600 text-white border-none text-[8px] sm:text-[9px] uppercase font-black">{album.type}</Badge>
                                                    <Badge className="bg-[#FF8C00] text-black border-none text-[8px] sm:text-[9px] uppercase font-black">{album.pageSize}</Badge>
                                                </div>
                                                <h3 className="text-xl sm:text-2xl font-black italic uppercase truncate text-white">{album.title}</h3>
                                                <p className="text-[8px] sm:text-[10px] font-bold text-gray-300 tracking-widest">{album.photos.length} MASTER PAGES</p>
                                            </div>
                                        </div>
                                        <div className="p-4 flex items-center justify-between bg-black/40 mt-auto">
                                            <div className="flex gap-2">
                                                <Button size="icon" variant="ghost" className="h-9 w-9 bg-white/5 hover:bg-blue-600 rounded-xl" title="Download PDF" onClick={(e) => { e.stopPropagation(); generateProfessionalPdf(album); }}>
                                                    <FileDown className="w-5 h-5 text-white" />
                                                </Button>
                                                <Button size="icon" variant="ghost" className="h-9 w-9 bg-white/5 hover:bg-orange-500 rounded-xl" title="Edit Album" onClick={(e) => { e.stopPropagation(); handleEditAlbum(album); }}>
                                                    <Edit className="w-5 h-5 text-white" />
                                                </Button>
                                                <Button size="icon" variant="ghost" className="h-9 w-9 bg-white/5 hover:bg-red-600 rounded-xl" title="Delete Album" onClick={(e) => { e.stopPropagation(); handleDeleteAlbum(album.id); }}>
                                                    <Trash2 className="w-5 h-5 text-white" />
                                                </Button>
                                            </div>
                                            <Button variant="ghost" className="text-[10px] font-black uppercase text-gray-400" onClick={() => { setActiveAlbum(album); setCurrentFlipPage(0); }}>OPEN <ChevronRight className="ml-1 w-4 h-4"/></Button>
                                        </div>
                                    </Card>
                                ))}
                            </div>
                        ) : (
                            <div className="py-20 text-center opacity-30 grayscale italic font-black uppercase tracking-[0.4em]">Library Empty</div>
                        )}
                    </div>
                </div>
            </ScrollArea>

            <Dialog open={!!activeAlbum} onOpenChange={(open) => { if (!open) { setActiveAlbum(null); setIsAutoPlaying(false); setActiveZoom(1); setPanOffset({ x: 0, y: 0 }); } }}>
                <DialogContent 
                    className="bg-[#050505] border-none text-white max-w-[100vw] rounded-none p-0 overflow-hidden h-screen flex flex-col m-0 animate-in zoom-in-95 duration-500 touch-none"
                    onTouchStart={handleTouchStart}
                    onTouchMove={handleTouchMove}
                    onTouchEnd={handleTouchEnd}
                >
                    <DialogHeader className="p-4 sm:p-6 bg-[#161b22] border-b-[8px] border-black flex flex-row items-center justify-between z-[100] gap-4 flex-wrap shrink-0">
                        <div className="flex items-center gap-4">
                             <Button variant="ghost" size="icon" onClick={() => { setActiveAlbum(null); setIsAutoPlaying(false); setActiveZoom(1); setPanOffset({ x: 0, y: 0 }); }} className="h-10 w-10 sm:h-12 sm:w-12 rounded-xl bg-white/10 hover:bg-white/20">
                                <ArrowLeft className="w-5 h-5 sm:w-6 h-6 text-white" />
                             </Button>
                             <div className="p-2 sm:p-3 bg-blue-600 rounded-xl hidden xs:flex"><BookOpen className="w-5 h-5 sm:w-6 sm:h-6 text-white" /></div>
                             <div className="overflow-hidden text-left">
                                <div className="flex items-center gap-2">
                                    <DialogTitle className="text-base sm:text-2xl font-black italic uppercase tracking-tighter truncate w-32 sm:w-80 text-white">{activeAlbum?.title}</DialogTitle>
                                    <Badge className="bg-[#FF8C00] text-black border-none text-[8px] font-black h-5 uppercase px-2">{activeAlbum?.pageSize}</Badge>
                                </div>
                                <DialogDescription className="text-[8px] font-bold text-blue-500 uppercase tracking-widest">Neural {viewMode === 'flip' ? 'Flip' : 'Vertical'} Protocol</DialogDescription>
                             </div>
                        </div>

                        <div className="flex items-center gap-2 sm:gap-4 flex-wrap">
                            <Button 
                                variant="outline" 
                                size="sm" 
                                onClick={() => handleShareAlbum(activeAlbum!.id)}
                                className="h-8 sm:h-10 px-3 sm:px-4 border-white/10 bg-white/5 text-blue-400 font-black text-[7px] sm:text-[9px] uppercase rounded-xl hover:bg-blue-600 hover:text-white"
                            >
                                <Share2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 mr-1" />
                                SHARE
                            </Button>

                            <Button 
                                variant="outline" 
                                size="sm" 
                                onClick={() => generateProfessionalPdf(activeAlbum!)}
                                disabled={isExporting}
                                className="h-8 sm:h-10 px-3 sm:px-4 border-white/10 bg-white/5 text-green-400 font-black text-[7px] sm:text-[9px] uppercase rounded-xl shadow-lg hover:bg-green-600 hover:text-white transition-all"
                            >
                                {isExporting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5 sm:w-4 sm:h-4 mr-1" />}
                                PDF
                            </Button>

                            <div className="flex items-center gap-2 bg-black/40 p-1.5 sm:p-2 rounded-2xl border border-white/10 shadow-inner">
                                <Button 
                                    variant={viewMode === 'flip' ? 'default' : 'ghost'} 
                                    size="sm" 
                                    onClick={() => { setViewMode('flip'); setActiveZoom(1); setPanOffset({ x: 0, y: 0 }); }}
                                    className={cn("h-8 sm:h-10 px-3 sm:px-4 text-[7px] sm:text-[9px] font-black uppercase rounded-xl", viewMode === 'flip' && "bg-blue-600 text-white shadow-lg")}
                                >
                                    <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 mr-1" /> FLIP
                                </Button>
                                <Button 
                                    variant={viewMode === 'vertical' ? 'default' : 'ghost'} 
                                    size="sm" 
                                    onClick={() => { setViewMode('vertical'); setActiveZoom(1); setPanOffset({ x: 0, y: 0 }); }}
                                    className={cn("h-8 sm:h-10 px-3 sm:px-4 text-[7px] sm:text-[9px] font-black uppercase rounded-xl", viewMode === 'vertical' && "bg-[#FF8C00] text-black shadow-lg")}
                                >
                                    <ArrowDown className="w-3.5 h-3.5 sm:w-4 sm:h-4 mr-1" /> SCROLL
                                </Button>
                            </div>

                            <div className="hidden md:flex items-center gap-4 bg-black/40 px-4 py-2 rounded-full border border-white/10">
                                <ZoomOut className="w-4 h-4 text-gray-500" />
                                <Slider value={[activeZoom]} min={1} max={4} step={0.1} onValueChange={(v) => { setActiveZoom(v[0]); if(v[0] === 1) setPanOffset({ x: 0, y: 0 }); }} className="w-24" />
                                <ZoomIn className="w-4 h-4 text-blue-500" />
                            </div>

                            <Button 
                                variant="outline" 
                                size="sm" 
                                onClick={() => setGlobalFit(globalFit === 'contain' ? 'cover' : 'contain')}
                                className="h-8 sm:h-10 px-3 sm:px-4 border-white/10 bg-white/5 text-white font-black text-[7px] sm:text-[9px] uppercase rounded-xl"
                            >
                                {globalFit === 'contain' ? <Maximize2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 mr-1" /> : <Minimize2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 mr-1" />}
                                {globalFit === 'contain' ? 'COVER' : 'FIT'}
                            </Button>
                            
                            {viewMode === 'flip' && (
                                <Button variant="ghost" size="icon" onClick={() => setIsAutoPlaying(!isAutoPlaying)} className={cn("h-10 w-10 sm:h-12 sm:w-12 rounded-xl bg-white/5", isAutoPlaying && "bg-[#FF8C00] text-black")}>
                                    {isAutoPlaying ? <Pause className="w-5 h-5 sm:w-6 sm:h-6" /> : <Play className="w-5 h-5 sm:w-6 sm:h-6" />}
                                </Button>
                            )}
                            <Button variant="ghost" size="icon" onClick={() => { setActiveAlbum(null); setIsAutoPlaying(false); setActiveZoom(1); setPanOffset({ x: 0, y: 0 }); }} className="h-10 w-10 sm:h-12 sm:w-12 rounded-xl bg-white/5 hover:bg-red-600"><X className="w-5 h-5 sm:w-6 h-6 text-white"/></Button>
                        </div>
                    </DialogHeader>

                    <div className="flex-1 bg-black flex items-center justify-center overflow-hidden relative">
                        {viewMode === 'flip' ? (
                            <div className={cn("relative w-full h-full max-w-[95vw] max-h-[85vh] flex items-center justify-center mx-auto", pageSizeAspects[activeAlbum?.pageSize || 'A4'])}>
                                {activeAlbum?.photos.map((photo, index) => {
                                    const isCurrent = index === currentFlipPage;
                                    const isFlipped = index < currentFlipPage;
                                    const effectiveFit = photo.objectFit || globalFit;
                                    const layout = photo.layoutStyle || 'full';

                                    return (
                                        <div key={photo.id} className={cn("absolute w-full h-full transition-all [transition-duration:800ms] origin-left flex items-center justify-center", isFlipped ? "-rotate-y-[180deg] opacity-0 z-0" : "rotate-y-0 opacity-100 z-10", !isCurrent && !isFlipped && "opacity-0 pointer-events-none")} style={{ backfaceVisibility: 'hidden', transformStyle: 'preserve-3d' }}>
                                            <div 
                                                className={cn(
                                                    "relative w-full h-full border-black bg-[#0d0d0f] shadow-2xl overflow-hidden flex flex-col group transition-all",
                                                    layout === 'full' ? "rounded-[1.5rem] sm:rounded-[2.5rem] border-[8px] sm:border-[15px]" : 
                                                    layout === 'modern' ? "rounded-[3rem] sm:rounded-[5rem] p-4 sm:p-10 border-[4px]" :
                                                    layout === 'classic' ? "rounded-none border-[20px] sm:border-[40px] border-white dark:border-[#1c1c1f]" :
                                                    "rounded-[1.5rem] border-[10px] border-black scale-y-90" 
                                                )}
                                                style={{ borderColor: photo.borderColor || 'black' }}
                                            >
                                                <div className="absolute top-4 left-4 z-50 bg-black/40 backdrop-blur-md px-3 py-1 rounded-full border border-white/10 text-[7px] sm:text-[9px] font-black uppercase text-white text-left">PAGE 0{index+1}</div>
                                                
                                                <div className={cn("flex-1 relative flex items-center justify-center overflow-hidden", layout === 'modern' && "rounded-[2rem] sm:rounded-[4rem]")}>
                                                    {photo.type === 'video' ? <video src={photo.url} className="w-full h-full object-contain" autoPlay muted loop /> : (
                                                        <div className="relative w-full h-full overflow-hidden flex items-center justify-center text-left">
                                                            <Image 
                                                                src={photo.url} 
                                                                alt="p" 
                                                                fill 
                                                                className={cn("transition-all duration-500", effectiveFit === 'contain' ? 'object-contain p-4' : 'object-cover')}
                                                                style={{ 
                                                                    transform: `translate(${(photo.offsetX || 0) + panOffset.x}px, ${(photo.offsetY || 0) + panOffset.y}px) scale(${(photo.zoom || 1) * activeZoom})` 
                                                                }} 
                                                                unoptimized 
                                                            />
                                                        </div>
                                                    )}
                                                    
                                                    {photo.price && <div className="absolute top-4 sm:top-6 right-4 sm:right-6 z-50"><Badge className="bg-[#00c853] text-white font-black text-xl sm:text-4xl px-3 sm:px-8 py-1.5 sm:py-4 rounded-xl sm:rounded-2xl shadow-2xl italic tracking-tighter border-none">₹ {photo.price}</Badge></div>}
                                                </div>

                                                <div className={cn("absolute bottom-0 left-0 right-0 p-5 sm:p-8 bg-gradient-to-t from-black via-black/80 to-transparent z-50 transform transition-transform duration-500 text-left", activeZoom > 1 ? "translate-y-full" : "translate-y-[80%] group-hover:translate-y-0")}>
                                                    <h3 className="text-xl sm:text-4xl font-black italic uppercase text-[#FF8C00] tracking-tighter truncate">{photo.caption || 'ASSET NODE'}</h3>
                                                    <p className="text-[8px] sm:text-base font-bold text-gray-400 uppercase tracking-widest mt-1 sm:mt-2 border-l-4 border-[#FF8C00] pl-3 sm:pl-4 line-clamp-2">{photo.details || 'Professional Studio Archive Node.'}</p>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                                
                                <div className="absolute top-1/2 left-[-20px] right-[-20px] -translate-y-1/2 flex justify-between px-0 sm:px-4 z-[120] pointer-events-none">
                                    <Button onClick={handleFlipPrev} disabled={currentFlipPage === 0} className="h-10 w-10 sm:h-16 sm:w-16 bg-[#161b22]/80 border-2 border-black text-white hover:bg-[#FF8C00] pointer-events-auto rounded-xl sm:rounded-2xl disabled:opacity-0"><ArrowLeft className="w-5 h-5 sm:w-8 sm:h-8"/></Button>
                                    <Button onClick={handleFlipNext} disabled={currentFlipPage === (activeAlbum?.photos.length || 0) - 1} className="h-10 w-10 sm:h-16 sm:w-16 bg-[#161b22]/80 border-2 border-black text-white hover:bg-[#FF8C00] pointer-events-auto rounded-xl sm:rounded-2xl disabled:opacity-0"><ArrowRight className="w-5 h-5 sm:w-8 sm:h-8"/></Button>
                                </div>

                                <div className="absolute bottom-[-30px] left-1/2 -translate-x-1/2 bg-[#161b22] px-6 sm:px-8 py-1.5 sm:py-2 rounded-full border-4 border-black z-[130] shadow-xl text-[7px] sm:text-[10px] font-black uppercase italic tracking-widest text-white">PAGE {currentFlipPage+1} / {activeAlbum?.photos.length}</div>
                            </div>
                        ) : (
                            <ScrollArea className="w-full h-full bg-black/40">
                                <div className="max-w-4xl mx-auto py-10 px-4 space-y-10 sm:space-y-16">
                                    {activeAlbum?.photos.map((photo, index) => {
                                        const effectiveFit = photo.objectFit || globalFit;
                                        const layout = photo.layoutStyle || 'full';

                                        return (
                                            <div key={photo.id} className="relative w-full overflow-hidden flex flex-col group animate-in slide-in-from-bottom-10 duration-500">
                                                <div className="absolute top-4 left-4 z-50 bg-black/40 backdrop-blur-md px-3 py-1 rounded-full border border-white/10 text-[7px] sm:text-[9px] font-black uppercase text-white text-left">PAGE 0{index+1}</div>
                                                
                                                <div 
                                                    className={cn(
                                                        "relative flex items-center justify-center overflow-hidden bg-[#0d0d0f] transition-all",
                                                        pageSizeAspects[activeAlbum?.pageSize || 'A4'],
                                                        layout === 'full' ? "rounded-2xl sm:rounded-[2.5rem] border-[6px] sm:border-[15px] border-[#1c1c1f]" : 
                                                        layout === 'modern' ? "rounded-[3rem] sm:rounded-[5rem] p-6 sm:p-12 border-[4px] border-[#1c1c1f]" :
                                                        layout === 'classic' ? "rounded-none border-[30px] sm:border-[60px] border-white dark:border-[#1c1c1f]" :
                                                        "rounded-[1.5rem] border-[10px] border-black scale-y-95" 
                                                    )}
                                                    style={{ borderColor: photo.borderColor || 'black' }}
                                                >
                                                    <div className={cn("relative w-full h-full overflow-hidden", layout === 'modern' && "rounded-[2rem] sm:rounded-[4rem]")}>
                                                        {photo.type === 'video' ? <video src={photo.url} className="w-full h-full object-contain" autoPlay muted loop /> : (
                                                            <div className="relative w-full h-full overflow-hidden flex items-center justify-center text-left">
                                                                <Image 
                                                                    src={photo.url} 
                                                                    alt="p" 
                                                                    fill 
                                                                    className={cn("transition-all duration-500", effectiveFit === 'contain' ? 'object-contain p-4' : 'object-cover')}
                                                                    style={{ 
                                                                        transform: `translate(${(photo.offsetX || 0) * activeZoom}px, ${(photo.offsetY || 0) * activeZoom}px) scale(${(photo.zoom || 1) * activeZoom})` 
                                                                    }} 
                                                                    unoptimized 
                                                                />
                                                            </div>
                                                        )}
                                                    </div>
                                                    
                                                    {photo.price && <div className="absolute top-4 sm:top-6 right-4 sm:right-6 z-50"><Badge className="bg-[#00c853] text-white font-black text-xl sm:text-4xl px-3 sm:px-8 py-1.5 sm:py-4 rounded-xl sm:rounded-2xl shadow-2xl italic tracking-tighter border-none">₹ {photo.price}</Badge></div>}
                                                </div>

                                                <div className="p-6 sm:p-10 bg-[#161b22] border-t border-white/5 space-y-4 rounded-b-3xl text-left">
                                                    <h3 className="text-xl sm:text-4xl font-black italic uppercase text-[#FF8C00] tracking-tighter text-white">{photo.caption || 'ASSET NODE'}</h3>
                                                    <p className="text-[8px] sm:text-base font-bold text-gray-400 uppercase tracking-widest border-l-4 border-[#FF8C00] pl-4">{photo.details || 'Professional Studio Archive Protocol.'}</p>
                                                </div>
                                            </div>
                                        );
                                    })}
                                    <div className="text-center py-10">
                                         <Button 
                                            variant="outline" 
                                            onClick={() => { setActiveAlbum(null); setIsAutoPlaying(false); setActiveZoom(1); setPanOffset({ x: 0, y: 0 }); }}
                                            className="h-14 px-10 border-white/20 bg-white/5 text-white font-black uppercase rounded-2xl hover:bg-[#e91e63] transition-all"
                                         >
                                            <ArrowLeft className="mr-2 w-5 h-5" /> BACK TO ARCHIVES
                                         </Button>
                                    </div>
                                    <div className="text-center py-10 opacity-30 grayscale italic font-black uppercase tracking-[0.8em] text-white">END OF HUB ARCHIVE</div>
                                </div>
                            </ScrollArea>
                        )}
                    </div>
                </DialogContent>
            </Dialog>
        </div>
    );
}

