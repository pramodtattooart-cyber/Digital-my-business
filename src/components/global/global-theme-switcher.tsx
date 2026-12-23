'use client';

import React, { useState } from 'react';
import { Palette, Sun, Moon, Check, RotateCcw } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useGlobalTheme } from '@/context/global-theme-provider';
import { cn } from '@/lib/utils';

interface GlobalThemeSwitcherProps {
  className?: string;
  compact?: boolean;
  variant?: 'default' | 'dark';
}

export function GlobalThemeSwitcher({
  className,
  compact = false,
  variant = 'default',
}: GlobalThemeSwitcherProps) {
  const {
    presetId,
    preset,
    presets,
    customPrimaryHex,
    setPresetId,
    setCustomPrimaryHex,
    resetCustomColor,
    colorMode,
    toggleColorMode,
  } = useGlobalTheme();
  const [open, setOpen] = useState(false);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label="Website Color Theme"
          title={`Theme: ${preset.name}`}
          className={cn(
            'inline-flex items-center justify-center gap-2 shrink-0 whitespace-nowrap transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
            compact ? 'h-10 w-10 rounded-full' : 'h-10 px-3 sm:px-3.5 rounded-full',
            variant === 'dark'
              ? 'bg-slate-900 hover:bg-slate-800 text-slate-100 border border-slate-700 shadow-[0_3px_0_rgba(15,23,42,0.85)] active:translate-y-0.5'
              : 'theme-btn-3d-soft',
            className
          )}
        >
          <span
            className="w-4 h-4 rounded-full border-2 border-white shadow-sm shrink-0"
            style={{ backgroundColor: customPrimaryHex || preset.swatch }}
          />
          {!compact && (
            <span className="hidden lg:inline text-xs font-extrabold tracking-tight">
              Theme
            </span>
          )}
          {compact && <Palette className="w-3.5 h-3.5 hidden" />}
        </button>
      </PopoverTrigger>

      <PopoverContent
        align="end"
        sideOffset={10}
        className="w-[310px] sm:w-[332px] p-4 rounded-2xl border-2 border-border bg-card text-card-foreground shadow-[0_20px_50px_rgba(15,23,42,0.2)] z-[1200]"
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-border">
            <div className="flex items-center gap-2 min-w-0">
              <div
                className="w-8 h-8 rounded-xl text-white flex items-center justify-center shrink-0 shadow-sm"
                style={{ background: 'var(--brand-gradient)' }}
              >
                <Palette className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-extrabold leading-tight truncate">
                  Global Color Theme
                </p>
                <p className="text-[11px] text-muted-foreground truncate">
                  Applies across all pages &amp; dashboards
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={toggleColorMode}
              aria-label="Toggle Light or Dark Mode"
              className="h-9 px-2.5 rounded-xl border border-border bg-secondary/70 hover:bg-secondary text-foreground text-xs font-bold inline-flex items-center gap-1.5 shrink-0 transition-colors"
            >
              {colorMode === 'dark' ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-amber-400" />
                  <span>Light</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5 text-primary" />
                  <span>Dark</span>
                </>
              )}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {presets.map((item) => {
              const isSelected = item.id === presetId && !customPrimaryHex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setPresetId(item.id)}
                  className={cn(
                    'flex items-center gap-2.5 p-2.5 rounded-xl border-2 text-left transition-all duration-150',
                    isSelected
                      ? 'border-primary bg-secondary/80 shadow-sm -translate-y-0.5'
                      : 'border-border/80 bg-background/60 hover:border-primary/50 hover:bg-secondary/40'
                  )}
                >
                  <span
                    className="w-7 h-7 rounded-lg shrink-0 flex items-center justify-center text-white shadow-sm"
                    style={{
                      background: `linear-gradient(135deg, ${item.swatch}, ${item.accentSwatch})`,
                    }}
                  >
                    {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold leading-tight truncate">{item.name}</p>
                    <p className="text-[10px] text-muted-foreground truncate mt-0.5">
                      {item.tagline}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Custom Global Brand Accent Color Picker */}
          <div className="pt-2.5 border-t border-border flex items-center justify-between gap-2">
            <label className="flex items-center gap-2.5 text-xs font-semibold text-foreground cursor-pointer min-w-0">
              <input
                type="color"
                value={customPrimaryHex || preset.primaryHex}
                onChange={(e) => setCustomPrimaryHex(e.target.value)}
                aria-label="Custom Global Theme Color"
                className="w-8 h-8 rounded-lg border border-border cursor-pointer bg-transparent p-0.5 shrink-0"
              />
              <div className="min-w-0">
                <span className="block text-xs font-bold leading-tight">Custom Accent</span>
                <span className="block text-[10px] font-mono text-muted-foreground">
                  {customPrimaryHex || preset.primaryHex}
                </span>
              </div>
            </label>

            {customPrimaryHex && (
              <button
                type="button"
                onClick={resetCustomColor}
                className="h-8 px-2.5 rounded-lg border border-border hover:bg-secondary text-xs font-semibold inline-flex items-center gap-1 shrink-0 transition-colors"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
