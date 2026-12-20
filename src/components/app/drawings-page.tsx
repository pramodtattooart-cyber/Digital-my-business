
'use client';

import React, { useState, useRef, useEffect } from 'react';
import * as fabric from 'fabric';
import { 
    Upload, 
    Download, 
    Brush, 
    Image as ImageIcon, 
    Moon, 
    Sun, 
    Scissors, 
    Eraser, 
    Square, 
    Circle as CircleIcon,
    Plus,
    X,
    Save,
    Undo,
    Redo,
    Wand2,
    Trash2,
    Palette,
    Sparkles,
    Loader2,
    ZoomIn,
    ZoomOut,
    Settings,
    Send,
    MousePointer2,
    Layers as LayersIcon,
    Type as FontIcon,
    RotateCcw,
    Maximize2,
    ArrowLeft
} from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { processDesignCommand } from '@/ai/flows/design-assistant-flow';
import Image from 'next/image';
import { useAppState } from '@/context/app-state-provider';

const CANVAS_PRESETS = [
    { id: 'insta_post', name: 'Instagram Post', width: 1080, height: 1080 },
    { id: 'insta_story', name: 'Instagram Story', width: 1080, height: 1920 },
    { id: 'fb_post', name: 'Facebook Post', width: 1200, height: 630 },
    { id: 'yt_thumb', name: 'YouTube Thumbnail', width: 1280, height: 720 },
    { id: 'stencil', name: 'Tattoo Stencil A4', width: 800, height: 1130 },
];

