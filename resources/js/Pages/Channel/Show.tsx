import React, { useState } from 'react';
import { Head, Link, usePage } from '@inertiajs/react';
import { PageProps, Channel, Recording, Stream } from '@/types';
import Navbar from '@/Components/Navbar';
import Footer from '@/Components/Footer';
import FlashMessage from '@/Components/FlashMessage';
import FollowBell from '@/Components/FollowBell';
import VodCard, { formatDuration } from '@/Components/VodCard';
import { formatCount } from '@/Components/CategoryCard';
import { Lock, X, Settings, Share2, Check, Globe, MessageCircle, Video } from 'lucide-react';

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

type Tab = 'home' | 'videos' | 'about';

const TINTS = ['#3B2F6B', '#1F3B4D', '#4A2E22', '#23402E', '#3F2438', '#1F2E4D'];
const CARD = 'rounded-[14px] border border-[#232733] bg-[#12141A]';
const VOD_GRID = 'grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-5';
const BTN_SECONDARY =
    'h-10 px-3.5 rounded-[10px] border border-[#2A2F3C] bg-[#12141A] hover:bg-[#181B23] text-[#ECEEF3] hover:text-[#ECEEF3] text-sm font-semibold flex items-center gap-2 transition';

function SectionHeader({ title, count, action }: { title: string; count?: number; action?: React.ReactNode }) {
    return (
        <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-lg font-bold tracking-[-0.01em] text-[#ECEEF3]">
                {title}
                {count !== undefined && <span className="ml-2 text-sm font-semibold text-[#8A91A3]">{count}</span>}
            </h2>
            {action}
        </div>
    );
}

function EmptyCard({ title, text }: { title: string; text: string }) {
    return (
        <div className={`${CARD} px-6 py-10 text-center`}>
            <p className="text-sm font-semibold text-[#ECEEF3]">{title}</p>
            <p className="text-[13px] text-[#8A91A3] mt-1">{text}</p>
        </div>
    );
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
    const [activeTab, setActiveTab] = useState<Tab>('home');
    const [subscribeModalOpen, setSubscribeModalOpen] = useState(false);
    const [copied, setCopied] = useState(false);

    const isOwner = Boolean(
        auth?.user && (
            String(auth.user.id) === String(channel.user_id) ||
            ((auth.user as any).channel && String((auth.user as any).channel.id) === String(channel.id))
        )
    );

    const createdAt: string | undefined = (channel as any).created_at;
    const memberSince = (() => {
        if (!createdAt) return '';
        const d = new Date(createdAt);
        return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
    })();

    const bio = channel.user?.bio?.trim() || '';
    // The channel description is often a copy of the bio: only show it separately when it differs.
    const channelDescription = channel.description?.trim() || '';
    const showChannelDescription = channelDescription !== '' && channelDescription !== bio;

    const liveHref = liveStream?.unique_id
        ? `/stream/${liveStream.unique_id}`
        : channel.current_stream?.unique_id
            ? `/stream/${channel.current_stream.unique_id}`
            : `/stream/${channel.slug}`;

    const tint = TINTS[(channel.name?.charCodeAt(0) ?? 0) % TINTS.length];

    const formatStreamLength = (start?: string | null, end?: string | null) => {
        if (!start || !end) return '';
        const seconds = Math.max(0, Math.floor((new Date(end).getTime() - new Date(start).getTime()) / 1000));
        return formatDuration(seconds);
    };

    const formatScheduleTime = (timeStr?: string) => {
        if (!timeStr) return '';
        const parts = timeStr.split(':');
        const hour = parseInt(parts[0], 10);
        const minute = parts[1] || '00';
        const ampm = hour >= 12 ? 'PM' : 'AM';
        return `${hour % 12 || 12}:${minute} ${ampm}`;
    };

    const dayName = (day: string | number) => {
        if (typeof day === 'string') return day.charAt(0).toUpperCase() + day.slice(1);
        return ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][day] || 'Day';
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

    const handleShare = async () => {
        try {
            await navigator.clipboard.writeText(window.location.href);
            setCopied(true);
            setTimeout(() => setCopied(false), 1800);
        } catch {
            // clipboard unavailable
        }
    };

    const socialLinks = [
        channel.social_links?.twitter && { href: channel.social_links.twitter, label: 'Twitter / X', Icon: Globe },
        channel.social_links?.discord && { href: channel.social_links.discord, label: 'Discord', Icon: MessageCircle },
        channel.social_links?.youtube && { href: channel.social_links.youtube, label: 'YouTube', Icon: Video },
    ].filter(Boolean) as { href: string; label: string; Icon: typeof Globe }[];

    /* ---------- Sections ---------- */

    const vodGrid = (items: Recording[]) =>
        items.length === 0 ? (
            <EmptyCard title="No past broadcasts yet" text="Recordings appear here automatically after a stream ends." />
        ) : (
            <div className={VOD_GRID}>
                {items.map((vod) => (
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
        );

    const pastStreamsSection = (
        <section className="space-y-4">
            <SectionHeader title="Past streams" count={pastStreams.length || undefined} />
            {pastStreams.length === 0 ? (
                <EmptyCard title="No unrecorded streams" text="Finished live streams without a replay are listed here." />
            ) : (
                <div className={VOD_GRID}>
                    {pastStreams.map((s) => (
                        <VodCard
                            key={s.id}
                            href={`/stream/${s.unique_id}`}
                            title={s.title}
                            thumbnail={s.thumbnail_url}
                            badge="Not recorded"
                            duration={formatStreamLength(s.started_at, s.ended_at) || undefined}
                            meta={s.ended_at ? new Date(s.ended_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : undefined}
                            category={s.category?.name}
                        />
                    ))}
                </div>
            )}
        </section>
    );

    const aboutCard = (
        <section className={`${CARD} p-5 space-y-4`}>
            <h2 className="text-[15px] font-bold text-[#ECEEF3]">About {channel.name}</h2>
            <p className="text-sm leading-relaxed text-[#9AA1B2] whitespace-pre-line">{bio || 'This streamer has not added a bio yet.'}</p>
            {showChannelDescription && (
                <p className="text-sm leading-relaxed text-[#9AA1B2] whitespace-pre-line">{channelDescription}</p>
            )}
            <dl className="grid grid-cols-2 gap-3 pt-4 border-t border-[#1C1F28]">
                <div>
                    <dt className="text-xs text-[#8A91A3]">Followers</dt>
                    <dd className="text-[15px] font-bold text-[#ECEEF3] tabular-nums">{followersCount.toLocaleString()}</dd>
                </div>
                <div>
                    <dt className="text-xs text-[#8A91A3]">Videos</dt>
                    <dd className="text-[15px] font-bold text-[#ECEEF3] tabular-nums">{recordings.total.toLocaleString()}</dd>
                </div>
            </dl>
            {socialLinks.length > 0 && (
                <div className="flex flex-wrap gap-2">
                    {socialLinks.map(({ href, label, Icon }) => (
                        <a
                            key={label}
                            href={href}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="h-8 px-3 rounded-full bg-[#1C2029] hover:bg-[#262A36] text-[#C9CDD8] hover:text-[#ECEEF3] text-xs font-semibold flex items-center gap-1.5 transition"
                        >
                            <Icon className="w-3.5 h-3.5" />
                            {label}
                        </a>
                    ))}
                </div>
            )}
        </section>
    );

    const scheduleCard = (
        <section className={`${CARD} p-5 space-y-3`}>
            <h2 className="text-[15px] font-bold text-[#ECEEF3]">Schedule</h2>
            {channel.schedules && channel.schedules.length > 0 ? (
                <ul className="divide-y divide-[#1C1F28]">
                    {channel.schedules.map((slot) => (
                        <li key={slot.id} className="py-2.5 first:pt-0 last:pb-0">
                            <div className="flex items-center justify-between gap-3 text-sm">
                                <span className="font-semibold text-[#ECEEF3]">{dayName(slot.day_of_week)}</span>
                                <span className="text-[13px] text-[#C4B5FD] tabular-nums">
                                    {formatScheduleTime(slot.start_time)}
                                    {slot.end_time ? ` – ${formatScheduleTime(slot.end_time)}` : ''}
                                </span>
                            </div>
                            <div className="flex items-center justify-between gap-3 text-[13px] text-[#8A91A3] mt-0.5">
                                <span className="truncate">{slot.title || 'Live stream'}</span>
                                {slot.category && <span className="shrink-0">{slot.category.name}</span>}
                            </div>
                        </li>
                    ))}
                </ul>
            ) : (
                <p className="text-[13px] text-[#8A91A3]">No schedule published yet. Follow to get notified when {channel.name} goes live.</p>
            )}
        </section>
    );

    const liveCard = liveStream && (
        <section className={`flex flex-wrap ${CARD} hover:border-[#353B4A] overflow-hidden transition-colors`}>
            <Link href={liveHref} className="flex-[3_1_420px] relative aspect-video bg-[#1A1430] block">
                {liveStream.thumbnail_url ? (
                    <img src={liveStream.thumbnail_url} alt="" className="absolute inset-0 w-full h-full object-cover" />
                ) : (
                    <svg className="absolute inset-0 w-full h-full" viewBox="0 0 160 90" preserveAspectRatio="none" aria-hidden="true">
                        <path d="M0 70 L40 52 L70 60 L110 30 L160 44 L160 90 L0 90Z" fill="#241B44" />
                        <path d="M0 80 L50 66 L90 74 L130 54 L160 62 L160 90 L0 90Z" fill="#2E2357" />
                    </svg>
                )}
                <span className="absolute top-3.5 left-3.5 bg-[#DC2626] text-white text-[11px] font-extrabold tracking-[0.06em] px-2 py-1 rounded-md">LIVE</span>
                <span className="absolute bottom-3.5 left-3.5 bg-[rgba(10,11,15,0.8)] text-[#ECEEF3] text-xs font-semibold px-2 py-1 rounded-md">
                    {formatCount(liveStream.current_viewers ?? 0)} watching
                </span>
            </Link>
            <div className="flex-[2_1_280px] p-6 flex flex-col gap-3 min-w-0">
                <span className="text-xs font-bold text-[#F87171] tracking-[0.06em] uppercase">Live now</span>
                <h2 className="text-[22px] leading-[1.25] font-extrabold tracking-[-0.02em] text-[#ECEEF3] line-clamp-3">{liveStream.title}</h2>
                {liveStream.description?.trim() && <p className="text-sm text-[#9AA1B2] line-clamp-3">{liveStream.description}</p>}
                {liveStream.category && (
                    <span className="self-start text-xs font-semibold text-[#C9CDD8] bg-[#1C2029] rounded-full px-2.5 py-1">{liveStream.category.name}</span>
                )}
                <Link
                    href={liveHref}
                    className="mt-auto self-start h-11 px-[22px] rounded-[10px] bg-[#7C3AED] hover:bg-[#6D28D9] text-white hover:text-white font-bold flex items-center gap-2 transition"
                >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="#fff" aria-hidden="true"><path d="M7 4v16l13-8z" /></svg>
                    Watch now
                </Link>
            </div>
        </section>
    );

    const upcomingSection = upcomingStreams.length > 0 && (
        <section className="space-y-4">
            <SectionHeader title="Coming up" count={upcomingStreams.length} />
            <div className={VOD_GRID}>
                {upcomingStreams.map((s) => (
                    <VodCard
                        key={s.id}
                        href={`/stream/${s.unique_id}`}
                        title={s.title}
                        thumbnail={s.thumbnail_url}
                        badge="Premiere"
                        badgeTone="accent"
                        meta={
                            s.scheduled_for
                                ? new Date(s.scheduled_for).toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
                                : 'Scheduled soon'
                        }
                        category={s.category?.name}
                    />
                ))}
            </div>
        </section>
    );

    const tabs: { key: Tab; label: string; count?: number }[] = [
        { key: 'home', label: 'Home' },
        { key: 'videos', label: 'Videos', count: recordings.total },
        { key: 'about', label: 'About' },
    ];

    return (
        <div className="min-h-screen bg-[#0A0B0F] text-[#ECEEF3] flex flex-col font-sans">
            <Head title={`${channel.name}'s Channel`} />
            <Navbar />
            <FlashMessage />

            <main className="flex-1 w-full max-w-[1224px] mx-auto px-4 sm:px-8 pt-6 pb-12">
                {/* Banner */}
                <div className="relative h-[150px] sm:h-[200px] rounded-[14px] overflow-hidden border border-[#1C1F28] bg-[#1A1430]">
                    {channel.banner_url ? (
                        <img src={channel.banner_url} alt="" className="absolute inset-0 w-full h-full object-cover" />
                    ) : (
                        <svg className="absolute inset-0 w-full h-full" viewBox="0 0 400 100" preserveAspectRatio="none" aria-hidden="true">
                            <path d="M0 70 L80 48 L150 62 L230 30 L310 52 L400 34 L400 100 L0 100Z" fill="#241B44" />
                            <path d="M0 84 L100 68 L190 80 L270 58 L340 70 L400 60 L400 100 L0 100Z" fill="#2E2357" />
                        </svg>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0A0B0F]/70 via-transparent to-transparent" />
                </div>

                {/* Channel header */}
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 px-1 sm:px-5">
                    <div className="flex items-end gap-4 sm:gap-5 min-w-0">
                        <div
                            className={`relative shrink-0 -mt-10 sm:-mt-12 rounded-full ${
                                channel.is_live ? 'shadow-[0_0_0_3px_#0A0B0F,0_0_0_6px_#DC2626]' : 'shadow-[0_0_0_4px_#0A0B0F]'
                            }`}
                        >
                            {channel.avatar_url ? (
                                <img src={channel.avatar_url} alt="" className="w-20 h-20 sm:w-24 sm:h-24 rounded-full object-cover bg-[#12141A]" />
                            ) : (
                                <span
                                    className="w-20 h-20 sm:w-24 sm:h-24 rounded-full flex items-center justify-center text-3xl font-extrabold text-white"
                                    style={{ background: tint }}
                                >
                                    {channel.name?.charAt(0).toUpperCase()}
                                </span>
                            )}
                            {channel.is_live && (
                                <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 bg-[#DC2626] text-white text-[10px] font-extrabold tracking-[0.06em] px-1.5 py-0.5 rounded-md">
                                    LIVE
                                </span>
                            )}
                        </div>
                        <div className="min-w-0 pb-1">
                            <h1 className="text-[26px] font-extrabold tracking-[-0.02em] text-[#ECEEF3] truncate">{channel.name}</h1>
                            <p className="text-[13px] text-[#9AA1B2] flex flex-wrap items-center gap-x-2">
                                <span>@{channel.slug}</span>
                                <span className="text-[#4A5063]">·</span>
                                <span>
                                    <strong className="font-semibold text-[#ECEEF3]">{followersCount.toLocaleString()}</strong> followers
                                </span>
                                {memberSince && (
                                    <>
                                        <span className="text-[#4A5063]">·</span>
                                        <span>Joined {memberSince}</span>
                                    </>
                                )}
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pb-1">
                        {channel.is_live && (
                            <Link
                                href={liveHref}
                                className="h-10 px-4 rounded-[10px] bg-[#DC2626] hover:bg-[#B91C1C] text-white hover:text-white text-sm font-bold flex items-center gap-2 transition"
                            >
                                <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
                                Watch live
                            </Link>
                        )}
                        {!isOwner ? (
                            <>
                                <button
                                    type="button"
                                    onClick={handleToggleFollow}
                                    aria-pressed={isFollowing}
                                    className={`h-10 px-4 rounded-[10px] text-sm font-bold flex items-center gap-2 transition ${
                                        isFollowing
                                            ? 'border border-[#7C3AED]/60 bg-[#2A2140] text-[#C4B5FD] hover:bg-[#33284D]'
                                            : 'bg-[#7C3AED] hover:bg-[#6D28D9] text-white'
                                    }`}
                                >
                                    <svg width="15" height="15" viewBox="0 0 24 24" fill={isFollowing ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" aria-hidden="true">
                                        <path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7Z" />
                                    </svg>
                                    {isFollowing ? 'Following' : 'Follow'}
                                </button>
                                {isFollowing && bellOn !== null && (
                                    <FollowBell channelSlug={channel.slug} enabled={bellOn} onChange={setBellOn} />
                                )}
                                <button type="button" onClick={() => setSubscribeModalOpen(true)} className={BTN_SECONDARY} title="Subscriptions are currently locked">
                                    <Lock className="w-3.5 h-3.5 text-[#8A91A3]" />
                                    Subscribe
                                </button>
                            </>
                        ) : (
                            <Link href="/dashboard/settings" className={BTN_SECONDARY}>
                                <Settings className="w-4 h-4 text-[#9AA1B2]" />
                                Edit channel
                            </Link>
                        )}
                        <button type="button" onClick={handleShare} className={`${BTN_SECONDARY} !px-0 w-10 justify-center`} title={copied ? 'Link copied' : 'Copy channel link'} aria-label="Copy channel link">
                            {copied ? <Check className="w-4 h-4 text-[#34D399]" /> : <Share2 className="w-4 h-4 text-[#9AA1B2]" />}
                        </button>
                    </div>
                </div>

                {/* Tabs */}
                <nav className="mt-6 flex items-center gap-6 border-b border-[#1C1F28]" role="tablist">
                    {tabs.map((t) => (
                        <button
                            key={t.key}
                            type="button"
                            role="tab"
                            aria-selected={activeTab === t.key}
                            onClick={() => setActiveTab(t.key)}
                            className={`-mb-px pb-3 text-sm font-semibold border-b-2 transition-colors ${
                                activeTab === t.key ? 'border-[#7C3AED] text-[#ECEEF3]' : 'border-transparent text-[#8A91A3] hover:text-[#ECEEF3]'
                            }`}
                        >
                            {t.label}
                            {t.count !== undefined && <span className="ml-1.5 text-[#8A91A3] font-medium">{t.count}</span>}
                        </button>
                    ))}
                </nav>

                <div className="pt-7">
                    {activeTab === 'home' && (
                        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px] gap-7">
                            <div className="space-y-9 min-w-0">
                                {liveCard}
                                {upcomingSection}
                                <section className="space-y-4">
                                    <SectionHeader
                                        title="Recent broadcasts"
                                        action={
                                            recordings.total > 6 && (
                                                <button type="button" onClick={() => setActiveTab('videos')} className="text-[13px] font-semibold text-[#C4B5FD] hover:text-[#DDD6FE]">
                                                    View all
                                                </button>
                                            )
                                        }
                                    />
                                    {vodGrid(recordings.data.slice(0, 6))}
                                </section>
                                {pastStreams.length > 0 && pastStreamsSection}
                            </div>
                            <aside className="space-y-5">
                                {aboutCard}
                                {scheduleCard}
                            </aside>
                        </div>
                    )}

                    {activeTab === 'videos' && (
                        <section className="space-y-4">
                            <SectionHeader title="Past broadcasts" count={recordings.total} />
                            {vodGrid(recordings.data)}
                            {recordings.total > recordings.data.length && (
                                <div className="flex justify-center pt-2">
                                    <Link href={`/channel/${channel.slug}/videos`} className={BTN_SECONDARY}>
                                        See all {recordings.total} videos
                                    </Link>
                                </div>
                            )}
                        </section>
                    )}

                    {activeTab === 'about' && (
                        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px] gap-7">
                            <div className="space-y-9 min-w-0">
                                {aboutCard}
                                {pastStreams.length > 0 && pastStreamsSection}
                            </div>
                            <aside>{scheduleCard}</aside>
                        </div>
                    )}
                </div>
            </main>

            {/* Locked subscribe modal */}
            {subscribeModalOpen && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={() => setSubscribeModalOpen(false)}>
                    <div className={`${CARD} p-6 max-w-md w-full space-y-4`} onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
                        <div className="flex items-start justify-between gap-3">
                            <div>
                                <h2 className="text-[15px] font-bold text-[#ECEEF3]">Subscriptions are locked</h2>
                                <p className="text-[13px] text-[#8A91A3]">Creator Partner Program feature</p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setSubscribeModalOpen(false)}
                                className="w-8 h-8 rounded-lg flex items-center justify-center text-[#9AA1B2] hover:bg-[#181B23] hover:text-[#ECEEF3]"
                                aria-label="Close"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                        <div className="text-sm text-[#9AA1B2] space-y-2 leading-relaxed">
                            <p>
                                Subscriptions for <strong className="text-[#ECEEF3]">@{channel.slug}</strong> are locked while the StreamVerse Creator Partner & Monetization system is finalized.
                            </p>
                            <p>When unlocked, subscribing will grant subscriber badges, exclusive channel emotes, and ad-free live playback.</p>
                        </div>
                        <div className="flex justify-end">
                            <button
                                type="button"
                                onClick={() => setSubscribeModalOpen(false)}
                                className="h-10 px-4 rounded-[10px] bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-sm font-bold transition"
                            >
                                Got it
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <Footer />
        </div>
    );
}
