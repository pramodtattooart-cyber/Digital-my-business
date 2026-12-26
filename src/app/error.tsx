'use client';

import React from 'react';
import { Button } from '@/components/ui/button';
import { AlertCircle, RefreshCw, Home } from 'lucide-react';
import Link from 'next/link';

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="min-h-screen bg-[#0b0e14] text-white flex flex-col items-center justify-center p-6 text-center">
      <div className="max-w-md space-y-6 p-8 rounded-[2.5rem] bg-[#161b22] border-4 border-black shadow-2xl">
        <div className="w-20 h-20 mx-auto rounded-3xl bg-red-600 flex items-center justify-center border-2 border-white/20 shadow-xl">
          <AlertCircle className="w-10 h-10 text-white" />
        </div>
        <div className="space-y-2">
          <h1 className="text-3xl font-black uppercase tracking-tight">Something Went Wrong</h1>
          <p className="text-xs text-gray-400 font-semibold leading-relaxed">
            {error?.message || 'An unexpected error occurred in the application.'}
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-3 pt-2">
          <Button
            onClick={() => reset()}
            className="flex-1 h-12 bg-blue-600 hover:bg-blue-700 text-white border-2 border-black rounded-xl font-black uppercase text-xs"
          >
            <RefreshCw className="w-4 h-4 mr-2" /> Try Again
          </Button>
          <Button
            asChild
            variant="outline"
            className="flex-1 h-12 bg-white text-black hover:bg-slate-100 border-2 border-black rounded-xl font-black uppercase text-xs"
          >
            <Link href="/">
              <Home className="w-4 h-4 mr-2" /> Home
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
