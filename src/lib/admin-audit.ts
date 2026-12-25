'use client';

import { addDoc, collection, serverTimestamp, type Firestore } from 'firebase/firestore';

export interface AdminAuditPayload {
  adminName?: string | null;
  adminEmail?: string | null;
  action: string;
  target: string;
  status?: 'INFO' | 'SUCCESS' | 'WARN' | 'CRITICAL';
  detail?: string;
}

/**
 * Writes a real audit record to Firestore `api_audit_logs`.
 * Safe fire-and-forget helper so admin actions are always recorded without blocking UI.
 */
export async function logAdminAction(
  firestore: Firestore | null | undefined,
  payload: AdminAuditPayload
): Promise<void> {
  if (!firestore) return;
  try {
    await addDoc(collection(firestore, 'api_audit_logs'), {
      adminName: payload.adminName || 'Super Admin',
      adminEmail: payload.adminEmail || 'pramodmehandiarts@gmail.com',
      action: payload.action.slice(0, 80),
      target: payload.target.slice(0, 180),
      status: payload.status || 'SUCCESS',
      detail: (payload.detail || '').slice(0, 400),
      createdAt: serverTimestamp(),
      timestamp: serverTimestamp(),
    });
  } catch {
    // Non-blocking: ignore if admin is in local-passcode-only session without Firestore auth
  }
}

/**
 * Records a real Admin Console login/access session in `admin_sessions`.
 */
export async function recordAdminSession(
  firestore: Firestore | null | undefined,
  payload: {
    adminUid?: string | null;
    adminName?: string | null;
    adminEmail?: string | null;
    action?: string;
  }
): Promise<void> {
  if (!firestore) return;
  try {
    const userAgent =
      typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 140) : 'Browser';
    await addDoc(collection(firestore, 'admin_sessions'), {
      adminUid: payload.adminUid || '',
      adminName: payload.adminName || 'Super Admin',
      adminEmail: payload.adminEmail || 'pramodmehandiarts@gmail.com',
      action: payload.action || 'ADMIN_CONSOLE_OPEN',
      userAgent,
      timestamp: serverTimestamp(),
      createdAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking
  }
}
