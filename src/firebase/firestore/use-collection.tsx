
'use client';

import { useState, useEffect, useContext } from 'react';
import {
  Query,
  onSnapshot,
  DocumentData,
  FirestoreError,
  QuerySnapshot,
  CollectionReference,
} from 'firebase/firestore';
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError } from '@/firebase/errors';
import { FirebaseContext } from '@/firebase/provider';
import { AdminAccessContext } from '@/firebase/admin-access-context';

/** Utility type to add an 'id' field to a given type T. */
export type WithId<T> = T & { id: string };

/**
 * Interface for the return value of the useCollection hook.
 * @template T Type of the document data.
 */
export interface UseCollectionResult<T> {
  data: WithId<T>[] | null; // Document data with ID, or null.
  isLoading: boolean;       // True if loading.
  error: FirestoreError | Error | null; // Error object, or null.
}

export interface InternalQuery extends Query<DocumentData> {
  _query?: {
    path?: {
      canonicalString(): string;
      toString(): string;
    };
  };
}

/**
 * React hook to subscribe to a Firestore collection or query in real-time.
 */
export function useCollection<T = any>(
  memoizedTargetRefOrQuery: (CollectionReference<DocumentData> | Query<DocumentData>) | null | undefined
): UseCollectionResult<T> {
  type ResultItemType = WithId<T>;
  type StateDataType = ResultItemType[] | null;

  const firebaseCtx = useContext(FirebaseContext);
  const adminAccess = useContext(AdminAccessContext);
  const authUser = firebaseCtx?.user ?? null;
  const isAuthLoading = firebaseCtx?.isUserLoading ?? false;

  const [data, setData] = useState<StateDataType>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<FirestoreError | Error | null>(null);

  const isBlockedByAdminGate =
    adminAccess.isInsideAdminConsole && !adminAccess.canReadAdminFirestore;

  useEffect(() => {
    let active = true;

    // Guard: wait for Firebase Auth readiness, never fire list queries with auth: null,
    // and inside the Admin Console never subscribe to admin collections until Firestore admin auth is verified.
    if (!memoizedTargetRefOrQuery || isAuthLoading || !authUser || isBlockedByAdminGate) {
      setData(null);
      setIsLoading(false);
      setError(null);
      return;
    }

    setIsLoading(true);
    setError(null);

    let unsubscribe: (() => void) | null = null;
    try {
      unsubscribe = onSnapshot(
        memoizedTargetRefOrQuery,
        (snapshot: QuerySnapshot<DocumentData>) => {
          if (!active) return;

          const results: ResultItemType[] = [];
          snapshot.forEach((docSnap) => {
            if (docSnap.exists()) {
              results.push({ ...(docSnap.data() as T), id: docSnap.id });
            }
          });

          setData(results);
          setError(null);
          setIsLoading(false);
        },
        (snapshotError: FirestoreError) => {
          if (!active) return;

          if (snapshotError.code === 'permission-denied') {
            const path: string =
              (memoizedTargetRefOrQuery as any).type === 'collection'
                ? (memoizedTargetRefOrQuery as CollectionReference).path
                : (memoizedTargetRefOrQuery as unknown as InternalQuery)._query?.path?.canonicalString() ||
                  'unknown/path';

            const contextualError = new FirestorePermissionError({
              operation: 'list',
              path,
            });

            setError(contextualError);
            errorEmitter.emit('permission-error', contextualError);
          } else {
            console.error('Firestore useCollection snapshot error:', snapshotError);
            setError(snapshotError);
          }
          setData(null);
          setIsLoading(false);
        }
      );
    } catch (e: any) {
      if (active) {
        console.error('Firestore Listener Init Fault:', e);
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
  }, [memoizedTargetRefOrQuery, authUser?.uid, isAuthLoading, isBlockedByAdminGate]);

  return { data, isLoading, error };
}
