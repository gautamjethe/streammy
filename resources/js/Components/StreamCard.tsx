import React, { useState } from 'react';
import { Link, usePage, router } from '@inertiajs/react';
import { Stream, PageProps } from '@/types';
import { Eye, Heart, CalendarClock } from 'lucide-react';

interface StreamCardProps {
    stream: Stream;
    onFollowToggle?: (channelId: number) => void;
}

export default function StreamCard({ stream, onFollowToggle }: StreamCardProps) {
    const { auth } = usePage<PageProps>().props;
    const channel = stream.channel;
    const [isFollowed, setIsFollowed] = useState(false);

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
        <div className="group flex flex-col bg-white rounded-2xl border border-[#E9DDFB] overflow-hidden hover:shadow-lg hover:border-[#C084FC]/60 transition-all duration-200">
            {/* Thumbnail Preview */}
            <Link
                href={streamUrl}
                className="relative aspect-video w-full overflow-hidden bg-black block"
            >
                <img
                    src={stream.thumbnail_url || 'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=800&auto=format&fit=crop&q=80'}
                    alt={stream.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    loading="lazy"
                />

                {/* Top-Left: Red LIVE Pill Badge */}
                {stream.is_live && (
                    <div className="absolute top-2 left-2 flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#EF4444] text-white text-[10px] font-extrabold uppercase shadow-sm">
                        <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                        LIVE
                    </div>
                )}

                {/* Top-Left: purple UPCOMING pill for scheduled streams */}
                {isUpcoming && (
                    <div className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-[#7C3AED] text-white text-[10px] font-extrabold uppercase shadow-sm">
                        Upcoming
                    </div>
                )}

                {/* Top-Right: when it starts (upcoming) or the dark translucent viewer badge */}
                {isUpcoming ? (
                    <div className="absolute top-2 right-2 flex items-center gap-1 px-2 py-0.5 rounded-md bg-black/60 backdrop-blur-sm text-white text-[10px] font-semibold shadow-sm">
                        <CalendarClock className="w-3 h-3 text-[#EDE3FF]" />
                        <span>{scheduledLabel}</span>
                    </div>
                ) : (
                    <div className="absolute top-2 right-2 flex items-center gap-1 px-2 py-0.5 rounded-md bg-black/60 backdrop-blur-sm text-white text-[10px] font-semibold shadow-sm">
                        <Eye className="w-3 h-3 text-[#EDE3FF]" />
                        <span>{viewersFormatted}</span>
                    </div>
                )}
            </Link>

            {/* Info Area */}
            <div className="p-3 space-y-2.5">
                {/* Top Row: Avatar + Title & Broadcaster */}
                <div className="flex items-start gap-2.5">
                    <Link href={`/channel/${channel?.slug}`} className="shrink-0 mt-0.5">
                        <img
                            src={channel?.avatar_url || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=100&auto=format&fit=crop&q=80'}
                            alt={channel?.name}
                            className="w-8 h-8 rounded-full object-cover ring-1 ring-[#E9DDFB] group-hover:ring-[#7C3AED] transition"
                        />
                    </Link>

                    <div className="flex-1 min-w-0">
                        <Link
                            href={streamUrl}
                            className="block font-bold text-xs text-[#211533] group-hover:text-[#7C3AED] transition truncate leading-snug"
                            title={stream.title}
                        >
                            {stream.title}
                        </Link>

                        <Link
                            href={`/channel/${channel?.slug}`}
                            className="block text-[11px] text-[#746783] hover:text-[#211533] transition truncate leading-snug"
                        >
                            {channel?.name}
                        </Link>
                    </div>
                </div>

                {/* Bottom Row: Category Tag & Follow Button */}
                <div className="flex items-center justify-between gap-2 pt-0.5">
                    {stream.category ? (
                        <Link
                            href={`/category/${stream.category.slug}`}
                            className="inline-block text-[10px] font-semibold text-[#7C3AED] bg-[#F5F0FF] hover:bg-[#EDE3FF] px-2.5 py-0.5 rounded-md border border-[#E9DDFB]/60 transition truncate max-w-[120px]"
                        >
                            {stream.category.name}
                        </Link>
                    ) : (
                        <span className="text-[10px] text-[#9B91A7] italic">General</span>
                    )}

                    {/* Follow Button - only show if NOT owner */}
                    {(!auth.user || !isOwner) && (
                        <button
                            onClick={handleFollow}
                            type="button"
                            className={`px-3 py-1 rounded-full text-[10px] font-bold flex items-center gap-1 transition shadow-sm hover:scale-105 ${
                                isFollowed
                                    ? 'bg-[#EDE3FF] text-[#7C3AED] border border-[#C084FC]'
                                    : 'bg-[#7C3AED] hover:bg-[#6D28D9] text-white'
                            }`}
                        >
                            <Heart className={`w-2.5 h-2.5 ${isFollowed ? 'fill-[#7C3AED]' : 'fill-white'}`} />
                            <span>{isFollowed ? 'Following' : 'Follow'}</span>
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
}
