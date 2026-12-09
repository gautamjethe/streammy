import React, { useState } from 'react';
import { Head, Link, usePage, router } from '@inertiajs/react';
import { Stream, Category, Channel, PageProps } from '@/types';
import Navbar from '@/Components/Navbar';
import Footer from '@/Components/Footer';
import StreamCard from '@/Components/StreamCard';
import CategoryCard from '@/Components/CategoryCard';
import FlashMessage from '@/Components/FlashMessage';
import {
    Play,
    Radio,
    Eye,
    Star,
    ArrowRight,
    Gamepad2,
    Trophy,
    Headphones,
    MessageSquare,
} from 'lucide-react';

interface HomeProps {
    liveChannels?: Stream[];
    // Scheduled streams that have not gone live yet (soonest first)
    upcomingStreams?: Stream[];
    categories?: Category[];
    popularStreams?: Stream[];
    featuredCreators?: Channel[];
    featuredStream?: Stream | null;
    // Channel IDs the logged-in viewer already follows
    followedChannelIds?: number[];
    // Live streams picked for the logged-in viewer, each with a recommendation_reason
    recommendedForYou?: Stream[];
    // Legacy fallback props
    recommendedStreams?: Stream[];
    trendingCategories?: Category[];
    popularStreamers?: Channel[];
    recentlyStarted?: Stream[];
}

