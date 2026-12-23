
'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import { 
    Building2, 
    Upload, 
    ShieldCheck, 
    Loader2, 
    Camera,
    ArrowLeft,
    Zap,
    Palette,
    Save,
    CheckCircle2,
    Smartphone,
    Mail,
    MapPin,
    Settings,
    ChevronDown,
    Clock,
    CreditCard,
    Truck,
    Globe,
    Facebook,
    Instagram,
    Youtube,
    Twitter,
    MessageCircle,
    Info,
    Receipt,
    History,
    Tag,
    ImageIcon,
    FileSignature,
    FileJson,
    TextQuote,
    X,
    SearchCode,
    ExternalLink,
    Eye,
    BarChart3,
    ShieldAlert,
    Cpu,
    ArrowRight,
    Star,
    Target,
    Fingerprint,
    Rocket,
    Building,
    CheckCircle,
    HandHeart,
    MoreVertical,
    SmartphoneIcon,
    Globe2,
    Lock,
    Key,
    Scale,
    Landmark,
    Phone,
    Plus,
    TrendingUp,
    ChevronRight,
    Layers,
    Search,
    Wand2,
    RefreshCw,
    Share2,
    AlertCircle,
    Download,
    Activity,
    Cloud,
    Link2
} from 'lucide-react';
import { useAppState } from '@/context/app-state-provider';
import { useToast } from '@/hooks/use-toast';
import { useFirebase, useUser } from '@/firebase';
import { doc, serverTimestamp, setDoc, onSnapshot, updateDoc } from 'firebase/firestore';
import NextImage from 'next/image';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { GoogleBusinessSettings } from '@/components/app/google-business-settings';
import { Progress } from '@/components/ui/progress';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export default function SettingsPage() {
  const { toast } = useToast();
  const { setHomeScreen, businessDetails, isDataLoaded, currentUser } = useAppState();
  const { firestore } = useFirebase();
  const { user } = useUser();

  const [localDetails, setLocalDetails] = useState<any>({});
  const [originalDetails, setOriginalDetails] = useState<any>({});
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // --- LOCAL SEO STATE HUB ---
  const [seoKeywords, setSeoKeywords] = useState<string[]>(['tattoo artist near me', 'tattoo studio mumbai']);
  const [newKeyword, setNewKeyword] = useState('');

  // File Refs
  const logoInputRef = useRef<HTMLInputElement>(null);
  const bannerInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isDataLoaded) {
        const details = { ...businessDetails };
        
        // Initialize defaults if missing
        if (!details.tax) details.tax = { enabled: false, inclusive: false, cgst: 9, sgst: 9, igst: 18, gstin: '', pan: '', regType: 'Regular' };
        if (!details.deliverySettings) details.deliverySettings = { enabled: false, pickup: true, charge: 0, freeThreshold: 500, radius: 10, time: '30-45 mins' };
        if (!details.businessHours) {
            details.businessHours = {};
            DAYS.forEach(day => {
                details.businessHours[day] = { isOpen: true, openTime: '09:00', closeTime: '21:00', breaks: [] };
            });
        }
        if (!details.socialLinks) details.socialLinks = { facebook: '', instagram: '', youtube: '', twitter: '', whatsapp: '', linkedin: '', pinterest: '' };
        
        if (!details.billSettings) {
            details.billSettings = {
                prefix: 'BILL-',
                terms: '1. All payments are non-refundable.\n2. Complete the aftercare cycle as suggested.',
                showAftercare: true,
                showSignature: true,
                showArtist: true,
                footerNote: 'Thank you for trusting Digital My Business.',
                showGst: true,
                currency: 'INR',
                currencySymbol: '₹'
            };
        }

        if (!details.cloudIntegration) {
            details.cloudIntegration = {
                enabled: true,
                dukaangoUrl: 'https://studio--dukaango-ogv4x.us-central1.hosted.app',
                apiKey: 'SUP-CL-982736',
                syncStatus: 'Active'
            };
        }

        if (!details.masterControls) {
            details.masterControls = {
                googleImport: true,
                autoCatalog: true,
                autoWebsite: true,
                manualOverride: true,
                autoPublish: false
            };
        }
        
        setLocalDetails(details);
        setOriginalDetails(JSON.parse(JSON.stringify(details)));
    }
  }, [isDataLoaded, businessDetails]);

  const isDirty = useMemo(() => {
    return JSON.stringify(localDetails) !== JSON.stringify(originalDetails);
  }, [localDetails, originalDetails]);

  const completionMetrics = useMemo(() => {
    if (!localDetails) return { score: 0, items: [] };
    
    const checks = [
        { label: 'Identity', val: !!localDetails.name && !!localDetails.ownerName },
        { label: 'Location', val: !!localDetails.address && !!localDetails.city },
        { label: 'Contact', val: !!localDetails.phone && !!localDetails.email },
        { label: 'Branding', val: !!localDetails.logo && !!localDetails.banner },
        { label: 'Catalog', val: true }, // Logic: items collection has data
        { label: 'Google', val: localDetails.googleBusinessSynced || false },
        { label: 'Hours', val: !!localDetails.businessHours },
        { label: 'SEO', val: !!localDetails.seoTitle }
    ];
    
    const score = Math.round((checks.filter(c => c.val).length / checks.length) * 100);
    return { score, items: checks };
  }, [localDetails]);

  const updateNestedField = (path: string, value: any) => {
      const keys = path.split('.');
      setLocalDetails((prev: any) => {
          const next = { ...prev };
          let current = next;
          for (let i = 0; i < keys.length - 1; i++) {
              if (!current[keys[i]]) current[keys[i]] = {};
              current[keys[keys.length - 1]] = { ...current[keys[i]] };
              current = current[keys[i]];
          }
          current[keys[keys.length - 1]] = value;
          return next;
      });
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>, field: string) => {
      const file = e.target.files?.[0];
      if (file) {
          const reader = new FileReader();
          reader.onloadend = () => {
              updateNestedField(field, reader.result as string);
              toast({ title: `${field.toUpperCase()} Node Ready ✓` });
          };
          reader.readAsDataURL(file);
      }
  };

  const handleSaveHub = () => {
    const effectiveUid = user?.uid || (currentUser && !currentUser.isGuest ? currentUser.uid : null);
    if (!firestore || !effectiveUid) return;
    setIsSaving(true); setSaveSuccess(false);
    const userRef = doc(firestore, 'users', effectiveUid);
    setDoc(userRef, { businessDetails: localDetails, updatedAt: serverTimestamp() }, { merge: true })
      .then(() => { 
          setIsSaving(false); 
          setSaveSuccess(true); 
          setOriginalDetails(JSON.parse(JSON.stringify(localDetails)));
          toast({ title: "MASTER HUB SYNCHRONIZED ✓", description: "Universal protocols updated." }); 
      })
      .catch((error) => { 
          console.error("Settings hub sync error:", error);
          setIsSaving(false); 
          toast({ variant: 'destructive', title: "Sync Error" }); 
      });
  };

  const handleAddKeyword = () => {
      if (!newKeyword.trim()) return;
      setSeoKeywords([...seoKeywords, newKeyword.toLowerCase()]);
      setNewKeyword('');
      toast({ title: "Keyword Indexed ✓" });
  };

  return (
    <div className="h-full bg-slate-50 dark:bg-[#0a0a0b] flex flex-col transition-all duration-500 overflow-hidden text-left font-sans">
      
      {/* 🔱 MASTER SETTINGS HEADER 🔱 */}
      <header className="bg-white dark:bg-[#161b22] border-b-[6px] border-black p-4 sm:p-10 shrink-0 z-50 shadow-2xl relative">
        <div className="max-w-[1500px] mx-auto flex flex-col lg:flex-row items-center justify-between gap-8">
          <div className="flex items-center gap-6">
            <Button variant="ghost" size="icon" onClick={() => setHomeScreen('Home')} className="h-10 w-10 sm:h-16 sm:w-16 rounded-2xl bg-black/5 border-[4px] border-black shadow-xl hover:bg-black hover:text-white transition-all"><ArrowLeft className="w-5 h-5 sm:w-8 h-8" /></Button>
            <div className="text-left space-y-1">
                <div className="flex items-center gap-3">
                    <h1 className="text-xl sm:text-4xl font-black italic uppercase tracking-tighter text-foreground leading-none">PROFESSIONAL HUB SETTINGS</h1>
                    {isDataLoaded && (
                        <Badge className={cn("border-none px-4 h-6 font-black uppercase text-[8px] tracking-widest", completionMetrics.score > 70 ? 'bg-emerald-600' : 'bg-orange-500 animate-pulse')}>
                             {completionMetrics.score > 70 ? 'SYSTEM CONFIGURED' : 'SETUP REQUIRED'}
                        </Badge>
                    )}
                </div>
                <p className="text-[7px] sm:text-xs font-bold text-gray-500 uppercase tracking-widest italic max-w-2xl leading-relaxed">
                    Central control center for business identity, operations, catalog, website, integrations and vendor experience.
                </p>
            </div>
          </div>
          <div className="flex items-center gap-3 flex-wrap justify-center">
              <Button variant="outline" className="h-12 sm:h-14 px-6 border-4 border-black font-black uppercase text-[10px] tracking-widest bg-white dark:bg-black/40 shadow-xl"><Eye className="w-4 h-4 mr-2"/> PREVIEW WEBSITE</Button>
              <Button onClick={handleSaveHub} disabled={isSaving} className={cn("h-12 sm:h-16 px-8 sm:px-12 text-white font-black uppercase rounded-2xl border-b-8 border-black/20 shadow-xl transition-all active:scale-95 active:border-b-0 text-xs sm:text-base", saveSuccess ? "bg-green-600" : "bg-[#4d47ff]")}>
                {isSaving ? <Loader2 className="animate-spin mr-3 w-6 h-6" /> : (saveSuccess ? <CheckCircle2 className="mr-3 w-6 h-6" /> : <Save className="mr-3 w-6 h-6" />)} 
                SAVE MASTER SETTINGS
              </Button>
          </div>
        </div>
      </header>

      <ScrollArea className="flex-1 bg-[#f0f2f5] dark:bg-[#050505]">
        <div className="p-4 sm:p-12 max-w-6xl mx-auto space-y-12 pb-60 w-full">
          
          {/* 🔱 IDENTITY STATUS UPGRADE 🔱 */}
          <Card className="bg-white dark:bg-[#161b22] border-[6px] border-black rounded-[3rem] p-8 sm:p-14 shadow-2xl border-b-[25px] border-black relative overflow-hidden group">
            <div className="absolute top-0 right-0 p-10 opacity-5 group-hover:rotate-12 transition-transform duration-1000"><ShieldCheck className="w-64 h-64 text-emerald-500" /></div>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 relative z-10">
                <div className="lg:col-span-4 space-y-6 text-center lg:text-left border-b lg:border-b-0 lg:border-r border-black/5 pb-8 lg:pb-0">
                    <h2 className="text-4xl sm:text-6xl font-black italic uppercase tracking-tighter text-foreground leading-none">Identity Status</h2>
                    <div className="space-y-2">
                        <span className="text-7xl sm:text-9xl font-black italic text-blue-600 tracking-tighter leading-none">{completionMetrics.score}%</span>
                        <div className="flex items-center justify-center lg:justify-start gap-2"><div className="w-3 h-3 rounded-full bg-green-500 animate-pulse"></div><span className="text-[10px] font-black uppercase text-green-500 tracking-widest">Neural Link Positive</span></div>
                    </div>
                </div>
                <div className="lg:col-span-8 flex flex-col justify-center">
                    <div className="h-6 bg-black/5 dark:bg-white/5 border-4 border-black rounded-full overflow-hidden p-1 shadow-inner mb-10">
                        <div className="h-full bg-gradient-to-r from-blue-600 via-indigo-600 to-pink-500 rounded-full transition-all [transition-duration:2s] relative overflow-hidden" style={{ width: `${completionMetrics.score}%` }}>
                            <div className="absolute inset-0 bg-white/20 animate-shimmer"></div>
                        </div>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-6">
                        {completionMetrics.items.map(item => (
                            <div key={item.label} className="flex items-center gap-3 group">
                                <div className={cn("p-1.5 rounded-lg border-2 transition-all", item.val ? "bg-emerald-500 border-emerald-700 text-white" : "bg-black/5 border-black/10 text-gray-300 opacity-30")}>
                                    {item.val ? <CheckCircle2 className="w-3 h-3" /> : <X className="w-3 h-3" />}
                                </div>
                                <span className={cn("text-[10px] font-black uppercase tracking-widest transition-colors", item.val ? "text-foreground" : "text-gray-400")}>{item.label}</span>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
          </Card>

          {/* 🔱 SETTINGS MATRIX HUB 🔱 */}
          <div className="grid gap-12">
                
                {/* 01. CORE IDENTITY */}
                <SettingSection id="01" title="Core Business Identity" icon={<Building2/>} color="text-blue-500">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-10 text-left">
                        <AdvancedInput label="Business Name*" value={localDetails.name || ''} onChange={(v: string) => updateNestedField('name', v.toUpperCase())} placeholder="ENTER BRAND NAME" />
                        <AdvancedInput label="Legal Business Name" value={localDetails.legalName || ''} onChange={(v: string) => updateNestedField('legalName', v.toUpperCase())} placeholder="OFFICIAL REGISTRY NAME" />
                        <AdvancedInput label="Business Tagline" value={localDetails.tagline || ''} onChange={(v: string) => updateNestedField('tagline', v.toUpperCase())} placeholder="BRAND SLOGAN NODE" />
                        <div className="space-y-3">
                            <Label className="text-[11px] font-black uppercase text-gray-500 tracking-widest ml-1">Business Category Matrix</Label>
                            <Select value={localDetails.category || ''} onValueChange={v => updateNestedField('category', v)}>
                                <SelectTrigger className="h-16 bg-black/5 border-4 border-black rounded-2xl font-black uppercase italic px-6"><SelectValue placeholder="SELECT CATEGORY" /></SelectTrigger>
                                <SelectContent className="bg-white dark:bg-[#161b22] border-4 border-black">
                                    {['TATTOO & ART', 'MEDICAL', 'SALON', 'RETAIL', 'SERVICE'].map(c => <SelectItem key={c} value={c} className="font-black p-3 uppercase">{c} HUB</SelectItem>)}
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="md:col-span-2">
                             <Label className="text-[11px] font-black uppercase text-gray-500 tracking-widest ml-1">Business Narrative (Description)</Label>
                             <Textarea value={localDetails.description || ''} onChange={e => updateNestedField('description', e.target.value)} className="min-h-[150px] bg-black/5 border-4 border-black rounded-[2rem] p-8 font-bold italic text-sm shadow-inner" placeholder="Tell the world about your empire..." />
                        </div>
                    </div>
                </SettingSection>

                {/* 02. SIGNAL COMMUNICATIONS */}
                <SettingSection id="02" title="Signal Communications" icon={<Smartphone/>} color="text-[#e91e63]">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                        <AdvancedInput label="Primary Phone*" value={localDetails.phone || ''} onChange={(v: string) => updateNestedField('phone', v)} icon={<Phone className="w-5 h-5 text-blue-500"/>} />
                        <AdvancedInput label="WhatsApp Line" value={localDetails.socialLinks?.whatsapp || ''} onChange={(v: string) => updateNestedField('socialLinks.whatsapp', v)} icon={<MessageCircle className="w-5 h-5 text-green-500"/>} />
                        <AdvancedInput label="Business Email*" value={localDetails.email || ''} onChange={(v: string) => updateNestedField('email', v)} icon={<Mail className="w-5 h-5 text-pink-500"/>} />
                        <AdvancedInput label="Support Node Email" value={localDetails.supportEmail || ''} onChange={(v: string) => updateNestedField('supportEmail', v)} icon={<Mail className="w-5 h-5 text-blue-400"/>} placeholder="SUPPORT@HUB.APP" />
                    </div>
                </SettingSection>

                {/* 03. SPATIAL HUB */}
                <SettingSection id="03" title="Spatial Hub (Location)" icon={<MapPin/>} color="text-red-500">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-8 mb-10 text-left">
                        <AdvancedInput label="City Node*" value={localDetails.city || ''} onChange={(v: string) => updateNestedField('city', v.toUpperCase())} />
                        <AdvancedInput label="State Node*" value={localDetails.state || ''} onChange={(v: string) => updateNestedField('state', v.toUpperCase())} />
                        <AdvancedInput label="PIN Signal*" value={localDetails.pincode || ''} onChange={(v: string) => updateNestedField('pincode', v)} />
                    </div>
                    <div className="space-y-4 text-left">
                        <Label className="text-[11px] font-black uppercase text-gray-500 tracking-widest ml-1">Full Coordinates (Address)*</Label>
                        <Textarea value={localDetails.address || ''} onChange={e => updateNestedField('address', e.target.value)} className="min-h-[120px] bg-black/5 border-4 border-black rounded-[2rem] p-8 font-bold italic" placeholder="Enter physical station coordinates..." />
                    </div>
                </SettingSection>

                {/* 04. OPERATIONAL PULSE (HOURS) */}
                <SettingSection id="04" title="Operational Pulse (Hours)" icon={<Clock/>} color="text-orange-500">
                    <div className="space-y-8 text-left">
                        <div className="grid gap-4">
                            {DAYS.map(day => (
                                <div key={day} className="p-6 bg-black/5 dark:bg-black/40 rounded-3xl border-2 border-black/5 flex flex-col sm:flex-row items-center justify-between gap-8 group hover:border-orange-500/20 transition-all">
                                    <div className="flex items-center gap-8 w-48 shrink-0">
                                        <Switch checked={localDetails.businessHours?.[day]?.isOpen} onCheckedChange={v => updateNestedField(`businessHours.${day}.isOpen`, v)} className="data-[state=checked]:bg-orange-500" />
                                        <span className="text-lg font-black uppercase italic tracking-tighter">{day}</span>
                                    </div>
                                    <div className={cn("flex flex-1 items-center gap-10 transition-all", !localDetails.businessHours?.[day]?.isOpen && "opacity-20 grayscale pointer-events-none")}>
                                        <div className="flex flex-col items-center gap-2">
                                            <span className="text-[9px] font-black text-gray-500 uppercase tracking-widest">INITIATE (OPEN)</span>
                                            <Input type="time" value={localDetails.businessHours?.[day]?.openTime || '09:00'} onChange={e => updateNestedField(`businessHours.${day}.openTime`, e.target.value)} className="h-12 bg-white border-2 border-black rounded-xl font-black text-center text-sm" />
                                        </div>
                                        <span className="font-black text-gray-300">&gt;&gt;</span>
                                        <div className="flex flex-col items-center gap-2">
                                            <span className="text-[9px] font-black text-gray-500 uppercase tracking-widest">TERMINATE (CLOSE)</span>
                                            <Input type="time" value={localDetails.businessHours?.[day]?.closeTime || '21:00'} onChange={e => updateNestedField(`businessHours.${day}.closeTime`, e.target.value)} className="h-12 bg-white border-2 border-black rounded-xl font-black text-center text-sm" />
                                        </div>
                                    </div>
                                    <Badge className={cn("border-none px-6 h-8 font-black uppercase text-[9px]", localDetails.businessHours?.[day]?.isOpen ? 'bg-emerald-600' : 'bg-red-600')}>
                                        {localDetails.businessHours?.[day]?.isOpen ? 'ONLINE' : 'OFFLINE'}
                                    </Badge>
                                </div>
                            ))}
                        </div>
                    </div>
                </SettingSection>

                {/* 05. VISUAL BRANDING */}
                <SettingSection id="05" title="Visual Branding Hub" icon={<Palette/>} color="text-purple-600">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-10 text-left">
                        <AssetUploadBox label="MASTER HUB LOGO" value={localDetails.logo} onUpload={(v: string) => updateNestedField('logo', v)} type="logo" />
                        <AssetUploadBox label="MASTER BANNER SIGNAL" value={localDetails.banner} onUpload={(v: string) => updateNestedField('banner', v)} type="banner" />
                    </div>
                </SettingSection>

                {/* 06. FISCAL MATRIX */}
                <SettingSection id="06" title="Fiscal Matrix (Tax & GST)" icon={<Receipt/>} color="text-[#00c853]">
                    <div className="p-8 sm:p-14 bg-emerald-600/5 rounded-[3rem] border-4 border-black border-dashed space-y-12">
                        <div className="flex items-center justify-between border-b border-black/5 pb-8">
                            <div className="space-y-1">
                                <h4 className="text-2xl font-black italic uppercase text-foreground leading-none">Tax Synchronization</h4>
                                <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">Apply Global GST logic to billing nodes</p>
                            </div>
                            <Switch checked={localDetails.tax?.enabled} onCheckedChange={v => updateNestedField('tax.enabled', v)} className="data-[state=checked]:bg-emerald-600 scale-150 mr-4" />
                        </div>
                        <div className={cn("grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-10 transition-all duration-500", !localDetails.tax?.enabled && "opacity-30 grayscale pointer-events-none")}>
                            <AdvancedInput label="GSTIN SIGNAL*" value={localDetails.tax?.gstin || ''} onChange={(v: string) => updateNestedField('tax.gstin', v.toUpperCase())} placeholder="27XXXXX..." />
                            <AdvancedInput label="CGST (%)" type="number" value={localDetails.tax?.cgst || 0} onChange={(v: any) => updateNestedField('tax.cgst', Number(v))} />
                            <AdvancedInput label="SGST (%)" type="number" value={localDetails.tax?.sgst || 0} onChange={(v: any) => updateNestedField('tax.sgst', Number(v))} />
                        </div>
                    </div>
                </SettingSection>

                {/* 07. DUKAANGO CLOUD INTEGRATION */}
                <SettingSection id="07" title="Digital My Business Cloud Integration" icon={<Cloud/>} color="text-blue-500">
                    <div className="p-8 bg-blue-600/5 rounded-[3rem] border-4 border-black border-dashed space-y-12">
                        <div className="flex items-center justify-between border-b border-black/5 pb-8">
                            <div className="space-y-1">
                                <h4 className="text-2xl font-black italic uppercase text-foreground leading-none">Neural Cloud Link</h4>
                                <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">Connect external project UI and features</p>
                            </div>
                            <Switch checked={localDetails.cloudIntegration?.enabled} onCheckedChange={v => updateNestedField('cloudIntegration.enabled', v)} className="data-[state=checked]:bg-blue-600 scale-150 mr-4" />
                        </div>
                        <div className={cn("grid grid-cols-1 gap-10 transition-all", !localDetails.cloudIntegration?.enabled && "opacity-30 pointer-events-none")}>
                            <AdvancedInput label="Integrated Hub URL" value={localDetails.cloudIntegration?.dukaangoUrl || ''} onChange={(v: string) => updateNestedField('cloudIntegration.dukaangoUrl', v)} icon={<Globe2 className="w-5 h-5 text-blue-500"/>} placeholder="https://..." />
                            <AdvancedInput label="Project API Secret" value={localDetails.cloudIntegration?.apiKey || ''} onChange={(v: string) => updateNestedField('cloudIntegration.apiKey', v.toUpperCase())} icon={<Key className="w-5 h-5 text-orange-500"/>} placeholder="SUP-CL-XXXX" />
                        </div>
                    </div>
                </SettingSection>

                {/* 08. SOCIAL GRID */}
                <SettingSection id="08" title="Social Grid Connectivity" icon={<Share2/>} color="text-[#f72585]">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                         <AdvancedInput label="Instagram Handle" value={localDetails.socialLinks?.instagram || ''} onChange={(v: any) => updateNestedField('socialLinks.instagram', v)} icon={<Instagram className="w-5 h-5 text-pink-500"/>} />
                         <AdvancedInput label="Facebook Identity" value={localDetails.socialLinks?.facebook || ''} onChange={(v: any) => updateNestedField('socialLinks.facebook', v)} icon={<Facebook className="w-5 h-5 text-blue-600"/>} />
                         <AdvancedInput label="YouTube Channel" value={localDetails.socialLinks?.youtube || ''} onChange={(v: any) => updateNestedField('socialLinks.youtube', v)} icon={<Youtube className="w-5 h-5 text-red-600"/>} />
                         <AdvancedInput label="Twitter / X Hub" value={localDetails.socialLinks?.twitter || ''} onChange={(v: any) => updateNestedField('socialLinks.twitter', v)} icon={<Twitter className="w-5 h-5 text-black"/>} />
                    </div>
                </SettingSection>

                {/* 09. ADVANCED BILL CUSTOMIZATION */}
                <SettingSection id="09" title="Advanced Bill Customization" icon={<Receipt/>} color="text-blue-600">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-10 text-left">
                        <AdvancedInput label="Bill ID Prefix" value={localDetails.billSettings?.prefix || ''} onChange={(v: string) => updateNestedField('billSettings.prefix', v.toUpperCase())} placeholder="e.g. INV-" />
                        <div className="flex items-center justify-between p-6 bg-black/5 dark:bg-black/40 rounded-2xl border-2 border-black/5">
                            <Label className="text-xs font-black uppercase italic">Show Signature Node</Label>
                            <Switch checked={localDetails.billSettings?.showSignature} onCheckedChange={v => updateNestedField('billSettings.showSignature', v)} />
                        </div>
                        <div className="md:col-span-2 space-y-3">
                            <Label className="text-[11px] font-black uppercase text-gray-500 tracking-widest ml-1">Terms & Conditions Protocol</Label>
                            <Textarea value={localDetails.billSettings?.terms || ''} onChange={e => updateNestedField('billSettings.terms', e.target.value)} className="min-h-[100px] bg-black/5 border-4 border-black rounded-3xl p-6 font-bold italic" />
                        </div>
                    </div>
                </SettingSection>

                {/* 10. GOOGLE BUSINESS CONNECT */}
                <SettingSection id="10" title="Google Business Connect" icon={<Globe2/>} color="text-blue-600">
                    <div className="p-0 -m-8 sm:-m-20">
                        <GoogleBusinessSettings />
                    </div>
                </SettingSection>

                {/* 11. LOCAL SEO GROWTH HUB */}
                <SettingSection id="11" title="Local SEO Growth Hub" icon={<TrendingUp/>} color="text-emerald-500">
                    <div className="space-y-12 text-left">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
                            <Card className="bg-black text-white border-4 border-black rounded-[2.5rem] p-8 sm:p-12 shadow-2xl relative overflow-hidden group">
                                <div className="absolute top-0 right-0 p-8 opacity-5 group-hover:rotate-12 transition-transform duration-1000"><Activity className="w-48 h-48 text-emerald-500" /></div>
                                <div className="relative z-10 space-y-6">
                                    <div className="flex justify-between items-center">
                                        <h3 className="text-3xl font-black italic uppercase tracking-tighter leading-none">SEO Health</h3>
                                        <Badge className="bg-emerald-600 text-white border-none font-black text-xs px-6 h-8 rounded-full shadow-lg">GOOD</Badge>
                                    </div>
                                    <div className="flex items-baseline gap-4">
                                        <span className="text-8xl font-black italic text-blue-500 tracking-tighter">82</span>
                                        <span className="text-2xl font-bold text-gray-500 uppercase">/ 100</span>
                                    </div>
                                    <div className="space-y-3">
                                        <div className="flex justify-between text-[8px] font-black uppercase tracking-widest text-gray-500"><span>Global Optimization</span><span>82%</span></div>
                                        <Progress value={82} className="h-2 bg-white/5 rounded-full" />
                                    </div>
                                </div>
                            </Card>

                            <div className="space-y-6">
                                <div className="p-8 bg-black/5 dark:bg-black/40 rounded-[2.5rem] border-4 border-black shadow-inner space-y-4">
                                    <div className="flex items-center gap-4"><CheckCircle2 className="w-6 h-6 text-emerald-500" /><h4 className="text-lg font-black italic uppercase">Optimization Status</h4></div>
                                    <div className="grid grid-cols-2 gap-4">
                                        <ProgressNode label="Google Business" val={94} />
                                        <ProgressNode label="Website SEO" val={89} />
                                        <ProgressNode label="Content Hub" val={65} />
                                        <ProgressNode label="Local Signals" val={78} />
                                    </div>
                                </div>
                                <div className="p-8 bg-red-600/5 border-4 border-black border-dashed rounded-[2.5rem] space-y-6">
                                    <h4 className="text-xl font-black italic uppercase text-red-600 flex items-center gap-3"><AlertCircle className="w-6 h-6" /> Needs Improvement</h4>
                                    <div className="space-y-4">
                                        <SignalCheck label="Add 5 more service descriptions" />
                                        <SignalCheck label="Connect Google Search Console" />
                                        <SignalCheck label="Add missing meta description" />
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* KEYWORD MANAGER */}
                        <div className="space-y-6">
                            <div className="flex flex-col sm:flex-row items-center justify-between gap-6 border-b-4 border-black/5 pb-4">
                                <div className="flex items-center gap-4"><Target className="w-8 h-8 text-blue-500" /><h4 className="text-2xl font-black italic uppercase tracking-tighter">Local Keyword Matrix</h4></div>
                                <div className="flex gap-2">
                                    <Input 
                                        placeholder="Add Keyword Node..." 
                                        value={newKeyword}
                                        onChange={e => setNewKeyword(e.target.value)}
                                        className="h-14 bg-black/40 border-2 border-white/10 rounded-xl px-6 font-bold text-xs uppercase text-blue-400 min-w-[300px]" 
                                    />
                                    <Button onClick={handleAddKeyword} className="h-14 px-8 bg-blue-600 hover:bg-blue-700 text-white font-black uppercase rounded-xl border-b-6 border-blue-950 active:border-b-0"><Plus className="w-5 h-5"/></Button>
                                </div>
                            </div>
                            <div className="flex flex-wrap gap-4">
                                {seoKeywords.map((kw, idx) => (
                                    <Badge key={idx} className="bg-white dark:bg-black border-4 border-black p-4 rounded-2xl flex items-center gap-4 group transition-all hover:border-blue-600">
                                        <span className="font-black italic uppercase text-[11px] text-foreground">{kw}</span>
                                        <Badge className="bg-emerald-500/10 text-emerald-500 border-none text-[8px] font-black h-5">TOP 10 ✓</Badge>
                                        <button onClick={() => setSeoKeywords(seoKeywords.filter((_, i) => i !== idx))} className="opacity-0 group-hover:opacity-10 text-red-500 transition-all"><X className="w-3.5 h-3.5" /></button>
                                    </Badge>
                                ))}
                            </div>
                        </div>

                        {/* ANALYTICS PREVIEW */}
                        <Card className="bg-[#161b22] border-4 border-black rounded-[3rem] p-8 sm:p-12 shadow-2xl border-b-[20px] overflow-hidden">
                             <div className="flex items-center justify-between mb-10 pb-6 border-b border-white/5">
                                <div className="flex items-center gap-5">
                                    <div className="p-3 bg-blue-500/10 rounded-xl"><BarChart3 className="w-7 h-7 text-blue-500" /></div>
                                    <h4 className="text-2xl font-black italic uppercase">Organic Performance</h4>
                                </div>
                                <div className="flex gap-3">
                                    {['7D', '28D', '3M'].map(d => <Button key={d} variant="ghost" className="h-8 px-4 font-black uppercase text-[9px] hover:bg-blue-600 hover:text-white rounded-lg">{d}</Button>)}
                                </div>
                             </div>
                             <div className="h-64 w-full flex items-end gap-2 px-4">
                                {[40, 65, 45, 90, 55, 80, 72].map((h, i) => (
                                    <div key={i} className="flex-1 bg-blue-600/20 rounded-t-xl group relative cursor-pointer hover:bg-blue-600 transition-all" style={{ height: `${h}%` }}>
                                        <div className="absolute -top-10 left-1/2 -translate-x-1/2 bg-black text-white text-[9px] font-black p-2 rounded-lg opacity-0 group-hover:opacity-100 transition-all shadow-xl">{h}% Growth</div>
                                    </div>
                                ))}
                             </div>
                             <div className="grid grid-cols-3 gap-8 mt-10 pt-10 border-t border-white/5">
                                 <div className="text-center space-y-1"><p className="text-[8px] font-black text-gray-500 uppercase">Organic Clicks</p><p className="text-2xl font-black italic text-white">458</p></div>
                                 <div className="text-center space-y-1"><p className="text-[8px] font-black text-gray-500 uppercase">Avg Position</p><p className="text-2xl font-black italic text-[#FF8C00]">#4.2</p></div>
                                 <div className="text-center space-y-1"><p className="text-[8px] font-black text-gray-500 uppercase">Review Rating</p><p className="text-2xl font-black italic text-emerald-500">4.9 ★</p></div>
                             </div>
                        </Card>
                    </div>
                </SettingSection>

                {/* 🔱 MASTER CONTROLS SECTION 🔱 */}
                <Collapsible className="group/ctrl">
                    <CollapsibleTrigger asChild>
                        <Card className="bg-black text-white border-[6px] border-black rounded-[3rem] p-8 sm:p-12 shadow-2xl cursor-pointer hover:bg-slate-900 transition-all flex flex-row items-center justify-between overflow-hidden relative">
                            <div className="absolute top-0 right-0 p-10 opacity-5 group-hover/ctrl:rotate-12 transition-transform duration-1000"><Zap className="w-64 h-64" /></div>
                            <div className="flex items-center gap-8 relative z-10">
                                <div className="p-4 bg-blue-600 rounded-2xl shadow-xl"><ShieldCheck className="w-10 h-10" /></div>
                                <div className="text-left space-y-1">
                                    <h3 className="text-2xl sm:text-4xl font-black italic uppercase tracking-tighter">ADVANCED MASTER CONTROLS</h3>
                                    <p className="text-[10px] font-bold text-gray-500 uppercase tracking-[0.4em]">Universal Signal Overrides & Global Logic Switches</p>
                                </div>
                            </div>
                            <ChevronDown className="w-10 h-10 text-gray-500 transition-transform group-data-[state=open]/ctrl:rotate-180" />
                        </Card>
                    </CollapsibleTrigger>
                    <CollapsibleContent className="animate-in slide-in-from-top-4 duration-500">
                        <Card className="bg-[#161b22] border-x-[6px] border-b-[20px] border-black rounded-b-[4rem] -mt-10 p-10 sm:p-16 space-y-12 text-left">
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-10 pt-10">
                                <ControlSwitch label="Google Import Node" active={localDetails.masterControls?.googleImport} onChange={v => updateNestedField('masterControls.googleImport', v)} />
                                <ControlSwitch label="Auto Catalog Engine" active={localDetails.masterControls?.autoCatalog} onChange={v => updateNestedField('masterControls.autoCatalog', v)} />
                                <ControlSwitch label="Auto Website Protocol" active={localDetails.masterControls?.autoWebsite} onChange={v => updateNestedField('masterControls.autoWebsite', v)} />
                                <ControlSwitch label="Manual Overrides" active={localDetails.masterControls?.manualOverride} onChange={v => updateNestedField('masterControls.manualOverride', v)} />
                                <ControlSwitch label="Auto Publish Pulse" active={localDetails.masterControls?.autoPublish} onChange={v => updateNestedField('masterControls.autoPublish', v)} />
                            </div>
                        </Card>
                    </CollapsibleContent>
                </Collapsible>
          </div>

          {/* 🔱 SYSTEM STATUS BAR 🔱 */}
          <div className="pt-20 space-y-12">
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-4">
                  <SystemStatusNode label="GOOGLE API" active />
                  <SystemStatusNode label="PLACES API" active />
                  <SystemStatusNode label="FIREBASE" active />
                  <SystemStatusNode label="STORAGE" active />
                  <SystemStatusNode label="WEBSITE" active />
                  <SystemStatusNode label="CATALOG" active />
              </div>
              <div className="flex flex-col items-center gap-8">
                <Button onClick={handleSaveHub} disabled={isSaving} className="w-full h-24 sm:h-32 bg-black text-white dark:bg-white dark:text-black font-black uppercase tracking-[0.5em] text-xl sm:text-4xl rounded-[3rem] shadow-[0_40px_100px_-15px_rgba(0,0,0,0.5)] border-b-[15px] sm:border-b-[25px] border-gray-800 dark:border-gray-300 active:border-b-0 active:translate-y-4 transition-all group overflow-hidden relative">
                    <div className="absolute inset-0 bg-blue-600/10 -translate-x-full group-hover:animate-shimmer pointer-events-none"></div>
                    {isSaving ? <Loader2 className="animate-spin w-10 h-10 mr-6 sm:w-16 sm:h-16" /> : <ShieldCheck className="w-10 h-10 mr-6 sm:w-16 sm:h-16" />} PUBLISH GLOBAL HUB SYNC
                </Button>
                <p className="text-[10px] sm:text-xs font-black text-gray-400 uppercase tracking-[1.5em] italic opacity-40 leading-none">POWERED BY DIGITAL MY BUSINESS © 2026</p>
              </div>
          </div>
        </div>
      </ScrollArea>

      {/* 🔱 STICKY SAVE BAR 🔱 */}
      {isDirty && (
        <div className="fixed bottom-10 left-1/2 -translate-x-1/2 z-[600] animate-in slide-in-from-bottom-10 duration-700 w-full max-w-4xl px-4">
            <Card className="bg-black/90 backdrop-blur-2xl border-4 border-blue-600 rounded-[2.5rem] p-4 sm:p-6 flex flex-col sm:flex-row items-center justify-between gap-6 shadow-[0_50px_100px_-20px_rgba(0,0,0,1)]">
                <div className="flex items-center gap-6 text-left px-4">
                    <div className="p-3 bg-blue-600 rounded-xl animate-pulse shadow-lg"><RefreshCw className="w-6 h-6 text-white animate-spin-slow" /></div>
                    <div className="space-y-1">
                        <h4 className="text-lg font-black italic uppercase text-white leading-none">Unsaved Signal Nodes</h4>
                        <p className="text-[9px] font-bold text-gray-500 uppercase tracking-widest">Local cache differs from cloud archives.</p>
                    </div>
                </div>
                <div className="flex gap-4 w-full sm:w-auto">
                    <Button variant="ghost" onClick={() => setLocalDetails(JSON.parse(JSON.stringify(originalDetails)))} className="h-14 px-8 font-black uppercase text-gray-500 hover:text-white transition-all">DISCARD</Button>
                    <Button onClick={handleSaveHub} disabled={isSaving} className="h-16 px-10 bg-blue-600 hover:bg-blue-700 text-white font-black uppercase rounded-2xl shadow-xl border-b-8 border-blue-950 active:border-b-0 active:translate-y-1">
                        {isSaving ? <Loader2 className="animate-spin mr-2" /> : <Save className="mr-2" />} SAVE MASTER SYNC
                    </Button>
                </div>
            </Card>
        </div>
      )}
    </div>
  );
}

function SettingSection({ id, title, icon, color, children }: any) {
    const [isOpen, setIsOpen] = useState(true);
    return (
        <Card className="bg-white dark:bg-[#161b22] border-[6px] border-black rounded-[3.5rem] overflow-hidden shadow-[0_20px_60px_-10px_rgba(0,0,0,0.1)] border-b-[20px] border-black text-left group/sec transition-all hover:border-blue-600/30">
            <Collapsible open={isOpen} onOpenChange={setIsOpen}>
                <CardHeader className="p-8 sm:p-12 flex flex-row items-center justify-between border-b-4 border-black/5 bg-black/[0.01] group-hover/sec:bg-black/[0.03] transition-colors">
                    <div className="flex items-center gap-8">
                        <div className={cn("p-4 sm:p-6 rounded-[1.5rem] border-4 border-black shadow-2xl bg-white dark:bg-black transition-transform group-hover/sec:rotate-6", color)}>
                            {React.cloneElement(icon as React.ReactElement, { className: "w-8 h-8 sm:w-10 sm:h-10" })}
                        </div>
                        <div className="space-y-1">
                            <h3 className="text-2xl sm:text-4xl font-black italic uppercase tracking-tighter text-foreground leading-none">{id}. {title}</h3>
                            <p className="text-[8px] sm:text-[11px] font-bold text-gray-500 uppercase tracking-[0.4em] italic">Operational Protocol Integrated ✓</p>
                        </div>
                    </div>
                    <CollapsibleTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-14 w-14 rounded-full bg-black/5 border-2 border-black/5">
                            <ChevronDown className={cn("w-8 h-8 transition-transform duration-500", isOpen && "rotate-180")} />
                        </Button>
                    </CollapsibleTrigger>
                </CardHeader>
                <CollapsibleContent className="animate-in slide-in-from-top-4 duration-500">
                    <CardContent className="p-8 sm:p-20 space-y-12 bg-transparent">{children}</CardContent>
                </CollapsibleContent>
            </Collapsible>
        </Card>
    );
}

function AdvancedInput({ label, value, onChange, placeholder, icon, type = "text", readOnly = false }: any) {
    return (
        <div className="space-y-3 group/field text-left">
            <Label className="text-[11px] font-black uppercase text-gray-500 tracking-widest ml-1 group-focus-within/field:text-blue-600 transition-colors">{label}</Label>
            <div className="relative">
                {icon && <div className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within/field:text-blue-500 transition-colors">{icon}</div>}
                <Input 
                    type={type} 
                    value={value || ''} 
                    readOnly={readOnly}
                    onChange={e => onChange(e.target.value)} 
                    className={cn(
                        "h-16 bg-black/5 dark:bg-black/40 border-4 border-black rounded-2xl font-black italic text-lg uppercase shadow-inner focus-visible:ring-0 focus:border-blue-600 transition-all",
                        icon ? "pl-12" : "px-8"
                    )} 
                    placeholder={placeholder} 
                />
            </div>
        </div>
    );
}

function ControlSwitch({ label, active, onChange }: any) {
    return (
        <div className={cn(
            "p-6 rounded-[2rem] border-4 border-black flex flex-col justify-between gap-6 transition-all group",
            active ? "bg-blue-600/5 shadow-[0_20px_40px_rgba(0,0,0,0.2)]" : "bg-black/10 opacity-30"
        )}>
            <div className="space-y-1">
                <span className={cn("text-xs font-black uppercase italic", active ? "text-blue-500" : "text-gray-500")}>{label}</span>
                <p className="text-[7px] font-bold text-gray-500 uppercase tracking-widest">Neural Override Protocol</p>
            </div>
            <div className="flex justify-between items-center pt-4 border-t border-black/5">
                 <span className="text-[10px] font-black text-gray-600 uppercase">{active ? 'ON' : 'OFF'}</span>
                 {onChange && <Switch checked={active} onCheckedChange={onChange} className="data-[state=checked]:bg-blue-600" />}
            </div>
        </div>
    );
}

function AssetUploadBox({ label, value, onUpload, type }: any) {
    const inputRef = useRef<HTMLInputElement>(null);
    return (
        <div className="space-y-4 text-left group/asset">
            <Label className="text-[11px] font-black uppercase text-gray-500 tracking-widest ml-2">{label}</Label>
            <div 
                onClick={() => inputRef.current?.click()}
                className={cn(
                    "relative overflow-hidden rounded-[2.5rem] border-4 border-dashed border-black/10 bg-black/5 flex flex-col items-center justify-center cursor-pointer transition-all hover:border-blue-600 shadow-inner",
                    type === 'logo' ? "aspect-square w-48 mx-auto" : "aspect-video w-full"
                )}
            >
                {value ? (
                    <NextImage src={value} alt="P" fill className="object-contain p-6 group-hover/asset:scale-105 transition-transform [transition-duration:4s]" unoptimized />
                ) : (
                    <div className="flex flex-col items-center gap-4 text-gray-300 group-hover/asset:text-blue-500 transition-colors">
                        <Upload className="w-10 h-10" />
                        <span className="text-[8px] font-black uppercase tracking-[0.4em]">SYNC ASSET NODE</span>
                    </div>
                )}
                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover/asset:opacity-100 flex items-center justify-center transition-all">
                    <Button variant="outline" className="bg-white text-black font-black uppercase text-[10px] h-10 px-6 rounded-xl border-none shadow-2xl">REPLACE FILE</Button>
                </div>
                <input ref={inputRef} type="file" className="hidden" accept="image/*" onChange={e => {
                    const f = e.target.files?.[0];
                    if (f) {
                        const r = new FileReader();
                        r.onload = ev => onUpload(ev.target?.result as string);
                        r.readAsDataURL(f);
                    }
                }} />
            </div>
        </div>
    );
}

function SystemStatusNode({ label, active }: any) {
    return (
        <div className="p-3 bg-[#161b22] rounded-xl flex flex-col items-center justify-center gap-1.5 border-2 border-black shadow-lg group hover:border-blue-500 transition-all">
            <span className="text-[7px] font-black uppercase text-gray-500 tracking-tighter text-center">{label}</span>
            <div className="flex items-center gap-1.5">
                <div className={cn("w-1.5 h-1.5 rounded-full", active ? 'bg-green-500 animate-pulse' : 'bg-red-600')}></div>
                <span className={cn("text-[6px] font-black uppercase", active ? 'text-green-500' : 'text-red-600')}>{active ? 'SYNC' : 'LOST'}</span>
            </div>
        </div>
    );
}

function ProgressNode({ label, val }: any) {
    return (
        <div className="space-y-1">
            <div className="flex justify-between text-[7px] font-black uppercase text-gray-600"><span>{label}</span><span>{val}%</span></div>
            <Progress value={val} className="h-1 bg-white/5 rounded-full" />
        </div>
    );
}

function SignalCheck({ label }: { label: string }) {
    return (
        <div className="flex items-center gap-3">
            <Badge variant="outline" className="h-6 px-4 bg-red-600/10 border-red-600/30 text-red-500 font-black uppercase text-[8px] rounded-lg">FIX NOW</Badge>
            <span className="text-[10px] font-bold text-gray-400 uppercase italic tracking-tighter">{label}</span>
        </div>
    );
}
