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
    /** Channel shown with an avatar next to the title (lists that mix channels). */
    channel?: { name: string; avatar_url?: string | null } | null;
}

/** A past broadcast from the server: a recording, or an ended stream without one. */
export interface PastStreamItem {
    key: string;
    type: 'recording' | 'stream';
    href: string;
    title: string;
    thumbnail_url?: string | null;
    views: number;
    duration_seconds: number;
    date?: string | null;
    channel?: { id: number; name: string; slug: string; avatar_url?: string | null } | null;
    category?: { id: number; name: string; slug: string } | null;
}

const TINTS = ['#3B2F6B', '#1F3B4D', '#4A2E22', '#23402E', '#3F2438', '#1F2E4D'];

function compact(n: number) {
    if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(n >= 10_000_000 ? 0 : 1).replace(/\.0$/, '')}M`;
    if (n >= 1_000) return `${(n / 1_000).toFixed(n >= 10_000 ? 0 : 1).replace(/\.0$/, '')}K`;
    return String(n);
}

export function timeAgo(iso?: string | null) {
    if (!iso) return '';
    const diff = (Date.now() - new Date(iso).getTime()) / 1000;
    if (Number.isNaN(diff)) return '';
    const units: [number, string][] = [[31536000, 'year'], [2592000, 'month'], [604800, 'week'], [86400, 'day'], [3600, 'hour'], [60, 'minute']];
    for (const [sec, name] of units) {
        const v = Math.floor(diff / sec);
        if (v >= 1) return `${v} ${name}${v > 1 ? 's' : ''} ago`;
    }
    return 'just now';
}

/** Card for a PastStreamItem: replay or ended-stream page, with channel, views and age. */
export function PastStreamCard({ item }: { item: PastStreamItem }) {
    return (
        <VodCard
            href={item.href}
            title={item.title}
            thumbnail={item.thumbnail_url}
            duration={item.duration_seconds > 0 ? formatDuration(item.duration_seconds) : undefined}
            badge={item.type === 'stream' ? 'Not recorded' : undefined}
            channel={item.channel}
            meta={item.channel?.name}
            category={[`${compact(item.views)} ${item.views === 1 ? 'view' : 'views'}`, timeAgo(item.date)].filter(Boolean).join(' · ')}
        />
    );
}

export function formatDuration(seconds?: number | null) {
    const s = Math.max(0, Math.floor(seconds ?? 0));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}` : `${m}:${String(sec).padStart(2, '0')}`;
}

/** Video tile in the same style as StreamCard: borderless thumbnail, text below. */
export default function VodCard({ href, title, thumbnail, duration, badge, badgeTone = 'dark', meta, category, channel }: Props) {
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
            <div className="pt-2.5 min-w-0 flex gap-2.5">
                {channel && (
                    channel.avatar_url ? (
                        <img src={channel.avatar_url} alt="" className="w-[34px] h-[34px] rounded-full object-cover shrink-0 bg-[#12141A]" />
                    ) : (
                        <span
                            className="w-[34px] h-[34px] rounded-full shrink-0 flex items-center justify-center text-sm font-bold text-white"
                            style={{ background: TINTS[(channel.name.charCodeAt(0) || 0) % TINTS.length] }}
                        >
                            {channel.name.charAt(0).toUpperCase()}
                        </span>
                    )
                )}
                <div className="min-w-0 flex-1">
                <h3 className="text-sm font-semibold leading-snug line-clamp-2 group-hover:text-[#DDD6FE] transition-colors" title={title}>
                    {title}
                </h3>
                {meta && <p className="text-[13px] text-[#8A91A3] mt-0.5 truncate">{meta}</p>}
                {category && <p className="text-[13px] text-[#8A91A3] truncate">{category}</p>}
                </div>
            </div>
        </Link>
    );
}
