'use client';

import type { Firestore } from 'firebase/firestore';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import type { ExecutedActionResult } from '@/lib/ai-agent-actions';

export const AI_AGENT_RECORDS_KEY = 'dmb_ai_agent_records_v1';
export const AI_RECORDS_UPDATED_EVENT = 'dmb:ai-records-updated';
const MAX_LOCAL_RECORDS = 300;

export interface AiAgentRecord {
  id: string;
  sessionId: string;
  timestamp: string; // ISO string
  dateLabel: string; // e.g. "25 Dec 2026"
  timeLabel: string; // e.g. "08:35 AM"
  aiName: string;
  businessName: string;
  userPrompt: string;
  hadImage?: boolean;
  aiReply: string;
  taskTitle: string;
  moduleId: string;
  moduleName: string;
  creditsCharged: number;
  requiresApproval: boolean;
  approvalReason?: string;
  suggestedAppPage?: string;
  executedActions: ExecutedActionResult[];
}

export interface RecordsCloudContext {
  firestore: Firestore | null;
  uid: string | null;
  useCloud: boolean;
}

export function buildRecordStorageKey(scope?: string): string {
  const clean = (scope || 'guest').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
  return `${AI_AGENT_RECORDS_KEY}_${clean}`;
}

export function readLocalAgentRecords(storageScope?: string): AiAgentRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const key = buildRecordStorageKey(storageScope);
    const raw = window.localStorage.getItem(key) || window.localStorage.getItem(AI_AGENT_RECORDS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((r) => r && typeof r === 'object' && typeof r.id === 'string')
      .sort((a, b) => (b.timestamp || '').localeCompare(a.timestamp || ''));
  } catch {
    return [];
  }
}

function writeLocalAgentRecords(records: AiAgentRecord[], storageScope?: string): void {
  if (typeof window === 'undefined') return;
  const trimmed = records.slice(0, MAX_LOCAL_RECORDS);
  try {
    window.localStorage.setItem(buildRecordStorageKey(storageScope), JSON.stringify(trimmed));
  } catch {
    // Fallback if storage quota is tight: keep latest 80 compact entries
    try {
      const compact = trimmed.slice(0, 80).map((r) => ({
        ...r,
        aiReply: r.aiReply.slice(0, 1500),
      }));
      window.localStorage.setItem(buildRecordStorageKey(storageScope), JSON.stringify(compact));
    } catch {
      // ignore
    }
  }
  try {
    window.dispatchEvent(new CustomEvent(AI_RECORDS_UPDATED_EVENT));
  } catch {
    // ignore
  }
}

export async function saveAgentRecord(
  record: AiAgentRecord,
  cloudCtx?: RecordsCloudContext,
  storageScope?: string
): Promise<AiAgentRecord[]> {
  const existing = readLocalAgentRecords(storageScope);
  const next = [record, ...existing.filter((r) => r.id !== record.id)].slice(0, MAX_LOCAL_RECORDS);
  writeLocalAgentRecords(next, storageScope);

  if (cloudCtx?.useCloud && cloudCtx.firestore && cloudCtx.uid) {
    try {
      await setDoc(
        doc(cloudCtx.firestore, 'users', cloudCtx.uid, 'ai_agent_records', record.id),
        {
          ...record,
          userPrompt: record.userPrompt.slice(0, 4000),
          aiReply: record.aiReply.slice(0, 6000),
          createdAt: serverTimestamp(),
        },
        { merge: true }
      );
    } catch {
      // Local copy is already persisted safely
    }
  }

  return next;
}

