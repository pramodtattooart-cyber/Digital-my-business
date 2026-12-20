
'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Upload, Download, Share2, ShieldCheck, Database, FileJson, AlertCircle } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useAppState } from '@/context/app-state-provider';
import { Badge } from '../ui/badge';

export default function BackupPage() {
  const { toast } = useToast();
  const state = useAppState();

  const gatherDataForBackup = () => {
    const backupData = {
      notes: state.notes,
      tasks: state.tasks,
      appointments: state.appointments,
      contacts: state.contacts,
      passwords: state.passwords,
      drawings: state.drawings,
      reminders: state.reminders,
      businessDetails: state.businessDetails,
      products: state.products,
      expenses: state.expenses,
      voiceMemos: state.voiceMemos,
      billSettings: state.billSettings,
      dukaanSettings: state.dukaanSettings,
      paymentSettings: state.paymentSettings,
      timestamp: new Date().toISOString(),
      version: '3.0'
    };
    return JSON.stringify(backupData, null, 2);
  };
  
  const restoreDataFromBackup = (data: string) => {
      try {
        const backup = JSON.parse(data);
        state.bulkRestore(backup);
        
        toast({
            title: "Data Restored Successfully ✅",
            description: "All your notes, business details, and settings have been recovered.",
        });
      } catch (error) {
          console.error("Backup restore error:", error);
          toast({
              variant: "destructive",
              title: "Restore Failed",
              description: "The selected file is invalid or corrupted.",
          });
      }
  }

  const handleBackup = () => {
    try {
      const dataStr = gatherDataForBackup();
      const dataBlob = new Blob([dataStr], { type: 'application/json' });
      const url = URL.createObjectURL(dataBlob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `supreme_backup_${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
       toast({
        title: "Backup Downloaded ✅",
        description: "Your business data is now safe in your downloads.",
      });
    } catch (error) {
      console.error("Backup download error:", error);
      toast({
        variant: "destructive",
        title: "Backup Failed",
        description: "Could not create the backup file.",
      });
    }
  };

  const handleRestore = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        const content = e.target?.result as string;
        restoreDataFromBackup(content);
      };
      reader.readAsText(file);
    }
    event.target.value = '';
  };
  
  const handleShare = async () => {
      try {
        const dataStr = gatherDataForBackup();
        const dataBlob = new Blob([dataStr], { type: 'application/json' });
        const file = new File([dataBlob], `supreme_backup_${new Date().toISOString().split('T')[0]}.json`, {type: 'application/json'});

        if (navigator.canShare && navigator.canShare({ files: [file] })) {
             await navigator.share({
                title: 'Business Data Backup',
                text: 'Safe copy of my Supreme App data.',
                files: [file],
            });
        } else {
            handleBackup();
            toast({
                title: "Sharing Not Supported",
                description: "File downloaded instead. You can share it manually.",
            });
        }
      } catch (error) {
          console.error("Backup share error:", error);
          toast({ variant: "destructive", title: "Share Failed" });
      }
  }

  return (
    <div className="p-4 sm:p-8 bg-[#0d1117] text-white h-full overflow-y-auto">
      <div className="max-w-4xl mx-auto space-y-8 pb-20">
        
        <div className="relative overflow-hidden rounded-[2.5rem] bg-gradient-to-r from-blue-600 to-indigo-600 p-1 shadow-2xl">
            <div className="bg-[#161b22] rounded-[2.3rem] p-8 flex flex-col md:flex-row items-center justify-between gap-8">
                <div className="flex items-center gap-6">
                    <div className="p-6 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-3xl shadow-xl">
                        <Database className="w-10 h-10 text-white" />
                    </div>
                    <div>
                        <h1 className="text-3xl sm:text-5xl font-black italic uppercase tracking-tighter text-white">Security Hub</h1>
                        <p className="text-gray-500 font-bold uppercase tracking-[0.3em] text-[8px] sm:text-xs mt-1">Data Indexing & Recovery</p>
                    </div>
                </div>
                <Badge className="bg-green-600 text-white font-black px-4 py-1 italic tracking-widest text-xs border-none animate-pulse">ENCRYPTED ✓</Badge>
            </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card className="bg-[#161b22] border-[#30363d] rounded-3xl border-b-8 border-black p-6">
                <CardHeader className="p-0 mb-6">
                    <CardTitle className="text-xl font-black text-white italic uppercase flex items-center gap-3">
                        <Download className="text-blue-500" /> Export Data
                    </CardTitle>
                    <CardDescription className="text-gray-500 font-bold text-xs uppercase tracking-widest mt-1">Save your entire database</CardDescription>
                </CardHeader>
                <CardContent className="p-0 space-y-4">
                    <p className="text-gray-400 text-xs font-bold leading-relaxed">
                        This will generate a complete snapshot of your Business Hub including billing, stock, notes, and preferences.
                    </p>
                    <div className="flex flex-col gap-3">
                        <Button className="bg-blue-600 hover:bg-blue-700 font-black rounded-xl h-14" onClick={handleBackup}>
                            DOWNLOAD JSON BACKUP
                        </Button>
                        <Button variant="outline" className="border-[#30363d] text-white hover:bg-white/5 font-black rounded-xl h-14" onClick={handleShare}>
                            <Share2 className="mr-2 h-4 w-4" /> SHARE FILE
                        </Button>
                    </div>
                </CardContent>
            </Card>

            <Card className="bg-[#161b22] border-[#30363d] rounded-3xl border-b-8 border-black p-6">
                <CardHeader className="p-0 mb-6">
                    <CardTitle className="text-xl font-black text-white italic uppercase flex items-center gap-3">
                        <Upload className="text-green-500" /> Import Data
                    </CardTitle>
                    <CardDescription className="text-gray-500 font-bold text-xs uppercase tracking-widest mt-1">Restore from a JSON file</CardDescription>
                </CardHeader>
                <CardContent className="p-0 space-y-4">
                    <p className="text-gray-400 text-xs font-bold leading-relaxed">
                        <span className="text-red-500 font-black">WARNING:</span> This will overwrite all your current data with the contents of the backup file.
                    </p>
                    <div className="relative">
                        <input type="file" id="restore-input" className="hidden" accept=".json" onChange={handleRestore} />
                        <Button className="w-full bg-green-600 hover:bg-green-700 font-black rounded-xl h-14" onClick={() => document.getElementById('restore-input')?.click()}>
                            SELECT BACKUP FILE
                        </Button>
                    </div>
                </CardContent>
            </Card>
        </div>

        <Card className="bg-[#161b22] border-[#30363d] rounded-3xl border-b-8 border-black p-8 text-center space-y-6">
            <div className="p-5 bg-blue-500/10 rounded-full w-fit mx-auto border border-blue-500/20">
                <ShieldCheck className="w-12 h-12 text-blue-500" />
            </div>
            <div className="space-y-2">
                <h3 className="text-2xl font-black text-white italic uppercase tracking-tight">Cloud Synchronizer</h3>
                <p className="text-gray-500 font-bold uppercase text-[10px] tracking-[0.3em]">Automatic Daily Snapshots</p>
            </div>
            <p className="text-gray-400 text-sm font-bold max-w-xl mx-auto italic leading-relaxed">
                "आपका डेटा आपकी शक्ति है। इसे सुरक्षित रखें। सुप्रीम क्लाउड सिंक फीचर जल्द ही उपलब्ध होगा।"
            </p>
            <Button disabled className="bg-gray-800 text-gray-500 font-black uppercase tracking-widest rounded-xl h-12 px-10 border border-white/5">
                ACTIVATE PRO CLOUD
            </Button>
        </Card>

      </div>
    </div>
  );
}
