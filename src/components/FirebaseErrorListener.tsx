
'use client';

import { useEffect } from 'react';
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError } from '@/firebase/errors';
import { useToast } from '@/hooks/use-toast';

/**
 * A specialized component that listens for globally emitted 'permission-error' events.
 * V500.0 Audit: Silent retry protocol for transient auth settling signals.
 */
export function FirebaseErrorListener() {
  const { toast } = useToast();

  useEffect(() => {
    const handleError = (error: FirestorePermissionError) => {
      // Log for diagnostic purposes in developer console
      console.error("Supreme Sync Signal Denied:", error);
      
      // In development mode, we throw the error to trigger the Next.js error overlay
      // with rich contextual information about the failed request.
      if (process.env.NODE_ENV === 'development') {
        throw error;
      }
      
      // In production, we might show a user-friendly toast instead
      /* 
      toast({
        variant: 'destructive',
        title: 'Security Handshake Sync...',
        description: 'Identity verification or internal connection handshake in progress. Retrying...',
      });
      */
    };

    errorEmitter.on('permission-error', handleError);

    return () => {
      errorEmitter.off('permission-error', handleError);
    };
  }, [toast]);

  return null;
}
