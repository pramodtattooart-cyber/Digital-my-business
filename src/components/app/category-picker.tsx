'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Plus, Search, Tag, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { buildCategoryGroups, TOTAL_GLOBAL_CATEGORIES_COUNT } from '@/lib/global-categories';

interface CategoryPickerProps {
    value: string;
    onChange: (value: string) => void;
    businessCategory?: string;
    savedCategories?: string[];
    placeholder?: string;
    className?: string;
}

export function CategoryPicker({
    value,
    onChange,
    businessCategory,
    savedCategories = [],
    placeholder = 'Select or search category...',
    className,
}: CategoryPickerProps) {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');
    const [activeGroup, setActiveGroup] = useState<string>('ALL');
    const containerRef = useRef<HTMLDivElement | null>(null);
    const searchInputRef = useRef<HTMLInputElement | null>(null);

    const groups = useMemo(
        () => buildCategoryGroups(savedCategories, businessCategory),
        [savedCategories, businessCategory]
    );

    const totalCount = useMemo(
        () => groups.reduce((acc, g) => acc + g.categories.length, 0),
        [groups]
    );

    const trimmedQuery = query.trim();
    const lowerQuery = trimmedQuery.toLowerCase();

    const filteredGroups = useMemo(() => {
        return groups
            .filter((g) => activeGroup === 'ALL' || g.group === activeGroup)
            .map((g) => {
                if (!lowerQuery) return g;
                const groupMatch = g.group.toLowerCase().includes(lowerQuery);
                const matches = groupMatch
                    ? g.categories
                    : g.categories.filter((c) => c.toLowerCase().includes(lowerQuery));
                return { group: g.group, categories: matches };
            })
            .filter((g) => g.categories.length > 0);
    }, [groups, activeGroup, lowerQuery]);

    const exactMatchExists = useMemo(() => {
        if (!lowerQuery) return true;
        return groups.some((g) =>
            g.categories.some((c) => c.toLowerCase() === lowerQuery)
        );
    }, [groups, lowerQuery]);

    const totalFiltered = useMemo(
        () => filteredGroups.reduce((acc, g) => acc + g.categories.length, 0),
        [filteredGroups]
    );

    useEffect(() => {
        if (!open) return;
        const timer = setTimeout(() => {
            searchInputRef.current?.focus();
        }, 40);
        return () => clearTimeout(timer);
    }, [open]);

    useEffect(() => {
        if (!open) return;
        const handleOutside = (e: MouseEvent) => {
            if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
                setOpen(false);
            }
        };
        const handleKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                setOpen(false);
            }
        };
        document.addEventListener('mousedown', handleOutside);
        document.addEventListener('keydown', handleKey);
        return () => {
            document.removeEventListener('mousedown', handleOutside);
            document.removeEventListener('keydown', handleKey);
        };
    }, [open]);

    const selectCategory = (cat: string) => {
        const clean = cat.trim().slice(0, 100);
        if (!clean) return;
        onChange(clean);
        setOpen(false);
        setQuery('');
    };

    return (
        <div ref={containerRef} className={cn('relative w-full', className)}>
            {/* Trigger Button */}
            <button
                type="button"
                onClick={() => setOpen((prev) => !prev)}
                className={cn(
                    'w-full h-13 px-4 rounded-xl bg-white dark:bg-black/40 border-2 border-slate-300 dark:border-white/20 hover:border-blue-500 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer',
                    open && 'border-blue-600 ring-2 ring-blue-500/20'
                )}
            >
                <span className="flex items-center gap-2 min-w-0">
                    <Tag className="w-4 h-4 text-blue-600 shrink-0" />
                    <span className="font-black text-sm text-foreground truncate">
                        {value || placeholder}
                    </span>
                </span>
                <span className="flex items-center gap-1.5 shrink-0">
                    <span className="hidden sm:inline-flex px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-[10px] font-black text-blue-700 dark:text-blue-300">
                        {TOTAL_GLOBAL_CATEGORIES_COUNT}+
                    </span>
                    <ChevronDown
                        className={cn(
                            'w-4 h-4 text-slate-500 transition-transform duration-150',
                            open && 'rotate-180 text-blue-600'
                        )}
                    />
                </span>
            </button>

            {/* Dropdown Panel (non-portaled so Radix Dialog focus/scroll lock never interferes) */}
            {open && (
                <div
                    onWheel={(e) => e.stopPropagation()}
                    className="absolute left-0 right-0 top-[calc(100%+6px)] z-[1200] rounded-2xl bg-white dark:bg-[#161b22] border-2 border-slate-300 dark:border-white/20 border-b-4 border-b-slate-400 dark:border-b-white/30 shadow-[0_18px_40px_rgba(15,23,42,0.22)] overflow-hidden"
                >
                    {/* Search Header */}
                    <div className="p-2.5 border-b border-slate-200 dark:border-white/10 bg-slate-50/90 dark:bg-black/30 space-y-2">
                        <div className="relative">
                            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                                ref={searchInputRef}
                                type="text"
                                value={query}
                                onChange={(e) => setQuery(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter' && trimmedQuery) {
                                        e.preventDefault();
                                        selectCategory(trimmedQuery);
                                    }
                                }}
                                placeholder={`Search ${totalCount}+ world categories (e.g. Saree, Bridal, Mobile, Cake)...`}
                                className="w-full h-10 pl-9 pr-8 rounded-xl bg-white dark:bg-[#0d1117] border-2 border-slate-200 dark:border-white/15 focus:border-blue-500 focus:outline-none text-sm font-bold text-foreground placeholder:text-slate-400 placeholder:font-medium"
                            />
                            {query && (
                                <button
                                    type="button"
                                    onClick={() => setQuery('')}
                                    aria-label="Clear category search"
                                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded-full text-slate-400 hover:text-slate-700 dark:hover:text-white"
                                >
                                    <X className="w-4 h-4" />
                                </button>
                            )}
                        </div>

                        {/* Group Filter Chips */}
                        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                            <button
                                type="button"
                                onClick={() => setActiveGroup('ALL')}
                                className={cn(
                                    'px-2.5 py-1 rounded-lg text-[11px] font-black whitespace-nowrap shrink-0 border transition-colors cursor-pointer',
                                    activeGroup === 'ALL'
                                        ? 'bg-blue-600 text-white border-blue-700'
                                        : 'bg-white dark:bg-white/5 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-white/15 hover:bg-blue-50'
                                )}
                            >
                                All ({totalCount})
                            </button>
                            {groups.map((g) => (
                                <button
                                    key={g.group}
                                    type="button"
                                    onClick={() => setActiveGroup(g.group)}
                                    className={cn(
                                        'px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap shrink-0 border transition-colors cursor-pointer',
                                        activeGroup === g.group
                                            ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-900'
                                            : 'bg-white dark:bg-white/5 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-white/15 hover:bg-slate-100'
                                    )}
                                >
                                    {g.group.split(',')[0].split('&')[0].trim()} ({g.categories.length})
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Use Custom Category Row when search doesn't exactly match */}
                    {trimmedQuery && !exactMatchExists && (
                        <button
                            type="button"
                            onClick={() => selectCategory(trimmedQuery)}
                            className="w-full px-3.5 py-2.5 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:hover:bg-emerald-900/60 border-b border-emerald-200 dark:border-emerald-800 flex items-center gap-2 text-left text-xs font-black text-emerald-800 dark:text-emerald-200 cursor-pointer"
                        >
                            <Plus className="w-4 h-4 shrink-0" />
                            <span>Use custom category: &ldquo;{trimmedQuery}&rdquo;</span>
                        </button>
                    )}

                    {/* Scrollable Grouped Categories List */}
                    <div className="max-h-[300px] overflow-y-auto overscroll-contain p-2 space-y-3">
                        {filteredGroups.length === 0 ? (
                            <div className="py-6 text-center space-y-2">
                                <p className="text-xs font-bold text-slate-500">
                                    No matching category found for &ldquo;{trimmedQuery}&rdquo;
                                </p>
                                {trimmedQuery && (
                                    <button
                                        type="button"
                                        onClick={() => selectCategory(trimmedQuery)}
                                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black cursor-pointer"
                                    >
                                        <Plus className="w-3.5 h-3.5" /> Add &ldquo;{trimmedQuery}&rdquo;
                                    </button>
                                )}
                            </div>
                        ) : (
                            filteredGroups.map((g) => (
                                <div key={g.group} className="space-y-1">
                                    <div className="sticky top-0 z-10 px-2.5 py-1 rounded-md bg-slate-100/95 dark:bg-[#1e2631] backdrop-blur-sm flex items-center justify-between">
                                        <span className="text-[10px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-300">
                                            {g.group}
                                        </span>
                                        <span className="text-[10px] font-bold text-slate-400">
                                            {g.categories.length}
                                        </span>
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 px-0.5">
                                        {g.categories.map((cat) => {
                                            const isSelected =
                                                (value || '').trim().toLowerCase() === cat.toLowerCase();
                                            return (
                                                <button
                                                    key={`${g.group}-${cat}`}
                                                    type="button"
                                                    onClick={() => selectCategory(cat)}
                                                    className={cn(
                                                        'w-full px-2.5 py-2 rounded-lg text-left text-xs font-bold flex items-center justify-between gap-2 transition-colors cursor-pointer',
                                                        isSelected
                                                            ? 'bg-blue-600 text-white shadow-sm'
                                                            : 'text-slate-800 dark:text-slate-100 hover:bg-blue-50 dark:hover:bg-blue-950/50 border border-transparent hover:border-blue-200 dark:hover:border-blue-800'
                                                    )}
                                                >
                                                    <span className="truncate">{cat}</span>
                                                    {isSelected && <Check className="w-3.5 h-3.5 shrink-0" />}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            ))
                        )}
                    </div>

                    {/* Footer count */}
                    <div className="px-3 py-1.5 bg-slate-50 dark:bg-black/30 border-t border-slate-200 dark:border-white/10 flex items-center justify-between text-[10px] font-bold text-slate-500">
                        <span>Showing {totalFiltered} of {totalCount} categories</span>
                        <button
                            type="button"
                            onClick={() => setOpen(false)}
                            className="font-black text-blue-600 hover:underline cursor-pointer"
                        >
                            Close
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
