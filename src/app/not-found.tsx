'use client';

import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Store, Home, ArrowLeft } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="min-h-screen bg-[#0b0e14] text-white flex flex-col items-center justify-center p-6 text-center">
      <div className="max-w-md space-y-6 p-8 rounded-[2.5rem] bg-[#161b22] border-4 border-black shadow-2xl">
        <div className="w-20 h-20 mx-auto rounded-3xl bg-blue-600 flex items-center justify-center border-2 border-white/20 shadow-xl">
          <Store className="w-10 h-10 text-white" />
        </div>
        <div className="space-y-2">
          <h1 className="text-3xl font-black uppercase tracking-tight">Page Not Found</h1>
          <p className="text-xs text-gray-400 font-semibold leading-relaxed">
            The page or live shop you are looking for does not exist or has been moved.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-3 pt-2">
          <Button
            asChild
            className="flex-1 h-12 bg-blue-600 hover:bg-blue-700 text-white border-2 border-black rounded-xl font-black uppercase text-xs"
          >
            <Link href="/">
              <Home className="w-4 h-4 mr-2" /> Go to Home
            </Link>
          </Button>
          <Button
            asChild
            variant="outline"
            className="flex-1 h-12 bg-white text-black hover:bg-slate-100 border-2 border-black rounded-xl font-black uppercase text-xs"
          >
            <Link href="/workspace">
              <ArrowLeft className="w-4 h-4 mr-2" /> Open Workspace
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
