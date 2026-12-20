'use client';

import React, { useState, useEffect } from 'react';

/**
 * 🔱 SUPREME ADMIN MASTER LAYOUT - TESTING BYPASS ACTIVE
 * Security checks are temporarily disabled for direct testing access.
 */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        setMounted(true);
    }, []);

    // Show a minimal loading state only during hydration
    if (!mounted) {
        return (
            <div className="h-screen w-full bg-[#050505] flex flex-col items-center justify-center">
                <div className="text-center space-y-2">
                    <h2 className="text-xl font-black italic uppercase tracking-tighter text-white animate-pulse">Booting Master Hub...</h2>
                </div>
            </div>
        );
    }

    // DIRECT OPEN: No checks, no blocks.
    return (
        <div className="h-screen w-full bg-slate-50 overflow-hidden">
            {children}
        </div>
    );
}
