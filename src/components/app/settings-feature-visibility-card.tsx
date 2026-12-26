'use client';

import React from 'react';
import { Eye, EyeOff, LayoutGrid, Lock, RotateCcw, SlidersHorizontal } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  LIVE_SHOP_SECTION_LIST,
  SIDEBAR_FEATURE_LIST,
  isLiveShopSectionVisible,
  isSidebarFeatureVisible,
  type FeatureVisibilityConfig,
} from '@/lib/feature-visibility';

interface SettingsFeatureVisibilityCardProps {
  value?: FeatureVisibilityConfig | null;
  isSaving?: boolean;
  onSave: (
    next: FeatureVisibilityConfig,
    title: string,
    description: string
  ) => Promise<void> | void;
}

export function SettingsFeatureVisibilityCard({
  value,
  isSaving = false,
  onSave,
}: SettingsFeatureVisibilityCardProps) {
  const currentConfig: FeatureVisibilityConfig = {
    sidebar: { ...(value?.sidebar || {}) },
    homeSections: { ...(value?.homeSections || {}) },
  };

  const toggleSidebarItem = (key: string, label: string, lockedOn?: boolean) => {
    if (lockedOn || isSaving) return;
    const currentlyVisible = isSidebarFeatureVisible(currentConfig, key);
    const nextConfig: FeatureVisibilityConfig = {
      sidebar: {
        ...(currentConfig.sidebar || {}),
        [key]: !currentlyVisible,
      },
      homeSections: { ...(currentConfig.homeSections || {}) },
    };
    void onSave(
      nextConfig,
      !currentlyVisible ? `${label} ON` : `${label} OFF`,
      !currentlyVisible
        ? `Ab "${label}" sidebar aur home hub mein dikhega.`
        : `Ab "${label}" sidebar aur home hub se hide ho gaya hai.`
    );
  };

  const toggleHomeSection = (key: string, label: string) => {
    if (isSaving) return;
    const currentlyVisible = isLiveShopSectionVisible(currentConfig, key);
    const nextConfig: FeatureVisibilityConfig = {
      sidebar: { ...(currentConfig.sidebar || {}) },
      homeSections: {
        ...(currentConfig.homeSections || {}),
        [key]: !currentlyVisible,
      },
    };
    void onSave(
      nextConfig,
      !currentlyVisible ? `${label} ON` : `${label} OFF`,
      !currentlyVisible
        ? `Ab "${label}" Live Shop Website par dikhega.`
        : `Ab "${label}" Live Shop Website se hide ho gaya hai.`
    );
  };

  const showAllSidebar = () => {
    if (isSaving) return;
    void onSave(
      { sidebar: {}, homeSections: { ...(currentConfig.homeSections || {}) } },
      'All Sidebar Features ON',
      'Saare sidebar features wapas show kar diye gaye hain.'
    );
  };

  const showAllHomeSections = () => {
    if (isSaving) return;
    void onSave(
      { sidebar: { ...(currentConfig.sidebar || {}) }, homeSections: {} },
      'All Home Page Sections ON',
      'Saare Live Shop Website sections wapas show kar diye gaye hain.'
    );
  };

  const visibleSidebarCount = SIDEBAR_FEATURE_LIST.filter((item) =>
    isSidebarFeatureVisible(currentConfig, item.key)
  ).length;
  const visibleHomeCount = LIVE_SHOP_SECTION_LIST.filter((item) =>
    isLiveShopSectionVisible(currentConfig, item.key)
  ).length;

  return (
    <section className="bg-gradient-to-b from-white via-[#FDFEFF] to-[#F3F7FC] border-[3px] border-[#94A3B8] border-b-[8px] border-b-[#64748B] rounded-[26px] shadow-[0_10px_24px_rgba(15,23,42,0.12)] overflow-hidden text-left">
      {/* Header */}
      <div className="bg-gradient-to-r from-[#0F172A] via-[#1E3A8A] to-[#0F172A] text-white px-4 sm:px-5 py-3.5 border-b-2 border-black flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <span className="w-10 h-10 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0 shadow">
            <SlidersHorizontal className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-black uppercase tracking-wide leading-tight">
              Sidebar &amp; Home Page Feature ON / OFF Control
            </h2>
            <p className="text-xs sm:text-[13px] text-sky-100 font-bold">
              Jo feature ON rakhenge wahi dikhega — jo OFF karenge wo turant hide ho jayega
            </p>
          </div>
        </div>
        <span className="px-3 py-1 rounded-full bg-amber-400/20 border border-amber-300/60 text-amber-200 text-xs font-black uppercase shrink-0">
          {isSaving ? 'Saving...' : `${visibleSidebarCount}/${SIDEBAR_FEATURE_LIST.length} Sidebar · ${visibleHomeCount}/${LIVE_SHOP_SECTION_LIST.length} Home`}
        </span>
      </div>

      <div className="p-4 sm:p-6 space-y-6">
        {/* 1. LIVE SHOP WEBSITE / HOME PAGE SECTIONS */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b-2 border-slate-200">
            <div className="flex items-center gap-2">
              <LayoutGrid className="w-4 h-4 text-blue-600" />
              <h3 className="text-sm sm:text-base font-black uppercase text-slate-900">
                Home Page / Live Shop Website Sections
              </h3>
            </div>
            <button
              type="button"
              disabled={isSaving}
              onClick={showAllHomeSections}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-300 text-[11px] font-black uppercase text-slate-800 cursor-pointer disabled:opacity-60"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Show All
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {LIVE_SHOP_SECTION_LIST.map((item) => {
              const isOn = isLiveShopSectionVisible(currentConfig, item.key);
              return (
                <button
                  key={item.key}
                  type="button"
                  disabled={isSaving}
                  onClick={() => toggleHomeSection(item.key, item.label)}
                  className={cn(
                    'flex items-center justify-between gap-3 p-3.5 rounded-2xl border-2 border-b-4 text-left transition-all cursor-pointer disabled:opacity-60',
                    isOn
                      ? 'bg-emerald-50 border-emerald-500 border-b-emerald-600 text-slate-900'
                      : 'bg-slate-100 border-slate-300 border-b-slate-400 text-slate-500'
                  )}
                >
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-black uppercase leading-tight truncate">
                      {item.label}
                    </p>
                    <p className="text-[11px] font-semibold opacity-80 mt-0.5 line-clamp-1">
                      {item.description}
                    </p>
                  </div>
                  <span
                    className={cn(
                      'inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black uppercase shrink-0 border',
                      isOn
                        ? 'bg-emerald-600 text-white border-emerald-700'
                        : 'bg-slate-400 text-white border-slate-500'
                    )}
                  >
                    {isOn ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                    {isOn ? 'ON' : 'OFF'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. SIDEBAR & HOME HUB FEATURES */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b-2 border-slate-200">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-indigo-600" />
              <h3 className="text-sm sm:text-base font-black uppercase text-slate-900">
                Sidebar &amp; Business Hub Features
              </h3>
            </div>
            <button
              type="button"
              disabled={isSaving}
              onClick={showAllSidebar}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-300 text-[11px] font-black uppercase text-slate-800 cursor-pointer disabled:opacity-60"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Show All
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {SIDEBAR_FEATURE_LIST.map((item) => {
              const isOn = isSidebarFeatureVisible(currentConfig, item.key);
              return (
                <button
                  key={item.key}
                  type="button"
                  disabled={isSaving || item.lockedOn}
                  onClick={() => toggleSidebarItem(item.key, item.label, item.lockedOn)}
                  className={cn(
                    'flex items-center justify-between gap-3 p-3.5 rounded-2xl border-2 border-b-4 text-left transition-all',
                    item.lockedOn
                      ? 'bg-amber-50 border-amber-400 border-b-amber-500 text-slate-900 cursor-not-allowed'
                      : isOn
                      ? 'bg-blue-50 border-blue-500 border-b-blue-600 text-slate-900 cursor-pointer'
                      : 'bg-slate-100 border-slate-300 border-b-slate-400 text-slate-500 cursor-pointer'
                  )}
                >
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-black uppercase leading-tight truncate">
                      {item.label}
                    </p>
                    <p className="text-[11px] font-semibold opacity-80 mt-0.5 line-clamp-1">
                      {item.description}
                    </p>
                  </div>
                  {item.lockedOn ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black uppercase shrink-0 bg-amber-400 text-slate-950 border border-amber-600">
                      <Lock className="w-3 h-3" /> ON
                    </span>
                  ) : (
                    <span
                      className={cn(
                        'inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black uppercase shrink-0 border',
                        isOn
                          ? 'bg-blue-600 text-white border-blue-700'
                          : 'bg-slate-400 text-white border-slate-500'
                      )}
                    >
                      {isOn ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                      {isOn ? 'ON' : 'OFF'}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