export default function Home({
    liveChannels,
    upcomingStreams,
    categories,
    popularStreams,
    featuredCreators,
    featuredStream,
    followedChannelIds,
    recommendedForYou = [],
    recommendedStreams,
    trendingCategories,
    popularStreamers,
}: HomeProps) {
    const { auth } = usePage<PageProps>().props;

    // Use primary props or fallback to legacy props
    const streamsList = liveChannels || recommendedStreams || [];
    const catList = categories || trendingCategories || [];
    const popList = popularStreams || recommendedStreams?.slice(4) || [];
    const creatorsList = featuredCreators || popularStreamers || [];

    // Helper to format follower counts (e.g. 2.8M, 987K)
    const formatFollowers = (count: number) => {
        if (count >= 1_000_000) {
            return `${(count / 1_000_000).toFixed(1)}M`;
        }
        if (count >= 1_000) {
            return `${Math.round(count / 1_000)}K`;
        }
        return count.toString();
    };

    // Follow toggle handler for featured creators
    // Start from the channels the server says this viewer already follows
    const [followedIds, setFollowedIds] = useState<number[]>(followedChannelIds ?? []);
    const handleFollowCreator = (creatorId: number) => {
        if (!auth.user) {
            router.get('/login');
            return;
        }

        if (followedIds.includes(creatorId)) {
            setFollowedIds(followedIds.filter((id) => id !== creatorId));
        } else {
            setFollowedIds([...followedIds, creatorId]);
        }

        router.post(`/channel/${creatorId}/follow`, {}, {
            preserveScroll: true,
            preserveState: true,
        });
    };

    return (
        <div className="min-h-screen bg-[#FFFFFF] text-[#211533] flex flex-col font-sans selection:bg-[#EDE3FF] selection:text-[#7C3AED]">
            <Head title="StreamVerse - Live Streaming, Gaming & Creators" />
            <Navbar />
            <FlashMessage />

            <main className="flex-1 w-full max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-10 xl:px-12 py-6 space-y-8">
                {/* 1. HERO SECTION (HD Backdrop with Pure React Content & Live Badges) */}
                <section className="relative rounded-3xl overflow-hidden bg-gradient-to-r from-[#F5F0FF] via-[#EDE3FF] to-[#FAF8FF] border border-[#E9DDFB] shadow-sm min-h-[300px] sm:min-h-[340px] md:min-h-[380px] lg:min-h-[400px] flex items-center">
                    {/* Background HD Streamer Image (Pure artwork, zero baked-in text or buttons) */}
                    <img
                        src="/images/streamverse/hero-streamer-hd.jpg"
                        alt="StreamVerse Live Streamer"
                        className="absolute right-0 top-0 bottom-0 w-full sm:w-2/3 lg:w-[62%] h-full object-cover object-right select-none pointer-events-none"
                        loading="eager"
                    />

                    {/* Gradient Fade to seamlessly blend left edge into lavender background */}
                    <div className="absolute inset-0 bg-gradient-to-r from-[#F5F0FF] via-[#F5F0FF]/90 sm:via-[#F5F0FF]/70 to-transparent pointer-events-none w-full sm:w-3/5 z-0" />

                    {/* Floating LIVE Badges on Artwork (Pure React Components) */}
                    <div className="absolute top-6 sm:top-8 right-[24%] md:right-[28%] lg:right-[32%] hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#181126]/75 backdrop-blur-md border border-white/10 text-white shadow-xl pointer-events-none select-none z-10 animate-in fade-in">
                        <span className="flex items-center gap-1 text-[10px] font-black uppercase text-white bg-[#EF4444] px-1.5 py-0.5 rounded shadow-sm">
                            <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                            LIVE
                        </span>
                        <div className="flex items-center gap-1 text-xs font-semibold text-[#EDE3FF]">
                            <Eye className="w-3.5 h-3.5 text-[#C084FC]" />
                            <span>12.4K viewers</span>
                        </div>
                    </div>

                    <div className="absolute bottom-6 sm:bottom-8 right-6 md:right-10 lg:right-12 hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#181126]/75 backdrop-blur-md border border-white/10 text-white shadow-xl pointer-events-none select-none z-10 animate-in fade-in">
                        <span className="flex items-center gap-1 text-[10px] font-black uppercase text-white bg-[#EF4444] px-1.5 py-0.5 rounded shadow-sm">
                            <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                            LIVE
                        </span>
                        <div className="flex items-center gap-1 text-xs font-semibold text-[#EDE3FF]">
                            <Eye className="w-3.5 h-3.5 text-[#C084FC]" />
                            <span>8.7K viewers</span>
                        </div>
                    </div>

                    {/* Left Hero Content (Pure ReactJS: Headings, Subtitle, and Interactive CTAs) */}
                    <div className="relative z-10 p-6 sm:p-10 lg:p-14 max-w-xl">
                        {/* Decorative Purple Accent Mark */}
                        <div className="w-6 h-1.5 bg-[#7C3AED] rounded-full -rotate-12 mb-3 sm:mb-4 shadow-sm shadow-[#7C3AED]/30" />

                        <h1 className="text-3xl sm:text-5xl lg:text-[54px] xl:text-6xl font-black text-[#211533] tracking-tight leading-[1.05]">
                            Discover. Watch.
                            <br />
                            Connect.
                        </h1>

                        <p className="mt-3.5 sm:mt-4 text-xs sm:text-sm lg:text-base text-[#5E5274] font-medium max-w-sm sm:max-w-md lg:max-w-lg leading-relaxed">
                            Explore live creators, exciting gaming sessions, and communities worth joining.
                        </p>

                        <div className="mt-6 flex flex-wrap items-center gap-3">
                            {/* Explore Streams CTA */}
                            <Link
                                href="/browse"
                                className="px-6 py-2.5 rounded-full bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-bold text-xs sm:text-sm flex items-center gap-2 shadow-md shadow-purple-500/25 transition hover:scale-[1.02]"
                            >
                                <Play className="w-3.5 h-3.5 fill-white" />
                                <span>Explore Streams</span>
                            </Link>

                            {/* Start Streaming CTA */}
                            <Link
                                href="/dashboard"
                                className="px-5 py-2.5 rounded-full bg-white hover:bg-[#FAF8FF] text-[#211533] border border-[#C084FC] font-semibold text-xs sm:text-sm flex items-center gap-2 transition hover:scale-[1.02] shadow-sm"
                            >
                                <Radio className="w-3.5 h-3.5 text-[#7C3AED]" />
                                <span>Start Streaming</span>
                            </Link>
                        </div>
                    </div>
                </section>

                {/* 2. MAIN TWO-COLUMN LAYOUT */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    {/* LEFT MAIN COLUMN (~74% width) */}
                    <div className="lg:col-span-9 space-y-8">
                        {/* Section: Live Channels */}
                        <section>
                            <div className="flex items-center justify-between mb-3.5">
                                <div className="flex items-center gap-2">
                                    <span className="w-1 h-4 bg-[#7C3AED] rounded-full inline-block" />
                                    <h2 className="text-base sm:text-lg font-extrabold text-[#211533]">
                                        Live Channels
                                    </h2>
                                </div>
                                <Link
                                    href="/browse"
                                    className="text-xs font-bold text-[#7C3AED] hover:text-[#9333EA] flex items-center gap-1 group transition"
                                >
                                    <span>View All</span>
                                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                                </Link>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
                                {streamsList.slice(0, 4).map((stream) => (
                                    <StreamCard key={stream.id} stream={stream} />
                                ))}
                            </div>
                        </section>

                        {/* Section: You might like (personal picks for signed-in viewers) */}
                        {recommendedForYou.length > 0 && (
                            <section>
                                <div className="flex items-center gap-2 mb-3.5">
                                    <span className="w-1 h-4 bg-[#7C3AED] rounded-full inline-block" />
                                    <h2 className="text-base sm:text-lg font-extrabold text-[#211533]">You might like</h2>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
                                    {recommendedForYou.slice(0, 8).map((stream) => (
                                        <div key={stream.id} className="space-y-1.5">
                                            <StreamCard stream={stream} />
                                            {stream.recommendation_reason && (
                                                <p className="text-[11px] font-semibold text-[#746783] px-1 truncate">
                                                    {stream.recommendation_reason}
                                                </p>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            </section>
                        )}

                        {/* Section: Upcoming Streams (scheduled, below Live Channels) */}
                        {(upcomingStreams?.length ?? 0) > 0 && (
                            <section>
                                <div className="flex items-center justify-between mb-3.5">
                                    <div className="flex items-center gap-2">
                                        <span className="w-1 h-4 bg-[#7C3AED] rounded-full inline-block" />
                                        <h2 className="text-base sm:text-lg font-extrabold text-[#211533]">
                                            Upcoming Streams
                                        </h2>
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
                                    {upcomingStreams!.slice(0, 4).map((stream) => (
                                        <StreamCard key={stream.id} stream={stream} />
                                    ))}
                                </div>
                            </section>
                        )}

                        {/* Section: Browse Categories */}
                        <section>
                            <div className="flex items-center justify-between mb-3.5">
                                <div className="flex items-center gap-2">
                                    <span className="w-1 h-4 bg-[#7C3AED] rounded-full inline-block" />
                                    <h2 className="text-base sm:text-lg font-extrabold text-[#211533]">
                                        Browse Categories
                                    </h2>
                                </div>
                                <Link
                                    href="/categories"
                                    className="text-xs font-bold text-[#7C3AED] hover:text-[#9333EA] flex items-center gap-1 group transition"
                                >
                                    <span>View All</span>
                                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                                </Link>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
                                {catList.slice(0, 4).map((cat) => (
                                    <CategoryCard key={cat.id} category={cat} variant="gradient" />
                                ))}
                            </div>
                        </section>

                        {/* Section: Popular Streams */}
                        <section>
                            <div className="flex items-center justify-between mb-3.5">
                                <div className="flex items-center gap-2">
                                    <span className="w-1 h-4 bg-[#7C3AED] rounded-full inline-block" />
                                    <h2 className="text-base sm:text-lg font-extrabold text-[#211533]">
                                        Popular Streams
                                    </h2>
                                </div>
                                <Link
                                    href="/browse?sort=popular"
                                    className="text-xs font-bold text-[#7C3AED] hover:text-[#9333EA] flex items-center gap-1 group transition"
                                >
                                    <span>View All</span>
                                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                                </Link>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
                                {popList.slice(0, 4).map((stream) => (
                                    <StreamCard key={stream.id} stream={stream} />
                                ))}
                            </div>
                        </section>
                    </div>

                    {/* RIGHT SIDEBAR COLUMN (~26% width) */}
                    <div className="lg:col-span-3 space-y-5">
                        {/* 1. Featured Creators Card */}
                        <div className="bg-white rounded-2xl border border-[#E9DDFB] p-4 shadow-sm space-y-4">
                            {/* Header */}
                            <div className="flex items-center gap-2 text-sm font-extrabold text-[#211533]">
                                <Star className="w-4 h-4 fill-[#7C3AED] text-[#7C3AED]" />
                                <span>Featured Creators</span>
                            </div>

                            {/* Creator Rows */}
                            <div className="space-y-3.5">
                                {creatorsList.slice(0, 4).map((creator) => {
                                    const isFollowed = followedIds.includes(creator.id);
                                    return (
                                        <div key={creator.id} className="flex items-center justify-between gap-2">
                                            <Link
                                                href={`/channel/${creator.slug}`}
                                                className="flex items-center gap-2.5 min-w-0 group"
                                            >
                                                <img
                                                    src={creator.avatar_url || '/images/streamverse/avatar-ninja.png'}
                                                    alt={creator.name}
                                                    className="w-8 h-8 rounded-full object-cover ring-1 ring-[#E9DDFB] group-hover:ring-[#7C3AED] transition shrink-0"
                                                />
                                                <div className="min-w-0">
                                                    <div className="flex items-center gap-1">
                                                        <span className="font-bold text-xs text-[#211533] group-hover:text-[#7C3AED] transition truncate leading-tight">
                                                            {creator.name}
                                                        </span>
                                                        {/* Blue Verified Checkmark Badge */}
                                                        <svg className="w-3.5 h-3.5 shrink-0 text-[#3B82F6]" viewBox="0 0 20 20" fill="currentColor">
                                                            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                                                        </svg>
                                                    </div>
                                                    <span className="text-[11px] text-[#746783] block truncate leading-tight mt-0.5">
                                                        {formatFollowers(creator.followers_count)} followers
                                                    </span>
                                                </div>
                                            </Link>

                                            {(!auth.user || (String(auth.user.id) !== String(creator.user_id) && ((auth.user as any).channel?.id !== creator.id))) && (
                                                <button
                                                    onClick={() => handleFollowCreator(creator.id)}
                                                    type="button"
                                                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition shadow-sm shrink-0 ${
                                                        isFollowed
                                                            ? 'bg-[#EDE3FF] text-[#7C3AED] border border-[#C084FC]'
                                                            : 'bg-[#7C3AED] hover:bg-[#6D28D9] text-white'
                                                    }`}
                                                >
                                                    {isFollowed ? 'Following' : 'Follow'}
                                                </button>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        {/* 2. Start Your Streaming Journey Card */}
                        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#7C3AED] via-[#9333EA] to-[#C026D3] p-5 text-white shadow-md shadow-purple-500/20">
                            {/* Translucent Play Watermark Icon */}
                            <svg
                                className="absolute -right-4 -bottom-4 w-32 h-32 fill-white/10 pointer-events-none"
                                viewBox="0 0 24 24"
                            >
                                <path d="M5 3l14 9-14 9V3z" />
                            </svg>

                            {/* Broadcast Radio Icon */}
                            <div className="w-8 h-8 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center mb-3">
                                <Radio className="w-4 h-4 text-white" />
                            </div>

                            {/* Headline & Copy */}
                            <h3 className="text-base font-extrabold text-white leading-snug">
                                Start Your
                                <br />
                                Streaming Journey
                            </h3>
                            <p className="text-xs text-white/90 mt-1.5 max-w-[200px] leading-relaxed">
                                Go live and share your passion with the world.
                            </p>

                            {/* Action Button */}
                            <Link
                                href="/dashboard"
                                className="mt-4 inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-white hover:bg-[#FAF8FF] text-[#211533] text-xs font-black shadow-md transition hover:scale-105"
                            >
                                <span>Get Started</span>
                                <ArrowRight className="w-3.5 h-3.5" />
                            </Link>
                        </div>
                    </div>
                </div>
            </main>

            <Footer />
        </div>
    );
}
