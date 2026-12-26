'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  Download,
  Trash2,
  Copy,
  Check,
  ExternalLink,
  MessageSquare,
  CheckCircle2,
  AlertTriangle,
  Receipt,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  History,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useFirebase, useUser } from '@/firebase';
import { useAppState } from '@/context/app-state-provider';
import {
  AI_RECORDS_UPDATED_EVENT,
  type AiAgentRecord,
  clearAllAgentRecords,
  deleteAgentRecord,
  exportAgentRecordsText,
  loadMergedAgentRecords,
  readLocalAgentRecords,
} from '@/lib/ai-agent-records';

type RecordFilterKey =
  | 'all'
  | 'actions'
  | 'bills'
  | 'catalog_finance'
  | 'profile'
  | 'chat_only'
  | 'approval';

interface AiAgentRecordsPanelProps {
  storageKey: string;
  businessName: string;
  aiName: string;
  onOpenAppPage: (page: string) => void;
  onGoToChat: (prompt?: string, skillId?: string | null) => void;
}

const FILTER_OPTIONS: Array<{ key: RecordFilterKey; label: string }> = [
  { key: 'all', label: 'Sabhi Records' },
  { key: 'actions', label: 'Kaam Hua (Actions)' },
  { key: 'bills', label: 'Bills Created' },
  { key: 'catalog_finance', label: 'Catalog & Finance' },
  { key: 'profile', label: 'Profile Updates' },
  { key: 'chat_only', label: 'Sirf Baat-Cheet' },
  { key: 'approval', label: 'Approval Needed' },
];

