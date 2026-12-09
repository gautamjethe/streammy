import React, { useState } from 'react';
import { Head, Link } from '@inertiajs/react';
import { Recording, Channel, Emote } from '@/types';
import Navbar from '@/Components/Navbar';
import Footer from '@/Components/Footer';
import VideoPlayer from '@/Components/VideoPlayer';
import FlashMessage from '@/Components/FlashMessage';
import ChatReplay, { formatOffset } from '@/Components/ChatReplay';
import { Film, Eye, Calendar, ArrowLeft, Play, Lock, ListVideo } from 'lucide-react';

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
        <div className="min-h-screen bg-[#FAF8FF] text-[#211533] flex flex-col font-sans">
            <Head title={`VOD: ${recording.title}`} />
            <Navbar />
            <FlashMessage />

            <main className="flex-1 p-4 lg:p-8 max-w-7xl mx-auto w-full space-y-6">
                    {/* Back link */}
                    <Link
                        href={`/channel/${channel.slug}`}
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#7C3AED] hover:underline"
                    >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        Back to {channel.name}'s Channel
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
                        <section className="bg-white rounded-3xl border border-[#E9DDFB] p-5 shadow-sm">
                            <h3 className="flex items-center gap-2 font-extrabold text-sm text-[#211533] mb-3">
                                <ListVideo className="w-4 h-4 text-[#7C3AED]" />
                                Chapters
                            </h3>
                            <ol className="flex gap-2 overflow-x-auto pb-1">
                                {chapters.map((c, i) => (
                                    <li key={`${c.offset_seconds}-${i}`} className="shrink-0">
                                        <button
                                            type="button"
                                            onClick={() => seekTo(c.offset_seconds)}
                                            aria-current={i === activeChapter ? 'true' : undefined}
                                            className={`text-left px-3 py-2 rounded-xl border transition min-w-[140px] max-w-[220px] ${
                                                i === activeChapter
                                                    ? 'bg-[#EDE3FF] border-[#7C3AED]'
                                                    : 'bg-[#FAF8FF] border-[#E9DDFB] hover:border-[#7C3AED]'
                                            }`}
                                        >
                                            <span className="block text-[11px] font-bold text-[#7C3AED] tabular-nums">{formatOffset(c.offset_seconds)}</span>
                                            <span className="block text-xs font-semibold text-[#211533] truncate">{c.title}</span>
                                        </button>
                                    </li>
                                ))}
                            </ol>
                        </section>
                    )}

                    {/* VOD Details Card */}
                    <div className="bg-white rounded-3xl border border-[#E9DDFB] p-6 shadow-sm space-y-4">
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                            <div className="space-y-1">
                                <div className="flex items-center gap-2">
                                    <span className="px-2.5 py-0.5 rounded-md bg-[#EDE3FF] text-[#7C3AED] text-xs font-bold uppercase">
                                        Past Broadcast
                                    </span>
                                    {recording.visibility === 'private' && (
                                        <span className="flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-[#FAF8FF] border border-[#E9DDFB] text-[#9B91A7] text-xs font-semibold">
                                            <Lock className="w-3 h-3" />
                                            Private VOD
                                        </span>
                                    )}
                                </div>
                                <h1 className="text-2xl font-extrabold text-[#211533]">{recording.title}</h1>
                                <p className="text-xs text-[#746783] flex items-center gap-3">
                                    <span className="flex items-center gap-1">
                                        <Eye className="w-3.5 h-3.5 text-[#7C3AED]" />
                                        {recording.views_count.toLocaleString()} views
                                    </span>
                                    <span>•</span>
                                    <span className="flex items-center gap-1">
                                        <Calendar className="w-3.5 h-3.5 text-[#9333EA]" />
                                        {new Date(recording.created_at).toLocaleDateString()}
                                    </span>
                                    <span>•</span>
                                    <span>{Math.floor(recording.duration_seconds / 60)} minutes</span>
                                </p>
                            </div>

                            <Link
                                href={`/channel/${channel.slug}`}
                                className="flex items-center gap-3 p-2 rounded-2xl hover:bg-[#FAF8FF] border border-transparent hover:border-[#E9DDFB] transition shrink-0"
                            >
                                <img
                                    src={channel.avatar_url || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=100&auto=format&fit=crop&q=80'}
                                    alt={channel.name}
                                    className="w-12 h-12 rounded-xl object-cover ring-2 ring-[#7C3AED]"
                                />
                                <div>
                                    <h4 className="font-bold text-sm text-[#211533]">{channel.name}</h4>
                                    <p className="text-xs text-[#7C3AED] font-semibold">Visit Channel</p>
                                </div>
                            </Link>
                        </div>

                        {recording.description && (
                            <p className="text-xs text-[#746783] leading-relaxed pt-2 border-t border-[#F5F0FF]">
                                {recording.description}
                            </p>
                        )}
                    </div>

                    {/* Related Recordings */}
                    {relatedRecordings.length > 0 && (
                        <section className="space-y-4 pt-4">
                            <h3 className="font-extrabold text-lg text-[#211533]">More videos from {channel.name}</h3>
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                                {relatedRecordings.map((vod) => (
                                    <Link
                                        key={vod.id}
                                        href={`/videos/${vod.unique_id || vod.id}`}
                                        className="group bg-white rounded-2xl border border-[#E9DDFB] overflow-hidden purple-shadow hover:shadow-xl transition"
                                    >
                                        <div className="relative aspect-video bg-black overflow-hidden">
                                            <img
                                                src={vod.thumbnail_url || 'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=800&auto=format&fit=crop&q=80'}
                                                alt={vod.title}
                                                className="w-full h-full object-cover group-hover:scale-105 transition"
                                            />
                                        </div>
                                        <div className="p-3">
                                            <h4 className="font-bold text-xs text-[#211533] group-hover:text-[#7C3AED] transition line-clamp-1">
                                                {vod.title}
                                            </h4>
                                            <p className="text-[11px] text-[#746783] mt-0.5">
                                                {vod.views_count} views
                                            </p>
                                        </div>
                                    </Link>
                                ))}
                            </div>
                        </section>
                    )}
                </main>

            <Footer />
        </div>
    );
}
