'use client';

import React, { useState, useEffect } from 'react';

/**
 * Dedicated Standalone Admin Console Layout
 * Completely isolated from the public/vendor Home UI theme & shell.
 */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <div className="h-screen w-full bg-[#090E1A] text-slate-100 flex items-center justify-center">
        <p className="text-sm font-medium text-slate-400">Loading Admin Console...</p>
      </div>
    );
  }

  return (
    <div className="dark h-screen w-full bg-[#090E1A] text-slate-100 overflow-hidden selection:bg-blue-600/40 selection:text-white">
      {children}
    </div>
  );
}
