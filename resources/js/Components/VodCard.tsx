import React from 'react';
import { Link } from '@inertiajs/react';

interface Props {
    href: string;
    title: string;
    thumbnail?: string | null;
    /** Badge in the bottom right corner (duration). */
    duration?: string;
    /** Badge in the top left corner (e.g. "Not recorded", "Premiere"). */
    badge?: string;
    badgeTone?: 'dark' | 'accent';
    meta?: string;
    category?: string | null;
}

export function formatDuration(seconds?: number | null) {
    const s = Math.max(0, Math.floor(seconds ?? 0));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}` : `${m}:${String(sec).padStart(2, '0')}`;
}

/** Video tile in the same style as StreamCard: borderless thumbnail, text below. */
export default function VodCard({ href, title, thumbnail, duration, badge, badgeTone = 'dark', meta, category }: Props) {
    return (
        <Link href={href} className="group block min-w-0 text-[#ECEEF3] hover:text-[#ECEEF3]">
            <div className="relative aspect-video rounded-xl overflow-hidden bg-[#1A1430] border border-[#1C1F28] group-hover:border-[#353B4A] transition-colors">
                {thumbnail ? (
                    <img src={thumbnail} alt="" loading="lazy" className="absolute inset-0 w-full h-full object-cover" />
                ) : (
                    <svg className="absolute inset-0 w-full h-full" viewBox="0 0 160 90" preserveAspectRatio="none" aria-hidden="true">
                        <path d="M0 70 L40 52 L70 60 L110 30 L160 44 L160 90 L0 90Z" fill="#241B44" />
                        <path d="M0 80 L50 66 L90 74 L130 54 L160 62 L160 90 L0 90Z" fill="#2E2357" />
                    </svg>
                )}
                {badge && (
                    <span
                        className={`absolute top-2.5 left-2.5 text-[11px] font-bold px-2 py-0.5 rounded-md ${
                            badgeTone === 'accent' ? 'bg-[#7C3AED] text-white' : 'bg-[rgba(10,11,15,0.8)] text-[#ECEEF3]'
                        }`}
                    >
                        {badge}
                    </span>
                )}
                {duration && (
                    <span className="absolute bottom-2.5 right-2.5 bg-[rgba(10,11,15,0.85)] text-[#ECEEF3] text-xs font-semibold px-1.5 py-0.5 rounded-md tabular-nums">
                        {duration}
                    </span>
                )}
                <span className="absolute inset-0 flex items-center justify-center bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity">
                    <span className="w-11 h-11 rounded-full bg-[#7C3AED] flex items-center justify-center">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="#fff" aria-hidden="true"><path d="M7 4v16l13-8z" /></svg>
                    </span>
                </span>
            </div>
            <div className="pt-2.5 min-w-0">
                <h3 className="text-sm font-semibold leading-snug line-clamp-2 group-hover:text-[#DDD6FE] transition-colors" title={title}>
                    {title}
                </h3>
                {meta && <p className="text-[13px] text-[#8A91A3] mt-0.5 truncate">{meta}</p>}
                {category && <p className="text-[13px] text-[#8A91A3] truncate">{category}</p>}
            </div>
        </Link>
    );
}
