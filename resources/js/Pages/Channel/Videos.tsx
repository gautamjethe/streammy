import React from 'react';
import { Head, Link } from '@inertiajs/react';
import { Channel, Recording } from '@/types';
import Navbar from '@/Components/Navbar';
import Footer from '@/Components/Footer';
import FlashMessage from '@/Components/FlashMessage';
import VodCard, { formatDuration } from '@/Components/VodCard';
import { formatCount } from '@/Components/CategoryCard';

interface ChannelVideosProps {
    channel: Channel;
    recordings: {
        data: Recording[];
        links: { url: string | null; label: string; active: boolean }[];
        total: number;
    };
}

export default function ChannelVideos({ channel, recordings }: ChannelVideosProps) {
    const pageLinks = recordings.links ?? [];

    return (
        <div className="min-h-screen bg-[#0A0B0F] text-[#ECEEF3] flex flex-col font-sans">
            <Head title={`${channel.name} - Videos & Past Broadcasts`} />
            <Navbar />
            <FlashMessage />

            <main className="flex-1 w-full max-w-[1224px] mx-auto px-4 sm:px-8 pt-7 pb-12 space-y-6">
                <div className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                        <Link href={`/channel/${channel.slug}`} className="text-[13px] font-semibold text-[#C4B5FD] hover:text-[#DDD6FE]">
                            ← {channel.name}
                        </Link>
                        <h1 className="mt-1 text-[26px] font-extrabold tracking-[-0.02em]">Past broadcasts</h1>
                        <p className="text-[13px] text-[#8A91A3]">{recordings.total.toLocaleString()} {recordings.total === 1 ? 'recording' : 'recordings'}</p>
                    </div>
                </div>

                {recordings.data.length === 0 ? (
                    <div className="rounded-[14px] border border-[#232733] bg-[#12141A] px-6 py-12 text-center">
                        <p className="text-sm font-semibold">No recordings yet</p>
                        <p className="text-[13px] text-[#8A91A3] mt-1">Recordings appear here automatically after a stream ends.</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-5">
                        {recordings.data.map((vod) => (
                            <VodCard
                                key={vod.id}
                                href={`/videos/${vod.unique_id || vod.id}`}
                                title={vod.title}
                                thumbnail={vod.thumbnail_url}
                                duration={formatDuration(vod.duration_seconds)}
                                meta={`${formatCount(vod.views_count)} views · ${new Date(vod.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`}
                            />
                        ))}
                    </div>
                )}

                {pageLinks.length > 3 && (
                    <nav className="flex flex-wrap justify-center gap-1.5 pt-2" aria-label="Pagination">
                        {pageLinks.map((l, i) =>
                            l.url ? (
                                <Link
                                    key={i}
                                    href={l.url}
                                    preserveScroll
                                    className={`h-9 min-w-9 px-3 rounded-[10px] text-sm font-semibold flex items-center justify-center border transition ${
                                        l.active ? 'bg-[#7C3AED] border-[#7C3AED] text-white' : 'border-[#2A2F3C] bg-[#12141A] text-[#C9CDD8] hover:bg-[#181B23]'
                                    }`}
                                    dangerouslySetInnerHTML={{ __html: l.label }}
                                />
                            ) : (
                                <span
                                    key={i}
                                    className="h-9 min-w-9 px-3 rounded-[10px] text-sm font-semibold flex items-center justify-center border border-[#1C1F28] text-[#4A5063]"
                                    dangerouslySetInnerHTML={{ __html: l.label }}
                                />
                            )
                        )}
                    </nav>
                )}
            </main>

            <Footer />
        </div>
    );
}
