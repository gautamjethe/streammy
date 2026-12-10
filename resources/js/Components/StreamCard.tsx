import { Link } from '@inertiajs/react';
import { Stream } from '@/types';
import { Radio } from 'lucide-react';

interface StreamCardProps {
    stream: Stream;
    // Kept so existing callers still type-check; the card no longer has a follow button
    onFollowToggle?: (channelId: number) => void;
    initiallyFollowed?: boolean;
}

function compact(n: number): string {
    if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
    if (n >= 1_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
    return String(n);
}

export default function StreamCard({ stream }: StreamCardProps) {
    const channel = stream.channel;
    const isUpcoming = Boolean(stream.is_scheduled && !stream.is_live && stream.scheduled_for);
    const href = stream.unique_id ? `/stream/${stream.unique_id}` : `/stream/${channel?.slug ?? stream.id}`;
    const viewers = stream.current_viewers ?? 0;
    const scheduledLabel = stream.scheduled_for
        ? new Date(stream.scheduled_for).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' })
        : '';

    return (
        <Link href={href} className="group flex flex-col gap-2.5 text-[#ECEEF3] hover:text-[#ECEEF3] min-w-0">
            <span className="relative block aspect-video rounded-xl overflow-hidden bg-[#181B23] ring-1 ring-transparent group-hover:ring-[#353B4A] transition">
                {stream.thumbnail_url ? (
                    <img src={stream.thumbnail_url} alt="" className="w-full h-full object-cover" loading="lazy" />
                ) : (
                    <span className="absolute inset-0 flex items-center justify-center">
                        <Radio className="w-8 h-8 text-[#3A3F4E]" />
                    </span>
                )}
                {stream.is_live && (
                    <span className="absolute top-2.5 left-2.5 bg-[#DC2626] text-white text-[10px] font-extrabold tracking-[0.06em] px-[7px] py-[3px] rounded-[5px]">LIVE</span>
                )}
                {isUpcoming && (
                    <span className="absolute top-2.5 left-2.5 bg-[#7C3AED] text-white text-[10px] font-extrabold tracking-[0.06em] px-[7px] py-[3px] rounded-[5px]">UPCOMING</span>
                )}
                <span className="absolute bottom-2.5 left-2.5 bg-[rgba(10,11,15,0.8)] text-xs font-semibold px-[7px] py-[3px] rounded-[5px]">
                    {isUpcoming ? scheduledLabel : `${compact(viewers)} ${viewers === 1 ? 'viewer' : 'viewers'}`}
                </span>
            </span>
            <span className="flex gap-2.5">
                {channel?.avatar_url ? (
                    <img src={channel.avatar_url} alt="" className="w-[34px] h-[34px] rounded-full object-cover shrink-0" />
                ) : (
                    <span className="w-[34px] h-[34px] rounded-full bg-[#262A36] text-[#C9CDD8] font-bold text-xs flex items-center justify-center shrink-0">
                        {(channel?.name ?? '?').charAt(0).toUpperCase()}
                    </span>
                )}
                <span className="min-w-0">
                    <span className="block font-semibold text-sm leading-[1.35] truncate group-hover:text-[#C4B5FD] transition-colors" title={stream.title}>{stream.title}</span>
                    <span className="block text-[13px] text-[#9AA1B2] truncate">{channel?.name}</span>
                    <span className="block text-xs text-[#8A91A3] truncate">{stream.category?.name ?? 'General'}</span>
                </span>
            </span>
        </Link>
    );
}
