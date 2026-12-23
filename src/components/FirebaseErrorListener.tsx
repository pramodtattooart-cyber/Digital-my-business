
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
      // Log rich diagnostic context for debugging without crashing the React tree
      console.error("Firestore Permission Denied:", error.message);

      toast({
        variant: 'destructive',
        title: 'Access Restricted',
        description: 'This action requires a signed-in or verified admin account.',
      });
    };

    errorEmitter.on('permission-error', handleError);

    return () => {
      errorEmitter.off('permission-error', handleError);
    };
  }, [toast]);

  return null;
}
