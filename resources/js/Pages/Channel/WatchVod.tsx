import React, { useState } from 'react';
import { Head, Link } from '@inertiajs/react';
import { Recording, Channel, Emote } from '@/types';
import Navbar from '@/Components/Navbar';
import Footer from '@/Components/Footer';
import VideoPlayer from '@/Components/VideoPlayer';
import FlashMessage from '@/Components/FlashMessage';
import ChatReplay, { formatOffset } from '@/Components/ChatReplay';
import { Lock } from 'lucide-react';
import VodCard, { formatDuration } from '@/Components/VodCard';
import { formatCount } from '@/Components/CategoryCard';

interface Chapter {
    title: string;
    offset_seconds: number;
}

interface WatchVodProps {
    recording: Recording;
    channel: Channel;
    relatedRecordings: Recording[];
    chapters?: Chapter[];
    chatReplayAvailable?: boolean;
    emotes?: Emote[];
}

export default function WatchVod({ recording, channel, relatedRecordings, chapters = [], chatReplayAvailable = false, emotes = [] }: WatchVodProps) {
    // Whole seconds are enough for chat and chapters, and avoid re-rendering 4x a second
    const [currentTime, setCurrentTime] = useState(0);
    const [seekRequest, setSeekRequest] = useState<{ time: number; nonce: number } | null>(null);
    const seekTo = (time: number) => {
        setSeekRequest({ time, nonce: Date.now() });
        setCurrentTime(Math.floor(time));
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    // Chapter that contains the playback position
    let activeChapter = -1;
    chapters.forEach((c, i) => {
        if (c.offset_seconds <= currentTime) activeChapter = i;
    });

    return (
        <div className="min-h-screen bg-[#0A0B0F] text-[#ECEEF3] flex flex-col font-sans">
            <Head title={`VOD: ${recording.title}`} />
            <Navbar />
            <FlashMessage />

            <main className="flex-1 px-4 sm:px-8 pt-6 pb-12 max-w-[1400px] mx-auto w-full space-y-6">
                    <Link href={`/channel/${channel.slug}`} className="inline-block text-[13px] font-semibold text-[#C4B5FD] hover:text-[#DDD6FE]">
                        ← {channel.name}
                    </Link>

                    {/* VOD Video Player Surface, with chat replay beside it on wide screens */}
                    <div className={chatReplayAvailable ? 'grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-4' : ''}>
                    <div className="w-full min-w-0">
                        <VideoPlayer
                            qualities={{
                                '1080p': recording.video_url,
                                '720p': recording.video_url,
                                '480p': recording.video_url,
                                '360p': recording.video_url,
                            }}
                            isLive={false}
                            channelName={channel.name}
                            onTimeUpdate={(t) => setCurrentTime((prev) => (Math.floor(t) === prev ? prev : Math.floor(t)))}
                            seekRequest={seekRequest}
                        />
                    </div>
                    {chatReplayAvailable && (
                        <div className="h-[420px] lg:h-auto lg:min-h-0 lg:relative">
                            <div className="h-full lg:absolute lg:inset-0">
                                <ChatReplay videoId={recording.unique_id || String(recording.id)} currentTime={currentTime} emotes={emotes} />
                            </div>
                        </div>
                    )}
                    </div>

                    {/* Chapters */}
                    {chapters.length > 0 && (
                        <section className="bg-[#12141A] rounded-[14px] border border-[#232733] p-5">
                            <h2 className="text-[15px] font-bold text-[#ECEEF3] mb-3">Chapters</h2>
                            <ol className="flex gap-2 overflow-x-auto pb-1">
                                {chapters.map((c, i) => (
                                    <li key={`${c.offset_seconds}-${i}`} className="shrink-0">
                                        <button
                                            type="button"
                                            onClick={() => seekTo(c.offset_seconds)}
                                            aria-current={i === activeChapter ? 'true' : undefined}
                                            className={`text-left px-3 py-2 rounded-[10px] border transition min-w-[140px] max-w-[220px] ${
                                                i === activeChapter
                                                    ? 'bg-[#2A2140] border-[#7C3AED]'
                                                    : 'bg-[#181B23] border-[#2A2F3C] hover:border-[#7C3AED]'
                                            }`}
                                        >
                                            <span className="block text-[11px] font-bold text-[#A78BFA] tabular-nums">{formatOffset(c.offset_seconds)}</span>
                                            <span className="block text-xs font-semibold text-[#ECEEF3] truncate">{c.title}</span>
                                        </button>
                                    </li>
                                ))}
                            </ol>
                        </section>
                    )}

                    {/* VOD details */}
                    <section className="space-y-4">
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[11px] font-bold tracking-[0.06em] uppercase text-[#A78BFA]">Past broadcast</span>
                            {recording.visibility === 'private' && (
                                <span className="flex items-center gap-1 text-xs font-semibold text-[#C9CDD8] bg-[#1C2029] rounded-full px-2.5 py-0.5">
                                    <Lock className="w-3 h-3" />
                                    Private
                                </span>
                            )}
                        </div>
                        <h1 className="text-[22px] leading-[1.3] font-extrabold tracking-[-0.02em] text-[#ECEEF3]">{recording.title}</h1>
                        <div className="flex flex-wrap items-center justify-between gap-4">
                            <Link href={`/channel/${channel.slug}`} className="flex items-center gap-3 text-[#ECEEF3] hover:text-[#ECEEF3] group">
                                {channel.avatar_url ? (
                                    <img src={channel.avatar_url} alt="" className="w-11 h-11 rounded-full object-cover bg-[#12141A]" />
                                ) : (
                                    <span className="w-11 h-11 rounded-full bg-[#3B2F6B] flex items-center justify-center font-bold text-white">
                                        {channel.name?.charAt(0).toUpperCase()}
                                    </span>
                                )}
                                <span>
                                    <span className="block font-bold text-[15px] group-hover:text-[#DDD6FE] transition-colors">{channel.name}</span>
                                    <span className="block text-[13px] text-[#8A91A3]">
                                        {recording.views_count.toLocaleString()} views · {new Date(recording.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })} · {formatDuration(recording.duration_seconds)}
                                    </span>
                                </span>
                            </Link>
                            <Link
                                href={`/channel/${channel.slug}`}
                                className="h-10 px-3.5 rounded-[10px] border border-[#2A2F3C] bg-[#12141A] hover:bg-[#181B23] text-[#ECEEF3] hover:text-[#ECEEF3] text-sm font-semibold flex items-center transition"
                            >
                                View channel
                            </Link>
                        </div>
                        {recording.description && (
                            <div className="rounded-[14px] border border-[#232733] bg-[#12141A] p-5">
                                <p className="text-sm text-[#9AA1B2] leading-relaxed whitespace-pre-line">{recording.description}</p>
                            </div>
                        )}
                    </section>

                    {/* Related recordings */}
                    {relatedRecordings.length > 0 && (
                        <section className="space-y-4 pt-3">
                            <h2 className="text-lg font-bold tracking-[-0.01em] text-[#ECEEF3]">More from {channel.name}</h2>
                            <div className="grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-5">
                                {relatedRecordings.map((vod) => (
                                    <VodCard
                                        key={vod.id}
                                        href={`/videos/${vod.unique_id || vod.id}`}
                                        title={vod.title}
                                        thumbnail={vod.thumbnail_url}
                                        duration={vod.duration_seconds ? formatDuration(vod.duration_seconds) : undefined}
                                        meta={`${formatCount(vod.views_count)} views`}
                                    />
                                ))}
                            </div>
                        </section>
                    )}
                </main>

            <Footer />
        </div>
    );
}
