'use client';

import React, { useRef } from 'react';
import { Calendar, ChevronLeft, ChevronRight, Palette, User, Users } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
    resolveArtistStripTheme,
    type ArtistStripThemeConfig,
} from '@/lib/artist-strip-themes';

export interface ArtistStripItem {
    id?: string;
    name: string;
    role?: string;
    photo?: string;
    workCount: number;
}

interface ArtistPortfolioStripProps {
    artists: ArtistStripItem[];
    selectedArtistName?: string;
    themeConfig?: ArtistStripThemeConfig | null;
    onSelectArtist: (artist: ArtistStripItem) => void;
    onManageSettings?: () => void;
    showManageButton?: boolean;
    onBookAppointment?: () => void;
    className?: string;
}

export function ArtistPortfolioStrip({
    artists,
    selectedArtistName,
    themeConfig,
    onSelectArtist,
    onManageSettings,
    showManageButton = false,
    onBookAppointment,
    className,
}: ArtistPortfolioStripProps) {
    const sliderRef = useRef<HTMLDivElement | null>(null);
    const theme = resolveArtistStripTheme(themeConfig);

    const scrollBy = (direction: 'left' | 'right') => {
        const el = sliderRef.current;
        if (!el) return;
        const delta = Math.max(260, Math.round(el.clientWidth * 0.72));
        el.scrollBy({ left: direction === 'left' ? -delta : delta, behavior: 'smooth' });
    };

    return (
        <section
            aria-label="Our Artists"
            className={cn('w-full px-1 sm:px-2', className)}
        >
            <div
                className="rounded-[24px] border-[3px] border-b-[8px] shadow-[0_12px_28px_rgba(15,23,42,0.16)] overflow-hidden transition-colors duration-200"
                style={{
                    backgroundColor: theme.bgColor,
                    borderColor: theme.borderColor,
                    borderBottomColor: theme.bevelColor,
                }}
            >
                {/* Header Ribbon */}
                <div
                    className="px-4 sm:px-5 py-3 text-white flex flex-wrap items-center justify-between gap-2 border-b-2 border-black/20"
                    style={{ backgroundColor: theme.headerBg }}
                >
                    <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-9 h-9 rounded-xl bg-white/15 border border-white/30 flex items-center justify-center shrink-0">
                            <Users className="w-4 h-4 text-white" />
                        </span>
                        <div className="text-left min-w-0">
                            <h3 className="text-sm sm:text-base font-black uppercase tracking-wide leading-tight truncate">
                                Our Artists &amp; Creators
                            </h3>
                            <p className="text-[11px] font-bold text-white/85 truncate">
                                Artist ke photo ya naam par click karke unka poora work dekhein
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                        {artists.length > 1 && (
                            <div className="hidden sm:flex items-center gap-1">
                                <button
                                    type="button"
                                    onClick={() => scrollBy('left')}
                                    aria-label="Scroll artists left"
                                    className="w-8 h-8 rounded-lg bg-white/15 hover:bg-white/25 border border-white/30 flex items-center justify-center cursor-pointer transition-colors"
                                >
                                    <ChevronLeft className="w-4 h-4" />
                                </button>
                                <button
                                    type="button"
                                    onClick={() => scrollBy('right')}
                                    aria-label="Scroll artists right"
                                    className="w-8 h-8 rounded-lg bg-white/15 hover:bg-white/25 border border-white/30 flex items-center justify-center cursor-pointer transition-colors"
                                >
                                    <ChevronRight className="w-4 h-4" />
                                </button>
                            </div>
                        )}
                        {showManageButton && onManageSettings && (
                            <button
                                type="button"
                                onClick={onManageSettings}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-black uppercase border border-amber-600 cursor-pointer shadow-sm"
                            >
                                <Palette className="w-3.5 h-3.5" />
                                <span>{artists.length > 0 ? 'Edit & Theme' : '+ Add Artist'}</span>
                            </button>
                        )}
                    </div>
                </div>

                {/* FULL-SIZE LARGE IMAGE CARDS WITH COMPACT BOTTOM NAME PATTI */}
                {artists.length > 0 ? (
                    <div
                        ref={sliderRef}
                        className="p-3.5 sm:p-5 flex flex-nowrap gap-3.5 sm:gap-4 overflow-x-auto scroll-smooth snap-x snap-mandatory [scrollbar-width:thin]"
                    >
                        {artists.map((artist, idx) => {
                            const isSelected =
                                (selectedArtistName || '').toLowerCase() ===
                                artist.name.toLowerCase();
                            return (
                                <button
                                    key={artist.id || `${artist.name}-${idx}`}
                                    type="button"
                                    onClick={() => onSelectArtist(artist)}
                                    className={cn(
                                        'group relative shrink-0 snap-start w-[185px] sm:w-[225px] lg:w-[255px] aspect-[3/4] rounded-2xl overflow-hidden border-[3px] border-b-[6px] shadow-[0_10px_22px_rgba(15,23,42,0.2)] transition-all duration-200 hover:-translate-y-1 active:translate-y-0 cursor-pointer bg-slate-900',
                                        isSelected && 'ring-4 ring-amber-400 -translate-y-1'
                                    )}
                                    style={{
                                        borderColor: isSelected ? '#F59E0B' : theme.borderColor,
                                        borderBottomColor: isSelected ? '#B45309' : theme.bevelColor,
                                    }}
                                >
                                    {/* FULL-SIZE EDGE-TO-EDGE IMAGE */}
                                    {artist.photo ? (
                                        <img
                                            src={artist.photo}
                                            alt={artist.name}
                                            className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-500"
                                        />
                                    ) : (
                                        <div
                                            className="w-full h-full flex flex-col items-center justify-center gap-2"
                                            style={{ backgroundColor: theme.headerBg }}
                                        >
                                            <User className="w-16 h-16 text-white/80" />
                                            <span className="text-[11px] font-black uppercase text-white/80 tracking-wider">
                                                No Photo
                                            </span>
                                        </div>
                                    )}

                                    {/* TOP-RIGHT COMPACT WORK COUNT BADGE */}
                                    <span className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-full bg-black/70 backdrop-blur-sm border border-white/30 text-white text-[10px] font-black uppercase shadow">
                                        {artist.workCount} {artist.workCount === 1 ? 'Work' : 'Works'}
                                    </span>

                                    {/* COMPACT BOTTOM NAME PATTI OVER THE IMAGE */}
                                    <div
                                        className="absolute inset-x-0 bottom-0 px-3 py-2 backdrop-blur-sm border-t border-white/25 text-left"
                                        style={{
                                            backgroundColor: theme.pattiBg,
                                            color: theme.pattiText,
                                        }}
                                    >
                                        <p className="text-xs sm:text-sm font-black uppercase tracking-tight leading-tight truncate">
                                            {artist.name}
                                        </p>
                                        {artist.role && (
                                            <p className="text-[10px] font-bold opacity-85 truncate leading-tight mt-0.5">
                                                {artist.role}
                                            </p>
                                        )}
                                    </div>
                                </button>
                            );
                        })}
                    </div>
                ) : (
                    <div className="p-5 flex flex-wrap items-center justify-between gap-3 text-left">
                        <p
                            className="text-xs sm:text-sm font-black"
                            style={{ color: theme.textColor }}
                        >
                            Apne artists ka photo aur naam corner Settings button ya Vendor Profile Settings se add karein—yahan full-size image cards aur custom background theme ke saath unka poora work dikhega.
                        </p>
                        {showManageButton && onManageSettings && (
                            <button
                                type="button"
                                onClick={onManageSettings}
                                className="px-4 py-2.5 rounded-xl text-white text-xs font-black uppercase border-b-4 border-black/30 cursor-pointer shadow"
                                style={{ backgroundColor: theme.headerBg }}
                            >
                                + Add Artists in Settings
                            </button>
                        )}
                    </div>
                )}
            </div>

            {onBookAppointment && (
                <div className="mt-4 sm:mt-5 flex justify-center">
                    <button
                        type="button"
                        onClick={onBookAppointment}
                        className="w-full sm:w-auto sm:min-w-[360px] h-14 sm:h-16 px-8 sm:px-12 rounded-2xl bg-gradient-to-r from-sky-400 via-sky-300 to-pink-300 hover:from-sky-300 hover:via-pink-200 hover:to-pink-400 text-slate-950 font-black uppercase text-base sm:text-xl tracking-wide border-2 border-sky-600 border-b-[6px] border-b-pink-500 shadow-[0_10px_28px_rgba(56,189,248,0.38),0_6px_18px_rgba(244,114,182,0.32)] active:translate-y-0.5 transition-all cursor-pointer inline-flex items-center justify-center gap-3"
                    >
                        <Calendar className="w-6 h-6 sm:w-7 sm:h-7 shrink-0 stroke-[2.5]" />
                        <span>Book Appointment</span>
                    </button>
                </div>
            )}
        </section>
    );
}
