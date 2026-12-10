import React, { useState } from 'react';
import { Link, usePage, router } from '@inertiajs/react';
import { Stream, PageProps } from '@/types';
import { Eye, Heart, CalendarClock, Radio } from 'lucide-react';

interface StreamCardProps {
    stream: Stream;
    onFollowToggle?: (channelId: number) => void;
    // Whether the viewer already follows this channel (so the button starts in the right state)
    initiallyFollowed?: boolean;
}

export default function StreamCard({ stream, onFollowToggle, initiallyFollowed = false }: StreamCardProps) {
    const { auth } = usePage<PageProps>().props;
    const channel = stream.channel;
    const [isFollowed, setIsFollowed] = useState(initiallyFollowed);

    const viewersFormatted = stream.current_viewers >= 1000
        ? `${(stream.current_viewers / 1000).toFixed(1)}K`
        : stream.current_viewers.toString();

    // Scheduled stream that has not gone live yet: show when it starts instead of a viewer count
    const isUpcoming = Boolean(stream.is_scheduled && !stream.is_live && stream.scheduled_for);
    const scheduledLabel = stream.scheduled_for
        ? new Date(stream.scheduled_for).toLocaleString([], {
              month: 'short',
              day: 'numeric',
              hour: 'numeric',
              minute: '2-digit',
          })
        : '';

    const isOwner = Boolean(
        auth.user && (
            String(auth.user.id) === String(channel?.user_id) ||
            ((auth.user as any).channel && String((auth.user as any).channel.id) === String(channel?.id))
        )
    );

    const handleFollow = (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();

        if (!auth.user) {
            router.get('/login');
            return;
        }

        setIsFollowed(!isFollowed);
        if (channel?.id) {
            router.post(`/channel/${channel.id}/follow`, {}, {
                preserveScroll: true,
                preserveState: true,
            });
        }
    };

    const streamUrl = stream.unique_id
        ? `/stream/${stream.unique_id}`
        : (channel?.slug ? `/stream/${channel.slug}` : `/stream/${stream.id}`);

    return (
        <div className="group flex flex-col min-w-0">
            {/* Thumbnail */}
            <Link
                href={streamUrl}
                className="relative aspect-video w-full overflow-hidden rounded-xl bg-[#0D0F14] border border-[#232733] group-hover:border-[#7C3AED] transition-colors block"
            >
                {stream.thumbnail_url ? (
                    <img
                        src={stream.thumbnail_url}
                        alt={stream.title}
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                        loading="lazy"
                    />
                ) : (
                    <div className="w-full h-full flex items-center justify-center bg-[#12141A]">
                        <Radio className="w-8 h-8 text-[#3A3F4E]" />
                    </div>
                )}

                {stream.is_live && (
                    <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded bg-[#DC2626] text-white text-[10px] font-bold uppercase tracking-wide">
                        Live
                    </span>
                )}
                {isUpcoming && (
                    <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded bg-[#7C3AED] text-white text-[10px] font-bold uppercase tracking-wide">
                        Upcoming
                    </span>
                )}

                {isUpcoming ? (
                    <span className="absolute bottom-2 left-2 flex items-center gap-1 px-1.5 py-0.5 rounded bg-black/70 text-white text-[11px] font-medium">
                        <CalendarClock className="w-3 h-3" />
                        {scheduledLabel}
                    </span>
                ) : (
                    <span className="absolute bottom-2 left-2 flex items-center gap-1 px-1.5 py-0.5 rounded bg-black/70 text-white text-[11px] font-medium">
                        <Eye className="w-3 h-3" />
                        {viewersFormatted} {stream.current_viewers === 1 ? 'viewer' : 'viewers'}
                    </span>
                )}
            </Link>

            {/* Info */}
            <div className="flex items-start gap-2.5 pt-2.5">
                <Link href={`/channel/${channel?.slug}`} className="shrink-0">
                    {channel?.avatar_url ? (
                        <img
                            src={channel.avatar_url}
                            alt={channel?.name}
                            className="w-9 h-9 rounded-full object-cover border border-[#232733]"
                        />
                    ) : (
                        <span className="w-9 h-9 rounded-full bg-[#2A2140] text-[#C4B5FD] text-sm font-bold flex items-center justify-center">
                            {(channel?.name ?? '?').charAt(0).toUpperCase()}
                        </span>
                    )}
                </Link>

                <div className="flex-1 min-w-0">
                    <Link
                        href={streamUrl}
                        className="block font-semibold text-sm text-[#ECEEF3] group-hover:text-[#A78BFA] transition truncate"
                        title={stream.title}
                    >
                        {stream.title}
                    </Link>
                    <Link
                        href={`/channel/${channel?.slug}`}
                        className="block text-xs text-[#9AA1B2] hover:text-[#ECEEF3] transition truncate mt-0.5"
                    >
                        {channel?.name}
                    </Link>
                    <div className="flex items-center gap-2 mt-1.5">
                        {stream.category ? (
                            <Link
                                href={`/category/${stream.category.slug}`}
                                className="text-[11px] font-medium text-[#9AA1B2] bg-[#181B23] hover:bg-[#232733] hover:text-[#ECEEF3] px-2 py-0.5 rounded-full border border-[#232733] transition truncate max-w-[140px]"
                            >
                                {stream.category.name}
                            </Link>
                        ) : null}

                        {(!auth.user || !isOwner) && (
                            <button
                                onClick={handleFollow}
                                type="button"
                                aria-pressed={isFollowed}
                                className={`ml-auto shrink-0 px-2.5 py-0.5 rounded-full text-[11px] font-semibold flex items-center gap-1 border transition ${
                                    isFollowed
                                        ? 'bg-[#2A2140] text-[#C4B5FD] border-[#7C3AED]/60'
                                        : 'bg-transparent text-[#9AA1B2] border-[#2A2F3C] hover:text-[#ECEEF3] hover:border-[#7C3AED]'
                                }`}
                            >
                                <Heart className={`w-3 h-3 ${isFollowed ? 'fill-[#C4B5FD]' : ''}`} />
                                {isFollowed ? 'Following' : 'Follow'}
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