export async function loadMergedAgentRecords(
  cloudCtx?: RecordsCloudContext,
  storageScope?: string
): Promise<AiAgentRecord[]> {
  const local = readLocalAgentRecords(storageScope);
  if (!cloudCtx?.useCloud || !cloudCtx.firestore || !cloudCtx.uid) {
    return local;
  }

  try {
    const q = query(
      collection(cloudCtx.firestore, 'users', cloudCtx.uid, 'ai_agent_records'),
      orderBy('timestamp', 'desc'),
      limit(150)
    );
    const snap = await getDocs(q);
    if (snap.empty) return local;

    const map = new Map<string, AiAgentRecord>();
    for (const r of local) {
      map.set(r.id, r);
    }
    snap.forEach((docSnap) => {
      const d = docSnap.data() as Partial<AiAgentRecord>;
      const id = d.id || docSnap.id;
      if (!map.has(id)) {
        map.set(id, {
          id,
          sessionId: String(d.sessionId || 'cloud'),
          timestamp: String(d.timestamp || new Date().toISOString()),
          dateLabel: String(d.dateLabel || ''),
          timeLabel: String(d.timeLabel || ''),
          aiName: String(d.aiName || 'AI Agent'),
          businessName: String(d.businessName || 'My Business'),
          userPrompt: String(d.userPrompt || ''),
          hadImage: Boolean(d.hadImage),
          aiReply: String(d.aiReply || ''),
          taskTitle: String(d.taskTitle || 'AI Conversation'),
          moduleId: String(d.moduleId || 'general'),
          moduleName: String(d.moduleName || 'AI Agent'),
          creditsCharged: Number(d.creditsCharged || 0),
          requiresApproval: Boolean(d.requiresApproval),
          approvalReason: d.approvalReason ? String(d.approvalReason) : undefined,
          suggestedAppPage: d.suggestedAppPage ? String(d.suggestedAppPage) : undefined,
          executedActions: Array.isArray(d.executedActions) ? d.executedActions : [],
        });
      }
    });

    const merged = Array.from(map.values())
      .sort((a, b) => (b.timestamp || '').localeCompare(a.timestamp || ''))
      .slice(0, MAX_LOCAL_RECORDS);
    writeLocalAgentRecords(merged, storageScope);
    return merged;
  } catch {
    return local;
  }
}

export async function deleteAgentRecord(
  id: string,
  cloudCtx?: RecordsCloudContext,
  storageScope?: string
): Promise<AiAgentRecord[]> {
  const next = readLocalAgentRecords(storageScope).filter((r) => r.id !== id);
  writeLocalAgentRecords(next, storageScope);

  if (cloudCtx?.useCloud && cloudCtx.firestore && cloudCtx.uid) {
    try {
      await deleteDoc(doc(cloudCtx.firestore, 'users', cloudCtx.uid, 'ai_agent_records', id));
    } catch {
      // ignore
    }
  }
  return next;
}

export async function clearAllAgentRecords(
  cloudCtx?: RecordsCloudContext,
  storageScope?: string
): Promise<void> {
  const existing = readLocalAgentRecords(storageScope);
  writeLocalAgentRecords([], storageScope);

  if (cloudCtx?.useCloud && cloudCtx.firestore && cloudCtx.uid && existing.length > 0) {
    try {
      const batch = writeBatch(cloudCtx.firestore);
      for (const rec of existing.slice(0, 100)) {
        batch.delete(doc(cloudCtx.firestore, 'users', cloudCtx.uid, 'ai_agent_records', rec.id));
      }
      await batch.commit();
    } catch {
      // ignore
    }
  }
}

export function exportAgentRecordsText(records: AiAgentRecord[], businessName: string): string {
  const header = [
    `AI AGENT CONVERSATION & WORK RECORDS`,
    `Business: ${businessName}`,
    `Exported: ${new Date().toLocaleString()}`,
    `Total Records: ${records.length}`,
    `============================================================`,
    ``,
  ].join('\n');

  const body = records
    .map((r, idx) => {
      const actionsText =
        r.executedActions && r.executedActions.length > 0
          ? r.executedActions
              .map((a) => `   - [${a.ok ? 'DONE' : 'FAILED'}] ${a.summary}${a.details ? ` (${a.details})` : ''}`)
              .join('\n')
          : '   - (No in-app write action — chat/info reply only)';
      return [
        `#${idx + 1} | ${r.dateLabel} ${r.timeLabel} | AI: ${r.aiName} | Module: ${r.moduleName} | Credits: -${r.creditsCharged}`,
        `Task: ${r.taskTitle}`,
        `Aapne Kaha (User): ${r.userPrompt}${r.hadImage ? ' [Photo attached]' : ''}`,
        `AI Ne Jawab Diya (${r.aiName}): ${r.aiReply}`,
        `Executed Actions:`,
        actionsText,
        `------------------------------------------------------------`,
      ].join('\n');
    })
    .join('\n\n');

  return header + body;
}
