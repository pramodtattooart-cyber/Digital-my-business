'use client';
import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Plus, KeyRound, Eye, EyeOff, Lock, ShieldCheck, Zap, Trash2, ArrowLeft } from 'lucide-react';
import { useAppState, type PasswordEntry } from '@/context/app-state-provider';
import { ScrollArea } from '@/components/ui/scroll-area';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';

export default function PasswordsPage() {
  const { passwords, setPasswords, setHomeScreen } = useAppState();
  const { toast } = useToast();
  const [editingPassword, setEditingPassword] = useState<PasswordEntry | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [showPass, setShowPass] = useState(false);

  const openAddForm = () => {
    setEditingPassword({ id: 0, title: '', user: '', password: '', remarks: '', color: 'bg-card' });
    setIsFormOpen(true);
  };

  const handleSave = () => {
    if (!editingPassword || !editingPassword.title) return;
    if (editingPassword.id === 0) {
      setPasswords([...(passwords || []), { ...editingPassword, id: Date.now() }]);
    } else {
      setPasswords((passwords || []).map(p => p.id === editingPassword.id ? editingPassword : p));
    }
    setIsFormOpen(false);
  };

  return (
    <div className="h-full bg-white dark:bg-[#0d1117] flex flex-col transition-all duration-500 overflow-hidden font-sans">
      <header className="p-4 sm:p-8 border-b-4 border-black bg-card shrink-0 flex items-center justify-between gap-4">
        <div className="flex items-center gap-4">
            <Button variant="ghost" size="icon" onClick={() => setHomeScreen('Home')} className="h-10 w-10 sm:h-14 sm:w-14 rounded-2xl border-2 border-black bg-black/5 hover:bg-black hover:text-white transition-all"><ArrowLeft className="w-5 h-5 sm:w-8 h-8"/></Button>
            <div className="text-left">
                <h2 className="text-xl sm:text-3xl font-black italic uppercase tracking-tighter text-[#e91e63] leading-none">Security Vault</h2>
                <p className="text-[8px] font-bold text-gray-500 uppercase tracking-widest mt-1">Encrypted Identity Archives</p>
            </div>
        </div>
        <Button onClick={openAddForm} className="h-10 sm:h-14 px-6 sm:px-8 bg-black text-white font-black uppercase text-[10px] rounded-xl border-b-4 border-gray-700 shadow-xl active:translate-y-1 active:border-b-0 transition-all"><Plus className="mr-2 w-4 h-4"/> NEW KEY</Button>
      </header>

      <ScrollArea className="flex-1 bg-[#f0f2f5] dark:bg-black/20">
        <div className="p-4 sm:p-10 max-w-5xl mx-auto grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-8 pb-40">
            {(passwords || []).map(pass => (
                <Card key={pass.id} className="bg-card border-[3px] border-black rounded-[1.5rem] sm:rounded-[2rem] p-4 sm:p-8 cursor-pointer hover:border-blue-600 transition-all border-b-[8px] sm:border-b-[12px] shadow-xl group active:translate-x-1 active:translate-y-1 active:shadow-none text-center" onClick={() => { setEditingPassword(pass); setIsFormOpen(true); }}>
                    <div className="space-y-4">
                        <div className="p-3 sm:p-5 bg-black/5 dark:bg-white/5 rounded-2xl w-fit mx-auto border-2 border-black/5 group-hover:rotate-6 transition-transform shadow-inner"><Lock className="text-blue-500 w-6 h-6 sm:w-10 sm:h-10"/></div>
                        <div className="space-y-1 overflow-hidden">
                            <h3 className="font-black italic uppercase text-xs sm:text-base truncate text-foreground">{pass.title}</h3>
                            <p className="text-[8px] sm:text-[10px] text-gray-500 font-bold uppercase truncate italic opacity-60">{pass.user}</p>
                        </div>
                    </div>
                </Card>
            ))}
            {(passwords || []).length === 0 && (
                <div className="col-span-full py-40 text-center opacity-20 grayscale flex flex-col items-center gap-6">
                    <ShieldCheck className="w-20 h-20" />
                    <p className="text-xl font-black uppercase italic tracking-[0.4em]">Vault Node Empty</p>
                </div>
            )}
        </div>
      </ScrollArea>

      {isFormOpen && editingPassword && (
        <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
            <DialogContent className="max-w-md bg-white dark:bg-[#161b22] border-[6px] border-black rounded-[3rem] p-0 overflow-hidden shadow-2xl m-2">
                <DialogHeader className="p-8 bg-black text-white border-b-8 border-blue-600 flex flex-row items-center gap-4">
                    <div className="p-3 bg-blue-600 rounded-2xl shadow-xl transform rotate-[-3deg]"><KeyRound className="w-8 h-8 text-white" /></div>
                    <div className="text-left">
                        <DialogTitle className="text-2xl font-black italic uppercase tracking-tighter">Cipher Entry</DialogTitle>
                        <p className="text-[9px] font-bold text-gray-500 uppercase tracking-widest mt-1">Indexing Node Signal</p>
                    </div>
                </DialogHeader>
                <div className="p-8 space-y-6 text-left">
                    <div className="space-y-2"><Label className="text-[10px] font-black uppercase text-gray-500 ml-1">Service Identity*</Label><Input value={editingPassword.title} onChange={e => setEditingPassword({...editingPassword, title: e.target.value.toUpperCase()})} className="h-12 bg-black/5 dark:bg-black/40 border-2 border-black rounded-xl font-black italic text-blue-600 uppercase" /></div>
                    <div className="space-y-2"><Label className="text-[10px] font-black uppercase text-gray-500 ml-1">Username / Node ID*</Label><Input value={editingPassword.user} onChange={e => setEditingPassword({...editingPassword, user: e.target.value})} className="h-12 bg-black/5 dark:bg-black/40 border-2 border-black rounded-xl font-bold" /></div>
                    <div className="space-y-2">
                        <Label className="text-[10px] font-black uppercase text-gray-500 ml-1">Neural Secret (Password)*</Label>
                        <div className="relative">
                            <Input type={showPass ? 'text' : 'password'} value={editingPassword.password} onChange={e => setEditingPassword({...editingPassword, password: e.target.value})} className="h-14 bg-black/5 dark:bg-black/40 border-2 border-black rounded-xl font-black tracking-widest text-lg" />
                            <Button variant="ghost" size="icon" className="absolute right-2 top-1/2 -translate-y-1/2" onClick={() => setShowPass(!showPass)}>{showPass ? <EyeOff className="w-5 h-5"/> : <Eye className="w-5 h-5"/>}</Button>
                        </div>
                    </div>
                </div>
                <DialogFooter className="p-8 bg-black/5 flex flex-row gap-3 border-t-2 border-black/5">
                    {editingPassword.id !== 0 && <Button variant="ghost" onClick={() => { setPasswords(passwords.filter(p => p.id !== editingPassword.id)); setIsFormOpen(false); toast({title: "Key Terminated", variant: "destructive"}); }} className="text-red-500 font-black h-12 uppercase text-[10px] hover:bg-red-500/10 rounded-xl">TERMINATE</Button>}
                    <Button onClick={handleSave} className="flex-1 h-12 bg-[#00c853] hover:bg-green-600 text-white font-black uppercase text-[10px] rounded-xl shadow-xl border-b-4 border-green-950 active:border-b-0">COMMIT VAULT ✓</Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
      )}
    </div>
  );
}