export default function AiAgentRecordsPanel({
  storageKey,
  businessName,
  aiName,
  onOpenAppPage,
  onGoToChat,
}: AiAgentRecordsPanelProps) {
  const { user } = useUser();
  const { firestore, areServicesAvailable } = useFirebase();
  const { isGuestMode } = useAppState();
  const useCloud = Boolean(areServicesAvailable && firestore && user && !user.isAnonymous && !isGuestMode);

  const cloudCtx = useMemo(
    () => ({ firestore: firestore || null, uid: user?.uid || null, useCloud }),
    [firestore, user?.uid, useCloud]
  );

  const [records, setRecords] = useState<AiAgentRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<RecordFilterKey>('all');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  // Load initial local + merged cloud records and listen for live updates
  useEffect(() => {
    let active = true;
    const localFirst = readLocalAgentRecords(storageKey);
    setRecords(localFirst);
    setIsLoading(false);

    void loadMergedAgentRecords(cloudCtx, storageKey).then((merged) => {
      if (active) setRecords(merged);
    });

    const handleLiveRefresh = () => {
      if (active) setRecords(readLocalAgentRecords(storageKey));
    };
    window.addEventListener(AI_RECORDS_UPDATED_EVENT, handleLiveRefresh);
    return () => {
      active = false;
      window.removeEventListener(AI_RECORDS_UPDATED_EVENT, handleLiveRefresh);
    };
  }, [cloudCtx, storageKey]);

  const stats = useMemo(() => {
    const todayIso = new Date().toISOString().slice(0, 10);
    let totalActions = 0;
    let totalBills = 0;
    let totalCredits = 0;
    let todayCount = 0;

    for (const r of records) {
      totalCredits += Number(r.creditsCharged || 0);
      if ((r.timestamp || '').slice(0, 10) === todayIso) todayCount += 1;
      const doneActions = (r.executedActions || []).filter((a) => a.ok);
      totalActions += doneActions.length;
      totalBills += doneActions.filter((a) => a.type === 'CREATE_BILL').length;
    }

    return {
      totalConversations: records.length,
      totalActions,
      totalBills,
      totalCredits,
      todayCount,
    };
  }, [records]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records.filter((r) => {
      const actions = r.executedActions || [];
      if (filter === 'actions' && !actions.some((a) => a.ok)) return false;
      if (filter === 'bills' && !actions.some((a) => a.type === 'CREATE_BILL')) return false;
      if (
        filter === 'catalog_finance' &&
        !actions.some((a) =>
          ['ADD_CATALOG_ITEM', 'UPDATE_CATALOG_ITEM', 'ADD_EXPENSE', 'ADD_CLIENT', 'ADD_APPOINTMENT'].includes(a.type)
        )
      ) {
        return false;
      }
      if (filter === 'profile' && !actions.some((a) => a.type === 'UPDATE_PROFILE')) return false;
      if (filter === 'chat_only' && actions.length > 0) return false;
      if (filter === 'approval' && !r.requiresApproval) return false;

      if (!q) return true;
      const haystack = [
        r.userPrompt,
        r.aiReply,
        r.taskTitle,
        r.moduleName,
        r.aiName,
        r.dateLabel,
        ...actions.map((a) => `${a.summary} ${a.details || ''} ${a.billNo || ''}`),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [records, filter, searchQuery]);

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleCopyRecord = async (r: AiAgentRecord) => {
    const actionsStr =
      r.executedActions && r.executedActions.length > 0
        ? `\nExecuted Actions:\n${r.executedActions.map((a) => `- ${a.summary}${a.details ? ` (${a.details})` : ''}`).join('\n')}`
        : '';
    const text = `[${r.dateLabel} ${r.timeLabel}] ${r.aiName} (${r.moduleName})\nAapne Kaha: ${r.userPrompt}\n\n${r.aiName} Ka Jawab:\n${r.aiReply}${actionsStr}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(r.id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // ignore
    }
  };

  const handleExportAll = () => {
    const source = filteredRecords.length > 0 ? filteredRecords : records;
    if (source.length === 0) return;
    const content = exportAgentRecordsText(source, businessName);
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ai-agent-records-${new Date().toISOString().slice(0, 10)}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDeleteOne = async (id: string) => {
    const next = await deleteAgentRecord(id, cloudCtx, storageKey);
    setRecords(next);
  };

  const handleConfirmClearAll = async () => {
    await clearAllAgentRecords(cloudCtx, storageKey);
    setRecords([]);
    setConfirmClearAll(false);
  };

  return (
    <section className="space-y-5">
      {/* Header Banner */}
      <div className="rounded-[24px] bg-white border-2 border-b-[6px] border-[#2563EB] p-5 sm:p-6 shadow-[0_12px_28px_rgba(37,99,235,0.12)] flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] text-white flex items-center justify-center shrink-0 shadow-[0_4px_0_#1E3A8A]">
            <History className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-black uppercase tracking-widest text-[#2563EB]">
              Permanent Conversation &amp; Work Log
            </p>
            <h2 className="text-xl sm:text-2xl font-black text-[#0F172A] tracking-tight">
              AI Agent Chat &amp; Work Records
            </h2>
            <p className="text-xs sm:text-sm font-medium text-slate-600 mt-0.5">
              {aiName} se aapne kya-kya baatein ki aur usne kya real kaam kiya (Bills, Catalog, Finance, Profile) — sab yahan hamesha save rehta hai, &ldquo;New Chat&rdquo; karne par bhi delete nahi hota.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onGoToChat()}
            className="h-10 px-4 rounded-full bg-gradient-to-r from-[#1D4ED8] via-[#7C3AED] to-[#EC4899] text-white text-xs font-black inline-flex items-center gap-1.5 shadow-[0_3px_0_#1E3A8A] cursor-pointer hover:brightness-105"
          >
            <MessageSquare className="w-4 h-4 text-[#FACC15]" />
            <span>Back to AI Chat</span>
          </button>

          <button
            type="button"
            onClick={handleExportAll}
            disabled={records.length === 0}
            className="h-10 px-4 rounded-full bg-[#EFF6FF] hover:bg-blue-100 border-2 border-[#2563EB] text-[#2563EB] text-xs font-black inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
          >
            <Download className="w-4 h-4" />
            <span>Export (.txt)</span>
          </button>

          {records.length > 0 && !confirmClearAll && (
            <button
              type="button"
              onClick={() => setConfirmClearAll(true)}
              className="h-10 px-3.5 rounded-full bg-[#FFF1F2] hover:bg-rose-100 border-2 border-[#E11D48]/50 text-[#E11D48] text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              <span>Clear All</span>
            </button>
          )}
        </div>
      </div>

      {/* Safe Inline Clear-All Confirmation Bar */}
      {confirmClearAll && (
        <div className="p-4 rounded-2xl bg-[#FFF1F2] border-2 border-[#E11D48] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs font-black text-[#9F1239]">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>Kya aap sabhi {records.length} saved AI conversation records delete karna chahte hain?</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setConfirmClearAll(false)}
              className="h-8 px-3.5 rounded-full bg-white border border-slate-300 text-slate-700 text-xs font-black cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmClearAll}
              className="h-8 px-4 rounded-full bg-[#E11D48] hover:bg-rose-700 text-white text-xs font-black cursor-pointer"
            >
              Yes, Delete All Records
            </button>
          </div>
        </div>
      )}

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'Total Baat-Cheet', value: stats.totalConversations.toLocaleString(), tone: 'bg-[#EFF6FF] border-[#2563EB] text-[#1D4ED8]' },
          { label: 'Real Kaam Hua', value: stats.totalActions.toLocaleString(), tone: 'bg-[#ECFDF5] border-[#059669] text-[#047857]' },
          { label: 'Bills Created', value: stats.totalBills.toLocaleString(), tone: 'bg-[#FAF5FF] border-[#7C3AED] text-[#6D28D9]' },
          { label: 'Aaj Ke Records', value: stats.todayCount.toLocaleString(), tone: 'bg-[#FFF1F2] border-[#E11D48] text-[#BE123C]' },
        ].map((card) => (
          <div
            key={card.label}
            className={cn('rounded-[20px] border-2 border-b-[4px] p-4 space-y-1', card.tone)}
          >
            <p className="text-[10.5px] font-black uppercase tracking-wider opacity-80">{card.label}</p>
            <p className="text-2xl sm:text-3xl font-black text-[#0F172A]">{card.value}</p>
          </div>
        ))}
      </div>

      {/* Search & Filter Controls */}
      <div className="rounded-[22px] bg-white border-2 border-[#2563EB]/30 p-4 space-y-3 shadow-sm">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search karein (client naam, Bill #, kharcha, catalog item, ya koi baat)..."
            className="w-full h-11 pl-10 pr-4 rounded-full bg-[#F8FAFC] border-2 border-[#2563EB]/25 focus:border-[#2563EB] focus:outline-none text-xs sm:text-sm font-semibold text-[#0F172A]"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {FILTER_OPTIONS.map((opt) => (
            <button
              key={opt.key}
              type="button"
              onClick={() => setFilter(opt.key)}
              className={cn(
                'px-3 py-1.5 rounded-full text-[11px] font-black border-2 transition cursor-pointer',
                filter === opt.key
                  ? 'bg-[#2563EB] text-white border-[#1D4ED8] shadow-sm'
                  : 'bg-[#F8FAFC] text-slate-700 border-slate-200 hover:border-[#2563EB]/50'
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Records List */}
      {isLoading ? (
        <div className="p-10 text-center text-sm font-bold text-slate-500">Records load ho rahe hain...</div>
      ) : filteredRecords.length === 0 ? (
        <div className="rounded-[24px] bg-white border-2 border-dashed border-[#2563EB]/35 p-10 text-center space-y-3">
          <div className="w-14 h-14 mx-auto rounded-full bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
            <Sparkles className="w-7 h-7" />
          </div>
          <h3 className="text-lg font-black text-[#0F172A]">
            {records.length === 0 ? 'Abhi Koi Saved Record Nahi Hai' : 'Is Filter Mein Koi Record Nahi Mila'}
          </h3>
          <p className="text-xs sm:text-sm font-medium text-slate-600 max-w-md mx-auto">
            {records.length === 0
              ? `Jaise hi aap ${aiName} se AI Chat mein koi baat karenge ya bill/catalog/finance ka kaam karwayenge, uska poora record apne-aap yahan save ho jayega.`
              : 'Filter badlein ya search box clear karke sabhi records dekhein.'}
          </p>
          <button
            type="button"
            onClick={() => (records.length === 0 ? onGoToChat() : (setFilter('all'), setSearchQuery('')))}
            className="h-10 px-5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-black cursor-pointer"
          >
            {records.length === 0 ? 'Start AI Chat Now' : 'Show All Records'}
          </button>
        </div>
      ) : (
        <div className="space-y-3.5">
          {filteredRecords.map((rec) => {
            const isExpanded = Boolean(expandedIds[rec.id]);
            const doneActions = (rec.executedActions || []).filter((a) => a.ok);
            const hasLongReply = (rec.aiReply || '').length > 260;

            return (
              <article
                key={rec.id}
                className="rounded-[22px] bg-white border-2 border-b-[5px] border-[#2563EB]/80 p-4 sm:p-5 space-y-3 shadow-[0_6px_18px_rgba(37,99,235,0.08)]"
              >
                {/* Top Metadata Row */}
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-[#EFF6FF] text-[#2563EB] border border-[#2563EB]/30">
                      {rec.moduleName}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-slate-100 text-slate-700">
                      🤖 {rec.aiName}
                    </span>
                    {doneActions.length > 0 && (
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-[#ECFDF5] text-[#059669] border border-[#059669]/40 inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" />
                        {doneActions.length} Action{doneActions.length > 1 ? 's' : ''} Done
                      </span>
                    )}
                    {rec.requiresApproval && (
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-[#FFF1F2] text-[#E11D48] border border-[#E11D48]/40 inline-flex items-center gap-1">
                        <ShieldAlert className="w-3 h-3" />
                        Approval Needed
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 text-[10.5px] font-bold text-slate-500">
                    <span>
                      {rec.dateLabel} • {rec.timeLabel}
                    </span>
                    {rec.creditsCharged > 0 && (
                      <span className="text-[#E11D48] font-black">-{rec.creditsCharged} cr</span>
                    )}
                  </div>
                </div>

                {/* Task Heading */}
                <h4 className="text-sm sm:text-base font-black text-[#0F172A]">{rec.taskTitle}</h4>

                {/* What User Said */}
                <div className="p-3 rounded-2xl bg-gradient-to-r from-[#EFF6FF] to-[#FAF5FF] border border-[#2563EB]/25 space-y-1">
                  <p className="text-[10px] font-black uppercase tracking-wider text-[#2563EB]">
                    Aapne Kaha / Bola (You)
                    {rec.hadImage ? ' • 📷 Photo Attached' : ''}
                  </p>
                  <p className="text-xs sm:text-sm font-bold text-[#0F172A] whitespace-pre-wrap">
                    {rec.userPrompt}
                  </p>
                </div>

                {/* What AI Replied */}
                <div className="p-3 rounded-2xl bg-[#F8FAFC] border border-slate-200 space-y-1">
                  <p className="text-[10px] font-black uppercase tracking-wider text-[#7C3AED]">
                    {rec.aiName} Ne Jawab Diya (AI Reply)
                  </p>
                  <p
                    className={cn(
                      'text-xs sm:text-sm font-medium text-slate-800 whitespace-pre-wrap leading-relaxed',
                      !isExpanded && hasLongReply && 'line-clamp-4'
                    )}
                  >
                    {rec.aiReply}
                  </p>
                  {hasLongReply && (
                    <button
                      type="button"
                      onClick={() => toggleExpand(rec.id)}
                      className="text-[11px] font-black text-[#2563EB] inline-flex items-center gap-1 pt-1 cursor-pointer hover:underline"
                    >
                      {isExpanded ? (
                        <>
                          <ChevronUp className="w-3.5 h-3.5" /> Kam dikhayein
                        </>
                      ) : (
                        <>
                          <ChevronDown className="w-3.5 h-3.5" /> Poora jawab dekhein
                        </>
                      )}
                    </button>
                  )}
                </div>

                {/* Executed Real Actions */}
                {rec.executedActions && rec.executedActions.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-[10px] font-black uppercase tracking-wider text-[#059669]">
                      Kya Real Kaam Hua (Executed Actions)
                    </p>
                    {rec.executedActions.map((act, idx) => (
                      <div
                        key={`${rec.id}-${idx}`}
                        className={cn(
                          'p-2.5 rounded-xl border flex flex-wrap items-center justify-between gap-2',
                          act.ok
                            ? 'bg-[#ECFDF5] border-[#059669]/50 text-[#065F46]'
                            : 'bg-[#FFF1F2] border-[#E11D48]/50 text-[#9F1239]'
                        )}
                      >
                        <div className="flex items-start gap-2 min-w-0 flex-1">
                          {act.type === 'CREATE_BILL' && act.ok ? (
                            <Receipt className="w-4 h-4 shrink-0 mt-0.5 text-[#059669]" />
                          ) : act.ok ? (
                            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#059669]" />
                          ) : (
                            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#E11D48]" />
                          )}
                          <div className="min-w-0">
                            <p className="text-xs font-black leading-snug">{act.summary}</p>
                            {act.details && (
                              <p className="text-[11px] font-semibold opacity-90 mt-0.5">{act.details}</p>
                            )}
                          </div>
                        </div>
                        {act.ok && act.targetPage && (
                          <button
                            type="button"
                            onClick={() => onOpenAppPage(act.targetPage!)}
                            className="h-7 px-3 rounded-full bg-[#059669] hover:bg-emerald-700 text-white text-[10px] font-black inline-flex items-center gap-1 cursor-pointer shrink-0"
                          >
                            <span>Open {act.targetPage}</span>
                            <ExternalLink className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {/* Record Footer Actions */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleCopyRecord(rec)}
                      className="h-7 px-2.5 rounded-full bg-[#EFF6FF] text-[#2563EB] border border-[#2563EB]/30 text-[10.5px] font-black inline-flex items-center gap-1 cursor-pointer"
                    >
                      {copiedId === rec.id ? (
                        <>
                          <Check className="w-3 h-3" /> Copied
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" /> Copy Record
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => onGoToChat(rec.userPrompt, rec.moduleId)}
                      className="h-7 px-2.5 rounded-full bg-white text-[#0F172A] border border-slate-300 hover:border-[#2563EB] text-[10.5px] font-black inline-flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" /> Ask Again
                    </button>

                    {rec.suggestedAppPage && (
                      <button
                        type="button"
                        onClick={() => onOpenAppPage(rec.suggestedAppPage!)}
                        className="h-7 px-2.5 rounded-full bg-[#FAF5FF] text-[#7C3AED] border border-[#7C3AED]/30 text-[10.5px] font-black inline-flex items-center gap-1 cursor-pointer"
                      >
                        <ExternalLink className="w-3 h-3" /> {rec.suggestedAppPage}
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleDeleteOne(rec.id)}
                    className="h-7 px-2.5 rounded-full bg-[#FFF1F2] text-[#E11D48] border border-[#E11D48]/30 text-[10.5px] font-black inline-flex items-center gap-1 cursor-pointer hover:bg-rose-100"
                    title="Delete this record"
                  >
                    <Trash2 className="w-3 h-3" /> Delete
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
