import React, { useState } from 'react';
import { Head, Link } from '@inertiajs/react';
import { Stream, Category, Channel } from '@/types';
import Navbar from '@/Components/Navbar';
import Sidebar from '@/Components/Sidebar';
import Footer from '@/Components/Footer';
import StreamCard from '@/Components/StreamCard';
import CategoryCard from '@/Components/CategoryCard';
import FlashMessage from '@/Components/FlashMessage';
import {
    Radio,
    Play,
    Flame,
    Compass,
    Sparkles,
    ChevronRight,
    Users,
    Gamepad2,
} from 'lucide-react';

interface HomeProps {
    featuredStream: Stream | null;
    recommendedStreams: Stream[];
    trendingCategories: Category[];
    popularStreamers: Channel[];
    recentlyStarted: Stream[];
}

export default function Home({
    featuredStream,
    recommendedStreams,
    trendingCategories,
    popularStreamers,
    recentlyStarted,
}: HomeProps) {
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

    return (
        <div className="min-h-screen bg-[#FAF8FF] text-[#211533] flex flex-col font-sans">
            <Head title="Live Streams, Gaming & Creators" />
            <Navbar onToggleSidebar={() => setSidebarCollapsed(!sidebarCollapsed)} />
            <FlashMessage />

            <div className="flex-1 flex">
                <Sidebar collapsed={sidebarCollapsed} />

                <main className="flex-1 overflow-x-hidden p-4 md:p-8 space-y-10 max-w-7xl mx-auto w-full">
                    {/* Vibrant Purple Gradient Hero Section */}
                    {featuredStream ? (
                        <div className="relative rounded-3xl overflow-hidden bg-gradient-hero p-6 md:p-10 text-white shadow-2xl shadow-[#7C3AED]/20">
                            <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                                {/* Left: Info and CTA */}
                                <div className="lg:col-span-5 space-y-4">
                                    <div className="flex items-center gap-2">
                                        <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EF4444] text-white text-xs font-bold uppercase tracking-wider shadow-lg">
                                            <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
                                            Featured Live Stream
                                        </div>
                                        <span className="px-3 py-1 rounded-full bg-white/20 backdrop-blur-md text-xs font-semibold text-[#EDE3FF]">
                                            {featuredStream.current_viewers.toLocaleString()} watching
                                        </span>
                                    </div>

                                    <h1 className="text-2xl md:text-4xl font-extrabold tracking-tight leading-tight line-clamp-2">
                                        {featuredStream.title}
                                    </h1>

                                    <div className="flex items-center gap-3">
                                        <img
                                            src={featuredStream.channel?.avatar_url || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=100&auto=format&fit=crop&q=80'}
                                            alt={featuredStream.channel?.name}
                                            className="w-12 h-12 rounded-full object-cover ring-2 ring-white/60"
                                        />
                                        <div>
                                            <h3 className="font-bold text-lg leading-snug">{featuredStream.channel?.name}</h3>
                                            <p className="text-xs text-[#EDE3FF] font-medium">
                                                Playing <span className="underline font-bold">{featuredStream.category?.name || 'Live Gaming'}</span>
                                            </p>
                                        </div>
                                    </div>

                                    <p className="text-sm text-[#EDE3FF]/90 line-clamp-2">
                                        {featuredStream.description || 'Watch live gameplay, community banter, and high-energy creator broadcasts.'}
                                    </p>

                                    <div className="pt-2 flex items-center gap-3">
                                        <Link
                                            href={`/watch/${featuredStream.channel?.slug}`}
                                            className="flex items-center gap-2 px-6 py-3 rounded-2xl bg-white text-[#7C3AED] font-extrabold text-sm shadow-xl hover:bg-[#F5F0FF] hover:scale-105 transition-all"
                                        >
                                            <Play className="w-4 h-4 fill-[#7C3AED]" />
                                            Watch Stream
                                        </Link>
                                        <Link
                                            href={`/channel/${featuredStream.channel?.slug}`}
                                            className="px-5 py-3 rounded-2xl bg-white/10 hover:bg-white/20 text-white font-semibold text-sm backdrop-blur-md border border-white/20 transition"
                                        >
                                            View Channel
                                        </Link>
                                    </div>
                                </div>

                                {/* Right: Big Video Preview Thumbnail */}
                                <div className="lg:col-span-7">
                                    <Link
                                        href={`/watch/${featuredStream.channel?.slug}`}
                                        className="group relative aspect-video rounded-2xl overflow-hidden block shadow-2xl ring-1 ring-white/20 bg-black"
                                    >
                                        <img
                                            src={featuredStream.thumbnail_url || 'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=800&auto=format&fit=crop&q=80'}
                                            alt={featuredStream.title}
                                            className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                                        />
                                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-60 group-hover:opacity-40 transition" />
                                        <div className="absolute inset-0 flex items-center justify-center">
                                            <div className="w-16 h-16 rounded-full bg-white/90 text-[#7C3AED] flex items-center justify-center shadow-xl group-hover:scale-110 transition duration-300">
                                                <Play className="w-7 h-7 fill-[#7C3AED] ml-1" />
                                            </div>
                                        </div>
                                    </Link>
                                </div>
                            </div>
                        </div>
                    ) : null}

                    {/* Recommended Live Channels Section */}
                    <section className="space-y-4">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <div className="p-2 rounded-xl bg-[#EDE3FF] text-[#7C3AED]">
                                    <Radio className="w-5 h-5" />
                                </div>
                                <div>
                                    <h2 className="text-xl font-extrabold text-[#211533]">Recommended Live Channels</h2>
                                    <p className="text-xs text-[#746783]">Live creators streaming right now</p>
                                </div>
                            </div>
                            <Link
                                href="/browse"
                                className="flex items-center gap-1 text-sm font-bold text-[#7C3AED] hover:text-[#9333EA] transition"
                            >
                                <span>Browse All</span>
                                <ChevronRight className="w-4 h-4" />
                            </Link>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                            {recommendedStreams.map((stream) => (
                                <StreamCard key={stream.id} stream={stream} />
                            ))}
                        </div>
                    </section>

                    {/* Trending Categories Section */}
                    <section className="space-y-4">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <div className="p-2 rounded-xl bg-[#EDE3FF] text-[#9333EA]">
                                    <Gamepad2 className="w-5 h-5" />
                                </div>
                                <div>
                                    <h2 className="text-xl font-extrabold text-[#211533]">Trending Categories</h2>
                                    <p className="text-xs text-[#746783]">Explore games and topics with active broadcasts</p>
                                </div>
                            </div>
                            <Link
                                href="/categories"
                                className="flex items-center gap-1 text-sm font-bold text-[#7C3AED] hover:text-[#9333EA] transition"
                            >
                                <span>All Categories</span>
                                <ChevronRight className="w-4 h-4" />
                            </Link>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
                            {trendingCategories.map((category) => (
                                <CategoryCard key={category.id} category={category} />
                            ))}
                        </div>
                    </section>

                    {/* Popular Creators Section */}
                    <section className="space-y-4">
                        <div className="flex items-center gap-2">
                            <div className="p-2 rounded-xl bg-[#EDE3FF] text-[#7C3AED]">
                                <Users className="w-5 h-5" />
                            </div>
                            <div>
                                <h2 className="text-xl font-extrabold text-[#211533]">Featured Creators</h2>
                                <p className="text-xs text-[#746783]">Top broadcast channels on StreamPulse</p>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                            {popularStreamers.map((creator) => (
                                <div
                                    key={creator.id}
                                    className="bg-white rounded-2xl border border-[#E9DDFB] p-5 text-center flex flex-col items-center purple-shadow hover:shadow-xl transition"
                                >
                                    <div className="relative mb-3">
                                        <img
                                            src={creator.avatar_url || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80'}
                                            alt={creator.name}
                                            className="w-16 h-16 rounded-full object-cover ring-2 ring-[#7C3AED]"
                                        />
                                        {creator.is_live && (
                                            <span className="absolute bottom-0 right-0 w-3.5 h-3.5 bg-[#EF4444] rounded-full ring-2 ring-white" />
                                        )}
                                    </div>
                                    <h4 className="font-extrabold text-sm text-[#211533]">{creator.name}</h4>
                                    <p className="text-xs text-[#746783] mb-3">
                                        {creator.followers_count.toLocaleString()} followers
                                    </p>
                                    <Link
                                        href={`/channel/${creator.slug}`}
                                        className="w-full py-2 px-3 text-xs font-bold text-[#7C3AED] bg-[#F5F0FF] border border-[#E9DDFB] rounded-xl hover:bg-[#EDE3FF] transition"
                                    >
                                        Follow
                                    </Link>
                                </div>
                            ))}
                        </div>
                    </section>

                    {/* Recently Started Streams */}
                    {recentlyStarted.length > 0 && (
                        <section className="space-y-4">
                            <div className="flex items-center gap-2">
                                <div className="p-2 rounded-xl bg-[#EDE3FF] text-[#C026D3]">
                                    <Flame className="w-5 h-5" />
                                </div>
                                <div>
                                    <h2 className="text-xl font-extrabold text-[#211533]">Recently Started</h2>
                                    <p className="text-xs text-[#746783]">Fresh streams that just went live</p>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                                {recentlyStarted.map((stream) => (
                                    <StreamCard key={stream.id} stream={stream} />
                                ))}
                            </div>
                        </section>
                    )}
                </main>
            </div>

            <Footer />
        </div>
    );
}
