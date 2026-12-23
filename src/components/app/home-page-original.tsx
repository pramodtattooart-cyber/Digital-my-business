'use client';

import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { 
  LayoutGrid, 
  MessageSquare, 
  Receipt, 
  Share2, 
  TrendingUp, 
  Users, 
  Wallet, 
  Activity, 
  ChevronRight, 
  Sparkles,
  MapPin,
  ArrowRight,
  Bell,
  Warehouse,
  Truck,
  ShieldCheck,
  ShoppingCart
} from 'lucide-react';
import { useAppState } from '@/context/app-state-provider';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import Image from 'next/image';

export default function HomePageOriginal() {
  const { setHomeScreen, businessDetails, products, contacts, tasks } = useAppState();

  const metrics = [
    { label: "Revenue", value: `₹${products.reduce((acc, p) => acc + (p.sale || 0), 0).toLocaleString()}`, icon: Wallet, color: "text-emerald-500", bg: "bg-emerald-500/10" },
    { label: "Network", value: contacts.length, icon: Users, color: "text-blue-500", bg: "bg-blue-500/10" },
    { label: "Alerts", value: tasks.length, icon: Bell, color: "text-orange-500", bg: "bg-orange-500/10" },
    { label: "Uptime", value: "99.9%", icon: Activity, color: "text-purple-500", bg: "bg-purple-500/10" },
  ];

  return (
    <div className="w-full min-h-full bg-background text-foreground overflow-x-hidden">
      <div className="max-w-6xl mx-auto p-4 sm:p-6 lg:p-8 space-y-6 sm:space-y-10 pb-24">
        
        <div className="relative overflow-hidden rounded-[1.5rem] sm:rounded-[3rem] bg-card border border-border shadow-2xl group min-h-[300px] sm:min-h-[450px] flex items-center">
          <div className="absolute inset-0 z-0">
             <Image 
                src={businessDetails.banner || "https://images.unsplash.com/photo-1542273917363-3b1817f69a2d?auto=format&fit=crop&q=80&w=1500"} 
                alt="Business Banner" 
                fill 
                className="object-cover opacity-30 dark:opacity-20 group-hover:scale-105 transition-transform [transition-duration:2s]"
                unoptimized
             />
             <div className="absolute inset-0 bg-gradient-to-t from-background via-background/60 to-transparent"></div>
             <div className="absolute inset-0 bg-gradient-to-r from-background/40 to-transparent"></div>
          </div>
          
          <div className="relative z-10 p-5 sm:p-10 lg:p-14 space-y-4 sm:space-y-8 w-full">
              <div className="flex items-center gap-3 sm:gap-4">
                  <Badge className="bg-primary text-white border-none px-3 sm:px-6 py-0.5 sm:py-1.5 rounded-full text-[8px] sm:text-[10px] font-black uppercase tracking-[0.2em] shadow-xl animate-pulse">
                    Authorized Master Hub
                  </Badge>
                  <Sparkles className="w-3 h-3 sm:w-5 sm:h-5 text-primary" />
              </div>
              
              <div className="space-y-2 sm:space-y-4">
                  <p className="text-muted-foreground font-black uppercase tracking-[0.3em] sm:tracking-[0.4em] text-[8px] sm:text-sm opacity-60">Connected Node Profile</p>
                  <h1 className="text-2xl sm:text-5xl lg:text-7xl font-black italic tracking-tighter uppercase text-foreground drop-shadow-[0_5px_15px_rgba(0,0,0,0.3)] leading-tight sm:leading-none">
                      {businessDetails.name || 'Business profile'}
                  </h1>
                  <div className="flex items-center gap-2 sm:gap-3 text-muted-foreground">
                      <div className="p-1 sm:p-2 bg-primary/20 rounded-lg sm:rounded-xl backdrop-blur-md border border-primary/20">
                          <MapPin className="w-3 h-3 sm:w-4 h-4 text-primary" />
                      </div>
                      <span className="text-[10px] sm:text-base font-bold uppercase tracking-widest italic drop-shadow-sm truncate max-w-[200px] sm:max-w-none">{businessDetails.address || 'Awaiting Location Signal...'}</span>
                  </div>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 sm:gap-6 pt-2 sm:pt-4">
                  <Button 
                      onClick={() => setHomeScreen('Business Hub')}
                      className="h-12 sm:h-20 px-6 sm:px-10 bg-primary text-white font-black uppercase italic tracking-tighter text-[10px] sm:text-xl rounded-xl sm:rounded-[1.5rem] shadow-[0_20px_40px_rgba(255,106,0,0.3)] transition-all active:scale-95 border-b-4 sm:border-b-8 border-black/20 group"
                  >
                      <LayoutGrid className="mr-2 sm:mr-3 w-5 h-5 sm:w-6 h-6 group-hover:rotate-12 transition-transform" /> 
                      COMMAND CENTER
                  </Button>
                  
                  <Button 
                      variant="outline" 
                      onClick={() => setHomeScreen('Daily Report')}
                      className="bg-card/50 border-border text-foreground hover:bg-secondary px-6 sm:px-10 h-12 sm:h-20 rounded-xl sm:rounded-[1.5rem] font-black text-[8px] sm:text-xs uppercase tracking-[0.3em] transition-all backdrop-blur-md"
                  >
                      <TrendingUp className="mr-2 sm:mr-3 w-4 h-4 sm:w-5 h-5 text-primary" /> 
                      ANALYTICS
                  </Button>
              </div>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-8">
          {metrics.map((stat, i) => (
              <Card key={i} className="bg-card border border-border rounded-xl sm:rounded-[2rem] shadow-xl border-b-4 sm:border-b-8 border-black/10 group hover:border-primary transition-all duration-500 hover:-translate-y-1">
                  <CardContent className="p-4 sm:p-8 flex flex-col items-center text-center space-y-2 sm:space-y-4">
                      <div className={cn("p-2 sm:p-5 rounded-lg sm:rounded-2xl transition-all duration-500 group-hover:scale-110", stat.bg)}>
                          <stat.icon className={cn("w-4 h-4 sm:w-8 h-8", stat.color)} />
                      </div>
                      <div className="space-y-0.5 sm:space-y-1 overflow-hidden w-full">
                          <p className="text-[7px] sm:text-[10px] text-muted-foreground font-black uppercase tracking-widest opacity-60">{stat.label}</p>
                          <p className="text-xs sm:text-2xl font-black text-foreground italic truncate tracking-tighter">{stat.value}</p>
                      </div>
                  </CardContent>
              </Card>
          ))}
        </div>

        <div className="space-y-4 sm:space-y-8">
          <div className="flex items-center justify-between px-1">
              <div className="flex items-center gap-2 sm:gap-4">
                  <div className="h-5 sm:h-8 w-1 sm:w-2 bg-primary rounded-full shadow-[0_0_15px_rgba(255,106,0,0.5)]"></div>
                  <h3 className="text-base sm:text-2xl font-black italic uppercase tracking-tight">Business Logic Hub</h3>
              </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-10">
              <ModuleCard label="Catalog Management" icon={LayoutGrid} desc="Manage products, categories, and attributes." onClick={() => setHomeScreen('Catalog')} color="from-blue-600 to-indigo-700" />
              <ModuleCard label="Inventory Logic" icon={Warehouse} desc="Track stock, warehouses, and neural alerts." onClick={() => setHomeScreen('Stock Management')} color="from-emerald-600 to-teal-700" />
              <ModuleCard label="Order Center" icon={ShoppingCart} desc="Process orders from new to delivery sync." onClick={() => setHomeScreen('Bill Book')} color="from-purple-600 to-pink-700" />
              <ModuleCard label="Customer Matrix" icon={Users} desc="Manage customer identities and history logs." onClick={() => setHomeScreen('Client Book')} color="from-orange-600 to-red-700" />
          </div>
        </div>
      </div>
    </div>
  );
}

function ModuleCard({ label, icon: Icon, desc, onClick, color }: any) {
    return (
        <Card 
            onClick={onClick}
            className="bg-card border-border border-b-8 border-black rounded-[2.5rem] overflow-hidden cursor-pointer group hover:border-primary transition-all duration-500 shadow-2xl relative"
        >
            <div className={cn("absolute inset-0 opacity-0 group-hover:opacity-10 transition-opacity bg-gradient-to-br", color)}></div>
            <CardContent className="p-8 space-y-6 relative z-10">
                <div className={cn("w-14 h-14 rounded-2xl flex items-center justify-center shadow-xl group-hover:scale-110 transition-transform bg-gradient-to-br", color)}>
                    <Icon className="w-8 h-8 text-white" />
                </div>
                <div className="space-y-1">
                    <h4 className="font-black italic uppercase text-foreground leading-none">{label}</h4>
                    <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">{desc}</p>
                </div>
            </CardContent>
        </Card>
    );
}
