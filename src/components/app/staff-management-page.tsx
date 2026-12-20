
'use client';

import React, { useState, useMemo, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { useFirebase, useUser, useCollection, useMemoFirebase } from '@/firebase';
import { collection, doc, updateDoc, deleteDoc, setDoc } from 'firebase/firestore';
import { Skeleton } from '@/components/ui/skeleton';
import { Plus, Edit, Trash2, Upload, User as UserIcon, X, Lock, Key, Users2, ShieldCheck, CheckCircle2, Loader2, Briefcase, Zap, Clock } from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';
import { menuData } from '@/lib/menu-data';
import { Switch } from '@/components/ui/switch';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import Image from 'next/image';

type Operator = {
  id: string;
  name: string;
  mobile: string;
  email: string;
  pin: string;
  photo?: string;
  position: string;
  specialization: string;
  waitStatus: 'Available' | 'Occupied' | 'Away';
  permissions?: string[];
  userId: string;
};

export default function StaffManagementPage() {
  const { firestore, areServicesAvailable } = useFirebase();
  const { user, isUserLoading } = useUser();
  const { toast } = useToast();

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingOperator, setEditingOperator] = useState<Operator | null>(null);

  const staffCollectionRef = useMemoFirebase(() => {
    if (!firestore || !user || !areServicesAvailable) return null;
    try {
        return collection(firestore, 'users', user.uid, 'staff');
    } catch (e) { console.error("Staff collection ref error:", e); return null; }
  }, [firestore, user, areServicesAvailable]);

  const { data: operators, isLoading: isLoadingOperators } = useCollection<Operator>(staffCollectionRef);

  const openAddForm = () => {
    setEditingOperator(null);
    setIsFormOpen(true);
  };

  const openEditForm = (operator: Operator) => {
    setEditingOperator(operator);
    setIsFormOpen(true);
  };
  
  const handleSave = (formData: Omit<Operator, 'id' | 'userId'> | Operator) => {
      if (!staffCollectionRef || !user || !firestore) {
        toast({ variant: 'destructive', title: 'Error', description: 'Cannot save operator.' });
        return;
      }

      if ('id' in formData && formData.id) {
          const operatorDocRef = doc(staffCollectionRef, formData.id);
          updateDoc(operatorDocRef, formData);
          toast({ title: 'Operator Matrix Updated ✓' });
      } else {
          const newDocRef = doc(staffCollectionRef);
          setDoc(newDocRef, { ...formData, userId: user.uid, id: newDocRef.id });
          toast({ title: 'New Operator Synced ✓' });
      }
      setIsFormOpen(false);
  }

  const handleDelete = (operatorId: string) => {
      if (!staffCollectionRef) return;
      if (!confirm("Permanently terminate this operator node?")) return;
      deleteDoc(doc(staffCollectionRef, operatorId));
      toast({ title: 'Signal Terminated', variant: 'destructive' });
      setIsFormOpen(false);
  }

  const isLoading = isUserLoading || isLoadingOperators;

  if (!areServicesAvailable) return <div className="h-full flex items-center justify-center"><Loader2 className="animate-spin" /></div>;

  return (
    <div className="h-full bg-[#f8f9fa] dark:bg-[#0a0a0b] overflow-hidden flex flex-col">
      <ScrollArea className="flex-1">
        <div className="p-4 sm:p-10 max-w-6xl mx-auto w-full space-y-8 sm:space-y-10 pb-20 text-black dark:text-white">
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
                <Card className="bg-[#161b22] border-4 border-black rounded-2xl sm:rounded-[2rem] p-6 sm:p-8 relative overflow-hidden group border-b-[10px] sm:border-b-[15px]">
                    <div className="absolute top-0 right-0 p-6 opacity-5 group-hover:opacity-10 transition-opacity"><Users2 className="w-16 h-16 sm:w-20 sm:h-20 text-white" /></div>
                    <div className="space-y-1">
                        <p className="text-[10px] font-black text-gray-500 uppercase tracking-widest">Team Capacity</p>
                        <h3 className="text-4xl sm:text-5xl font-black italic text-white leading-none">{isLoading ? "..." : operators?.length || 0}</h3>
                        <p className="text-[9px] font-bold text-blue-500 uppercase mt-2">Active Nodes Indexed</p>
                    </div>
                </Card>

                <Card className="md:col-span-2 bg-[#FF8C00] border-4 border-black rounded-2xl sm:rounded-[2rem] p-6 sm:p-8 flex flex-col sm:flex-row items-center justify-between shadow-2xl group border-b-[10px] sm:border-b-[15px] border-orange-950 gap-6">
                    <div className="space-y-2 text-center sm:text-left">
                        <h3 className="text-2xl font-black italic uppercase tracking-tighter text-black leading-none">Operator Hub</h3>
                        <p className="text-xs text-orange-950 font-bold uppercase tracking-widest opacity-70">Define Access Protocols & Permissions</p>
                    </div>
                    <Button onClick={openAddForm} disabled={isLoading} className="w-full sm:w-auto h-16 sm:h-20 px-8 sm:px-10 bg-black hover:bg-black/90 text-white font-black uppercase rounded-xl sm:rounded-2xl shadow-xl transition-all transform hover:scale-105 active:scale-95 border-b-4 sm:border-b-8 border-gray-800 active:border-b-0">
                    <Plus className="mr-3 h-6 w-6 sm:h-8 sm:w-8"/> ENROLL OPERATOR
                    </Button>
                </Card>
            </div>

            <Card className="bg-white dark:bg-[#161b22] border-4 border-black rounded-[2rem] sm:rounded-[3rem] overflow-hidden shadow-2xl">
            <CardHeader className="p-6 sm:p-8 border-b-2 border-black/5 bg-black/[0.02]">
                <CardTitle className="text-xl sm:text-2xl font-black italic uppercase tracking-tighter flex items-center gap-4 text-black dark:text-white">
                <ShieldCheck className="w-6 h-6 sm:w-8 sm:h-8 text-[#00c853]" /> Staff Authorization Matrix
                </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
                <ScrollArea orientation="horizontal" className="w-full">
                <Table className="min-w-[800px]">
                    <TableHeader className="bg-gray-50 dark:bg-black/20">
                    <TableRow className="border-b-2 border-black/5 hover:bg-transparent">
                        <TableHead className="px-6 sm:px-10 py-6 font-black uppercase text-[10px] tracking-widest text-gray-500">Identity & Position</TableHead>
                        <TableHead className="font-black uppercase text-[10px] tracking-widest text-gray-500">Specialization</TableHead>
                        <TableHead className="font-black uppercase text-[10px] tracking-widest text-gray-500 text-center">Wait System</TableHead>
                        <TableHead className="text-right px-6 sm:px-10 font-black uppercase text-[10px] tracking-widest text-gray-500">Operational Log</TableHead>
                    </TableRow>
                    </TableHeader>
                    <TableBody>
                    {isLoading ? (
                        <TableRow><TableCell colSpan={4} className="h-40 text-center"><Loader2 className="animate-spin mx-auto w-10 h-10 text-[#FF8C00]" /></TableCell></TableRow>
                    ) : operators && operators.length > 0 ? (
                        operators.map(op => (
                            <TableRow key={op.id} className="cursor-pointer border-b-2 border-black/5 hover:bg-muted/50 transition-colors" onClick={() => openEditForm(op)}>
                                <TableCell className="px-6 sm:px-10 py-6 sm:py-8">
                                    <div className="flex items-center gap-4 sm:gap-5">
                                        <Avatar className="h-10 w-10 sm:h-14 sm:w-14 rounded-xl sm:rounded-2xl border-2 border-black/10 shadow-lg">
                                            <AvatarImage src={op.photo} className="object-cover" />
                                            <AvatarFallback className="bg-[#e91e63] text-white font-black uppercase">{op.name[0]}</AvatarFallback>
                                        </Avatar>
                                        <div className="flex flex-col">
                                            <span className="font-black italic uppercase text-base sm:text-lg leading-none text-black dark:text-white">{op.name}</span>
                                            <Badge className="bg-[#FF8C00] text-black border-none px-2 h-4 mt-1 font-black text-[7px] uppercase tracking-widest w-fit">{op.position || 'OPERATOR'}</Badge>
                                        </div>
                                    </div>
                                </TableCell>
                                <TableCell>
                                    <div className="flex flex-col gap-1">
                                        <span className="font-black italic uppercase text-[10px] text-blue-500">{op.specialization || 'GENERAL WORK'}</span>
                                        <span className="font-bold text-[9px] text-gray-400 tracking-widest">{op.mobile}</span>
                                    </div>
                                </TableCell>
                                <TableCell className="text-center">
                                    <Badge className={cn(
                                        "font-black italic px-4 py-1.5 rounded-xl border-none shadow-lg text-[9px] uppercase",
                                        op.waitStatus === 'Available' ? 'bg-green-600 text-white' : 
                                        op.waitStatus === 'Occupied' ? 'bg-red-600 text-white animate-pulse' : 'bg-gray-600 text-white'
                                    )}>
                                        {op.waitStatus || 'Available'}
                                    </Badge>
                                </TableCell>
                                <TableCell className="text-right px-6 sm:px-10">
                                    <span className="text-[10px] font-black uppercase px-4 py-1.5 rounded-full bg-[#00c853]/10 text-[#00c853] border-2 border-[#00c853]/20">
                                        SYNC ACTIVE
                                    </span>
                                </TableCell>
                            </TableRow>
                        ))
                    ) : (
                        <TableRow><TableCell colSpan={4} className="h-60 text-center opacity-30 italic font-black uppercase text-gray-500 tracking-[0.5em]">No Operators Found in Signal Hub</TableCell></TableRow>
                    )}
                    </TableBody>
                </Table>
                </ScrollArea>
            </CardContent>
            </Card>
        </div>
      </ScrollArea>

       <OperatorForm 
        isOpen={isFormOpen} 
        onOpenChange={setIsFormOpen}
        onSave={handleSave}
        onDelete={handleDelete}
        operator={editingOperator}
      />
    </div>
  );
}

