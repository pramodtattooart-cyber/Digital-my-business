'use client';

import React, { useRef, useState } from 'react';
import {
    AlignCenterVertical,
    AlignEndVertical,
    AlignStartVertical,
    Camera,
    Check,
    Edit3,
    Loader2,
    Palette,
    Plus,
    RotateCcw,
    Trash2,
    User,
    Users,
    X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import {
    ARTIST_STRIP_THEME_PRESETS,
    resolveArtistStripTheme,
    type ArtistStripThemeConfig,
} from '@/lib/artist-strip-themes';

export type ArtistProfile = {
    id: string;
    name: string;
    role?: string;
    photo?: string;
};

export type ArtistStripPosition = 'top' | 'middle' | 'bottom';

interface SettingsArtistsCardProps {
    artists: ArtistProfile[];
    position: ArtistStripPosition;
    themeConfig?: ArtistStripThemeConfig | null;
    isSaving?: boolean;
    onSave: (
        nextArtists: ArtistProfile[],
        nextPosition: ArtistStripPosition,
        nextTheme: ArtistStripThemeConfig,
        successTitle: string,
        successDesc: string
    ) => Promise<void>;
    onOpenLiveShop?: () => void;
}

function compressArtistPhoto(file: File, maxDim = 900, quality = 0.84): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error('Failed to read image file'));
        reader.onload = () => {
            const dataUrl = String(reader.result || '');
            const img = new window.Image();
            img.onload = () => {
                const ratio = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
                const w = Math.max(1, Math.round((img.width || 1) * ratio));
                const h = Math.max(1, Math.round((img.height || 1) * ratio));
                const canvas = document.createElement('canvas');
                canvas.width = w;
                canvas.height = h;
                const ctx = canvas.getContext('2d');
                if (!ctx) {
                    resolve(dataUrl);
                    return;
                }
                ctx.drawImage(img, 0, 0, w, h);
                resolve(canvas.toDataURL('image/jpeg', quality));
            };
            img.onerror = () => resolve(dataUrl);
            img.src = dataUrl;
        };
        reader.readAsDataURL(file);
    });
}

const POSITION_OPTIONS: Array<{
    value: ArtistStripPosition;
    label: string;
    desc: string;
    icon: React.ComponentType<{ className?: string }>;
}> = [
    { value: 'top', label: 'Top', desc: 'Poster Banner ke neeche', icon: AlignStartVertical },
    { value: 'middle', label: 'Middle', desc: 'Categories ke theek upar', icon: AlignCenterVertical },
    { value: 'bottom', label: 'Bottom', desc: 'Google Map ke theek upar', icon: AlignEndVertical },
];