export default function DrawingsPage() {
    const { toast } = useToast();
    const { setHomeScreen } = useAppState();
    
    // --- CORE STATES ---
    const [canvas, setCanvas] = useState<any | null>(null);
    const [activeTool, setActiveTool] = useState<'select' | 'brush' | 'eraser' | 'text' | 'shape'>('select');
    const [isDarkMode, setIsDarkMode] = useState(true);
    const [zoom, setZoom] = useState(100);
    const [canvasSize, setCanvasSize] = useState({ width: 800, height: 800 });
    
    // --- TOOL STATES ---
    const [brushSize, setBrushSize] = useState([5]);
    const [selectedColor, setSelectedColor] = useState('#000000');
    const [opacity, setOpacity] = useState([100]);
    
    // --- LAYER STATES ---
    const [layers, setLayers] = useState<any[]>([]);
    
    // --- AI STATES ---
    const [aiPrompt, setAiPrompt] = useState('');
    const [isAiProcessing, setIsAiProcessing] = useState(false);
    const [aiMessages, setAiMessages] = useState<{role: 'user' | 'ai', text: string}[]>([]);

    const canvasRef = useRef<HTMLCanvasElement>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    // --- INITIALIZE CANVAS ---
    useEffect(() => {
        if (!canvasRef.current || typeof window === 'undefined') return;

        const fabricInstance = (fabric as any).fabric || fabric;
        
        const fabricCanvas = new fabricInstance.Canvas(canvasRef.current, {
            width: canvasSize.width,
            height: canvasSize.height,
            backgroundColor: '#ffffff',
            preserveObjectStacking: true,
            allowTouchScrolling: true,
        });

        setCanvas(fabricCanvas);

        const updateLayers = () => {
            const objs = fabricCanvas.getObjects().map((obj: any, idx: number) => ({
                id: idx,
                type: obj.type,
                name: obj.name || `${obj.type} ${idx + 1}`,
                visible: obj.visible,
                locked: obj.lockMovementX,
                obj: obj
            })).reverse();
            setLayers(objs);
        };

        fabricCanvas.on('object:added', updateLayers);
        fabricCanvas.on('object:removed', updateLayers);
        fabricCanvas.on('selection:created', updateLayers);
        fabricCanvas.on('selection:cleared', updateLayers);

        fabricCanvas.on('mouse:wheel', function(opt: any) {
            const delta = opt.e.deltaY;
            let zoomLevel = fabricCanvas.getZoom();
            zoomLevel *= 0.999 ** delta;
            if (zoomLevel > 20) zoomLevel = 20;
            if (zoomLevel < 0.01) zoomLevel = 0.01;
            fabricCanvas.zoomToPoint({ x: opt.e.offsetX, y: opt.e.clientY }, zoomLevel);
            setZoom(Math.round(zoomLevel * 100));
            opt.e.preventDefault();
            opt.e.stopPropagation();
        });

        return () => {
            fabricCanvas.dispose();
        };
    }, [canvasSize]);

    // --- TOOL SWITCHING ---
    useEffect(() => {
        if (!canvas) return;
        const fabricInstance = (fabric as any).fabric || fabric;

        if (activeTool === 'brush') {
            canvas.isDrawingMode = true;
            canvas.freeDrawingBrush = new fabricInstance.PencilBrush(canvas);
            canvas.freeDrawingBrush.width = brushSize[0];
            canvas.freeDrawingBrush.color = selectedColor;
        } else {
            canvas.isDrawingMode = false;
        }
    }, [activeTool, canvas, brushSize, selectedColor]);

    const addText = (text: string = 'Double Click to Edit', color: string = '#000000') => {
        if (!canvas) return;
        const fabricInstance = (fabric as any).fabric || fabric;
        const itext = new fabricInstance.IText(text, {
            left: 100,
            top: 100,
            fontFamily: 'Inter',
            fill: color,
            fontSize: 40,
            fontStyle: 'italic',
            fontWeight: 'black'
        });
        canvas.add(itext);
        canvas.setActiveObject(itext);
        canvas.renderAll();
    };

    const addShape = (type: 'rect' | 'circle') => {
        if (!canvas) return;
        const fabricInstance = (fabric as any).fabric || fabric;
        let shape;
        if (type === 'rect') {
            shape = new fabricInstance.Rect({
                width: 100, height: 100, fill: selectedColor, left: 150, top: 150, stroke: '#000', strokeWidth: 4
            });
        } else {
            shape = new fabricInstance.Circle({
                radius: 50, fill: selectedColor, left: 150, top: 150, stroke: '#000', strokeWidth: 4
            });
        }
        canvas.add(shape);
        canvas.setActiveObject(shape);
        canvas.renderAll();
    };

    const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file && canvas) {
            const reader = new FileReader();
            reader.onload = (f) => {
                const fabricInstance = (fabric as any).fabric || fabric;
                const data = f.target?.result as string;
                fabricInstance.Image.fromURL(data, (img: any) => {
                    img.scaleToWidth(400);
                    canvas.add(img);
                    canvas.setActiveObject(img);
                    canvas.renderAll();
                });
            };
            reader.readAsDataURL(file);
        }
    };

    const handleAiCommand = async () => {
        if (!aiPrompt.trim() || !canvas) return;

        const userMsg = aiPrompt;
        setAiMessages(prev => [...prev, { role: 'user', text: userMsg }]);
        setAiPrompt('');
        setIsAiProcessing(true);

        try {
            const response = await processDesignCommand({ prompt: userMsg });
            const fabricInstance = (fabric as any).fabric || fabric;
            
            switch (response.action) {
                case 'ADD_TEXT':
                    addText(response.payload.text, response.payload.color);
                    break;
                case 'ADD_SHAPE':
                    addShape(response.payload.shape || 'rect');
                    break;
                case 'CREATE_STENCIL':
                    const activeObj = canvas.getActiveObject();
                    if (activeObj && activeObj.type === 'image') {
                        activeObj.filters = [
                            new fabricInstance.Image.filters.Grayscale(),
                            new fabricInstance.Image.filters.Contrast({ contrast: 0.8 }),
                        ];
                        (activeObj as any).applyFilters();
                        canvas.renderAll();
                    } else {
                        toast({ title: "No Image Selected", description: "Select an image to create a stencil." });
                    }
                    break;
                case 'CHANGE_COLOR':
                    const obj = canvas.getActiveObject();
                    if (obj) {
                        obj.set('fill', response.payload.color || '#000');
                        canvas.renderAll();
                    }
                    break;
            }

            setAiMessages(prev => [...prev, { role: 'ai', text: response.responseText }]);
            toast({ title: "AI Sync Complete ✓" });
        } catch (err) {
            console.error("Drawing AI assistant error:", err);
            toast({ variant: 'destructive', title: "AI Error", description: "Could not sync with neural core." });
        } finally {
            setIsAiProcessing(false);
        }
    };

    const handleExport = () => {
        if (!canvas) return;
        const dataURL = canvas.toDataURL({
            format: 'png',
            quality: 1
        });
        const link = document.createElement('a');
        link.download = `supreme-design-${Date.now()}.png`;
        link.href = dataURL;
        link.click();
        toast({ title: "Design Exported ✓" });
    };

    const ToolBtn = ({ icon: Icon, active, onClick, label, color = "text-gray-500" }: any) => (
        <div className="group relative">
            <Button 
                variant="ghost" 
                size="icon" 
                onClick={onClick}
                className={cn(
                    "w-12 h-12 rounded-2xl transition-all duration-300 transform active:scale-90 shadow-lg",
                    active ? "bg-[#FF8C00] text-black shadow-[#FF8C00]/20 scale-110" : cn("hover:bg-black/5 dark:hover:bg-white/5", color, "hover:text-white")
                )}
            >
                <Icon className={cn("w-6 h-6", active ? "text-black" : "")} />
            </Button>
            <div className="absolute left-full ml-4 px-3 py-1.5 bg-black text-white text-[9px] font-black uppercase tracking-widest rounded-lg opacity-0 group-hover:opacity-100 transition-all pointer-events-none z-50 whitespace-nowrap shadow-2xl translate-x-2 group-hover:translate-x-0 border-2 border-white/5">
                {label}
            </div>
        </div>
    );

    return (
        <div className={cn(
            "flex h-screen overflow-hidden transition-all duration-500 font-sans selection:bg-[#FF8C00]",
            isDarkMode ? "bg-[#0d1117] text-white" : "bg-[#f8f9fa] text-black"
        )}>
            <aside className={cn(
                "w-16 sm:w-20 border-r-[4px] border-black flex flex-col items-center py-6 gap-4 sm:gap-6 z-50 shadow-2xl relative",
                isDarkMode ? "bg-[#161b22]" : "bg-white"
            )}>
                <div className="flex flex-col gap-4">
                    <ToolBtn icon={MousePointer2} active={activeTool === 'select'} onClick={() => setActiveTool('select')} label="Select" />
                    <ToolBtn icon={Brush} active={activeTool === 'brush'} onClick={() => setActiveTool('brush')} label="Brush" />
                    <ToolBtn icon={Eraser} active={activeTool === 'eraser'} onClick={() => setActiveTool('eraser')} label="Eraser" />
                    <ToolBtn icon={FontIcon} active={activeTool === 'text'} onClick={() => { setActiveTool('select'); addText(); }} label="Text" />
                    <ToolBtn icon={Square} active={activeTool === 'shape'} onClick={() => { setActiveTool('select'); addShape('rect'); }} label="Square" />
                    <ToolBtn icon={CircleIcon} active={false} onClick={() => { setActiveTool('select'); addShape('circle'); }} label="Circle" />
                </div>
                
                <div className="h-[2px] w-10 bg-black/10 dark:bg-white/10"></div>
                
                <div className="flex flex-col gap-4">
                    <ToolBtn icon={ImageIcon} active={false} onClick={() => fileInputRef.current?.click()} label="Upload" color="text-blue-500" />
                    <ToolBtn icon={Scissors} active={false} onClick={() => {}} label="Stencil" color="text-pink-500" />
                    <ToolBtn icon={Wand2} active={activeTool === 'ai'} onClick={() => setActiveTool('select')} label="AI Tools" color="text-purple-500" />
                </div>

                <div className="mt-auto pb-4 space-y-4">
                    <ToolBtn icon={isDarkMode ? Sun : Moon} active={false} onClick={() => setIsDarkMode(!isDarkMode)} label="Theme" />
                    <ToolBtn icon={Settings} active={false} onClick={() => {}} label="Config" />
                </div>
                <input ref={fileInputRef} type="file" className="hidden" accept="image/*" onChange={handleImageUpload} />
            </aside>

            <main className="flex-1 flex flex-col relative overflow-hidden">
                <header className={cn(
                    "h-16 sm:h-20 border-b-[4px] border-black flex items-center justify-between px-6 z-40 shadow-xl",
                    isDarkMode ? "bg-[#161b22]" : "bg-white"
                )}>
                    <div className="flex items-center gap-6">
                        <Button variant="ghost" size="icon" onClick={() => setHomeScreen('Business Hub')} className="h-9 w-9 rounded-xl bg-black/5"><ArrowLeft className="w-5 h-5"/></Button>
                        <div className="flex flex-col">
                            <h1 className="text-sm sm:text-xl font-black italic uppercase tracking-tighter leading-none text-foreground">Supreme Studio Pro</h1>
                            <p className="text-[8px] font-bold text-gray-500 uppercase tracking-widest mt-1">Neural Design Suite V100.0</p>
                        </div>
                        
                        <div className="hidden lg:flex items-center gap-4 bg-black/20 p-1.5 px-4 rounded-2xl border-2 border-black/10">
                            <Label className="text-[10px] font-black text-gray-400 uppercase">CANVAS</Label>
                            <Select onValueChange={(v) => {
                                const preset = CANVAS_PRESETS.find(p => p.id === v);
                                if (preset) setCanvasSize({ width: preset.width, height: preset.height });
                            }}>
                                <SelectTrigger className="h-8 bg-transparent border-none text-[10px] font-black uppercase w-32">
                                    <SelectValue placeholder="CUSTOM SIZE" />
                                </SelectTrigger>
                                <SelectContent className="bg-[#161b22] border-4 border-black text-white">
                                    {CANVAS_PRESETS.map(p => <SelectItem key={p.id} value={p.id} className="text-[10px] font-black uppercase">{p.name}</SelectItem>)}
                                </SelectContent>
                            </Select>
                        </div>
                    </div>

                    <div className="flex items-center gap-3">
                        <div className="hidden md:flex items-center gap-3 mr-4">
                            <Button variant="ghost" size="icon" className="h-10 w-10 bg-black/5 dark:bg-white/5 rounded-xl border-2 border-black/10"><Undo className="w-4 h-4"/></Button>
                            <Button variant="ghost" size="icon" className="h-10 w-10 bg-black/5 dark:bg-white/5 rounded-xl border-2 border-black/10"><Redo className="w-4 h-4"/></Button>
                        </div>
                        <Button onClick={handleExport} className="h-12 px-8 bg-[#00c853] hover:bg-green-600 text-white font-black uppercase text-[10px] rounded-xl shadow-xl border-b-4 border-green-950 active:border-b-0 transition-all">
                            <Download className="mr-2 w-4 h-4" /> EXPORT DESIGN
                        </Button>
                    </div>
                </header>

                <div className="flex-1 relative bg-[#1c1c1f] overflow-auto flex items-center justify-center p-4 sm:p-10 pattern-grid group">
                    <div 
                        ref={containerRef}
                        className="bg-white shadow-[0_40px_100px_rgba(0,0,0,0.7)] relative border-[6px] border-black"
                        style={{ width: canvasSize.width, height: canvasSize.height, transform: `scale(${zoom/100})` }}
                    >
                        <canvas ref={canvasRef} />
                    </div>
                    
                    <div className="absolute bottom-6 right-6 flex items-center gap-4 bg-[#161b22] p-3 rounded-2xl border-4 border-black shadow-2xl z-40">
                         <Button variant="ghost" size="icon" onClick={() => setZoom(Math.max(10, zoom - 10))} className="h-8 w-8 text-white"><ZoomOut className="w-4 h-4"/></Button>
                         <span className="text-[10px] font-black italic text-[#FF8C00] w-12 text-center">{zoom}%</span>
                         <Button variant="ghost" size="icon" onClick={() => setZoom(Math.min(500, zoom + 10))} className="h-8 w-8 text-white"><ZoomIn className="w-4 h-4"/></Button>
                    </div>
                </div>

                <div className="absolute top-24 left-1/2 -translate-x-1/2 z-40 w-fit">
                    <Card className="bg-[#161b22]/90 backdrop-blur-xl border-4 border-black p-2 rounded-2xl flex items-center gap-6 shadow-2xl overflow-x-auto max-w-[90vw]">
                        <div className="flex items-center gap-3 px-2 border-r border-white/10 shrink-0">
                            <Palette className="w-4 h-4 text-[#FF8C00]" />
                            <Input type="color" value={selectedColor} onChange={e => setSelectedColor(e.target.value)} className="w-8 h-8 p-0 border-none bg-transparent cursor-pointer" />
                        </div>
                        <div className="flex items-center gap-4 px-2 border-r border-white/10 shrink-0">
                            <Brush className="w-4 h-4 text-blue-500" />
                            <Slider value={brushSize} onValueChange={setBrushSize} min={1} max={100} className="w-24" />
                        </div>
                        <div className="flex items-center gap-4 px-2 shrink-0">
                            <span className="text-[9px] font-black uppercase text-gray-500">Opacity</span>
                            <Slider value={opacity} onValueChange={setOpacity} min={1} max={100} className="w-24" />
                        </div>
                    </Card>
                </div>
            </main>

            <aside className={cn(
                "hidden xl:flex w-80 border-l-[4px] border-black flex flex-col z-50 shadow-2xl",
                isDarkMode ? "bg-[#161b22]" : "bg-white"
            )}>
                <Tabs defaultValue="ai" className="flex-1 flex flex-col">
                    <TabsList className="grid grid-cols-2 bg-black/20 h-14 p-1 rounded-none border-b-[4px] border-black">
                        <TabsTrigger value="ai" className="data-[state=active]:bg-[#FF8C00] data-[state=active]:text-black font-black uppercase text-[10px] tracking-widest"><Sparkles className="mr-2 w-4 h-4"/> AI CHAT</TabsTrigger>
                        <TabsTrigger value="layers" className="data-[state=active]:bg-blue-600 data-[state=active]:text-white font-black uppercase text-[10px] tracking-widest"><LayersIcon className="mr-2 w-4 h-4"/> LAYERS</TabsTrigger>
                    </TabsList>

                    <TabsContent value="ai" className="flex-1 flex flex-col overflow-hidden m-0">
                        <ScrollArea className="flex-1 p-6">
                            <div className="space-y-6 pb-20">
                                <div className="p-4 bg-[#FF8C00]/10 border-2 border-dashed border-[#FF8C00]/30 rounded-2xl text-center space-y-2">
                                    <h4 className="text-[10px] font-black uppercase text-[#FF8C00]">Supreme Design Intelligence</h4>
                                    <p className="text-[8px] font-bold text-gray-500 uppercase leading-relaxed italic">Type commands to edit image, add text, or create stencils automatically.</p>
                                </div>

                                {aiMessages.map((msg, i) => (
                                    <div key={i} className={cn("flex flex-col gap-2", msg.role === 'user' ? "items-end" : "items-start")}>
                                        <div className={cn(
                                            "p-4 rounded-2xl max-w-[90%] text-[11px] font-bold leading-relaxed shadow-lg border-2",
                                            msg.role === 'user' ? "bg-blue-600 text-white border-blue-900" : "bg-black/40 text-gray-200 border-white/5"
                                        )}>
                                            {msg.text}
                                        </div>
                                    </div>
                                ))}
                                {isAiProcessing && (
                                    <div className="flex justify-start animate-pulse">
                                        <div className="bg-black/20 p-4 rounded-2xl border-2 border-dashed border-white/5 text-[10px] font-black uppercase italic text-gray-500">Neural Sync in Progress...</div>
                                    </div>
                                )}
                            </div>
                        </ScrollArea>
                        
                        <div className="p-4 border-t-4 border-black bg-black/20">
                            <div className="relative group">
                                <Input 
                                    placeholder="Command AI Editor..." 
                                    value={aiPrompt}
                                    onChange={e => setAiPrompt(e.target.value)}
                                    onKeyDown={e => e.key === 'Enter' && handleAiCommand()}
                                    className="h-14 bg-black/40 border-2 border-white/5 pr-14 font-bold text-xs rounded-xl focus:border-[#FF8C00]"
                                />
                                <Button 
                                    onClick={handleAiCommand}
                                    disabled={isAiProcessing || !aiPrompt.trim()}
                                    size="icon" 
                                    className="absolute right-2 top-2 h-10 w-10 bg-[#FF8C00] text-black rounded-lg hover:scale-105 transition-all shadow-xl"
                                >
                                    <Send className="w-5 h-5" />
                                </Button>
                            </div>
                        </div>
                    </TabsContent>

                    <TabsContent value="layers" className="flex-1 flex flex-col overflow-hidden m-0">
                        <div className="p-4 bg-black/20 border-b-2 border-white/5 flex items-center justify-between">
                            <span className="text-[10px] font-black uppercase text-gray-500">CANVAS STACK ({layers.length})</span>
                            <Button size="icon" variant="ghost" className="h-8 w-8 hover:bg-[#FF8C00] hover:text-black rounded-lg" onClick={() => {}}><Plus className="w-4 h-4"/></Button>
                        </div>
                        <ScrollArea className="flex-1 p-4">
                            <div className="space-y-3">
                                {layers.map((layer) => (
                                    <div 
                                        key={layer.id} 
                                        onClick={() => {
                                            canvas?.setActiveObject(layer.obj);
                                            canvas?.renderAll();
                                        }}
                                        className={cn(
                                            "flex items-center justify-between p-3 rounded-2xl border-2 transition-all cursor-pointer group",
                                            canvas?.getActiveObject() === layer.obj ? "bg-blue-600/10 border-blue-600" : "bg-black/20 border-transparent hover:border-white/10"
                                        )}
                                    >
                                        <div className="flex items-center gap-3 overflow-hidden">
                                            <div className="w-10 h-10 bg-white/5 rounded-xl flex items-center justify-center border border-white/5 shadow-inner">
                                                {layer.type === 'image' ? <ImageIcon className="w-5 h-5 text-pink-500" /> : layer.type === 'i-text' ? <FontIcon className="w-5 h-5 text-blue-500" /> : <Square className="w-5 h-5 text-orange-500" />}
                                            </div>
                                            <div className="overflow-hidden">
                                                <p className="text-[10px] font-black uppercase truncate italic text-foreground">{layer.name}</p>
                                                <p className="text-[8px] font-bold text-gray-600 uppercase">NODE_TYPE: {layer.type.toUpperCase()}</p>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </ScrollArea>
                    </TabsContent>
                </Tabs>
            </aside>
        </div>
    );
}
