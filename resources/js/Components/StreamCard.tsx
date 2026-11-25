import React from 'react';
import { Link } from '@inertiajs/react';
import { Stream } from '@/types';
import { Eye } from 'lucide-react';

interface StreamCardProps {
    stream: Stream;
}

export default function StreamCard({ stream }: StreamCardProps) {
    const channel = stream.channel;
    const viewersFormatted = stream.current_viewers >= 1000
        ? `${(stream.current_viewers / 1000).toFixed(1)}K`
        : stream.current_viewers.toString();

    return (
        <div className="group flex flex-col bg-white rounded-2xl border border-[#E9DDFB] overflow-hidden purple-shadow purple-shadow-hover transition-all duration-300">
            {/* Thumbnail Preview Area */}
            <Link
                href={`/watch/${channel?.slug || 'stream'}`}
                className="relative aspect-video w-full overflow-hidden bg-black block"
            >
                <img
                    src={stream.thumbnail_url || 'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=800&auto=format&fit=crop&q=80'}
                    alt={stream.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    loading="lazy"
                />

                {/* LIVE Badge */}
                {stream.is_live && (
                    <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-[#EF4444] text-white text-xs font-bold tracking-wider uppercase shadow-md">
                        <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                        LIVE
                    </div>
                )}

                {/* Dark Translucent Viewer Count Overlay */}
                <div className="absolute bottom-2.5 left-2.5 flex items-center gap-1 px-2 py-0.5 rounded-md bg-black/70 backdrop-blur-sm text-white text-xs font-medium">
                    <Eye className="w-3.5 h-3.5 text-[#EDE3FF]" />
                    <span>{viewersFormatted} viewers</span>
                </div>

                {/* Language Tag */}
                <div className="absolute bottom-2.5 right-2.5 px-2 py-0.5 rounded-md bg-black/60 backdrop-blur-sm text-white text-[11px] font-semibold uppercase">
                    {stream.language}
                </div>
            </Link>

            {/* Stream Info Area */}
            <div className="p-4 flex gap-3">
                {/* Streamer Avatar */}
                <Link href={`/channel/${channel?.slug}`} className="shrink-0">
                    <img
                        src={channel?.avatar_url || channel?.user?.avatar_url || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=100&auto=format&fit=crop&q=80'}
                        alt={channel?.name}
                        className="w-10 h-10 rounded-full object-cover ring-2 ring-[#E9DDFB] group-hover:ring-[#7C3AED] transition"
                    />
                </Link>

                <div className="flex-1 min-w-0">
                    {/* Stream Title */}
                    <Link
                        href={`/watch/${channel?.slug}`}
                        className="block font-bold text-sm text-[#211533] group-hover:text-[#7C3AED] transition line-clamp-1 mb-0.5"
                        title={stream.title}
                    >
                        {stream.title}
                    </Link>

                    {/* Streamer Name */}
                    <Link
                        href={`/channel/${channel?.slug}`}
                        className="block text-xs font-medium text-[#746783] hover:text-[#211533] transition truncate"
                    >
                        {channel?.name}
                    </Link>

                    {/* Category */}
                    {stream.category && (
                        <Link
                            href={`/category/${stream.category.slug}`}
                            className="inline-block text-xs text-[#9333EA] hover:underline font-medium mt-0.5 truncate"
                        >
                            {stream.category.name}
                        </Link>
                    )}

                    {/* Tags */}
                    {stream.tags && stream.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-2">
                            {stream.tags.slice(0, 3).map((tag, i) => (
                                <span
                                    key={i}
                                    className="px-2 py-0.5 text-[10px] font-semibold rounded-md bg-[#F5F0FF] text-[#7C3AED] border border-[#E9DDFB]"
                                >
                                    {tag}
                                </span>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
