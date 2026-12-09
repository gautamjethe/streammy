import React, { useState } from 'react';
import { Head, Link, usePage } from '@inertiajs/react';
import { PageProps, Channel, Recording, Stream } from '@/types';
import Navbar from '@/Components/Navbar';
import Footer from '@/Components/Footer';
import FlashMessage from '@/Components/FlashMessage';
import FollowBell from '@/Components/FollowBell';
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
    Lock,
    X,
    Settings,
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
    liveStream?: Stream | null;
    upcomingStreams?: Stream[];
    pastStreams?: Stream[];
    alertsEnabled?: boolean | null;
}

export default function ChannelShow({
    channel,
    isFollowing: initialFollowing,
    recordings,
    liveStream = null,
    upcomingStreams = [],
    pastStreams = [],
    alertsEnabled = null,
}: ChannelShowProps) {
    const { auth } = usePage<PageProps>().props;
    const [isFollowing, setIsFollowing] = useState(initialFollowing);
    const [followersCount, setFollowersCount] = useState(channel.followers_count);
    const [bellOn, setBellOn] = useState<boolean | null>(alertsEnabled);
    const [activeTab, setActiveTab] = useState<'home' | 'videos' | 'about'>('home');
    const [subscribeModalOpen, setSubscribeModalOpen] = useState(false);

    const isOwner = Boolean(
        auth?.user && (
            String(auth.user.id) === String(channel.user_id) ||
            ((auth.user as any).channel && String((auth.user as any).channel.id) === String(channel.id))
        )
    );

    const formatMemberSince = (dateString?: string) => {
        if (!dateString) return 'Nov 19, 2026';
        try {
            const d = new Date(dateString);
            return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
        } catch {
            return 'Nov 19, 2026';
        }
    };

    const bio = channel.user?.bio?.trim() || '';
    // The channel description is often a copy of the bio: only show it separately when it differs.
    const channelDescription = channel.description?.trim() || '';
    const showChannelDescription = channelDescription !== '' && channelDescription !== bio;

    const formatStreamLength = (start?: string | null, end?: string | null) => {
        if (!start || !end) return '';
        const seconds = Math.max(0, Math.floor((new Date(end).getTime() - new Date(start).getTime()) / 1000));
        const h = Math.floor(seconds / 3600);
        const m = Math.floor((seconds % 3600) / 60);
        if (h > 0) return `${h}h ${m}m`;
        return `${Math.max(1, m)} min`;
    };

    // Ended streams that have no recording (shown after the About section)
    const pastStreamsSection = (
        <div className="space-y-4">
            <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-[#EDE3FF] text-[#7C3AED]">
                    <Radio className="w-4 h-4" />
                </div>
                <div>
                    <h3 className="font-extrabold text-lg text-[#211533]">Past Streams (not recorded)</h3>
                    <p className="text-xs text-[#746783]">Earlier live broadcasts that have no replay video.</p>
                </div>
            </div>

            {pastStreams.length === 0 ? (
                <div className="bg-white rounded-2xl border border-[#E9DDFB] p-8 text-center text-[#9B91A7]">
                    <Radio className="w-8 h-8 text-[#C084FC] mx-auto mb-2" />
                    <p className="text-sm font-bold text-[#211533]">No unrecorded streams yet</p>
                    <p className="text-xs">Finished live streams without a recording will be listed here.</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
                    {pastStreams.map((s) => (
                        <Link
                            key={s.id}
                            href={`/stream/${s.unique_id}`}
                            className="group flex flex-col bg-white rounded-2xl border border-[#E9DDFB] overflow-hidden hover:shadow-lg hover:border-[#C084FC]/60 transition-all duration-200"
                        >
                            <div className="relative aspect-video w-full overflow-hidden bg-black">
                                <img
                                    src={s.thumbnail_url || 'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=800&auto=format&fit=crop&q=80'}
                                    alt={s.title}
                                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                    loading="lazy"
                                />
                                <div className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-black/60 backdrop-blur-sm text-white text-[10px] font-semibold">
                                    Not recorded
                                </div>
                                {formatStreamLength(s.started_at, s.ended_at) && (
                                    <div className="absolute bottom-2 right-2 px-2 py-0.5 rounded-md bg-black/70 text-white text-[10px] font-semibold">
                                        {formatStreamLength(s.started_at, s.ended_at)}
                                    </div>
                                )}
                            </div>
                            <div className="p-3 space-y-1">
                                <h4 className="font-bold text-xs text-[#211533] group-hover:text-[#7C3AED] transition truncate leading-snug" title={s.title}>
                                    {s.title}
                                </h4>
                                <p className="text-[11px] text-[#746783] truncate leading-snug">
                                    {s.description?.trim() || 'No description provided.'}
                                </p>
                                <div className="flex items-center justify-between gap-2 pt-0.5">
                                    {s.category?.name ? (
                                        <span className="inline-block text-[10px] font-semibold text-[#7C3AED] bg-[#F5F0FF] px-2.5 py-0.5 rounded-md border border-[#E9DDFB]/60 truncate max-w-[110px]">
                                            {s.category.name}
                                        </span>
                                    ) : (
                                        <span className="text-[10px] text-[#9B91A7] italic">General</span>
                                    )}
                                    <span className="text-[10px] text-[#9B91A7] shrink-0">
                                        {s.ended_at ? new Date(s.ended_at).toLocaleDateString() : ''}
                                    </span>
                                </div>
                            </div>
                        </Link>
                    ))}
                </div>
            )}
        </div>
    );

    const formatScheduleTime = (timeStr?: string) => {
        if (!timeStr) return '';
        const parts = timeStr.split(':');
        const hour = parseInt(parts[0], 10);
        const minute = parts[1] || '00';
        const ampm = hour >= 12 ? 'PM' : 'AM';
        const formattedHour = hour % 12 || 12;
        return `${formattedHour}:${minute} ${ampm}`;
    };

    const dayName = (day: string | number) => {
        if (typeof day === 'string') {
            return day.charAt(0).toUpperCase() + day.slice(1);
        }
        const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
        return days[day] || 'Day';
    };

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
                setBellOn(data.following ? data.notifications_enabled ?? true : null);
            }
        } catch (e) {
            console.error('Follow error', e);
        }
    };

    return (
        <div className="min-h-screen bg-[#FAF8FF] text-[#211533] flex flex-col font-sans">
            <Head title={`${channel.name}'s Channel`} />
            <Navbar />
            <FlashMessage />

            <main className="flex-1 w-full max-w-[1920px] mx-auto pb-12">
                    {/* Channel Banner - Well-proportioned, fully framed without awkward cropping */}
                    <div className="relative w-full h-56 sm:h-72 md:h-80 bg-gradient-to-r from-[#6D28D9] via-[#9333EA] to-[#C084FC] overflow-hidden shadow-inner">
                        {channel.banner_url ? (
                            <img
                                src={channel.banner_url}
                                alt={channel.name}
                                className="w-full h-full object-cover object-center"
                            />
                        ) : (
                            <div className="w-full h-full bg-gradient-to-r from-[#6D28D9] via-[#9333EA] to-[#C084FC] opacity-90 relative">
                                <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(255,255,255,0.2),transparent_60%)]" />
                            </div>
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent pointer-events-none" />
                    </div>

                    {/* Channel Header Profile Bar */}
                    <div className="px-4 md:px-8">
                        <div className="relative flex flex-col md:flex-row md:items-start justify-between gap-6 pb-6 border-b border-[#E9DDFB]">
                            {/* Avatar and Channel Title */}
                            <div className="flex flex-col sm:flex-row sm:items-start gap-4 sm:gap-6 z-10">
                                <div className="relative shrink-0 -mt-14 sm:-mt-16 md:-mt-20">
                                    <img
                                        src={channel.avatar_url || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=200&auto=format&fit=crop&q=80'}
                                        alt={channel.name}
                                        className="w-28 h-28 sm:w-36 sm:h-36 rounded-3xl object-cover ring-4 ring-white shadow-xl bg-white"
                                    />
                                    {channel.is_live && (
                                        <span className="absolute bottom-1 right-1 px-2.5 py-1 bg-[#EF4444] text-white text-[10px] font-extrabold uppercase rounded-lg shadow-md ring-2 ring-white animate-pulse">
                                            LIVE
                                        </span>
                                    )}
                                </div>

                                <div className="space-y-1.5 pt-3 sm:pt-4 md:pt-5">
                                    <h1 className="text-2xl sm:text-3xl font-extrabold text-[#211533]">{channel.name}</h1>
                                    <p className="text-xs text-[#746783] flex flex-wrap items-center gap-2">
                                        <span>@{channel.slug}</span>
                                        <span>•</span>
                                        <span><strong className="text-[#7C3AED]">{followersCount.toLocaleString()}</strong> followers</span>
                                        <span>•</span>
                                        <span>Member since : <strong className="text-[#211533]">{formatMemberSince(channel.created_at)}</strong></span>
                                    </p>
                                </div>
                            </div>

                            {/* Actions: Follow / Edit Channel */}
                            <div className="flex items-center gap-3 z-10 pt-2 md:pt-4">
                                {channel.is_live && (
                                    <Link
                                        href={channel.current_stream?.unique_id ? `/stream/${channel.current_stream.unique_id}` : `/stream/${channel.slug}`}
                                        className="flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-[#EF4444] text-white text-xs font-extrabold shadow-lg shadow-[#EF4444]/25 hover:opacity-95 transition"
                                    >
                                        <Radio className="w-4 h-4 animate-pulse" />
                                        Watch Live Now
                                    </Link>
                                )}

                                {!isOwner ? (
                                    <>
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
                                        {isFollowing && bellOn !== null && (
                                            <FollowBell channelSlug={channel.slug} enabled={bellOn} onChange={setBellOn} />
                                        )}

                                        {/* Locked Subscribe Button */}
                                        <button
                                            type="button"
                                            onClick={() => setSubscribeModalOpen(true)}
                                            className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white border border-[#E9DDFB] text-xs font-bold text-[#746783] hover:text-[#7C3AED] hover:bg-[#FAF8FF] transition shadow-sm group"
                                            title="Subscriptions currently locked"
                                        >
                                            <Lock className="w-3.5 h-3.5 text-[#9B91A7] group-hover:text-[#7C3AED]" />
                                            <span>Subscribe</span>
                                            <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-[#EDE3FF] text-[#7C3AED] uppercase">Locked</span>
                                        </button>
                                    </>
                                ) : (
                                    <Link
                                        href="/dashboard/settings"
                                        className="flex items-center gap-1.5 px-5 py-2.5 rounded-2xl bg-[#FAF8FF] border border-[#E9DDFB] text-[#7C3AED] hover:bg-[#EDE3FF] text-xs font-bold transition shadow-sm"
                                    >
                                        <Settings className="w-4 h-4" />
                                        <span>Edit Channel</span>
                                    </Link>
                                )}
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
                                    {/* Live Now */}
                                    {liveStream && (
                                        <Link
                                            href={`/stream/${liveStream.unique_id}`}
                                            className="group flex flex-col md:flex-row bg-white rounded-3xl border-2 border-[#EF4444]/40 hover:border-[#EF4444] overflow-hidden shadow-sm hover:shadow-lg transition"
                                        >
                                            <div className="relative md:w-[22rem] lg:w-[26rem] shrink-0 aspect-video bg-black overflow-hidden">
                                                <img
                                                    src={liveStream.thumbnail_url || 'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=800&auto=format&fit=crop&q=80'}
                                                    alt={liveStream.title}
                                                    className="w-full h-full object-cover group-hover:scale-105 transition"
                                                />
                                                <div className="absolute top-3 left-3 flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#EF4444] text-white text-[11px] font-black uppercase">
                                                    <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                                                    LIVE
                                                </div>
                                                <div className="absolute bottom-3 left-3 flex items-center gap-1 px-2 py-0.5 rounded bg-black/70 text-white text-[11px] font-bold">
                                                    <Eye className="w-3 h-3" />
                                                    {(liveStream.current_viewers ?? 0).toLocaleString()} watching
                                                </div>
                                            </div>
                                            <div className="flex-1 min-w-0 p-5 md:p-6 flex flex-col justify-center gap-2">
                                                <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#EF4444]">
                                                    {channel.name} is live now
                                                </span>
                                                <h3 className="font-extrabold text-lg md:text-xl text-[#211533] group-hover:text-[#7C3AED] transition line-clamp-2">
                                                    {liveStream.title}
                                                </h3>
                                                {liveStream.description?.trim() && (
                                                    <p className="text-sm text-[#746783] line-clamp-3">{liveStream.description}</p>
                                                )}
                                                {liveStream.category && (
                                                    <span className="self-start px-2.5 py-1 rounded-full bg-[#EDE3FF] text-[#7C3AED] text-[11px] font-bold">
                                                        {liveStream.category.name}
                                                    </span>
                                                )}
                                                <span className="mt-2 self-start inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#7C3AED] group-hover:bg-[#6D28D9] text-white text-sm font-bold shadow-md shadow-[#7C3AED]/30 transition">
                                                    <Play className="w-4 h-4 fill-white" />
                                                    Watch Live
                                                </span>
                                            </div>
                                        </Link>
                                    )}

                                    {/* Upcoming Scheduled Streams (YouTube-style premiere waiting rooms) */}
                                    {upcomingStreams.length > 0 && (
                                        <div className="bg-white rounded-3xl border border-[#E9DDFB] p-6 shadow-sm space-y-4">
                                            <div className="flex items-center gap-2.5 pb-3 border-b border-[#F5F0FF]">
                                                <div className="p-2 rounded-xl bg-[#EDE3FF] text-[#7C3AED]">
                                                    <Clock className="w-5 h-5" />
                                                </div>
                                                <div>
                                                    <h3 className="font-extrabold text-base text-[#211533]">Upcoming Live Streams</h3>
                                                    <p className="text-xs text-[#746783]">Premieres scheduled by {channel.name} with pre-stream community chat.</p>
                                                </div>
                                            </div>

                                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                                {upcomingStreams.map((s) => (
                                                    <Link
                                                        key={s.id}
                                                        href={`/stream/${s.unique_id}`}
                                                        className="group flex flex-col bg-[#FAF8FF] border border-[#E9DDFB] rounded-2xl overflow-hidden hover:border-[#7C3AED] hover:shadow-lg transition"
                                                    >
                                                        <div className="relative aspect-video bg-black overflow-hidden">
                                                            <img
                                                                src={s.thumbnail_url || 'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=800&auto=format&fit=crop&q=80'}
                                                                alt={s.title}
                                                                className="w-full h-full object-cover group-hover:scale-105 transition"
                                                            />
                                                            <div className="absolute top-2 left-2 px-2 py-0.5 rounded bg-[#7C3AED] text-white text-[10px] font-black uppercase">
                                                                PREMIERE
                                                            </div>
                                                        </div>
                                                        <div className="p-3.5 space-y-1">
                                                            <h4 className="font-bold text-xs text-[#211533] group-hover:text-[#7C3AED] transition truncate">
                                                                {s.title}
                                                            </h4>
                                                            <p className="text-[11px] text-[#746783] line-clamp-2">
                                                                {s.description?.trim() || 'No description provided.'}
                                                            </p>
                                                            <p className="text-[11px] text-[#7C3AED] font-semibold">
                                                                {s.scheduled_for ? new Date(s.scheduled_for).toLocaleString(undefined, {
                                                                    weekday: 'short',
                                                                    month: 'short',
                                                                    day: 'numeric',
                                                                    hour: 'numeric',
                                                                    minute: '2-digit',
                                                                }) : 'Scheduled soon'}
                                                            </p>
                                                        </div>
                                                    </Link>
                                                ))}
                                            </div>
                                        </div>
                                    )}

                                    {/* About & Social Cards */}
                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                        <div className="md:col-span-2 bg-white rounded-3xl border border-[#E9DDFB] p-6 shadow-sm space-y-3">
                                            <h3 className="font-extrabold text-lg text-[#211533]">About {channel.name}</h3>

                                            <div className="space-y-1">
                                                <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#7C3AED]">Bio</h4>
                                                <p className="text-sm text-[#746783] leading-relaxed whitespace-pre-line">
                                                    {bio || 'This streamer has not added a bio yet.'}
                                                </p>
                                            </div>

                                            {showChannelDescription && (
                                                <div className="space-y-1">
                                                    <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#7C3AED]">Channel description</h4>
                                                    <p className="text-sm text-[#746783] leading-relaxed whitespace-pre-line">{channelDescription}</p>
                                                </div>
                                            )}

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
                                            <div className="flex items-center justify-between border-b border-[#F5F0FF] pb-2">
                                                <div className="flex items-center gap-2 text-[#7C3AED]">
                                                    <Calendar className="w-5 h-5" />
                                                    <h3 className="font-extrabold text-base text-[#211533]">Weekly Schedule</h3>
                                                </div>
                                            </div>

                                            {channel.schedules && channel.schedules.length > 0 ? (
                                                <ul className="space-y-2 text-xs text-[#746783]">
                                                    {channel.schedules.map((slot) => (
                                                        <li key={slot.id} className="flex flex-col py-1.5 border-b border-[#F5F0FF] last:border-0">
                                                            <div className="flex items-center justify-between font-bold text-[#211533]">
                                                                <span>{dayName(slot.day_of_week)}</span>
                                                                <span className="text-[#7C3AED] font-mono text-[11px]">
                                                                    {formatScheduleTime(slot.start_time)}
                                                                    {slot.end_time ? ` - ${formatScheduleTime(slot.end_time)}` : ''}
                                                                </span>
                                                            </div>
                                                            <div className="flex items-center justify-between text-[11px] text-[#746783] mt-0.5">
                                                                <span className="line-clamp-1">{slot.title || 'Live Stream'}</span>
                                                                {slot.category && (
                                                                    <span className="text-[#9333EA] font-semibold">{slot.category.name}</span>
                                                                )}
                                                            </div>
                                                        </li>
                                                    ))}
                                                </ul>
                                            ) : (
                                                <div className="text-center py-4 text-xs text-[#9B91A7] space-y-1">
                                                    <Clock className="w-6 h-6 text-[#C084FC] mx-auto opacity-70 mb-1" />
                                                    <p className="font-semibold text-[#746783]">No schedule published yet</p>
                                                    <p className="text-[11px]">Follow to receive live notifications!</p>
                                                </div>
                                            )}
                                        </div>
                                    </div>

                                    {/* Past streams without a recording, right after the About section */}
                                    {pastStreamsSection}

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
                                                        href={`/videos/${vod.unique_id || vod.id}`}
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
                                                            <p className="text-xs text-[#746783] line-clamp-2">
                                                                {vod.description?.trim() || 'No description provided.'}
                                                            </p>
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
                                                href={`/videos/${vod.unique_id || vod.id}`}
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
                                                    <p className="text-xs text-[#746783] line-clamp-2">
                                                        {vod.description?.trim() || 'No description provided.'}
                                                    </p>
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
                                <div className="space-y-8">
                                    <div className="bg-white rounded-3xl border border-[#E9DDFB] p-8 max-w-3xl space-y-4">
                                        <h2 className="text-2xl font-extrabold text-[#211533]">About {channel.name}</h2>

                                        <div className="space-y-1">
                                            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#7C3AED]">Bio</h3>
                                            <p className="text-sm text-[#746783] leading-relaxed whitespace-pre-line">
                                                {bio || 'This streamer has not added a bio yet.'}
                                            </p>
                                        </div>

                                        {showChannelDescription && (
                                            <div className="space-y-1">
                                                <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#7C3AED]">Channel description</h3>
                                                <p className="text-sm text-[#746783] leading-relaxed whitespace-pre-line">{channelDescription}</p>
                                            </div>
                                        )}

                                        <div className="pt-4 border-t border-[#F5F0FF] text-xs text-[#746783] space-y-2">
                                            <p><span className="font-bold text-[#211533]">Channel:</span> @{channel.slug}</p>
                                            <p><span className="font-bold text-[#211533]">Total Followers:</span> {followersCount.toLocaleString()}</p>
                                            <p><span className="font-bold text-[#211533]">Member since:</span> {formatMemberSince(channel.created_at)}</p>
                                        </div>
                                    </div>

                                    {/* Past streams without a recording, right after the About section */}
                                    {pastStreamsSection}
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Locked Subscribe Modal */}
                    {subscribeModalOpen && (
                        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                            <div className="bg-white rounded-3xl border border-[#E9DDFB] p-6 max-w-md w-full shadow-2xl space-y-4 animate-in zoom-in-95">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-2.5">
                                        <div className="p-2.5 rounded-2xl bg-[#EDE3FF] text-[#7C3AED]">
                                            <Lock className="w-5 h-5" />
                                        </div>
                                        <div>
                                            <h3 className="font-extrabold text-base text-[#211533]">Channel Subscriptions Locked</h3>
                                            <p className="text-[11px] text-[#746783]">Creator Partner Program Feature</p>
                                        </div>
                                    </div>
                                    <button
                                        onClick={() => setSubscribeModalOpen(false)}
                                        className="p-1 rounded-xl hover:bg-[#FAF8FF] text-[#746783]"
                                    >
                                        <X className="w-4 h-4" />
                                    </button>
                                </div>

                                <div className="p-4 rounded-2xl bg-[#FAF8FF] border border-[#E9DDFB] text-xs text-[#746783] space-y-2">
                                    <p>
                                        Subscriptions for <strong className="text-[#211533]">@{channel.slug}</strong> are currently locked while the StreamVerse Creator Partner & Monetization system is finalized.
                                    </p>
                                    <p>
                                        When unlocked, subscribing will grant custom subscriber badges, exclusive channel emotes, and ad-free live playback!
                                    </p>
                                </div>

                                <div className="flex justify-end pt-2">
                                    <button
                                        type="button"
                                        onClick={() => setSubscribeModalOpen(false)}
                                        className="px-5 py-2.5 rounded-xl bg-gradient-primary text-white text-xs font-bold shadow-md hover:opacity-95"
                                    >
                                        Got It
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}
                </main>

            <Footer />
        </div>
    );
}
