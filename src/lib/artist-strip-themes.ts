export type ArtistStripThemeConfig = {
    preset?: string;
    bgColor?: string;
    headerBg?: string;
    borderColor?: string;
    bevelColor?: string;
    textColor?: string;
};

export interface ArtistStripThemePreset {
    id: string;
    label: string;
    bgColor: string;
    headerBg: string;
    borderColor: string;
    bevelColor: string;
    textColor: string;
    pattiBg: string;
    pattiText: string;
}

export const ARTIST_STRIP_THEME_PRESETS: ArtistStripThemePreset[] = [
    {
        id: 'purple-royal',
        label: 'Royal Purple',
        bgColor: '#F3E8FF',
        headerBg: '#6D28D9',
        borderColor: '#C4B5FD',
        bevelColor: '#7C3AED',
        textColor: '#4C1D95',
        pattiBg: 'rgba(15, 23, 42, 0.84)',
        pattiText: '#FFFFFF',
    },
    {
        id: 'ocean-blue',
        label: 'Ocean Blue',
        bgColor: '#EFF6FF',
        headerBg: '#1D4ED8',
        borderColor: '#93C5FD',
        bevelColor: '#2563EB',
        textColor: '#1E3A8A',
        pattiBg: 'rgba(15, 23, 42, 0.84)',
        pattiText: '#FFFFFF',
    },
    {
        id: 'emerald-jade',
        label: 'Emerald Green',
        bgColor: '#ECFDF5',
        headerBg: '#047857',
        borderColor: '#6EE7B7',
        bevelColor: '#059669',
        textColor: '#065F46',
        pattiBg: 'rgba(6, 78, 59, 0.88)',
        pattiText: '#FFFFFF',
    },
    {
        id: 'sunset-orange',
        label: 'Sunset Orange',
        bgColor: '#FFF7ED',
        headerBg: '#C2410C',
        borderColor: '#FDBA74',
        bevelColor: '#EA580C',
        textColor: '#7C2D12',
        pattiBg: 'rgba(67, 20, 7, 0.86)',
        pattiText: '#FFFFFF',
    },
    {
        id: 'rose-velvet',
        label: 'Rose Pink',
        bgColor: '#FDF2F8',
        headerBg: '#BE185D',
        borderColor: '#F9A8D4',
        bevelColor: '#DB2777',
        textColor: '#831843',
        pattiBg: 'rgba(80, 7, 36, 0.86)',
        pattiText: '#FFFFFF',
    },
    {
        id: 'crimson-red',
        label: 'Crimson Red',
        bgColor: '#FEF2F2',
        headerBg: '#B91C1C',
        borderColor: '#FCA5A5',
        bevelColor: '#DC2626',
        textColor: '#7F1D1D',
        pattiBg: 'rgba(69, 10, 10, 0.88)',
        pattiText: '#FFFFFF',
    },
    {
        id: 'amber-gold',
        label: 'Amber Gold',
        bgColor: '#FFFBEB',
        headerBg: '#B45309',
        borderColor: '#FCD34D',
        bevelColor: '#D97706',
        textColor: '#78350F',
        pattiBg: 'rgba(69, 26, 3, 0.88)',
        pattiText: '#FFFFFF',
    },
    {
        id: 'midnight-gold',
        label: 'Dark Luxury',
        bgColor: '#0F172A',
        headerBg: '#1E293B',
        borderColor: '#F59E0B',
        bevelColor: '#B45309',
        textColor: '#F8FAFC',
        pattiBg: 'rgba(2, 6, 23, 0.88)',
        pattiText: '#FDE68A',
    },
];

function isDarkHex(hex: string): boolean {
    const clean = (hex || '').replace('#', '').trim();
    if (!/^[0-9a-fA-F]{6}$/.test(clean)) return false;
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return lum < 0.5;
}

function shadeHex(hex: string, factor: number): string {
    const clean = (hex || '').replace('#', '').trim();
    if (!/^[0-9a-fA-F]{6}$/.test(clean)) return hex;
    const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
    const r = clamp(parseInt(clean.slice(0, 2), 16) * factor);
    const g = clamp(parseInt(clean.slice(2, 4), 16) * factor);
    const b = clamp(parseInt(clean.slice(4, 6), 16) * factor);
    return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

export function resolveArtistStripTheme(saved?: ArtistStripThemeConfig | null): ArtistStripThemePreset {
    const fallback = ARTIST_STRIP_THEME_PRESETS[0];
    if (!saved) return fallback;

    const preset = saved.preset
        ? ARTIST_STRIP_THEME_PRESETS.find((p) => p.id === saved.preset)
        : undefined;

    const baseBg = (saved.bgColor || preset?.bgColor || fallback.bgColor).trim();
    const darkBg = isDarkHex(baseBg);
    const headerBg = (
        saved.headerBg ||
        preset?.headerBg ||
        (darkBg ? shadeHex(baseBg, 1.35) : shadeHex(baseBg, 0.55))
    ).trim();
    const borderColor = (
        saved.borderColor ||
        preset?.borderColor ||
        (darkBg ? shadeHex(baseBg, 1.8) : shadeHex(baseBg, 0.8))
    ).trim();
    const bevelColor = (
        saved.bevelColor ||
        preset?.bevelColor ||
        (darkBg ? '#020617' : shadeHex(baseBg, 0.65))
    ).trim();
    const textColor = (
        saved.textColor ||
        preset?.textColor ||
        (darkBg ? '#F8FAFC' : '#0F172A')
    ).trim();

    return {
        id: saved.preset || 'custom',
        label: preset?.label || 'Custom',
        bgColor: baseBg,
        headerBg,
        borderColor,
        bevelColor,
        textColor,
        pattiBg: preset?.pattiBg || 'rgba(15, 23, 42, 0.86)',
        pattiText: preset?.pattiText || '#FFFFFF',
    };
}
