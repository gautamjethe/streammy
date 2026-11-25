import React, { useState } from 'react';
import { Head, Link, usePage } from '@inertiajs/react';
import { PageProps, Channel, Recording } from '@/types';
import Navbar from '@/Components/Navbar';
import Sidebar from '@/Components/Sidebar';
import Footer from '@/Components/Footer';
import FlashMessage from '@/Components/FlashMessage';
import {
    Heart,
    Radio,
    Play,
    Film,
    Calendar,
    Globe,
    Video,
    MessageCircle,
    Eye,
    Clock,
    Sparkles,
} from 'lucide-react';

interface ChannelShowProps {
    channel: Channel;
    isFollowing: boolean;
    isModerator: boolean;
    recordings: {
        data: Recording[];
        links: any[];
        total: number;
    };
}

export default function ChannelShow({
    channel,
    isFollowing: initialFollowing,
    recordings,
}: ChannelShowProps) {
    const { auth } = usePage<PageProps>().props;
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
    const [isFollowing, setIsFollowing] = useState(initialFollowing);
    const [followersCount, setFollowersCount] = useState(channel.followers_count);
    const [activeTab, setActiveTab] = useState<'home' | 'videos' | 'about'>('home');

    const handleToggleFollow = async () => {
        if (!auth.user) {
            window.location.href = '/login';
            return;
        }

        try {
            const res = await fetch(`/channel/${channel.slug}/follow`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
                },
            });

            if (res.ok) {
                const data = await res.json();
                setIsFollowing(data.following);
                setFollowersCount(data.followers_count);
            }
        } catch (e) {
            console.error('Follow error', e);
        }
    };

    return (
        <div className="min-h-screen bg-[#FAF8FF] text-[#211533] flex flex-col font-sans">
            <Head title={`${channel.name}'s Channel`} />
            <Navbar onToggleSidebar={() => setSidebarCollapsed(!sidebarCollapsed)} />
            <FlashMessage />

            <div className="flex-1 flex">
                <Sidebar collapsed={sidebarCollapsed} />

                <main className="flex-1 max-w-7xl mx-auto w-full pb-12">
                    {/* Channel Banner */}
                    <div className="relative h-48 md:h-64 w-full bg-gradient-to-r from-[#6D28D9] to-[#C026D3] overflow-hidden">
                        {channel.banner_url && (
                            <img
                                src={channel.banner_url}
                                alt={channel.name}
                                className="w-full h-full object-cover"
                            />
                        )}
                        <div className="absolute inset-0 bg-black/25" />
                    </div>

                    {/* Channel Header Profile Bar */}
                    <div className="px-4 md:px-8">
                        <div className="relative -mt-16 md:-mt-20 flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#E9DDFB]">
                            {/* Avatar and Channel Title */}
                            <div className="flex items-end gap-4">
                                <div className="relative">
                                    <img
                                        src={channel.avatar_url || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=200&auto=format&fit=crop&q=80'}
                                        alt={channel.name}
                                        className="w-28 h-28 md:w-32 md:h-32 rounded-3xl object-cover ring-4 ring-white shadow-xl bg-white"
                                    />
                                    {channel.is_live && (
                                        <span className="absolute bottom-1 right-1 px-2 py-0.5 bg-[#EF4444] text-white text-[10px] font-extrabold uppercase rounded shadow-md ring-2 ring-white">
                                            LIVE
                                        </span>
                                    )}
                                </div>

                                <div className="space-y-1 mb-2">
                                    <h1 className="text-2xl md:text-3xl font-extrabold text-[#211533]">{channel.name}</h1>
                                    <p className="text-xs text-[#746783]">
                                        @{channel.slug} • <span className="font-bold text-[#7C3AED]">{followersCount.toLocaleString()}</span> followers
                                    </p>
                                </div>
                            </div>

                            {/* Actions: Follow, Subscribe Placeholder */}
                            <div className="flex items-center gap-3">
                                {channel.is_live && (
                                    <Link
                                        href={`/watch/${channel.slug}`}
                                        className="flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-[#EF4444] text-white text-xs font-extrabold shadow-lg shadow-[#EF4444]/25 hover:opacity-95 transition"
                                    >
                                        <Radio className="w-4 h-4 animate-pulse" />
                                        Watch Live Now
                                    </Link>
                                )}

                                <button
                                    onClick={handleToggleFollow}
                                    className={`flex items-center gap-1.5 px-5 py-2.5 rounded-2xl text-xs font-bold transition shadow-md ${
                                        isFollowing
                                            ? 'bg-[#EDE3FF] text-[#7C3AED] border border-[#E9DDFB] hover:bg-[#E9DDFB]'
                                            : 'bg-gradient-primary text-white shadow-[#7C3AED]/25 hover:opacity-95'
                                    }`}
                                >
                                    <Heart className={`w-4 h-4 ${isFollowing ? 'fill-[#7C3AED]' : ''}`} />
                                    <span>{isFollowing ? 'Following' : 'Follow'}</span>
                                </button>

                                <button
                                    className="flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-white border border-[#E9DDFB] text-xs font-bold text-[#7C3AED] hover:bg-[#F5F0FF] transition shadow-sm"
                                    title="Monetization / Subscription feature coming soon"
                                >
                                    <Sparkles className="w-4 h-4" />
                                    <span>Subscribe</span>
                                </button>
                            </div>
                        </div>

                        {/* Navigation Tabs */}
                        <div className="flex items-center gap-4 pt-4 border-b border-[#E9DDFB]">
                            <button
                                onClick={() => setActiveTab('home')}
                                className={`pb-3 text-sm font-bold border-b-2 transition ${
                                    activeTab === 'home'
                                        ? 'border-[#7C3AED] text-[#7C3AED]'
                                        : 'border-transparent text-[#746783] hover:text-[#211533]'
                                }`}
                            >
                                Home
                            </button>
                            <button
                                onClick={() => setActiveTab('videos')}
                                className={`pb-3 text-sm font-bold border-b-2 transition ${
                                    activeTab === 'videos'
                                        ? 'border-[#7C3AED] text-[#7C3AED]'
                                        : 'border-transparent text-[#746783] hover:text-[#211533]'
                                }`}
                            >
                                Past Broadcasts ({recordings.total})
                            </button>
                            <button
                                onClick={() => setActiveTab('about')}
                                className={`pb-3 text-sm font-bold border-b-2 transition ${
                                    activeTab === 'about'
                                        ? 'border-[#7C3AED] text-[#7C3AED]'
                                        : 'border-transparent text-[#746783] hover:text-[#211533]'
                                }`}
                            >
                                About
                            </button>
                        </div>

                        {/* Tab Content */}
                        <div className="pt-6">
                            {/* Tab: Home */}
                            {activeTab === 'home' && (
                                <div className="space-y-8">
                                    {/* About & Social Cards */}
                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                        <div className="md:col-span-2 bg-white rounded-3xl border border-[#E9DDFB] p-6 shadow-sm space-y-3">
                                            <h3 className="font-extrabold text-lg text-[#211533]">About {channel.name}</h3>
                                            <p className="text-sm text-[#746783] leading-relaxed">
                                                {channel.description || 'Welcome to my official StreamPulse channel! Follow to get notified whenever I go live.'}
                                            </p>

                                            {/* Social Links */}
                                            {channel.social_links && (
                                                <div className="pt-3 flex flex-wrap gap-3">
                                                    {channel.social_links.twitter && (
                                                        <a
                                                            href={channel.social_links.twitter}
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FAF8FF] border border-[#E9DDFB] text-xs font-semibold text-[#7C3AED] hover:bg-[#EDE3FF] transition"
                                                        >
                                                            <Globe className="w-3.5 h-3.5" />
                                                            Twitter / X
                                                        </a>
                                                    )}
                                                    {channel.social_links.discord && (
                                                        <a
                                                            href={channel.social_links.discord}
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FAF8FF] border border-[#E9DDFB] text-xs font-semibold text-[#7C3AED] hover:bg-[#EDE3FF] transition"
                                                        >
                                                            <MessageCircle className="w-3.5 h-3.5" />
                                                            Discord
                                                        </a>
                                                    )}
                                                    {channel.social_links.youtube && (
                                                        <a
                                                            href={channel.social_links.youtube}
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FAF8FF] border border-[#E9DDFB] text-xs font-semibold text-[#7C3AED] hover:bg-[#EDE3FF] transition"
                                                        >
                                                            <Video className="w-3.5 h-3.5" />
                                                            YouTube
                                                        </a>
                                                    )}
                                                </div>
                                            )}
                                        </div>

                                        {/* Stream Schedule Card */}
                                        <div className="bg-white rounded-3xl border border-[#E9DDFB] p-6 shadow-sm space-y-3">
                                            <div className="flex items-center gap-2 text-[#7C3AED]">
                                                <Calendar className="w-5 h-5" />
                                                <h3 className="font-extrabold text-base text-[#211533]">Weekly Schedule</h3>
                                            </div>
                                            <ul className="space-y-2 text-xs text-[#746783]">
                                                <li className="flex justify-between py-1 border-b border-[#F5F0FF]">
                                                    <span className="font-bold text-[#211533]">Mon - Thu</span>
                                                    <span>6:00 PM - 11:00 PM EST</span>
                                                </li>
                                                <li className="flex justify-between py-1 border-b border-[#F5F0FF]">
                                                    <span className="font-bold text-[#211533]">Saturday</span>
                                                    <span>Tournament Special</span>
                                                </li>
                                                <li className="flex justify-between py-1">
                                                    <span className="font-bold text-[#211533]">Sunday</span>
                                                    <span className="text-[#9B91A7]">Offline</span>
                                                </li>
                                            </ul>
                                        </div>
                                    </div>

                                    {/* Recent Past Broadcasts Preview */}
                                    <div className="space-y-4">
                                        <div className="flex items-center justify-between">
                                            <h3 className="font-extrabold text-lg text-[#211533]">Recent Past Broadcasts (VOD)</h3>
                                            <button
                                                onClick={() => setActiveTab('videos')}
                                                className="text-xs font-bold text-[#7C3AED] hover:underline"
                                            >
                                                View all videos
                                            </button>
                                        </div>

                                        {recordings.data.length === 0 ? (
                                            <div className="bg-white rounded-2xl border border-[#E9DDFB] p-8 text-center text-[#9B91A7]">
                                                <Film className="w-8 h-8 text-[#C084FC] mx-auto mb-2" />
                                                <p className="text-sm font-bold text-[#211533]">No past broadcasts recorded yet</p>
                                                <p className="text-xs">Past broadcasts will appear here automatically when the streamer finishes streaming.</p>
                                            </div>
                                        ) : (
                                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                                                {recordings.data.map((vod) => (
                                                    <Link
                                                        key={vod.id}
                                                        href={`/videos/${vod.id}`}
                                                        className="group bg-white rounded-2xl border border-[#E9DDFB] overflow-hidden purple-shadow hover:shadow-xl transition"
                                                    >
                                                        <div className="relative aspect-video bg-black overflow-hidden">
                                                            <img
                                                                src={vod.thumbnail_url || 'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=800&auto=format&fit=crop&q=80'}
                                                                alt={vod.title}
                                                                className="w-full h-full object-cover group-hover:scale-105 transition"
                                                            />
                                                            <div className="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-black/80 text-white text-xs font-semibold">
                                                                {Math.floor(vod.duration_seconds / 60)} mins
                                                            </div>
                                                            <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 bg-black/30 transition">
                                                                <Play className="w-10 h-10 fill-white text-white drop-shadow-md" />
                                                            </div>
                                                        </div>
                                                        <div className="p-4 space-y-1">
                                                            <h4 className="font-bold text-sm text-[#211533] group-hover:text-[#7C3AED] transition line-clamp-1">
                                                                {vod.title}
                                                            </h4>
                                                            <p className="text-xs text-[#746783]">
                                                                {vod.views_count.toLocaleString()} views • {new Date(vod.created_at).toLocaleDateString()}
                                                            </p>
                                                        </div>
                                                    </Link>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}

                            {/* Tab: Videos */}
                            {activeTab === 'videos' && (
                                <div className="space-y-6">
                                    <h3 className="font-extrabold text-xl text-[#211533]">All Past Broadcasts (VOD)</h3>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                                        {recordings.data.map((vod) => (
                                            <Link
                                                key={vod.id}
                                                href={`/videos/${vod.id}`}
                                                className="group bg-white rounded-2xl border border-[#E9DDFB] overflow-hidden purple-shadow hover:shadow-xl transition"
                                            >
                                                <div className="relative aspect-video bg-black overflow-hidden">
                                                    <img
                                                        src={vod.thumbnail_url || 'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=800&auto=format&fit=crop&q=80'}
                                                        alt={vod.title}
                                                        className="w-full h-full object-cover group-hover:scale-105 transition"
                                                    />
                                                    <div className="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-black/80 text-white text-xs font-semibold">
                                                        {Math.floor(vod.duration_seconds / 60)} mins
                                                    </div>
                                                </div>
                                                <div className="p-4 space-y-1">
                                                    <h4 className="font-bold text-sm text-[#211533] group-hover:text-[#7C3AED] transition line-clamp-1">
                                                        {vod.title}
                                                    </h4>
                                                    <p className="text-xs text-[#746783]">
                                                        {vod.views_count.toLocaleString()} views • {new Date(vod.created_at).toLocaleDateString()}
                                                    </p>
                                                </div>
                                            </Link>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Tab: About */}
                            {activeTab === 'about' && (
                                <div className="bg-white rounded-3xl border border-[#E9DDFB] p-8 max-w-3xl space-y-4">
                                    <h2 className="text-2xl font-extrabold text-[#211533]">About {channel.name}</h2>
                                    <p className="text-sm text-[#746783] leading-relaxed">
                                        {channel.description || 'Broadcaster on StreamPulse.'}
                                    </p>
                                    <div className="pt-4 border-t border-[#F5F0FF] text-xs text-[#746783] space-y-2">
                                        <p><span className="font-bold text-[#211533]">Channel:</span> @{channel.slug}</p>
                                        <p><span className="font-bold text-[#211533]">Total Followers:</span> {followersCount.toLocaleString()}</p>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </main>
            </div>

            <Footer />
        </div>
    );
}
