
'use client';

import { useState, useEffect, useContext } from 'react';
import {
  DocumentReference,
  onSnapshot,
  DocumentData,
  FirestoreError,
  DocumentSnapshot,
} from 'firebase/firestore';
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError } from '@/firebase/errors';
import { FirebaseContext } from '@/firebase/provider';
import { AdminAccessContext } from '@/firebase/admin-access-context';

/** Utility type to add an 'id' field to a given type T. */
type WithId<T> = T & { id: string };

/**
 * Interface for the return value of the useDoc hook.
 * @template T Type of the document data.
 */
export interface UseDocResult<T> {
  data: WithId<T> | null; // Document data with ID, or null.
  isLoading: boolean;       // True if loading.
  error: FirestoreError | Error | null; // Error object, or null.
}

const PUBLIC_SYSTEM_CONFIG_PATHS = new Set([
  'system_config/global',
  'system_config/website',
  'system_config/seo',
  'system_config/social',
]);

/**
 * React hook to subscribe to a single Firestore document in real-time.
 */
export function useDoc<T = any>(
  memoizedDocRef: DocumentReference<DocumentData> | null | undefined
): UseDocResult<T> {
  type StateDataType = WithId<T> | null;

  const firebaseCtx = useContext(FirebaseContext);
  const adminAccess = useContext(AdminAccessContext);
  const authUser = firebaseCtx?.user ?? null;
  const isAuthLoading = firebaseCtx?.isUserLoading ?? false;

  const [data, setData] = useState<StateDataType>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<FirestoreError | Error | null>(null);

  const docPath = memoizedDocRef?.path || '';
  const isPublicDoc = PUBLIC_SYSTEM_CONFIG_PATHS.has(docPath);
  const isOwnAdminCheckDoc = Boolean(authUser?.uid && docPath === `admins/${authUser.uid}`);
  const isBlockedByAdminGate =
    adminAccess.isInsideAdminConsole &&
    !adminAccess.canReadAdminFirestore &&
    !isPublicDoc &&
    !isOwnAdminCheckDoc;

  useEffect(() => {
    let active = true;

    if (!memoizedDocRef || isBlockedByAdminGate) {
      setData(null);
      setIsLoading(false);
      setError(null);
      return;
    }

    if (!isPublicDoc && (isAuthLoading || !authUser)) {
      setData(null);
      setIsLoading(isAuthLoading);
      setError(null);
      return;
    }

    setIsLoading(true);
    setError(null);

    let unsubscribe: (() => void) | null = null;
    try {
      unsubscribe = onSnapshot(
        memoizedDocRef,
        (snapshot: DocumentSnapshot<DocumentData>) => {
          if (!active) return;

          if (snapshot.exists()) {
            setData({ ...(snapshot.data() as T), id: snapshot.id });
          } else {
            setData(null);
          }
          setError(null);
          setIsLoading(false);
        },
        (snapshotError: FirestoreError) => {
          if (!active) return;

          if (snapshotError.code === 'permission-denied') {
            const contextualError = new FirestorePermissionError({
              operation: 'get',
              path: memoizedDocRef.path,
            });
            setError(contextualError);
            setData(null);
            setIsLoading(false);
            errorEmitter.emit('permission-error', contextualError);
            return;
          }

          console.error('Firestore useDoc snapshot error:', snapshotError);
          setError(snapshotError);
          setData(null);
          setIsLoading(false);
        }
      );
    } catch (e: any) {
      if (active) {
        console.error('Firestore Doc Listener Init Fault:', e);
        setError(e);
        setIsLoading(false);
      }
    }

    return () => {
      active = false;
      if (unsubscribe) {
        try {
          unsubscribe();
        } catch {
          // Ignore teardown errors if Firestore stream already terminated
        }
      }
    };
  }, [memoizedDocRef, isPublicDoc, isAuthLoading, authUser?.uid, isBlockedByAdminGate]);

  return { data, isLoading, error };
}
