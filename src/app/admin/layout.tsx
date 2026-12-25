'use client';

import React, { useState, useEffect } from 'react';

/**
 * Dedicated Standalone Admin Console Layout
 * Follows the global Day/Night theme from ThemeProvider (no forced dark lock).
 */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <div className="h-screen w-full bg-[linear-gradient(135deg,#BAE6FD_0%,#E0F2FE_55%,#FCE7F3_100%)] dark:bg-[linear-gradient(135deg,#071120_0%,#0B172A_60%,#161026_100%)] text-slate-900 dark:text-slate-100 flex items-center justify-center transition-colors duration-200">
        <p className="text-sm font-bold text-sky-800 dark:text-sky-300">Loading Admin Console...</p>
      </div>
    );
  }

  return (
    <div className="h-screen w-full bg-[radial-gradient(circle_at_12%_10%,rgba(125,211,252,0.5),transparent_48%),radial-gradient(circle_at_88%_90%,rgba(249,168,212,0.34),transparent_50%),linear-gradient(135deg,#BAE6FD_0%,#E0F2FE_48%,#F0F9FF_72%,#FCE7F3_100%)] dark:bg-[radial-gradient(circle_at_15%_12%,rgba(56,189,248,0.16),transparent_45%),radial-gradient(circle_at_88%_88%,rgba(236,72,153,0.14),transparent_45%),linear-gradient(135deg,#071120_0%,#0B172A_55%,#161026_100%)] text-foreground overflow-hidden selection:bg-sky-500/30 selection:text-sky-950 dark:selection:bg-blue-600/40 dark:selection:text-white transition-colors duration-200">
      {children}
    </div>
  );
}
