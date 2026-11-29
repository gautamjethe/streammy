import React from 'react';
import { Head, Link, usePage } from '@inertiajs/react';
import { Stream, Channel, Category, PageProps } from '@/types';
import Navbar from '@/Components/Navbar';
import Footer from '@/Components/Footer';
import StreamCard from '@/Components/StreamCard';
import FlashMessage from '@/Components/FlashMessage';
import { Heart, Radio, Video, Users, Sparkles, Compass, Check, ArrowRight, UserPlus, Play } from 'lucide-react';

interface FollowingProps {
    streams: {
        data: Stream[];
        links: Array<{ url: string | null; label: string; active: boolean }>;
        current_page: number;
        last_page: number;
        total: number;
    };
    followedChannels: Channel[];
    recommendedStreams: Stream[];
    categories: Category[];
}

export default function Following({
    streams,
    followedChannels = [],
    recommendedStreams = [],
    categories = [],
}: FollowingProps) {
    const { auth } = usePage<PageProps>().props;
    const isAuthed = !!auth?.user;

    const liveFollowedStreams = streams?.data || [];

    return (
        <div className="min-h-screen bg-[#FAF8FF] text-[#211533] flex flex-col font-sans selection:bg-[#EDE3FF] selection:text-[#7C3AED]">
            <Head title="Following - Live Streams & Creators" />
            <Navbar />
            <FlashMessage />

            <main className="flex-1 w-full max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-10 xl:px-12 py-6 space-y-8">
                {/* 1. Header Bar */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-[#E9DDFB]">
                    <div className="flex items-center gap-3">
                        <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-[#7C3AED] to-[#A855F7] text-white flex items-center justify-center shadow-md shadow-[#7C3AED]/20 shrink-0">
                            <Heart className="w-6 h-6 fill-white" />
                        </div>
                        <div>
                            <div className="flex items-center gap-2">
                                <h1 className="text-2xl sm:text-3xl font-black text-[#211533] tracking-tight">
                                    Following
                                </h1>
                                {isAuthed && followedChannels.length > 0 && (
                                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#EDE3FF] text-[#7C3AED] border border-[#E9DDFB]">
                                        {followedChannels.length} Creators
                                    </span>
                                )}
                            </div>
                            <p className="text-xs sm:text-sm text-[#746783] font-medium">
                                Keep track of your favorite channels and never miss a live session
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-3">
                        <Link
                            href="/browse"
                            className="px-4 py-2 rounded-xl bg-white border border-[#E9DDFB] hover:border-[#7C3AED] hover:text-[#7C3AED] text-xs font-bold text-[#746783] flex items-center gap-2 transition shadow-sm"
                        >
                            <Compass className="w-4 h-4 text-[#7C3AED]" />
                            <span>Browse All Streams</span>
                        </Link>
                        {isAuthed && (
                            <Link
                                href="/dashboard"
                                className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#9333EA] hover:opacity-95 text-white text-xs font-bold flex items-center gap-2 shadow-md shadow-purple-500/20 transition"
                            >
                                <Radio className="w-3.5 h-3.5" />
                                <span>Go Live</span>
                            </Link>
                        )}
                    </div>
                </div>

                {/* 2. Guest Callout Banner (if not logged in) */}
                {!isAuthed && (
                    <div className="rounded-3xl p-6 sm:p-8 bg-gradient-to-r from-[#F5F0FF] via-[#EDE3FF] to-[#FAF8FF] border border-[#E9DDFB] shadow-sm flex flex-col md:flex-row items-center justify-between gap-6">
                        <div className="space-y-2 max-w-xl text-center md:text-left">
                            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#7C3AED]/10 text-[#7C3AED] text-xs font-bold">
                                <Sparkles className="w-3.5 h-3.5" />
                                <span>Personalized Feed</span>
                            </div>
                            <h2 className="text-xl sm:text-2xl font-black text-[#211533]">
                                Follow your favorite streamers & get live alerts
                            </h2>
                            <p className="text-xs sm:text-sm text-[#746783] leading-relaxed">
                                Log in or create an account to follow streamers, receive instant notifications when they broadcast, participate in live chat, and curate your personalized channel feed.
                            </p>
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                            <Link
                                href="/login"
                                className="px-5 py-2.5 rounded-xl bg-white border border-[#E9DDFB] hover:border-[#7C3AED] text-[#211533] hover:text-[#7C3AED] font-bold text-xs sm:text-sm transition shadow-sm"
                            >
                                Log In
                            </Link>
                            <Link
                                href="/register"
                                className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#9333EA] hover:opacity-95 text-white font-bold text-xs sm:text-sm shadow-md shadow-purple-500/25 transition hover:scale-[1.02]"
                            >
                                Create Free Account
                            </Link>
                        </div>
                    </div>
                )}

                {/* 3. Live Followed Streams */}
                {isAuthed && (
                    <section className="space-y-4">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <span className="w-2 h-2 rounded-full bg-[#EF4444] animate-pulse" />
                                <h2 className="text-lg sm:text-xl font-extrabold text-[#211533]">
                                    Live Channels You Follow
                                </h2>
                                <span className="text-xs font-bold text-[#746783]">
                                    ({liveFollowedStreams.length} active)
                                </span>
                            </div>
                        </div>

                        {liveFollowedStreams.length > 0 ? (
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                                {liveFollowedStreams.map((stream) => (
                                    <StreamCard key={stream.id} stream={stream} />
                                ))}
                            </div>
                        ) : (
                            <div className="rounded-2xl p-6 sm:p-8 bg-white border border-[#E9DDFB] text-center space-y-3 shadow-sm">
                                <div className="w-12 h-12 rounded-full bg-[#F5F0FF] text-[#7C3AED] flex items-center justify-center mx-auto">
                                    <Radio className="w-6 h-6 opacity-60" />
                                </div>
                                <h3 className="text-base font-bold text-[#211533]">
                                    None of the channels you follow are currently broadcasting
                                </h3>
                                <p className="text-xs text-[#746783] max-w-md mx-auto">
                                    When creators you follow go live with MediaMTX, their streams will automatically show up here. Check out recommended live channels below!
                                </p>
                            </div>
                        )}
                    </section>
                )}

                {/* 4. All Followed Creators (Offline & Online) */}
                {isAuthed && followedChannels.length > 0 && (
                    <section className="space-y-4">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <span className="w-1 h-4 bg-[#7C3AED] rounded-full inline-block" />
                                <h2 className="text-lg sm:text-xl font-extrabold text-[#211533]">
                                    All Followed Creators
                                </h2>
                                <span className="text-xs font-bold text-[#746783]">
                                    ({followedChannels.length})
                                </span>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-4">
                            {followedChannels.map((channel) => (
                                <div
                                    key={channel.id}
                                    className="bg-white rounded-2xl border border-[#E9DDFB] p-4 flex flex-col items-center text-center hover:border-[#C084FC] hover:shadow-md transition-all group"
                                >
                                    <Link href={`/channel/${channel.slug}`} className="relative mb-3">
                                        <img
                                            src={
                                                channel.avatar_url ||
                                                'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=100&auto=format&fit=crop&q=80'
                                            }
                                            alt={channel.name}
                                            className={`w-16 h-16 rounded-full object-cover ring-2 transition-transform group-hover:scale-105 ${
                                                channel.is_live
                                                    ? 'ring-[#EF4444] shadow-md shadow-red-500/20'
                                                    : 'ring-[#E9DDFB]'
                                            }`}
                                        />
                                        {channel.is_live && (
                                            <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 px-1.5 py-0.2 rounded bg-[#EF4444] text-white text-[8px] font-black uppercase tracking-wider shadow">
                                                LIVE
                                            </span>
                                        )}
                                    </Link>

                                    <Link
                                        href={`/channel/${channel.slug}`}
                                        className="font-bold text-xs text-[#211533] hover:text-[#7C3AED] transition truncate max-w-[140px]"
                                    >
                                        {channel.name}
                                    </Link>
                                    <p className="text-[11px] text-[#746783] truncate max-w-[140px] mb-2">
                                        @{channel.slug}
                                    </p>

                                    <div className="mt-auto pt-2 w-full border-t border-[#F5F0FF]">
                                        {channel.is_live ? (
                                            <Link
                                                href={channel.current_stream?.unique_id ? `/stream/${channel.current_stream.unique_id}` : `/stream/${channel.slug}`}
                                                className="w-full py-1.5 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#9333EA] text-white text-[11px] font-bold flex items-center justify-center gap-1 shadow-sm hover:opacity-95 transition"
                                            >
                                                <Play className="w-3 h-3 fill-white" />
                                                <span>Watch Live</span>
                                            </Link>
                                        ) : (
                                            <Link
                                                href={`/channel/${channel.slug}`}
                                                className="w-full py-1.5 rounded-xl bg-[#FAF8FF] border border-[#E9DDFB] hover:border-[#7C3AED] text-[#746783] hover:text-[#7C3AED] text-[11px] font-semibold flex items-center justify-center transition"
                                            >
                                                <span>View Channel</span>
                                            </Link>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </section>
                )}

                {/* 5. Recommended Live Channels (Ensures page is never blank!) */}
                {recommendedStreams.length > 0 && (
                    <section className="space-y-4 pt-2">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <span className="w-1 h-4 bg-[#9333EA] rounded-full inline-block" />
                                <h2 className="text-lg sm:text-xl font-extrabold text-[#211533]">
                                    {isAuthed ? 'Recommended Live Channels to Follow' : 'Popular Live Streams'}
                                </h2>
                            </div>
                            <Link
                                href="/browse"
                                className="text-xs font-bold text-[#7C3AED] hover:text-[#9333EA] flex items-center gap-1 group transition"
                            >
                                <span>Explore More</span>
                                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                            </Link>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                            {recommendedStreams.map((stream) => (
                                <StreamCard key={stream.id} stream={stream} />
                            ))}
                        </div>
                    </section>
                )}
            </main>

            <Footer />
        </div>
    );
}
