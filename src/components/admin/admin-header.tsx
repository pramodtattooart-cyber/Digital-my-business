'use client';

import React, { useEffect, useState } from 'react';
import { Search, Bell, MessageSquare, Moon, Sun, Maximize2, User, ChevronDown, Sparkles } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { useTheme } from 'next-themes';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

export function AdminHeader({ adminProfile }: { adminProfile: any }) {
    const { theme, setTheme } = useTheme();
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        setMounted(true);
    }, []);

    if (!mounted) return null;

    return (
        <header className="h-[70px] bg-card border-b-2 border-border flex items-center justify-between px-8 shrink-0 z-[110] transition-colors duration-500">
            <div className="flex items-center gap-6 flex-1 max-w-2xl">
                <div className="relative w-full group">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground group-focus-within:text-primary" />
                    <Input 
                        placeholder="Search universal node archives..." 
                        className="h-10 bg-accent/50 border-border pl-12 font-medium text-xs text-foreground rounded-xl w-full focus-visible:ring-1 focus-visible:ring-primary/50"
                    />
                    <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1.5 px-2 py-0.5 bg-background rounded-md border border-border shadow-sm">
                        <span className="text-[9px] font-bold text-muted-foreground">Ctrl + K</span>
                    </div>
                </div>
            </div>

            <div className="flex items-center gap-5 ml-8">
                <div className="flex items-center gap-3 pr-6 border-r border-border">
                    <HeaderIconBtn icon={Bell} badge={12} badgeColor="bg-destructive" />
                    <HeaderIconBtn icon={MessageSquare} badge={5} badgeColor="bg-primary" />
                    
                    <HeaderIconBtn 
                        icon={theme === 'dark' ? Sun : Moon} 
                        onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                        className={cn(
                            "transition-all transform active:scale-90 shadow-sm",
                            theme === 'dark' ? 'text-yellow-500 hover:bg-yellow-500/10' : 'text-blue-600 hover:bg-blue-600/10'
                        )}
                        title={theme === 'dark' ? 'Activate Light Mode' : 'Activate Dark Mode'}
                    />
                    
                    <HeaderIconBtn icon={Maximize2} className="hidden sm:flex" />
                </div>

                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <button className="flex items-center gap-3 p-1 pl-1 pr-3 bg-accent rounded-xl hover:bg-accent/80 transition-all group border border-border">
                            <div className="relative">
                                <Avatar className="h-8 w-8 rounded-lg overflow-hidden border border-border">
                                    <AvatarImage src="https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&q=80&w=100" className="object-cover" />
                                    <AvatarFallback className="bg-primary text-primary-foreground font-black text-xs">P</AvatarFallback>
                                </Avatar>
                                <div className="absolute -bottom-1 -right-1 w-3 h-3 bg-green-500 rounded-full border-2 border-background"></div>
                            </div>
                            <div className="hidden md:flex flex-col text-left">
                                <span className="text-[11px] font-black text-foreground leading-none">Pramod Gupta</span>
                                <span className="text-[7px] font-bold text-green-500 uppercase tracking-widest mt-1">Super Admin</span>
                            </div>
                            <ChevronDown className="w-3.5 h-3.5 text-muted-foreground group-hover:text-foreground transition-colors" />
                        </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-64 bg-card border-2 border-border rounded-2xl p-2 shadow-2xl z-[500]">
                        <DropdownMenuLabel className="p-3">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-primary/10 rounded-lg"><Sparkles className="w-4 h-4 text-primary" /></div>
                                <div className="flex flex-col">
                                    <span className="text-xs font-black text-foreground uppercase italic">Root Protocol</span>
                                    <span className="text-[8px] font-bold text-muted-foreground">Master Authority level 10</span>
                                </div>
                            </div>
                        </DropdownMenuLabel>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem className="p-3 font-bold uppercase text-[9px] rounded-lg cursor-pointer">Profile Settings</DropdownMenuItem>
                        <DropdownMenuItem className="p-3 font-bold uppercase text-[9px] rounded-lg cursor-pointer">Activity Logs</DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem className="p-3 font-bold uppercase text-[9px] rounded-lg text-destructive hover:bg-destructive/10 cursor-pointer">Terminate Session</DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
            </div>
        </header>
    );
}

function HeaderIconBtn({ icon: Icon, badge, badgeColor, onClick, className, title }: any) {
    return (
        <button 
            onClick={onClick}
            title={title}
            className={cn(
                "relative p-2.5 rounded-xl bg-accent/30 hover:bg-accent text-muted-foreground hover:text-foreground transition-all border border-transparent hover:border-border",
                className
            )}
        >
            <Icon className="w-5 h-5" />
            {badge && (
                <span className={cn(
                    "absolute -top-1 -right-1 h-4 min-w-[16px] px-1 rounded-full text-[8px] font-black flex items-center justify-center text-white border-2 border-card",
                    badgeColor
                )}>
                    {badge}
                </span>
            )}
        </button>
    );
}