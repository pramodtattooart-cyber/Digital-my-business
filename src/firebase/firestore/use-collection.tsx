
'use client';

import { useState, useEffect, useRef, useContext } from 'react';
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

/* Internal implementation of Query:
  https://github.com/firebase/firebase-js-sdk/blob/c5f08a9bc5da0d2b0207802c972d53724ccef055/packages/firestore/src/lite-api/reference.ts#L143
*/
export interface InternalQuery extends Query<DocumentData> {
  _query?: {
    path?: {
      canonicalString(): string;
      toString(): string;
    }
  }
}

/**
 * React hook to subscribe to a Firestore collection or query in real-time.
 */
export function useCollection<T = any>(
    memoizedTargetRefOrQuery: (CollectionReference<DocumentData> | Query<DocumentData>) | null | undefined,
): UseCollectionResult<T> {
  type ResultItemType = WithId<T>;
  type StateDataType = ResultItemType[] | null;

  const firebaseCtx = useContext(FirebaseContext);
  const authUser = firebaseCtx?.user ?? null;
  const isAuthLoading = firebaseCtx?.isUserLoading ?? false;

  const [data, setData] = useState<StateDataType>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<FirestoreError | Error | null>(null);
  
  // Guard to prevent updates after unmount
  const isMounted = useRef(true);

  useEffect(() => {
    isMounted.current = true;
    
    // Guard: wait for Firebase Auth readiness and never fire list queries with auth: null
    if (!memoizedTargetRefOrQuery || isAuthLoading || !authUser) {
      setData(null);
      setIsLoading(false);
      setError(null);
      return;
    }

    setIsLoading(true);
    setError(null);

    // Using try-catch to handle potential direct execution errors before onSnapshot settles
    try {
        const unsubscribe = onSnapshot(
          memoizedTargetRefOrQuery,
          (snapshot: QuerySnapshot<DocumentData>) => {
            if (!isMounted.current) return;
            
            const results: ResultItemType[] = [];
            // Safe iteration protocol
            snapshot.forEach((doc) => {
               if (doc.exists()) {
                   results.push({ ...(doc.data() as T), id: doc.id });
               }
            });
            
            setData(results);
            setError(null);
            setIsLoading(false);
          },
          (error: FirestoreError) => {
            if (!isMounted.current) return;
            console.error("Firestore useCollection snapshot error:", error);
            
            if (error.code === 'permission-denied') {
              const path: string =
                (memoizedTargetRefOrQuery as any).type === 'collection'
                  ? (memoizedTargetRefOrQuery as CollectionReference).path
                  : (memoizedTargetRefOrQuery as unknown as InternalQuery)._query?.path?.canonicalString() || 'unknown/path';

              const contextualError = new FirestorePermissionError({
                operation: 'list',
                path,
              });

              setError(contextualError);
              errorEmitter.emit('permission-error', contextualError);
            } else {
              setError(error);
            }
            setData(null);
            setIsLoading(false);
          }
        );

        return () => {
          isMounted.current = false;
          unsubscribe();
        };
    } catch (e: any) {
        console.error("Firestore Listener Init Fault:", e);
        setError(e);
        setIsLoading(false);
        return () => { isMounted.current = false; };
    }
  }, [memoizedTargetRefOrQuery, authUser?.uid, isAuthLoading]);

  return { data, isLoading, error };
}