function OperatorForm({ isOpen, onOpenChange, onSave, onDelete, operator }: any) {
    const [formData, setFormData] = useState<any>({
        name: '', mobile: '', email: '', pin: '', photo: '', position: 'Artist', specialization: '', waitStatus: 'Available', permissions: []
    });
    const photoInputRef = useRef<HTMLInputElement>(null);

    const permissionedModules = menuData.filter(item => 
        !['Home', 'Settings', 'Exit', 'PRO version', 'Backup', 'Profile', 'Business Hub', 'Logout', 'Supreme Admin'].includes(item.label)
    );

    React.useEffect(() => {
        if (operator) setFormData(operator);
        else setFormData({ name: '', mobile: '', email: '', pin: '', photo: '', position: 'Artist', specialization: '', waitStatus: 'Available', permissions: [] });
    }, [operator, isOpen]);

    const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            const reader = new FileReader();
            reader.onloadend = () => setFormData({ ...formData, photo: reader.result as string });
            reader.readAsDataURL(file);
        }
    };
    
    return (
        <Dialog open={isOpen} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-[95vw] sm:max-w-4xl bg-white dark:bg-[#161b22] border-[4px] sm:border-[6px] border-black text-foreground rounded-[2rem] sm:rounded-[4rem] p-0 overflow-hidden shadow-2xl">
                <DialogHeader className="p-6 sm:p-10 bg-black text-white flex flex-row items-center justify-between border-b-[6px] sm:border-b-[8px] border-[#FF8C00]">
                    <div className="flex items-center gap-4 sm:gap-6">
                        <div className="p-3 sm:p-4 bg-[#FF8C00] rounded-2xl shadow-2xl rotate-[-3deg]"><Lock className="w-8 h-8 sm:w-10 sm:h-10 text-black" /></div>
                        <div>
                            <DialogTitle className="text-xl sm:text-3xl font-black italic uppercase tracking-tighter">Security Profile</DialogTitle>
                            <DialogDescription className="text-[10px] font-bold uppercase tracking-[0.6em] text-[#FF8C00]">Neural Auth Interface</DialogDescription>
                        </div>
                    </div>
                </DialogHeader>

                <ScrollArea className="max-h-[70vh]">
                    <div className="p-6 sm:p-10 space-y-10 sm:space-y-12 text-black dark:text-white">
                        <div className="flex flex-col md:flex-row items-center gap-8 sm:gap-10">
                            <div className="relative group cursor-pointer" onClick={() => photoInputRef.current?.click()}>
                                <div className="h-32 w-32 sm:h-40 sm:w-40 rounded-2xl sm:rounded-[2.5rem] border-4 sm:border-8 border-dashed border-black/5 dark:border-white/5 flex items-center justify-center overflow-hidden bg-black/5 shadow-inner relative">
                                    {formData.photo ? <Image src={formData.photo} alt="Avatar" fill className="object-cover" unoptimized /> : <Upload className="w-8 h-8 sm:w-10 sm:h-10 text-gray-300" />}
                                    <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-all"><Plus className="w-6 h-6 sm:w-8 sm:h-8 text-white" /></div>
                                </div>
                                <input ref={photoInputRef} type="file" className="hidden" accept="image/*" onChange={handlePhotoUpload} />
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 sm:gap-8 flex-1 w-full">
                                <div className="space-y-2">
                                    <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Full Legal Name*</Label>
                                    <Input value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} className="h-12 sm:h-14 bg-[#f8f9fa] dark:bg-black/40 border-none rounded-xl font-black italic text-base sm:text-lg text-black dark:text-white" />
                                </div>
                                <div className="space-y-2">
                                    <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Staff Position (Position)*</Label>
                                    <Input value={formData.position} onChange={e => setFormData({...formData, position: e.target.value})} className="h-12 sm:h-14 bg-[#f8f9fa] dark:bg-black/40 border-none rounded-xl font-black italic text-base uppercase text-blue-600" placeholder="e.g. SENIOR ARTIST, MANAGER" />
                                </div>
                                <div className="space-y-2">
                                    <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Work Type (Specialization)</Label>
                                    <Input value={formData.specialization} onChange={e => setFormData({...formData, specialization: e.target.value})} className="h-12 sm:h-14 bg-[#f8f9fa] dark:bg-black/40 border-none rounded-xl font-black text-sm uppercase text-purple-600" placeholder="e.g. PORTRAIT, REALISM" />
                                </div>
                                <div className="space-y-2">
                                    <Label className="text-[10px] font-black uppercase text-gray-500 tracking-widest ml-1">Access PIN (Digital Key)*</Label>
                                    <Input value={formData.pin} onChange={e => setFormData({...formData, pin: e.target.value})} className="h-12 sm:h-14 bg-[#f8f9fa] dark:bg-black/40 border-2 border-orange-500/30 rounded-xl font-black text-center text-xl sm:text-2xl tracking-[0.5em] text-[#FF8C00]" placeholder="0000" />
                                </div>
                            </div>
                        </div>
                    </div>
                </ScrollArea>

                <DialogFooter className="p-6 sm:p-10 bg-black text-white flex flex-col sm:flex-row items-center justify-between gap-6 sm:gap-8 border-t-[6px] sm:border-t-[8px] border-[#00c853]">
                    <div className="flex gap-4 w-full sm:w-auto">
                        <DialogClose asChild><Button variant="ghost" className="flex-1 sm:flex-none h-14 sm:h-16 px-6 sm:px-10 font-black uppercase text-[10px] tracking-widest text-gray-500 hover:text-white">ABORT</Button></DialogClose>
                        {operator && (
                            <Button onClick={() => onDelete(operator.id)} variant="ghost" className="flex-1 sm:flex-none h-14 sm:h-16 px-6 text-red-500 font-black uppercase text-[10px] hover:bg-red-500/10 rounded-xl">TERMINATE</Button>
                        )}
                    </div>
                    <Button onClick={() => onSave(formData)} className="w-full sm:w-auto h-14 sm:h-16 px-10 sm:flex-1 bg-[#00c853] hover:bg-green-600 text-white font-black uppercase tracking-widest rounded-xl sm:rounded-2xl shadow-xl">
                        SYNCHRONIZE SECURITY
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    )
}
