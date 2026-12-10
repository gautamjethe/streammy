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
                <div className="p-2 rounded-xl bg-[#2A2140] text-[#A78BFA]">
                    <Radio className="w-4 h-4" />
                </div>
                <div>
                    <h3 className="font-bold text-lg text-[#ECEEF3]">Past Streams (not recorded)</h3>
                    <p className="text-xs text-[#9AA1B2]">Earlier live broadcasts that have no replay video.</p>
                </div>
            </div>

            {pastStreams.length === 0 ? (
                <div className="bg-[#12141A] rounded-2xl border border-[#232733] p-8 text-center text-[#8A91A3]">
                    <Radio className="w-8 h-8 text-[#C084FC] mx-auto mb-2" />
                    <p className="text-sm font-bold text-[#ECEEF3]">No unrecorded streams yet</p>
                    <p className="text-xs">Finished live streams without a recording will be listed here.</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
                    {pastStreams.map((s) => (
                        <Link
                            key={s.id}
                            href={`/stream/${s.unique_id}`}
                            className="group flex flex-col bg-[#12141A] rounded-2xl border border-[#232733] overflow-hidden hover:shadow-lg hover:border-[#C084FC]/60 transition-all duration-200"
                        >
                            <div className="relative aspect-video w-full overflow-hidden bg-black">
                                <img
                                    src={s.thumbnail_url || 'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=800&auto=format&fit=crop&q=80'}
                                    alt={s.title}
                                    className="w-full h-full object-cover transition-transform duration-300"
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
                                <h4 className="font-bold text-xs text-[#ECEEF3] group-hover:text-[#A78BFA] transition truncate leading-snug" title={s.title}>
                                    {s.title}
                                </h4>
                                <p className="text-[11px] text-[#9AA1B2] truncate leading-snug">
                                    {s.description?.trim() || 'No description provided.'}
                                </p>
                                <div className="flex items-center justify-between gap-2 pt-0.5">
                                    {s.category?.name ? (
                                        <span className="inline-block text-[10px] font-semibold text-[#A78BFA] bg-[#181B23] px-2.5 py-0.5 rounded-md border border-[#232733]/60 truncate max-w-[110px]">
                                            {s.category.name}
                                        </span>
                                    ) : (
                                        <span className="text-[10px] text-[#8A91A3] italic">General</span>
                                    )}
                                    <span className="text-[10px] text-[#8A91A3] shrink-0">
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
        <div className="min-h-screen bg-[#0D0F14] text-[#ECEEF3] flex flex-col font-sans">
            <Head title={`${channel.name}'s Channel`} />
            <Navbar />
            <FlashMessage />

            <main className="flex-1 w-full max-w-[1920px] mx-auto pb-12">
                    {/* Channel Banner - Well-proportioned, fully framed without awkward cropping */}
                    <div className="relative w-full h-56 sm:h-72 md:h-80 bg-gradient-to-br from-[#2A2140] via-[#181B23] to-[#12141A] overflow-hidden shadow-inner">
                        {channel.banner_url ? (
                            <img
                                src={channel.banner_url}
                                alt={channel.name}
                                className="w-full h-full object-cover object-center"
                            />
                        ) : (
                            <div className="w-full h-full bg-gradient-to-br from-[#2A2140] via-[#181B23] to-[#12141A] opacity-90 relative">
                                <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(255,255,255,0.2),transparent_60%)]" />
                            </div>
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent pointer-events-none" />
                    </div>

                    {/* Channel Header Profile Bar */}
                    <div className="px-4 md:px-8">
                        <div className="relative flex flex-col md:flex-row md:items-start justify-between gap-6 pb-6 border-b border-[#232733]">
                            {/* Avatar and Channel Title */}
                            <div className="flex flex-col sm:flex-row sm:items-start gap-4 sm:gap-6 z-10">
                                <div className="relative shrink-0 -mt-14 sm:-mt-16 md:-mt-20">
                                    <img
                                        src={channel.avatar_url || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=200&auto=format&fit=crop&q=80'}
                                        alt={channel.name}
                                        className="w-28 h-28 sm:w-36 sm:h-36 rounded-2xl object-cover ring-4 ring-[#12141A] shadow-xl bg-[#12141A]"
                                    />
                                    {channel.is_live && (
                                        <span className="absolute bottom-1 right-1 px-2.5 py-1 bg-[#DC2626] text-white text-[10px] font-bold uppercase rounded-lg shadow-md ring-2 ring-white animate-pulse">
                                            LIVE
                                        </span>
                                    )}
                                </div>

                                <div className="space-y-1.5 pt-3 sm:pt-4 md:pt-5">
                                    <h1 className="text-2xl sm:text-3xl font-bold text-[#ECEEF3]">{channel.name}</h1>
                                    <p className="text-xs text-[#9AA1B2] flex flex-wrap items-center gap-2">
                                        <span>@{channel.slug}</span>
                                        <span>•</span>
                                        <span><strong className="text-[#A78BFA]">{followersCount.toLocaleString()}</strong> followers</span>
                                        <span>•</span>
                                        <span>Member since : <strong className="text-[#ECEEF3]">{formatMemberSince(channel.created_at)}</strong></span>
                                    </p>
                                </div>
                            </div>

                            {/* Actions: Follow / Edit Channel */}
                            <div className="flex items-center gap-3 z-10 pt-2 md:pt-4">
                                {channel.is_live && (
                                    <Link
                                        href={channel.current_stream?.unique_id ? `/stream/${channel.current_stream.unique_id}` : `/stream/${channel.slug}`}
                                        className="flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-[#DC2626] text-white text-xs font-bold shadow-lg hover:opacity-95 transition"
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
                                                    ? 'bg-[#2A2140] text-[#A78BFA] border border-[#232733] hover:bg-[#232733]'
                                                    : 'bg-gradient-primary text-white hover:opacity-95'
                                            }`}
                                        >
                                            <Heart className={`w-4 h-4 ${isFollowing ? 'fill-[#A78BFA]' : ''}`} />
                                            <span>{isFollowing ? 'Following' : 'Follow'}</span>
                                        </button>
                                        {isFollowing && bellOn !== null && (
                                            <FollowBell channelSlug={channel.slug} enabled={bellOn} onChange={setBellOn} />
                                        )}

                                        {/* Locked Subscribe Button */}
                                        <button
                                            type="button"
                                            onClick={() => setSubscribeModalOpen(true)}
                                            className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-[#12141A] border border-[#232733] text-xs font-bold text-[#9AA1B2] hover:text-[#A78BFA] hover:bg-[#0D0F14] transition shadow-sm group"
                                            title="Subscriptions currently locked"
                                        >
                                            <Lock className="w-3.5 h-3.5 text-[#8A91A3] group-hover:text-[#A78BFA]" />
                                            <span>Subscribe</span>
                                            <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-[#2A2140] text-[#A78BFA] uppercase">Locked</span>
                                        </button>
                                    </>
                                ) : (
                                    <Link
                                        href="/dashboard/settings"
                                        className="flex items-center gap-1.5 px-5 py-2.5 rounded-2xl bg-[#0D0F14] border border-[#232733] text-[#A78BFA] hover:bg-[#2A2140] text-xs font-bold transition shadow-sm"
                                    >
                                        <Settings className="w-4 h-4" />
                                        <span>Edit Channel</span>
                                    </Link>
                                )}
                            </div>
                        </div>

                        {/* Navigation Tabs */}
                        <div className="flex items-center gap-4 pt-4 border-b border-[#232733]">
                            <button
                                onClick={() => setActiveTab('home')}
                                className={`pb-3 text-sm font-bold border-b-2 transition ${
                                    activeTab === 'home'
                                        ? 'border-[#7C3AED] text-[#A78BFA]'
                                        : 'border-transparent text-[#9AA1B2] hover:text-[#ECEEF3]'
                                }`}
                            >
                                Home
                            </button>
                            <button
                                onClick={() => setActiveTab('videos')}
                                className={`pb-3 text-sm font-bold border-b-2 transition ${
                                    activeTab === 'videos'
                                        ? 'border-[#7C3AED] text-[#A78BFA]'
                                        : 'border-transparent text-[#9AA1B2] hover:text-[#ECEEF3]'
                                }`}
                            >
                                Past Broadcasts ({recordings.total})
                            </button>
                            <button
                                onClick={() => setActiveTab('about')}
                                className={`pb-3 text-sm font-bold border-b-2 transition ${
                                    activeTab === 'about'
                                        ? 'border-[#7C3AED] text-[#A78BFA]'
                                        : 'border-transparent text-[#9AA1B2] hover:text-[#ECEEF3]'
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
                                            className="group flex flex-col md:flex-row bg-[#12141A] rounded-2xl border-2 border-[#EF4444]/40 hover:border-[#EF4444] overflow-hidden shadow-sm hover:shadow-lg transition"
                                        >
                                            <div className="relative md:w-[22rem] lg:w-[26rem] shrink-0 aspect-video bg-black overflow-hidden">
                                                <img
                                                    src={liveStream.thumbnail_url || 'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=800&auto=format&fit=crop&q=80'}
                                                    alt={liveStream.title}
                                                    className="w-full h-full object-cover transition"
                                                />
                                                <div className="absolute top-3 left-3 flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#DC2626] text-white text-[11px] font-black uppercase">
                                                    <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                                                    LIVE
                                                </div>
                                                <div className="absolute bottom-3 left-3 flex items-center gap-1 px-2 py-0.5 rounded bg-black/70 text-white text-[11px] font-bold">
                                                    <Eye className="w-3 h-3" />
                                                    {(liveStream.current_viewers ?? 0).toLocaleString()} watching
                                                </div>
                                            </div>
                                            <div className="flex-1 min-w-0 p-5 md:p-6 flex flex-col justify-center gap-2">
                                                <span className="text-[11px] font-bold uppercase tracking-wider text-[#F87171]">
                                                    {channel.name} is live now
                                                </span>
                                                <h3 className="font-bold text-lg md:text-xl text-[#ECEEF3] group-hover:text-[#A78BFA] transition line-clamp-2">
                                                    {liveStream.title}
                                                </h3>
                                                {liveStream.description?.trim() && (
                                                    <p className="text-sm text-[#9AA1B2] line-clamp-3">{liveStream.description}</p>
                                                )}
                                                {liveStream.category && (
                                                    <span className="self-start px-2.5 py-1 rounded-full bg-[#2A2140] text-[#A78BFA] text-[11px] font-bold">
                                                        {liveStream.category.name}
                                                    </span>
                                                )}
                                                <span className="mt-2 self-start inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#7C3AED] group-hover:bg-[#6D28D9] text-white text-sm font-bold shadow-md transition">
                                                    <Play className="w-4 h-4 fill-white" />
                                                    Watch Live
                                                </span>
                                            </div>
                                        </Link>
                                    )}

                                    {/* Upcoming Scheduled Streams (YouTube-style premiere waiting rooms) */}
                                    {upcomingStreams.length > 0 && (
                                        <div className="bg-[#12141A] rounded-2xl border border-[#232733] p-6 shadow-sm space-y-4">
                                            <div className="flex items-center gap-2.5 pb-3 border-b border-[#1C1F28]">
                                                <div className="p-2 rounded-xl bg-[#2A2140] text-[#A78BFA]">
                                                    <Clock className="w-5 h-5" />
                                                </div>
                                                <div>
                                                    <h3 className="font-bold text-base text-[#ECEEF3]">Upcoming Live Streams</h3>
                                                    <p className="text-xs text-[#9AA1B2]">Premieres scheduled by {channel.name} with pre-stream community chat.</p>
                                                </div>
                                            </div>

                                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                                {upcomingStreams.map((s) => (
                                                    <Link
                                                        key={s.id}
                                                        href={`/stream/${s.unique_id}`}
                                                        className="group flex flex-col bg-[#0D0F14] border border-[#232733] rounded-2xl overflow-hidden hover:border-[#7C3AED] hover:shadow-lg transition"
                                                    >
                                                        <div className="relative aspect-video bg-black overflow-hidden">
                                                            <img
                                                                src={s.thumbnail_url || 'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=800&auto=format&fit=crop&q=80'}
                                                                alt={s.title}
                                                                className="w-full h-full object-cover transition"
                                                            />
                                                            <div className="absolute top-2 left-2 px-2 py-0.5 rounded bg-[#7C3AED] text-white text-[10px] font-black uppercase">
                                                                PREMIERE
                                                            </div>
                                                        </div>
                                                        <div className="p-3.5 space-y-1">
                                                            <h4 className="font-bold text-xs text-[#ECEEF3] group-hover:text-[#A78BFA] transition truncate">
                                                                {s.title}
                                                            </h4>
                                                            <p className="text-[11px] text-[#9AA1B2] line-clamp-2">
                                                                {s.description?.trim() || 'No description provided.'}
                                                            </p>
                                                            <p className="text-[11px] text-[#A78BFA] font-semibold">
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
                                        <div className="md:col-span-2 bg-[#12141A] rounded-2xl border border-[#232733] p-6 shadow-sm space-y-3">
                                            <h3 className="font-bold text-lg text-[#ECEEF3]">About {channel.name}</h3>

                                            <div className="space-y-1">
                                                <h4 className="text-xs font-bold uppercase tracking-wider text-[#A78BFA]">Bio</h4>
                                                <p className="text-sm text-[#9AA1B2] leading-relaxed whitespace-pre-line">
                                                    {bio || 'This streamer has not added a bio yet.'}
                                                </p>
                                            </div>

                                            {showChannelDescription && (
                                                <div className="space-y-1">
                                                    <h4 className="text-xs font-bold uppercase tracking-wider text-[#A78BFA]">Channel description</h4>
                                                    <p className="text-sm text-[#9AA1B2] leading-relaxed whitespace-pre-line">{channelDescription}</p>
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
                                                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0D0F14] border border-[#232733] text-xs font-semibold text-[#A78BFA] hover:bg-[#2A2140] transition"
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
                                                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0D0F14] border border-[#232733] text-xs font-semibold text-[#A78BFA] hover:bg-[#2A2140] transition"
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
                                                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0D0F14] border border-[#232733] text-xs font-semibold text-[#A78BFA] hover:bg-[#2A2140] transition"
                                                        >
                                                            <Video className="w-3.5 h-3.5" />
                                                            YouTube
                                                        </a>
                                                    )}
                                                </div>
                                            )}
                                        </div>

                                        {/* Stream Schedule Card */}
                                        <div className="bg-[#12141A] rounded-2xl border border-[#232733] p-6 shadow-sm space-y-3">
                                            <div className="flex items-center justify-between border-b border-[#1C1F28] pb-2">
                                                <div className="flex items-center gap-2 text-[#A78BFA]">
                                                    <Calendar className="w-5 h-5" />
                                                    <h3 className="font-bold text-base text-[#ECEEF3]">Weekly Schedule</h3>
                                                </div>
                                            </div>

                                            {channel.schedules && channel.schedules.length > 0 ? (
                                                <ul className="space-y-2 text-xs text-[#9AA1B2]">
                                                    {channel.schedules.map((slot) => (
                                                        <li key={slot.id} className="flex flex-col py-1.5 border-b border-[#1C1F28] last:border-0">
                                                            <div className="flex items-center justify-between font-bold text-[#ECEEF3]">
                                                                <span>{dayName(slot.day_of_week)}</span>
                                                                <span className="text-[#A78BFA] font-mono text-[11px]">
                                                                    {formatScheduleTime(slot.start_time)}
                                                                    {slot.end_time ? ` - ${formatScheduleTime(slot.end_time)}` : ''}
                                                                </span>
                                                            </div>
                                                            <div className="flex items-center justify-between text-[11px] text-[#9AA1B2] mt-0.5">
                                                                <span className="line-clamp-1">{slot.title || 'Live Stream'}</span>
                                                                {slot.category && (
                                                                    <span className="text-[#C084FC] font-semibold">{slot.category.name}</span>
                                                                )}
                                                            </div>
                                                        </li>
                                                    ))}
                                                </ul>
                                            ) : (
                                                <div className="text-center py-4 text-xs text-[#8A91A3] space-y-1">
                                                    <Clock className="w-6 h-6 text-[#C084FC] mx-auto opacity-70 mb-1" />
                                                    <p className="font-semibold text-[#9AA1B2]">No schedule published yet</p>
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
                                            <h3 className="font-bold text-lg text-[#ECEEF3]">Recent Past Broadcasts (VOD)</h3>
                                            <button
                                                onClick={() => setActiveTab('videos')}
                                                className="text-xs font-bold text-[#A78BFA] hover:underline"
                                            >
                                                View all videos
                                            </button>
                                        </div>

                                        {recordings.data.length === 0 ? (
                                            <div className="bg-[#12141A] rounded-2xl border border-[#232733] p-8 text-center text-[#8A91A3]">
                                                <Film className="w-8 h-8 text-[#C084FC] mx-auto mb-2" />
                                                <p className="text-sm font-bold text-[#ECEEF3]">No past broadcasts recorded yet</p>
                                                <p className="text-xs">Past broadcasts will appear here automatically when the streamer finishes streaming.</p>
                                            </div>
                                        ) : (
                                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                                                {recordings.data.map((vod) => (
                                                    <Link
                                                        key={vod.id}
                                                        href={`/videos/${vod.unique_id || vod.id}`}
                                                        className="group bg-[#12141A] rounded-2xl border border-[#232733] overflow-hidden purple-shadow hover:shadow-xl transition"
                                                    >
                                                        <div className="relative aspect-video bg-black overflow-hidden">
                                                            <img
                                                                src={vod.thumbnail_url || 'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=800&auto=format&fit=crop&q=80'}
                                                                alt={vod.title}
                                                                className="w-full h-full object-cover transition"
                                                            />
                                                            <div className="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-black/80 text-white text-xs font-semibold">
                                                                {Math.floor(vod.duration_seconds / 60)} mins
                                                            </div>
                                                            <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 bg-black/30 transition">
                                                                <Play className="w-10 h-10 fill-white text-white drop-shadow-md" />
                                                            </div>
                                                        </div>
                                                        <div className="p-4 space-y-1">
                                                            <h4 className="font-bold text-sm text-[#ECEEF3] group-hover:text-[#A78BFA] transition line-clamp-1">
                                                                {vod.title}
                                                            </h4>
                                                            <p className="text-xs text-[#9AA1B2] line-clamp-2">
                                                                {vod.description?.trim() || 'No description provided.'}
                                                            </p>
                                                            <p className="text-xs text-[#9AA1B2]">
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
                                    <h3 className="font-bold text-xl text-[#ECEEF3]">All Past Broadcasts (VOD)</h3>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                                        {recordings.data.map((vod) => (
                                            <Link
                                                key={vod.id}
                                                href={`/videos/${vod.unique_id || vod.id}`}
                                                className="group bg-[#12141A] rounded-2xl border border-[#232733] overflow-hidden purple-shadow hover:shadow-xl transition"
                                            >
                                                <div className="relative aspect-video bg-black overflow-hidden">
                                                    <img
                                                        src={vod.thumbnail_url || 'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=800&auto=format&fit=crop&q=80'}
                                                        alt={vod.title}
                                                        className="w-full h-full object-cover transition"
                                                    />
                                                    <div className="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-black/80 text-white text-xs font-semibold">
                                                        {Math.floor(vod.duration_seconds / 60)} mins
                                                    </div>
                                                </div>
                                                <div className="p-4 space-y-1">
                                                    <h4 className="font-bold text-sm text-[#ECEEF3] group-hover:text-[#A78BFA] transition line-clamp-1">
                                                        {vod.title}
                                                    </h4>
                                                    <p className="text-xs text-[#9AA1B2] line-clamp-2">
                                                        {vod.description?.trim() || 'No description provided.'}
                                                    </p>
                                                    <p className="text-xs text-[#9AA1B2]">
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
                                    <div className="bg-[#12141A] rounded-2xl border border-[#232733] p-8 max-w-3xl space-y-4">
                                        <h2 className="text-2xl font-bold text-[#ECEEF3]">About {channel.name}</h2>

                                        <div className="space-y-1">
                                            <h3 className="text-xs font-bold uppercase tracking-wider text-[#A78BFA]">Bio</h3>
                                            <p className="text-sm text-[#9AA1B2] leading-relaxed whitespace-pre-line">
                                                {bio || 'This streamer has not added a bio yet.'}
                                            </p>
                                        </div>

                                        {showChannelDescription && (
                                            <div className="space-y-1">
                                                <h3 className="text-xs font-bold uppercase tracking-wider text-[#A78BFA]">Channel description</h3>
                                                <p className="text-sm text-[#9AA1B2] leading-relaxed whitespace-pre-line">{channelDescription}</p>
                                            </div>
                                        )}

                                        <div className="pt-4 border-t border-[#1C1F28] text-xs text-[#9AA1B2] space-y-2">
                                            <p><span className="font-bold text-[#ECEEF3]">Channel:</span> @{channel.slug}</p>
                                            <p><span className="font-bold text-[#ECEEF3]">Total Followers:</span> {followersCount.toLocaleString()}</p>
                                            <p><span className="font-bold text-[#ECEEF3]">Member since:</span> {formatMemberSince(channel.created_at)}</p>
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
                            <div className="bg-[#12141A] rounded-2xl border border-[#232733] p-6 max-w-md w-full shadow-2xl space-y-4 animate-in zoom-in-95">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-2.5">
                                        <div className="p-2.5 rounded-2xl bg-[#2A2140] text-[#A78BFA]">
                                            <Lock className="w-5 h-5" />
                                        </div>
                                        <div>
                                            <h3 className="font-bold text-base text-[#ECEEF3]">Channel Subscriptions Locked</h3>
                                            <p className="text-[11px] text-[#9AA1B2]">Creator Partner Program Feature</p>
                                        </div>
                                    </div>
                                    <button
                                        onClick={() => setSubscribeModalOpen(false)}
                                        className="p-1 rounded-xl hover:bg-[#0D0F14] text-[#9AA1B2]"
                                    >
                                        <X className="w-4 h-4" />
                                    </button>
                                </div>

                                <div className="p-4 rounded-2xl bg-[#0D0F14] border border-[#232733] text-xs text-[#9AA1B2] space-y-2">
                                    <p>
                                        Subscriptions for <strong className="text-[#ECEEF3]">@{channel.slug}</strong> are currently locked while the StreamVerse Creator Partner & Monetization system is finalized.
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