export default function SettingsArtistsCard({
    artists,
    position,
    themeConfig,
    isSaving = false,
    onSave,
    onOpenLiveShop,
}: SettingsArtistsCardProps) {
    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [name, setName] = useState('');
    const [role, setRole] = useState('');
    const [photo, setPhoto] = useState('');
    const [formError, setFormError] = useState('');
    const [isUploading, setIsUploading] = useState(false);

    const activeTheme = resolveArtistStripTheme(themeConfig);
    const currentThemeConfig: ArtistStripThemeConfig = themeConfig || {
        preset: ARTIST_STRIP_THEME_PRESETS[0].id,
        bgColor: ARTIST_STRIP_THEME_PRESETS[0].bgColor,
        headerBg: ARTIST_STRIP_THEME_PRESETS[0].headerBg,
        borderColor: ARTIST_STRIP_THEME_PRESETS[0].borderColor,
        bevelColor: ARTIST_STRIP_THEME_PRESETS[0].bevelColor,
        textColor: ARTIST_STRIP_THEME_PRESETS[0].textColor,
    };

    const resetForm = () => {
        setEditingId(null);
        setName('');
        setRole('');
        setPhoto('');
        setFormError('');
        if (fileInputRef.current) fileInputRef.current.value = '';
    };

    const handlePhotoFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setIsUploading(true);
        setFormError('');
        try {
            const compressed = await compressArtistPhoto(file);
            setPhoto(compressed);
        } catch {
            setFormError('Photo upload nahi ho payi. Dusri image try karein.');
        } finally {
            setIsUploading(false);
        }
    };

    const handleSubmit = async () => {
        const cleanName = name.trim();
        if (!cleanName) {
            setFormError('Artist ka naam dalna zaroori hai.');
            return;
        }
        setFormError('');

        const cleanRole = role.trim().slice(0, 80);
        const cleanPhoto = photo.trim();

        let nextList: ArtistProfile[];
        if (editingId) {
            nextList = artists.map((a) =>
                a.id === editingId
                    ? { ...a, name: cleanName, role: cleanRole, photo: cleanPhoto }
                    : a
            );
            await onSave(
                nextList,
                position,
                currentThemeConfig,
                'Artist Updated ✓',
                `${cleanName} ki details aur photo update ho gayi.`
            );
        } else {
            const newArtist: ArtistProfile = {
                id: `artist-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                name: cleanName,
                role: cleanRole,
                photo: cleanPhoto,
            };
            nextList = [...artists, newArtist];
            await onSave(
                nextList,
                position,
                currentThemeConfig,
                'Artist Added ✓',
                `${cleanName} ab Item Add aur Live Shop Artist Patti mein dikhai dega.`
            );
        }
        resetForm();
    };

    const handleEdit = (artist: ArtistProfile) => {
        setEditingId(artist.id);
        setName(artist.name || '');
        setRole(artist.role || '');
        setPhoto(artist.photo || '');
        setFormError('');
    };

    const handleDelete = async (artist: ArtistProfile) => {
        const nextList = artists.filter((a) => a.id !== artist.id);
        if (editingId === artist.id) resetForm();
        await onSave(
            nextList,
            position,
            currentThemeConfig,
            'Artist Removed',
            `${artist.name} ko list se hata diya gaya.`
        );
    };

    const handlePositionChange = async (nextPos: ArtistStripPosition) => {
        if (nextPos === position) return;
        const label =
            POSITION_OPTIONS.find((p) => p.value === nextPos)?.label || nextPos;
        await onSave(
            artists,
            nextPos,
            currentThemeConfig,
            'Live Shop Position Updated ✓',
            `Artist Patti ab Live Shop par ${label} position mein dikhegi.`
        );
    };

    const handleSelectPreset = async (presetId: string) => {
        const preset = ARTIST_STRIP_THEME_PRESETS.find((p) => p.id === presetId);
        if (!preset) return;
        const nextTheme: ArtistStripThemeConfig = {
            preset: preset.id,
            bgColor: preset.bgColor,
            headerBg: preset.headerBg,
            borderColor: preset.borderColor,
            bevelColor: preset.bevelColor,
            textColor: preset.textColor,
        };
        await onSave(
            artists,
            position,
            nextTheme,
            'Color Theme Applied ✓',
            `Artist Patti background ab "${preset.label}" theme mein set ho gaya.`
        );
    };

    const handleCustomColorChange = async (key: 'bgColor' | 'headerBg', value: string) => {
        const nextTheme: ArtistStripThemeConfig = {
            preset: 'custom',
            bgColor: key === 'bgColor' ? value : activeTheme.bgColor,
            headerBg: key === 'headerBg' ? value : activeTheme.headerBg,
        };
        const resolved = resolveArtistStripTheme(nextTheme);
        await onSave(
            artists,
            position,
            {
                preset: 'custom',
                bgColor: resolved.bgColor,
                headerBg: resolved.headerBg,
                borderColor: resolved.borderColor,
                bevelColor: resolved.bevelColor,
                textColor: resolved.textColor,
            },
            'Custom Color Saved ✓',
            'Artist Patti ka background color Live Shop par update ho gaya.'
        );
    };

    return (
        <section
            className="border-[3px] border-b-[8px] rounded-[26px] shadow-[0_12px_28px_rgba(15,23,42,0.14)] overflow-hidden transition-colors duration-200"
            style={{
                backgroundColor: activeTheme.bgColor,
                borderColor: activeTheme.borderColor,
                borderBottomColor: activeTheme.bevelColor,
            }}
        >
            {/* Header */}
            <div
                className="text-white px-4 sm:px-5 py-3.5 border-b-2 border-black/20 flex flex-wrap items-center justify-between gap-2"
                style={{ backgroundColor: activeTheme.headerBg }}
            >
                <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-white/15 border border-white/30 flex items-center justify-center shrink-0">
                        <Users className="h-5 w-5 text-white" />
                    </div>
                    <div className="text-left">
                        <h2 className="text-base sm:text-lg font-black uppercase tracking-wide leading-tight">
                            Artists &amp; Team Portfolio
                        </h2>
                        <p className="text-xs text-white/85 font-bold">
                            Upload full-size photos, customize background color theme &amp; set Live Shop position
                        </p>
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    <span className="px-2.5 py-1 rounded-lg bg-white text-slate-900 text-xs font-black uppercase">
                        {artists.length} {artists.length === 1 ? 'ARTIST' : 'ARTISTS'}
                    </span>
                    {onOpenLiveShop && (
                        <Button
                            type="button"
                            size="sm"
                            onClick={onOpenLiveShop}
                            className="h-8 px-3 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-[11px] uppercase border border-amber-600"
                        >
                            View Live Shop
                        </Button>
                    )}
                </div>
            </div>

            <div className="p-4 sm:p-5 space-y-5 text-left">
                {/* COLOR THEME & BACKGROUND PICKER */}
                <div className="p-4 rounded-2xl border-2 border-black/15 bg-white/95 space-y-3 shadow-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <Label className="text-xs font-black uppercase tracking-wide text-slate-900 flex items-center gap-1.5">
                            <Palette className="w-4 h-4 text-purple-700" />
                            Background Color Theme (Artist Patti)
                        </Label>
                        <button
                            type="button"
                            disabled={isSaving}
                            onClick={() => handleSelectPreset('purple-royal')}
                            className="inline-flex items-center gap-1 text-[11px] font-black text-slate-600 hover:text-slate-950 cursor-pointer"
                        >
                            <RotateCcw className="w-3 h-3" /> Reset Default
                        </button>
                    </div>

                    {/* Preset Swatches */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {ARTIST_STRIP_THEME_PRESETS.map((preset) => {
                            const isActive =
                                (themeConfig?.preset || 'purple-royal') === preset.id;
                            return (
                                <button
                                    key={preset.id}
                                    type="button"
                                    disabled={isSaving}
                                    onClick={() => handleSelectPreset(preset.id)}
                                    className={cn(
                                        'px-2.5 py-2 rounded-xl border-2 border-b-[4px] flex items-center gap-2 text-left transition-all active:translate-y-0.5 cursor-pointer',
                                        isActive
                                            ? 'ring-2 ring-slate-900 border-slate-900 shadow-md'
                                            : 'border-slate-200 hover:border-slate-400'
                                    )}
                                    style={{
                                        backgroundColor: preset.bgColor,
                                        borderBottomColor: preset.bevelColor,
                                        color: preset.textColor,
                                    }}
                                >
                                    <span
                                        className="w-5 h-5 rounded-full border-2 border-white shadow shrink-0 flex items-center justify-center"
                                        style={{ backgroundColor: preset.headerBg }}
                                    >
                                        {isActive && <Check className="w-3 h-3 text-white stroke-[3]" />}
                                    </span>
                                    <span className="text-[11px] font-black truncate">
                                        {preset.label}
                                    </span>
                                </button>
                            );
                        })}
                    </div>

                    {/* Custom Color Pickers */}
                    <div className="flex flex-wrap items-center gap-4 pt-1 border-t border-slate-200">
                        <label className="inline-flex items-center gap-2 text-xs font-black text-slate-800 cursor-pointer">
                            <input
                                type="color"
                                value={/^#[0-9a-fA-F]{6}$/.test(activeTheme.bgColor) ? activeTheme.bgColor : '#F3E8FF'}
                                onChange={(e) => handleCustomColorChange('bgColor', e.target.value)}
                                className="w-9 h-9 rounded-lg border-2 border-slate-300 cursor-pointer p-0.5 bg-white"
                            />
                            <span>Custom Background: <strong className="font-mono uppercase">{activeTheme.bgColor}</strong></span>
                        </label>
                        <label className="inline-flex items-center gap-2 text-xs font-black text-slate-800 cursor-pointer">
                            <input
                                type="color"
                                value={/^#[0-9a-fA-F]{6}$/.test(activeTheme.headerBg) ? activeTheme.headerBg : '#6D28D9'}
                                onChange={(e) => handleCustomColorChange('headerBg', e.target.value)}
                                className="w-9 h-9 rounded-lg border-2 border-slate-300 cursor-pointer p-0.5 bg-white"
                            />
                            <span>Header Patti Color: <strong className="font-mono uppercase">{activeTheme.headerBg}</strong></span>
                        </label>
                    </div>
                </div>

                {/* LIVE SHOP PATTI POSITION SETTING */}
                <div className="p-4 rounded-2xl border-2 border-black/15 bg-white/95 space-y-2.5 shadow-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <Label className="text-xs font-black uppercase tracking-wide text-slate-900">
                            Live Shop Artist Patti Position
                        </Label>
                        <span className="text-[11px] font-black text-slate-700">
                            Current: {position.toUpperCase()}
                        </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        {POSITION_OPTIONS.map((opt) => {
                            const Icon = opt.icon;
                            const isSelected = position === opt.value;
                            return (
                                <button
                                    key={opt.value}
                                    type="button"
                                    disabled={isSaving}
                                    onClick={() => handlePositionChange(opt.value)}
                                    className={cn(
                                        'p-3 rounded-xl border-2 border-b-[4px] flex items-center gap-2.5 text-left transition-all active:translate-y-0.5 cursor-pointer',
                                        isSelected
                                            ? 'text-white shadow-md'
                                            : 'bg-white border-slate-200 border-b-slate-300 text-slate-800 hover:bg-slate-50'
                                    )}
                                    style={
                                        isSelected
                                            ? {
                                                  backgroundColor: activeTheme.headerBg,
                                                  borderColor: activeTheme.bevelColor,
                                                  borderBottomColor: '#0F172A',
                                              }
                                            : undefined
                                    }
                                >
                                    <Icon className="w-5 h-5 shrink-0" />
                                    <div className="min-w-0 flex-1">
                                        <p className="text-xs font-black uppercase leading-tight flex items-center gap-1">
                                            {opt.label}
                                            {isSelected && <Check className="w-3.5 h-3.5 shrink-0" />}
                                        </p>
                                        <p
                                            className={cn(
                                                'text-[10px] font-bold truncate',
                                                isSelected ? 'text-white/85' : 'text-slate-500'
                                            )}
                                        >
                                            {opt.desc}
                                        </p>
                                    </div>
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* ADD / EDIT ARTIST FORM WITH FULL-SIZE PREVIEW CARD */}
                <div className="p-4 rounded-2xl border-2 border-black/15 bg-white space-y-4 shadow-sm">
                    <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-black uppercase text-slate-900">
                            {editingId ? 'Edit Artist' : 'Add New Artist'}
                        </h3>
                        {editingId && (
                            <button
                                type="button"
                                onClick={resetForm}
                                className="inline-flex items-center gap-1 text-xs font-black text-rose-600 hover:underline cursor-pointer"
                            >
                                <X className="w-3.5 h-3.5" /> Cancel Edit
                            </button>
                        )}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
                        {/* FULL-SIZE PORTRAIT CARD PREVIEW */}
                        <div className="md:col-span-4 flex flex-col items-center gap-2.5">
                            <div
                                onClick={() => fileInputRef.current?.click()}
                                className="relative w-full max-w-[230px] aspect-[3/4] rounded-2xl border-[3px] border-b-[6px] bg-slate-900 overflow-hidden cursor-pointer shadow-lg hover:brightness-105 transition"
                                style={{
                                    borderColor: activeTheme.borderColor,
                                    borderBottomColor: activeTheme.bevelColor,
                                }}
                            >
                                {isUploading ? (
                                    <div className="w-full h-full flex items-center justify-center bg-slate-100">
                                        <Loader2 className="w-8 h-8 animate-spin text-purple-600" />
                                    </div>
                                ) : photo ? (
                                    <img
                                        src={photo}
                                        alt={name || 'Artist preview'}
                                        className="w-full h-full object-cover object-top"
                                    />
                                ) : (
                                    <div
                                        className="w-full h-full flex flex-col items-center justify-center gap-2 p-4 text-center"
                                        style={{ backgroundColor: activeTheme.headerBg }}
                                    >
                                        <Camera className="w-12 h-12 text-white/85" />
                                        <span className="text-xs font-black uppercase text-white">
                                            Tap to Upload Full-Size Photo
                                        </span>
                                    </div>
                                )}

                                {/* LIVE COMPACT BOTTOM NAME PATTI PREVIEW */}
                                <div
                                    className="absolute inset-x-0 bottom-0 px-3 py-2 backdrop-blur-sm border-t border-white/25 text-left"
                                    style={{
                                        backgroundColor: activeTheme.pattiBg,
                                        color: activeTheme.pattiText,
                                    }}
                                >
                                    <p className="text-xs font-black uppercase truncate leading-tight">
                                        {name.trim() || 'Artist Name'}
                                    </p>
                                    {role.trim() && (
                                        <p className="text-[10px] font-bold opacity-85 truncate leading-tight mt-0.5">
                                            {role.trim()}
                                        </p>
                                    )}
                                </div>
                            </div>
                            <input
                                ref={fileInputRef}
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={handlePhotoFile}
                            />
                            <button
                                type="button"
                                onClick={() => fileInputRef.current?.click()}
                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-black cursor-pointer shadow"
                            >
                                <Camera className="w-3.5 h-3.5" />
                                {photo ? 'Change Photo' : 'Upload Photo'}
                            </button>
                        </div>

                        {/* Name, Role, URL */}
                        <div className="md:col-span-8 space-y-3.5">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div className="space-y-1">
                                    <Label className="text-[11px] font-black uppercase text-slate-700">
                                        Artist Name *
                                    </Label>
                                    <Input
                                        value={name}
                                        onChange={(e) => {
                                            setName(e.target.value);
                                            if (formError) setFormError('');
                                        }}
                                        placeholder="e.g. Pramod Art / Riya Sharma"
                                        className="h-11 border-2 border-slate-300 rounded-xl font-black text-sm text-slate-900"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <Label className="text-[11px] font-black uppercase text-slate-700">
                                        Specialty / Role (Optional)
                                    </Label>
                                    <Input
                                        value={role}
                                        onChange={(e) => setRole(e.target.value)}
                                        placeholder="e.g. Bridal Mehendi / Tattoo Artist"
                                        className="h-11 border-2 border-slate-300 rounded-xl font-bold text-sm text-slate-900"
                                    />
                                </div>
                            </div>
                            <div className="space-y-1">
                                <Label className="text-[11px] font-black uppercase text-slate-700">
                                    Or Paste Photo URL (Optional)
                                </Label>
                                <Input
                                    value={photo.startsWith('data:') ? '' : photo}
                                    onChange={(e) => setPhoto(e.target.value)}
                                    placeholder={
                                        photo.startsWith('data:')
                                            ? 'Photo uploaded from device (click Change Photo to replace)'
                                            : 'https://...'
                                    }
                                    className="h-10 border-2 border-slate-200 rounded-xl font-bold text-xs text-slate-800"
                                />
                            </div>
                            {formError && (
                                <p className="text-xs font-black text-rose-600">{formError}</p>
                            )}
                            <Button
                                type="button"
                                disabled={isSaving || isUploading}
                                onClick={handleSubmit}
                                className="h-12 px-7 rounded-xl text-white font-black uppercase text-xs border-b-4 border-black/30 active:border-b-0 shadow-md"
                                style={{ backgroundColor: activeTheme.headerBg }}
                            >
                                {isSaving ? (
                                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                ) : (
                                    <Plus className="w-4 h-4 mr-1.5" />
                                )}
                                {editingId ? 'Update Artist' : 'Add Artist'}
                            </Button>
                        </div>
                    </div>
                </div>

                {/* ADDED ARTISTS — FULL-SIZE CARD GRID WITH BOTTOM NAME PATTI */}
                {artists.length > 0 ? (
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
                        {artists.map((artist) => (
                            <div
                                key={artist.id}
                                className="group relative aspect-[3/4] rounded-2xl overflow-hidden border-[3px] border-b-[6px] bg-slate-900 shadow-md"
                                style={{
                                    borderColor: activeTheme.borderColor,
                                    borderBottomColor: activeTheme.bevelColor,
                                }}
                            >
                                {artist.photo ? (
                                    <img
                                        src={artist.photo}
                                        alt={artist.name}
                                        className="w-full h-full object-cover object-top"
                                    />
                                ) : (
                                    <div
                                        className="w-full h-full flex items-center justify-center"
                                        style={{ backgroundColor: activeTheme.headerBg }}
                                    >
                                        <User className="w-14 h-14 text-white/80" />
                                    </div>
                                )}

                                {/* Top-right Edit / Delete buttons */}
                                <div className="absolute top-2 right-2 flex items-center gap-1">
                                    <button
                                        type="button"
                                        onClick={() => handleEdit(artist)}
                                        aria-label={`Edit ${artist.name}`}
                                        className="p-1.5 rounded-lg bg-white/95 hover:bg-blue-100 text-slate-900 hover:text-blue-700 cursor-pointer shadow"
                                    >
                                        <Edit3 className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => handleDelete(artist)}
                                        aria-label={`Remove ${artist.name}`}
                                        className="p-1.5 rounded-lg bg-white/95 hover:bg-rose-100 text-slate-900 hover:text-rose-700 cursor-pointer shadow"
                                    >
                                        <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                </div>

                                {/* Compact Bottom Name Patti */}
                                <div
                                    className="absolute inset-x-0 bottom-0 px-3 py-2 backdrop-blur-sm border-t border-white/25 text-left"
                                    style={{
                                        backgroundColor: activeTheme.pattiBg,
                                        color: activeTheme.pattiText,
                                    }}
                                >
                                    <p className="text-xs sm:text-sm font-black uppercase truncate leading-tight">
                                        {artist.name}
                                    </p>
                                    {artist.role && (
                                        <p className="text-[10px] font-bold opacity-85 truncate leading-tight mt-0.5">
                                            {artist.role}
                                        </p>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                ) : (
                    <p
                        className="text-xs sm:text-sm font-bold text-center py-2"
                        style={{ color: activeTheme.textColor }}
                    >
                        Abhi koi artist add nahi hai. Upar se full-size photo aur naam add karein—Live Shop par Artist Patti automatic dikhne lagegi.
                    </p>
                )}
            </div>
        </section>
    );
}
