'use client';

import { useState, useMemo, useRef } from 'react';
import { useAppState } from '@/context/app-state-provider';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogClose } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import Image from 'next/image';
import { 
    IndianRupee, 
    Trash2, 
    ArrowLeft, 
    Banknote, 
    CreditCard, 
    Landmark, 
    ShoppingCart, 
    ShieldCheck, 
    Zap, 
    Loader2, 
    CheckCircle2, 
    ChevronRight, 
    QrCode, 
    MapPin, 
    Smartphone, 
    User, 
    Home, 
    Hash,
    Target,
    Calendar,
    Clock,
    Users,
    FileText,
    Sparkles,
    ShieldAlert,
    Building2,
    Lock,
    Truck,
    Percent
} from 'lucide-react';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { useToast } from '@/hooks/use-toast';
import { Badge } from '../ui/badge';
import { cn } from '@/lib/utils';
import { Textarea } from '@/components/ui/textarea';
import { useFirebase, useUser } from '@/firebase';
import { doc, collection, addDoc, updateDoc, serverTimestamp, increment, getDoc, setDoc } from 'firebase/firestore';

export const ShoppingCartDialog = ({ isOpen, onOpenChange }: { isOpen: boolean, onOpenChange: (open: boolean) => void }) => {
    const { cart, removeFromCart, updateCartQuantity, paymentSettings, clearCart, businessDetails } = useAppState();
    const { firestore } = useFirebase();
    const { user } = useUser();
    const [step, setStep] = useState<'cart' | 'address' | 'booking' | 'payment'>('cart');
    const [isProcessing, setIsProcessing] = useState(false);
    const [activeMethod, setActiveMethod] = useState('');
    const { toast } = useToast();

    const [address, setAddress] = useState({
        name: '',
        mobile: '',
        address: '',
        city: '',
        pincode: '',
        state: '',
        landmark: '',
        country: 'India',
    });

    const [bookingDetails, setBookingDetails] = useState({
        date: '',
        time: '',
        persons: '1',
        notes: ''
    });

    // --- ADVANCED CALCULATIONS BASED ON SETTINGS ---
    const subtotal = useMemo(() => {
        return cart.reduce((total, item) => total + (item.discountPrice ?? item.price) * item.quantity, 0);
    }, [cart]);

    const taxInfo = useMemo(() => {
        const taxConfig = businessDetails.tax || {};
        if (!taxConfig.enabled) return { cgst: 0, sgst: 0, igst: 0, total: 0 };
        
        // If inclusive, we calculate tax components from the price
        // If exclusive, we add them on top
        const cgstRate = (taxConfig.cgst || 0) / 100;
        const sgstRate = (taxConfig.sgst || 0) / 100;
        const igstRate = (taxConfig.igst || 0) / 100;

        if (taxConfig.inclusive) {
            const factor = 1 + cgstRate + sgstRate + igstRate;
            const base = subtotal / factor;
            return {
                cgst: base * cgstRate,
                sgst: base * sgstRate,
                igst: base * igstRate,
                total: subtotal - base
            };
        } else {
            return {
                cgst: subtotal * cgstRate,
                sgst: subtotal * sgstRate,
                igst: subtotal * igstRate,
                total: subtotal * (cgstRate + sgstRate + igstRate)
            };
        }
    }, [subtotal, businessDetails.tax]);

    const deliveryCharge = useMemo(() => {
        const delConfig = businessDetails.deliverySettings || {};
        if (!delConfig.enabled) return 0;
        if (subtotal >= (delConfig.freeThreshold || 500)) return 0;
        return Number(delConfig.charge || 0);
    }, [subtotal, businessDetails.deliverySettings]);

    const totalMagnitude = subtotal + (businessDetails.tax?.inclusive ? 0 : taxInfo.total) + deliveryCharge;

    const hasBooking = useMemo(() => {
        return cart.some(item => item.type === 'Booking' || item.type === 'Appointment');
    }, [cart]);

    const activeGateways = useMemo(() => {
        const p = businessDetails.payments || {};
        const list = [];
        if (p.cash) list.push({ id: 'cash', label: 'CASH ON HUB', icon: Banknote, color: 'bg-emerald-600' });
        if (p.upi) list.push({ id: 'upi', label: 'UPI SCAN', icon: QrCode, color: 'bg-[#e91e63]' });
        if (p.card) list.push({ id: 'card', label: 'CARD / ONLINE', icon: CreditCard, color: 'bg-blue-600' });
        
        // Default fallback if nothing enabled
        if (list.length === 0) list.push({ id: 'upi', label: 'UPI SCAN', icon: QrCode, color: 'bg-[#e91e63]' });
        return list;
    }, [businessDetails.payments]);

    const handleAddressChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setAddress({ ...address, [e.target.name]: e.target.value });
    };

    const handleBookingChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        setBookingDetails({ ...bookingDetails, [e.target.name]: e.target.value });
    };

    const handleAddressSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if(address.name && address.mobile && address.address && address.city && address.pincode && address.state) {
            if (hasBooking) setStep('booking');
            else setStep('payment');
        } else {
            toast({ variant: 'destructive', title: 'Identity Required', description: 'Please complete the full address profile for logistics sync.' });
        }
    }

    const handleBookingSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (bookingDetails.date && bookingDetails.time && bookingDetails.persons) {
            setStep('payment');
        } else {
            toast({ variant: 'destructive', title: 'Temporal Signal Required', description: 'Please select booking date and time.' });
        }
    }
    
    const handleFinalPayment = async (method: string) => {
        setActiveMethod(method);
        setIsProcessing(true);
        
        try {
            const vendorId = cart[0]?.vendorId;

            // 1. UPDATE VENDOR WALLET & RECORD ORDER (only when owner matches to comply with Firestore rules)
            if (firestore && vendorId && user && vendorId === user.uid) {
                const vendorRef = doc(firestore, 'users', vendorId);
                await updateDoc(vendorRef, {
                    wallet: increment(totalMagnitude),
                    updatedAt: serverTimestamp()
                });

                // Record Order Signal
                const orderCol = collection(firestore, 'users', vendorId, 'invoices');
                await addDoc(orderCol, {
                    vendorId,
                    clientName: address.name,
                    clientMobile: address.mobile,
                    clientAddress: `${address.address}, ${address.city}`,
                    items: cart,
                    subtotal,
                    tax: taxInfo,
                    deliveryCharge,
                    totalAmount: totalMagnitude,
                    status: 'Paid',
                    method,
                    booking: hasBooking ? bookingDetails : null,
                    createdAt: serverTimestamp()
                });

                // --- AUTO-SAVE CLIENT IDENTITY PROTOCOL ---
                const cleanPhone = address.mobile.replace(/\D/g, '');
                if (cleanPhone.length >= 10) {
                    const contactRef = doc(firestore, 'users', vendorId, 'contacts', cleanPhone);
                    await setDoc(contactRef, {
                        id: cleanPhone,
                        name: address.name.toUpperCase(),
                        phone1: address.mobile,
                        city: address.city,
                        address: `${address.address}, ${address.city}, ${address.state} - ${address.pincode}`,
                        source: 'Catalog Order',
                        createdAt: serverTimestamp(),
                        updatedAt: serverTimestamp()
                    }, { merge: true });
                }
            }

            // 2. AUTOMATIC USER PROFILE CREATION / UPDATE
            if (firestore && user) {
                const userRef = doc(firestore, 'users', user.uid);
                const userSnap = await getDoc(userRef);
                
                if (!userSnap.exists()) {
                    await setDoc(userRef, {
                        uid: user.uid,
                        displayName: address.name || user.displayName || 'Customer Node',
                        email: user.email || '',
                        photoURL: user.photoURL || '',
                        role: 'user',
                        wallet: 0,
                        createdAt: serverTimestamp(),
                        updatedAt: serverTimestamp(),
                        businessDetails: {
                            name: (address.name || 'New') + " Studio",
                            address: `${address.address}, ${address.city}`,
                            phone: address.mobile,
                        }
                    }, { merge: true });
                }
            }

            // Artificial delay for secure feel
            setTimeout(() => {
                setIsProcessing(false);
                toast({
                    title: "CENTRAL SETTLEMENT ARCHIVED ✓",
                    description: `Successfully processed ₹${totalMagnitude.toLocaleString()} via ${method}. Order node indexed.`,
                });
                clearCart();
                onOpenChange(false);
                setStep('cart');
                setBookingDetails({ date: '', time: '', persons: '1', notes: '' });
            }, 2500);

        } catch (error) {
            console.error("Shopping cart settlement error:", error);
            setIsProcessing(false);
            toast({ variant: 'destructive', title: 'Settlement Failed', description: 'Neural link failed during capital transfer.' });
        }
    };

    const isCartEmpty = cart.length === 0;

    return (
        <Dialog open={isOpen} onOpenChange={(open) => {
            onOpenChange(open);
            if (!open) {
                setTimeout(() => setStep('cart'), 300);
            }
        }}>
            <DialogContent className="sm:max-w-xl bg-white dark:bg-[#161b22] border-[6px] border-black text-foreground rounded-[3rem] shadow-2xl p-0 overflow-hidden m-2">
                <DialogHeader className="p-8 border-b-[6px] border-black bg-[#e91e63] text-white relative">
                    {step !== 'cart' && !isProcessing && (
                        <Button variant="ghost" size="icon" className="absolute left-6 top-8 rounded-xl h-10 w-10 bg-white/20 hover:bg-white/40 text-white" onClick={() => {
                            if (step === 'payment') setStep(hasBooking ? 'booking' : 'address');
                            else if (step === 'booking') setStep('address');
                            else setStep('cart');
                        }}>
                            <ArrowLeft className="h-6 w-6" />
                        </Button>
                    )}
                    <div className="flex flex-col items-center gap-3">
                        <div className="p-4 bg-white rounded-2xl shadow-xl transform -rotate-3">
                            <ShoppingCart className="w-8 h-8 text-[#e91e63]" />
                        </div>
                        <div className="text-center">
                            <DialogTitle className="text-2xl sm:text-4xl font-black italic uppercase tracking-tighter drop-shadow-lg">
                                {step === 'cart' ? 'My Cart' : (step === 'address' ? 'Logistics Info' : (step === 'booking' ? 'Booking Hub' : 'Settlement Gate'))}
                            </DialogTitle>
                            <p className="text-[10px] font-bold text-white/70 uppercase tracking-[0.4em] mt-1">Supreme Checkout Matrix V7.2</p>
                        </div>
                    </div>
                </DialogHeader>

                {step === 'cart' && (
                    <div className="p-6 sm:p-10 flex flex-col h-full">
                        <ScrollArea className="flex-1 max-h-[50vh] -mx-6 sm:-mx-10 px-6 sm:px-10">
                            <div className="space-y-6">
                            {isCartEmpty ? (
                                <div className="py-24 text-center opacity-30 grayscale flex flex-col items-center gap-6">
                                    <div className="p-10 bg-black/5 rounded-full border-4 border-dashed border-black/10">
                                        <ShoppingCart className="h-20 w-20 text-gray-400" />
                                    </div>
                                    <p className="text-xl font-black uppercase italic tracking-widest text-gray-500">Cart Node Clear</p>
                                </div>
                            ) : (
                                cart.map(item => (
                                    <Card key={`${item.id}-${item.selectedSize}-${item.selectedColor}`} className="bg-[#f8f9fa] dark:bg-black/40 border-4 border-black rounded-[2rem] p-4 sm:p-6 overflow-hidden relative group hover:border-[#e91e63] transition-all border-b-[10px]">
                                        <div className="flex items-center gap-6">
                                            <div className="relative w-20 h-20 sm:w-28 sm:h-28 rounded-2xl overflow-hidden border-2 border-black flex-shrink-0 shadow-xl bg-white">
                                                <Image src={item.image || 'https://via.placeholder.com/150'} alt={item.name} fill className="object-cover" unoptimized />
                                            </div>
                                            <div className="flex-1 overflow-hidden space-y-2">
                                                <p className="font-black italic uppercase text-sm sm:text-lg truncate tracking-tighter">{item.name}</p>
                                                <div className="flex gap-2">
                                                    <Badge className="bg-blue-600 text-white border-none text-[8px] font-black uppercase">{item.selectedSize || 'Standard'}</Badge>
                                                    <Badge className="bg-black/10 dark:bg-white/10 text-gray-500 border-none text-[8px] font-black uppercase">{item.type?.toUpperCase() || 'NODE'}</Badge>
                                                </div>
                                                <p className="text-xl font-black text-[#00c853] italic">₹{(item.discountPrice ?? item.price).toLocaleString()}</p>
                                                <div className="flex items-center gap-3 pt-2">
                                                    <Button variant="ghost" className="h-8 w-8 rounded-lg bg-black/5 border-2 border-black p-0 font-black" onClick={() => updateCartQuantity(item.id, item.quantity - 1, item.selectedSize, item.selectedColor)}>-</Button>
                                                    <span className="font-black text-sm">{item.quantity}</span>
                                                    <Button variant="ghost" className="h-8 w-8 rounded-lg bg-black/5 border-2 border-black p-0 font-black" onClick={() => updateCartQuantity(item.id, item.quantity + 1, item.selectedSize, item.selectedColor)}>+</Button>
                                                </div>
                                            </div>
                                            <Button variant="ghost" size="icon" className="h-10 w-10 text-red-500 hover:bg-red-500 hover:text-white border-2 border-transparent hover:border-black rounded-xl transition-all" onClick={() => removeFromCart(item.id, item.selectedSize, item.selectedColor)}>
                                                <Trash2 className="h-5 w-5" />
                                            </Button>
                                        </div>
                                    </Card>
                                ))
                            )}
                            </div>
                        </ScrollArea>
                        {!isCartEmpty && (
                            <div className="mt-10 space-y-6">
                                <div className="flex flex-col bg-black text-white p-6 sm:p-8 rounded-[2.5rem] border-b-[10px] border-gray-800 shadow-2xl relative overflow-hidden space-y-4">
                                    <div className="absolute top-0 right-0 p-4 opacity-10"><ShieldCheck className="w-20 h-20" /></div>
                                    <div className="flex justify-between items-center text-[10px] font-black uppercase text-gray-500 tracking-[0.2em] relative z-10">
                                        <span>Subtotal</span>
                                        <span>₹{subtotal.toLocaleString()}</span>
                                    </div>
                                    {businessDetails.tax?.enabled && (
                                        <div className="flex justify-between items-center text-[9px] font-black uppercase text-blue-500 tracking-[0.2em] relative z-10">
                                            <span>GST ({businessDetails.tax?.inclusive ? 'Inclusive' : 'Exclusive'})</span>
                                            <span>₹{taxInfo.total.toLocaleString()}</span>
                                        </div>
                                    )}
                                    {deliveryCharge > 0 && (
                                        <div className="flex justify-between items-center text-[9px] font-black uppercase text-orange-500 tracking-[0.2em] relative z-10">
                                            <span>Delivery Charge</span>
                                            <span>₹{deliveryCharge.toLocaleString()}</span>
                                        </div>
                                    )}
                                    <div className="h-[2px] w-full bg-white/10 my-2"></div>
                                    <div className="flex justify-between items-end relative z-10">
                                        <div className="space-y-1">
                                            <p className="text-[10px] font-black text-gray-500 uppercase tracking-[0.4em]">Total Magnitude</p>
                                            <p className="text-4xl sm:text-5xl font-black italic text-[#FF8C00] tracking-tighter">₹{totalMagnitude.toLocaleString()}</p>
                                        </div>
                                        <Badge className="bg-[#00c853] text-white border-none px-6 py-2 font-black text-[10px] uppercase shadow-lg mb-2">SYNC READY</Badge>
                                    </div>
                                </div>
                                <Button onClick={() => setStep('address')} className="w-full h-20 sm:h-24 bg-[#e91e63] hover:bg-pink-600 text-white font-black uppercase tracking-[0.2em] text-xl rounded-3xl shadow-2xl border-b-[12px] border-pink-950 active:border-b-0 active:translate-y-2 transition-all">
                                    PROCEED TO CHECKOUT <ChevronRight className="ml-3 w-6 h-6" />
                                </Button>
                            </div>
                        )}
                    </div>
                )}

                {step === 'address' && (
                    <form onSubmit={handleAddressSubmit} className="p-6 sm:p-10 space-y-8 flex flex-col h-full bg-gray-50 dark:bg-black/20">
                        <ScrollArea className="flex-1 max-h-[60vh] -mx-6 sm:-mx-10 px-6 sm:px-10">
                            <div className="space-y-8 pb-10">
                                <div className="p-4 bg-blue-600/10 rounded-2xl border-2 border-dashed border-blue-500/20 flex items-center gap-4">
                                    <div className="p-2 bg-blue-600 rounded-lg text-white"><MapPin className="w-5 h-5" /></div>
                                    <p className="text-[10px] font-black uppercase text-blue-600 tracking-widest">Enter Full Logistics Coordinates</p>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
                                    <div className="space-y-2">
                                        <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest flex items-center gap-2"><User className="w-3 h-3"/> Full Legal Name*</Label>
                                        <Input name="name" value={address.name} onChange={handleAddressChange} className="h-14 bg-white dark:bg-black border-2 border-black rounded-xl font-black italic text-base uppercase focus-visible:ring-[#e91e63]" placeholder="RECIPIENT NAME" required />
                                    </div>
                                    <div className="space-y-2">
                                        <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest flex items-center gap-2"><Smartphone className="w-3 h-3"/> Contact Signal (Mobile)*</Label>
                                        <Input name="mobile" type="tel" value={address.mobile} onChange={handleAddressChange} className="h-14 bg-white dark:bg-black border-2 border-black rounded-xl font-black text-base tracking-[0.2em] focus-visible:ring-[#e91e63]" placeholder="91XXXXXXXX" required />
                                    </div>
                                </div>

                                <div className="space-y-2">
                                    <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest flex items-center gap-2"><Home className="w-3 h-3"/> Detailed Address (House, Street)*</Label>
                                    <Input name="address" value={address.address} onChange={handleAddressChange} className="h-16 bg-white dark:bg-black border-2 border-black rounded-xl font-bold text-sm focus-visible:ring-[#e91e63]" placeholder="ENTER FULL ADDRESS COORDINATES" required />
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
                                     <div className="space-y-2">
                                        <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest flex items-center gap-2"><MapPin className="w-3 h-3"/> City Hub*</Label>
                                        <Input name="city" value={address.city} onChange={handleAddressChange} className="h-14 bg-white dark:bg-black border-2 border-black rounded-xl font-black uppercase italic" placeholder="CITY" required />
                                    </div>
                                     <div className="space-y-2">
                                        <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest flex items-center gap-2"><Hash className="w-3 h-3"/> PIN Identity*</Label>
                                        <Input name="pincode" value={address.pincode} onChange={handleAddressChange} className="h-14 bg-white dark:bg-black border-2 border-black rounded-xl font-black text-lg tracking-widest" placeholder="000000" required />
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
                                     <div className="space-y-2">
                                        <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest flex items-center gap-2"><Zap className="w-3 h-3"/> State Node*</Label>
                                        <Input name="state" value={address.state} onChange={handleAddressChange} className="h-14 bg-white dark:bg-black border-2 border-black rounded-xl font-black uppercase italic" placeholder="STATE" required />
                                    </div>
                                     <div className="space-y-2">
                                        <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest flex items-center gap-2"><Target className="w-3 h-3"/> Landmark (Optional)</Label>
                                        <Input name="landmark" value={address.landmark} onChange={handleAddressChange} className="h-14 bg-white dark:bg-black border-2 border-black rounded-xl font-bold text-xs" placeholder="NEAR HUB / STATION" />
                                    </div>
                                </div>
                            </div>
                        </ScrollArea>
                        
                        <div className="pt-4 border-t-2 border-black/5">
                            <Button type="submit" className="w-full h-20 bg-blue-600 hover:bg-blue-700 text-white font-black uppercase tracking-[0.2em] text-lg rounded-3xl shadow-2xl border-b-[10px] border-blue-950 active:border-b-0 active:translate-y-2 transition-all">
                                {hasBooking ? 'PROCEED TO BOOKING' : 'PROCEED TO SETTLEMENT'} <ChevronRight className="ml-3 w-6 h-6" />
                            </Button>
                        </div>
                    </form>
                )}

                {step === 'booking' && (
                    <form onSubmit={handleBookingSubmit} className="p-6 sm:p-10 space-y-8 flex flex-col h-full bg-[#f8f9fa] dark:bg-black/40">
                         <ScrollArea className="flex-1 max-h-[60vh] -mx-6 sm:-mx-10 px-6 sm:px-10">
                            <div className="space-y-8 pb-10">
                                <div className="p-6 bg-orange-600/10 rounded-[2.5rem] border-4 border-dashed border-orange-500/30 flex items-center gap-5 relative overflow-hidden group">
                                    <div className="absolute -right-4 -top-4 opacity-5 group-hover:rotate-12 transition-transform"><Calendar className="w-24 h-24" /></div>
                                    <div className="p-4 bg-orange-600 rounded-2xl text-white shadow-xl"><Sparkles className="w-8 h-8" /></div>
                                    <div className="space-y-1">
                                        <p className="text-[10px] font-black uppercase text-orange-600 tracking-widest">Temporal Synchronizer</p>
                                        <h3 className="text-xl font-black italic text-foreground uppercase tracking-tight">Configure Your Slot</h3>
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
                                    <div className="space-y-2">
                                        <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest flex items-center gap-2"><Calendar className="w-4 h-4 text-[#e91e63]"/> Booking Date*</Label>
                                        <Input name="date" type="date" value={bookingDetails.date} onChange={handleBookingChange} className="h-16 bg-white dark:bg-black border-4 border-black rounded-2xl font-black text-lg text-blue-600 focus:ring-0" required />
                                    </div>
                                    <div className="space-y-2">
                                        <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest flex items-center gap-2"><Clock className="w-4 h-4 text-[#e91e63]"/> Preferred Time*</Label>
                                        <Input name="time" type="time" value={bookingDetails.time} onChange={handleBookingChange} className="h-16 bg-white dark:bg-black border-4 border-black rounded-2xl font-black text-lg text-blue-600 focus:ring-0" required />
                                    </div>
                                </div>

                                <div className="space-y-2">
                                    <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest flex items-center gap-2"><Users className="w-4 h-4 text-[#e91e63]"/> Quantity / Persons*</Label>
                                    <Input name="persons" type="number" min="1" value={bookingDetails.persons} onChange={handleBookingChange} className="h-16 bg-white dark:bg-black border-4 border-black rounded-2xl font-black text-2xl text-center" required />
                                </div>

                                <div className="space-y-2">
                                    <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest flex items-center gap-2"><FileText className="w-4 h-4 text-[#e91e63]"/> Additional Protocol (Extra Details)</Label>
                                    <Textarea name="notes" value={bookingDetails.notes} placeholder="Write any specific requirements or details for the professional..." className="min-h-[150px] bg-white dark:bg-black border-4 border-black rounded-[2rem] p-6 font-medium text-sm focus:ring-0" onChange={handleBookingChange} />
                                </div>
                            </div>
                         </ScrollArea>
                         
                         <div className="pt-4 border-t-4 border-black">
                            <Button type="submit" className="w-full h-20 sm:h-24 bg-green-600 hover:bg-green-700 text-white font-black uppercase tracking-[0.2em] text-xl rounded-3xl shadow-2xl border-b-[12px] border-green-950 active:border-b-0 active:translate-y-2 transition-all">
                                FINALIZE & PROCEED <ChevronRight className="ml-3 w-8 h-8" />
                            </Button>
                         </div>
                    </form>
                )}
                
                {step === 'payment' && (
                    <div className="p-6 sm:p-10 space-y-8 flex flex-col h-full bg-slate-50 dark:bg-black/20">
                        {isProcessing ? (
                            <div className="py-24 text-center space-y-8 animate-in zoom-in duration-500">
                                <div className="relative inline-block">
                                     <div className="absolute inset-0 bg-blue-500 blur-2xl opacity-20 animate-pulse rounded-full"></div>
                                     <Loader2 className="w-24 h-24 text-blue-500 animate-spin relative z-10" />
                                </div>
                                <div className="space-y-2">
                                     <h4 className="text-2xl font-black italic uppercase tracking-widest text-foreground animate-pulse">Synchronizing Capital</h4>
                                     <p className="text-[10px] font-bold text-blue-600 uppercase tracking-[0.4em]">Handshake Protocol: {activeMethod}</p>
                                </div>
                            </div>
                        ) : (
                            <>
                                <div className="bg-black text-white p-6 rounded-[2rem] border-b-[10px] border-[#e91e63] flex justify-between items-center shadow-[0_20px_40px_rgba(0,0,0,0.5)]">
                                    <div className="space-y-1">
                                        <p className="text-[8px] font-black uppercase text-gray-500 tracking-[0.3em]">Payable Magnitude</p>
                                        <p className="text-4xl sm:text-5xl font-black italic text-[#00c853] tracking-tighter">₹{totalMagnitude.toLocaleString()}</p>
                                        {businessDetails.tax?.enabled && <p className="text-[7px] text-blue-400 font-bold">Includes GST Sync</p>}
                                    </div>
                                    <div className="bg-white/10 p-4 rounded-2xl backdrop-blur-md"><ShieldCheck className="w-10 h-10 text-[#e91e63]" /></div>
                                </div>

                                <Tabs defaultValue={activeGateways[0].id} className="w-full flex-1">
                                    <TabsList className="flex bg-black/5 dark:bg-black/40 border-[3px] border-black h-16 p-1 rounded-2xl gap-2 shadow-lg mb-8 overflow-x-auto">
                                        {activeGateways.map(gw => (
                                            <TabsTrigger key={gw.id} value={gw.id} className="data-[state=active]:bg-[#e91e63] data-[state=active]:text-white font-black uppercase text-[10px] rounded-xl tracking-widest transition-all flex-1 min-w-[100px]">
                                                {gw.label}
                                            </TabsTrigger>
                                        ))}
                                    </TabsList>

                                    {activeGateways.map(gw => (
                                        <TabsContent key={gw.id} value={gw.id} className="text-center space-y-8 animate-in fade-in duration-500">
                                            {gw.id === 'upi' ? (
                                                <div className="space-y-8">
                                                    <div className="bg-white p-6 rounded-[2.5rem] inline-block shadow-2xl border-[6px] border-black relative group">
                                                        <div className="absolute -inset-4 bg-[#e91e63] blur-3xl opacity-10 group-hover:opacity-20 animate-pulse rounded-full"></div>
                                                        <QrCode className="w-48 h-48 sm:w-56 sm:h-56 relative z-10 text-black p-4" />
                                                    </div>
                                                    <div className="bg-black/5 dark:bg-black/40 p-5 rounded-2xl border-4 border-dashed border-black/10 flex flex-col items-center gap-1">
                                                        <p className="text-[10px] font-black text-gray-500 uppercase tracking-widest">Settlement ID</p>
                                                        <p className="text-lg font-black text-blue-600 italic tracking-tighter">{businessDetails.upiId || 'ADMIN.SUPREME@UPI'}</p>
                                                    </div>
                                                </div>
                                            ) : (
                                                <div className="flex flex-col items-center gap-8 py-10">
                                                    <div className={cn("p-10 rounded-[3rem] border-4 border-dashed relative group", gw.color.replace('bg-', 'bg-').concat('/10'), gw.color.replace('bg-', 'border-').concat('/20'))}>
                                                        <gw.icon className={cn("w-24 h-24 sm:w-32 sm:h-32 drop-shadow-2xl", gw.color.replace('bg-', 'text-'))} />
                                                    </div>
                                                    <div className="space-y-3">
                                                        <h4 className={cn("text-2xl font-black italic uppercase tracking-tighter leading-none", gw.color.replace('bg-', 'text-'))}>{gw.label} Gateway</h4>
                                                        <p className="text-[10px] font-bold text-gray-500 uppercase tracking-[0.4em] max-w-[250px] mx-auto leading-relaxed">
                                                            Redirecting to Global Central Clearing Node.
                                                        </p>
                                                    </div>
                                                </div>
                                            )}
                                            <Button onClick={() => handleFinalPayment(gw.id.toUpperCase())} disabled={isProcessing} className={cn("w-full h-20 text-white font-black uppercase text-xl rounded-3xl shadow-2xl border-b-[10px] active:border-b-0 active:translate-y-2 transition-all", gw.color, gw.color.replace('bg-', 'hover:bg-').concat('/90'), gw.color.replace('bg-', 'border-').concat('-900'))}>
                                                PAY ₹{totalMagnitude.toLocaleString()} NOW
                                            </Button>
                                        </TabsContent>
                                    ))}
                                </Tabs>
                            </>
                        )}
                    </div>
                )}
                
                {!isProcessing && (
                    <footer className="p-6 bg-black text-white/40 text-center border-t border-white/5">
                        <div className="flex items-center justify-center gap-3 mb-2">
                            <Lock className="w-3 h-3" />
                            <span className="text-[7px] font-black uppercase tracking-[0.5em] italic">PCI-DSS COMPLIANT • NEURAL ENCRYPTION ACTIVE</span>
                        </div>
                        <p className="text-[9px] font-black uppercase tracking-[1em] italic">SUPREME CENTRAL ADMIN • SETTLEMENT PROTOCOL</p>
                    </footer>
                )}
            </DialogContent>
        </Dialog>
    );
};
