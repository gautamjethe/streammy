import React, { useEffect, useRef, useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import { PageProps, Channel, Stream, ChatMessage, Emote } from '@/types';
import Navbar from '@/Components/Navbar';
import Footer from '@/Components/Footer';
import VideoPlayer from '@/Components/VideoPlayer';
import { AdConfig } from '@/lib/ads';
import { confirmDialog } from '@/Components/ConfirmModal';
import LiveChat from '@/Components/LiveChat';
import { getEcho, joinChannel, leaveChannel } from '@/echo';
import StreamCard from '@/Components/StreamCard';
import FlashMessage from '@/Components/FlashMessage';
import StreamInteractionPanel from '@/Components/StreamInteractionPanel';
import FollowBell from '@/Components/FollowBell';
import CommunityLeaderboards from '@/Components/CommunityLeaderboards';
import EmbedCodeButton from '@/Components/EmbedCodeButton';
import { currentTrafficSource } from '@/lib/trafficSource';
import {
    Heart,
    Share2,
    Check,
    Eye,
    Clock,
    Users,
    Square,
    Settings,
    Play,
    BadgeCheck,
} from 'lucide-react';

// Live uptime (h:mm:ss), ticking every second
function Uptime({ since }: { since: string }) {
    const [now, setNow] = useState(() => Date.now());
    useEffect(() => {
        const t = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(t);
    }, []);
    const secs = Math.max(0, Math.floor((now - new Date(since).getTime()) / 1000));
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const sec = secs % 60;
    const pad = (n: number) => String(n).padStart(2, '0');
    return <span className="tabular-nums">{h}:{pad(m)}:{pad(sec)}</span>;
}

interface WatchProps {
    channel: Channel;
    stream: Stream | null;
    qualities: {
        '1080p': string;
        '720p': string;
        '480p': string;
        '360p': string;
    };
    demoStreamUrl?: string;
    isFollowing: boolean;
    isModerator: boolean;
    initialMessages: ChatMessage[];
    relatedStreams: Stream[];
    // Video ad rules from the admin panel (null = no ads for this viewer/stream)
    ads?: AdConfig | null;
    /** Go-live bell for this channel: true/false while following, null when not following */
    alertsEnabled?: boolean | null;
    /** The channel's custom chat emotes */
    emotes?: Emote[];
}

export default function Watch({
    channel,
    stream,
    qualities,
    isFollowing: initialFollowing,
    isModerator,
    initialMessages,
    relatedStreams,
    ads = null,
    alertsEnabled = null,
    emotes = [],
}: WatchProps) {
    const { auth, reverb } = usePage<PageProps>().props;
    const [isFollowing, setIsFollowing] = useState(initialFollowing);
    const [followersCount, setFollowersCount] = useState(channel.followers_count);
    const [copied, setCopied] = useState(false);
    const [currentViewers, setCurrentViewers] = useState(stream?.current_viewers ?? 0);
    const [bellOn, setBellOn] = useState<boolean | null>(alertsEnabled);
    // Bumped when the heartbeat earned channel points, so the points balance reloads
    const [pointsVersion, setPointsVersion] = useState(0);
    // Points balance reported by the polls/rewards panel, shown in the chat footer
    const [pointsInfo, setPointsInfo] = useState<{ balance: number; name: string; visible: boolean; hasRewards: boolean } | null>(null);
    const [rewardsToggle, setRewardsToggle] = useState(0);

    const isOwner = Boolean(
        auth?.user && (
            String(auth.user.id) === String(channel.user_id) ||
            ((auth.user as any).channel && String((auth.user as any).channel.id) === String(channel.id))
        )
    );

    // "Live" must describe THIS stream: the channel can be live with a different stream
    // while this page is an ended or upcoming one.
    const isStreamLive = stream ? Boolean(stream.is_live) : Boolean(channel.is_live);

    // Stream was created from the dashboard but OBS has not started broadcasting yet
    const isPending = Boolean(
        stream && !stream.is_live && !stream.is_scheduled && !stream.started_at && !stream.ended_at && !channel.is_live,
    );

    // Finished broadcast: show how many people watched in total instead of a live viewer count of 0
    const hasEnded = Boolean(stream && stream.ended_at && !stream.is_live);
    // Scheduled, or created but OBS hasn't started yet: viewers are "waiting", not watching
    const isWaiting = isPending || Boolean(stream?.is_scheduled && !isStreamLive);
    // Older streams may not have tracked total views; peak concurrent viewers is a safe lower bound
    const totalViews = Math.max(stream?.total_views ?? 0, stream?.peak_viewers ?? 0);
    const formatCount = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1)}K` : String(n));

    const goLiveInFlight = useRef(false);
    const goLiveNow = () => {
        if (!stream || goLiveInFlight.current) return;
        goLiveInFlight.current = true;
        router.post(`/dashboard/streams/${stream.id}/start`, {}, {
            onFinish: () => {
                goLiveInFlight.current = false;
            },
        });
    };

    const formatDuration = (seconds?: number) => {
        if (!seconds) return '00:00';
        const h = Math.floor(seconds / 3600);
        const m = Math.floor((seconds % 3600) / 60);
        const s = Math.floor(seconds % 60);
        if (h > 0) {
            return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
        }
        return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    };

    const formatStreamDate = (dateString?: string) => {
        if (!dateString) return 'Nov 19, 2026';
        try {
            const d = new Date(dateString);
            return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
        } catch {
            return 'Nov 19, 2026';
        }
    };

    // Heartbeat viewer tracking
    useEffect(() => {
        // Live streams and streams people are waiting for both count viewers
        if (!stream || !(stream.is_live || isWaiting)) return;

        let sessionToken = localStorage.getItem('sp_viewer_token') || '';
        const source = currentTrafficSource();

        const sendHeartbeat = async () => {
            try {
                const res = await fetch(`/api/streams/${stream.id}/heartbeat`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'X-Viewer-Session': sessionToken,
                        'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
                    },
                    body: JSON.stringify({ session_token: sessionToken, source }),
                });

                if (res.ok) {
                    const data = await res.json();
                    if (data.session_token) {
                        sessionToken = data.session_token;
                        localStorage.setItem('sp_viewer_token', sessionToken);
                    }
                    if (typeof data.current_viewers === 'number') {
                        setCurrentViewers(data.current_viewers);
                    }
                    if (data.points_awarded > 0) {
                        setPointsVersion((v) => v + 1);
                    }
                }
            } catch (e) {
                // background heartbeat failure tolerated
            }
        };

        // Tell the server we left so the live viewer count drops immediately (sendBeacon survives page unload)
        const sendLeave = () => {
            if (!sessionToken || !navigator.sendBeacon) return;
            const body = new FormData();
            body.append('session_token', sessionToken);
            body.append('_token', document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '');
            navigator.sendBeacon(`/api/streams/${stream.id}/leave`, body);
        };

        sendHeartbeat();
        const interval = setInterval(sendHeartbeat, 30000); // Heartbeat every 30s
        window.addEventListener('pagehide', sendLeave);
        return () => {
            clearInterval(interval);
            window.removeEventListener('pagehide', sendLeave);
            sendLeave();
        };
    }, [stream?.id, stream?.is_live, isWaiting]);

    // Live viewer count over Laravel Reverb (the 30s heartbeat above remains as the fallback)
    useEffect(() => {
        if (!stream) return;
        const echo = getEcho(reverb);
        if (!echo) return;

        const channelName = `stream.${stream.id}`;
        const room = joinChannel(echo, channelName).listen('.viewers.updated', (e: { current_viewers: number }) =>
            setCurrentViewers(e.current_viewers),
        );

        return () => {
            room.stopListening('.viewers.updated');
            leaveChannel(echo, channelName);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [stream?.id, reverb?.key, reverb?.host, reverb?.port, reverb?.scheme]);

    // Handle Follow / Unfollow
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

    // Handle Share Stream
    const handleShare = () => {
        navigator.clipboard.writeText(window.location.href);
        setCopied(true);
        setTimeout(() => setCopied(false), 3000);
    };

    return (
        <div className="min-h-screen bg-[#0A0B0F] text-[#ECEEF3] text-sm flex flex-col font-sans">
            <Head title={`${channel.name} - Live Stream`} />
            <Navbar />
            <FlashMessage />

            <div className="flex-1 w-full max-w-[1600px] mx-auto flex flex-col lg:flex-row gap-6 p-4 sm:p-6">
                <main className="flex-1 min-w-0 flex flex-col gap-5">
                    {/* Video player (unchanged) */}
                    <div className="w-full">
                        <VideoPlayer
                                qualities={qualities}
                                isLive={isStreamLive}
                                isPending={isPending}
                                onLiveDetected={isOwner && isPending ? goLiveNow : undefined}
                                isScheduled={Boolean(stream?.is_scheduled && !isStreamLive)}
                                scheduledFor={stream?.scheduled_for}
                                thumbnailUrl={stream?.thumbnail_url}
                                channelName={channel.name}
                                waitingCount={isWaiting ? currentViewers : undefined}
                                ads={ads}
                            />
                    </div>

                    {/* Channel row */}
                    <section className="flex flex-wrap gap-5 items-start justify-between">
                        <div className="flex gap-3.5 min-w-0 flex-[1_1_420px]">
                            <Link href={`/channel/${channel.slug}`} className="relative shrink-0">
                                {channel.avatar_url ? (
                                    <img
                                        src={channel.avatar_url}
                                        alt={channel.name}
                                        className={`w-14 h-14 rounded-full object-cover ${isStreamLive ? 'shadow-[0_0_0_2px_#0A0B0F,0_0_0_4px_#DC2626]' : ''}`}
                                    />
                                ) : (
                                    <span className={`w-14 h-14 rounded-full bg-[#3B2F6B] text-[#E9E3FF] font-extrabold text-xl flex items-center justify-center ${isStreamLive ? 'shadow-[0_0_0_2px_#0A0B0F,0_0_0_4px_#DC2626]' : ''}`}>
                                        {channel.name.charAt(0).toUpperCase()}
                                    </span>
                                )}
                            </Link>
                            <div className="min-w-0 flex flex-col gap-1.5">
                                <div className="flex items-center gap-1.5 font-bold text-base">
                                    <Link href={`/channel/${channel.slug}`} className="text-[#ECEEF3] hover:text-[#C4B5FD]">{channel.name}</Link>
                                    {channel.is_verified && (
                                        <svg width="16" height="16" viewBox="0 0 24 24" fill="#A78BFA" role="img" aria-label="Verified">
                                            <path d="M12 2l2.4 2.1 3.2-.3.9 3.1 2.8 1.6-1.2 3 1.2 3-2.8 1.6-.9 3.1-3.2-.3L12 22l-2.4-2.1-3.2.3-.9-3.1L2.7 15.5l1.2-3-1.2-3 2.8-1.6.9-3.1 3.2.3z" />
                                            <path d="m8.5 12 2.3 2.3 4.7-4.6" stroke="#0A0B0F" strokeWidth="2" fill="none" />
                                        </svg>
                                    )}
                                    {!isStreamLive && stream?.is_scheduled && (
                                        <span className="ml-1 px-1.5 py-px rounded bg-[#7C3AED] text-white text-[10px] font-bold uppercase tracking-wide">Upcoming</span>
                                    )}
                                </div>
                                <h1 className="text-xl leading-[1.3] font-bold tracking-[-0.01em] text-[#ECEEF3]">
                                    {stream?.title || channel.title || `${channel.name}'s Broadcast`}
                                </h1>
                                <div className="flex flex-wrap items-center gap-2 text-[13px] text-[#9AA1B2]">
                                    {stream?.category && (
                                        <>
                                            <Link href={`/category/${stream.category.slug}`} className="font-semibold text-[#C4B5FD] hover:text-[#DDD6FE]">{stream.category.name}</Link>
                                            {(stream.tags?.length ?? 0) > 0 && <span aria-hidden="true">·</span>}
                                        </>
                                    )}
                                    {stream?.tags?.map((tag, idx) => (
                                        <Link
                                            key={idx}
                                            href={`/browse?tag=${encodeURIComponent(tag)}`}
                                            className="text-xs font-semibold text-[#C9CDD8] hover:text-[#ECEEF3] bg-[#1C2029] hover:bg-[#232733] rounded-full px-[9px] py-[3px] transition"
                                        >
                                            {tag}
                                        </Link>
                                    ))}
                                </div>
                            </div>
                        </div>

                        <div className="flex flex-col items-start sm:items-end gap-3">
                            <div className="flex gap-2 flex-wrap sm:justify-end">
                                {!isOwner && (
                                    <button
                                        onClick={handleToggleFollow}
                                        aria-pressed={isFollowing}
                                        className={`h-10 px-[18px] rounded-[10px] font-bold flex items-center gap-2 transition ${
                                            isFollowing ? 'bg-[#2A2140] border border-[#7C3AED]/50 text-[#C4B5FD] hover:bg-[#33284D]' : 'bg-[#7C3AED] hover:bg-[#6D28D9] text-white'
                                        }`}
                                    >
                                        <svg width="15" height="15" viewBox="0 0 24 24" fill={isFollowing ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7Z" /></svg>
                                        {isFollowing ? 'Following' : 'Follow'}
                                    </button>
                                )}
                                {!isOwner && isFollowing && bellOn !== null && (
                                    <FollowBell channelSlug={channel.slug} enabled={bellOn} onChange={setBellOn} />
                                )}
                                {isOwner && isPending && (
                                    <button onClick={goLiveNow} className="h-10 px-4 rounded-[10px] bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-bold flex items-center gap-2 transition">
                                        <Play className="w-4 h-4 fill-white" /> Go live now
                                    </button>
                                )}
                                {isOwner && isPending && (
                                    <button
                                        onClick={async () => {
                                            if (await confirmDialog({
                                                title: 'Cancel this stream?',
                                                message: 'It has not gone live yet. The stream will be removed.',
                                                confirmText: 'Cancel Stream',
                                                cancelText: 'Keep It',
                                                variant: 'danger',
                                            })) {
                                                router.post('/dashboard/stream/end');
                                            }
                                        }}
                                        className="h-10 px-3.5 rounded-[10px] border border-[#DC2626]/40 bg-[#12141A] text-[#F87171] hover:bg-[#2A1215] font-semibold flex items-center gap-2 transition"
                                    >
                                        <Square className="w-4 h-4" /> Cancel stream
                                    </button>
                                )}
                                {isOwner && isStreamLive && (
                                    <button
                                        onClick={async () => {
                                            if (await confirmDialog({
                                                title: 'End your live stream?',
                                                message: 'Your broadcast will stop and viewers will be disconnected.',
                                                confirmText: 'End Stream',
                                                cancelText: 'Keep Streaming',
                                                variant: 'danger',
                                            })) {
                                                router.post('/dashboard/stream/end');
                                            }
                                        }}
                                        className="h-10 px-4 rounded-[10px] bg-[#B91C1C] hover:bg-[#991B1B] text-white font-bold transition"
                                    >
                                        End stream
                                    </button>
                                )}
                                {isOwner && (
                                    <Link href="/dashboard/create-stream" className="h-10 px-3.5 rounded-[10px] border border-[#2A2F3C] bg-[#12141A] text-[#ECEEF3] hover:text-[#ECEEF3] hover:bg-[#181B23] font-semibold flex items-center gap-[7px] transition">
                                        <Settings className="w-[15px] h-[15px]" /> Manage
                                    </Link>
                                )}
                                <button onClick={handleShare} className="h-10 px-3.5 rounded-[10px] border border-[#2A2F3C] bg-[#12141A] text-[#ECEEF3] hover:bg-[#181B23] font-semibold flex items-center gap-[7px] transition">
                                    {copied ? <Check className="w-[15px] h-[15px] text-[#4ADE80]" /> : <Share2 className="w-[15px] h-[15px]" />}
                                    {copied ? 'Copied' : 'Share'}
                                </button>
                                <EmbedCodeButton channelSlug={channel.slug} channelName={channel.name} />
                            </div>
                            <div className="flex gap-4 text-[13px] text-[#9AA1B2]">
                                {hasEnded ? (
                                    <span className="flex items-center gap-1.5 font-semibold"><Eye className="w-[15px] h-[15px]" />{totalViews.toLocaleString()} {totalViews === 1 ? 'view' : 'views'}</span>
                                ) : isWaiting ? (
                                    <span className="flex items-center gap-1.5 font-semibold"><Eye className="w-[15px] h-[15px]" />{currentViewers.toLocaleString()} waiting</span>
                                ) : (
                                    <span className="flex items-center gap-1.5 font-bold text-[#F87171]" title={`${currentViewers.toLocaleString()} watching now`}>
                                        <Eye className="w-[15px] h-[15px]" />{currentViewers.toLocaleString()}
                                    </span>
                                )}
                                {stream?.is_scheduled && stream.scheduled_for && !isStreamLive ? (
                                    <span>Starts {formatStreamDate(stream.scheduled_for)}</span>
                                ) : isStreamLive && stream?.started_at ? (
                                    <span>Live for <Uptime since={stream.started_at} /></span>
                                ) : stream?.started_at ? (
                                    <span>Streamed <span className="font-bold text-white">{formatStreamDate(stream.started_at)}</span></span>
                                ) : null}
                            </div>
                        </div>
                    </section>

                    {/* About + community */}
                    <div className="grid grid-cols-[repeat(auto-fit,minmax(300px,1fr))] gap-5">
                        <section className="border border-[#232733] rounded-[14px] bg-[#12141A] p-5 flex flex-col gap-2.5">
                            <h2 className="text-[15px] font-bold text-[#ECEEF3]">About {channel.name}</h2>
                            <p className="text-[#9AA1B2] leading-[1.6] whitespace-pre-line">
                                {channel.description?.trim() || stream?.description?.trim() || `${channel.name} hasn't written a description yet.`}
                            </p>
                            {channel.description?.trim() && stream?.description?.trim() && (
                                <p className="text-[#9AA1B2] leading-[1.6] whitespace-pre-line border-t border-[#1C1F28] pt-2.5">{stream.description}</p>
                            )}
                            <p className="text-[13px] text-[#8A91A3]">
                                {followersCount.toLocaleString()} {followersCount === 1 ? 'follower' : 'followers'}
                                {stream?.language ? ` · ${stream.language}` : ''}
                            </p>
                        </section>
                        {stream && <CommunityLeaderboards streamId={stream.id} isLive={isStreamLive} />}
                    </div>

                    {relatedStreams.length > 0 && (
                        <section className="flex flex-col gap-4 pt-2">
                            <h2 className="text-lg font-bold tracking-[-0.01em] text-[#ECEEF3]">You might also like</h2>
                            <div className="grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-5">
                                {relatedStreams.map((rStream) => (
                                    <StreamCard key={rStream.id} stream={rStream} />
                                ))}
                            </div>
                        </section>
                    )}
                </main>

                {/* Chat */}
                <aside className="w-full lg:w-[360px] xl:w-[380px] shrink-0">
                    <div className="lg:sticky lg:top-[88px] h-[600px] lg:h-[calc(100vh-112px)]">
                        {stream && (
                            <LiveChat
                                streamId={stream.id}
                                channel={channel}
                                initialMessages={initialMessages}
                                isModerator={isModerator}
                                isEnded={hasEnded}
                                emotes={emotes}
                                interaction={
                                    <StreamInteractionPanel
                                        streamId={stream.id}
                                        isLive={isStreamLive}
                                        pointsVersion={pointsVersion}
                                        embedded
                                        onPoints={setPointsInfo}
                                        rewardsToggle={rewardsToggle}
                                    />
                                }
                                footerStart={
                                    pointsInfo?.visible ? (
                                        <button
                                            type="button"
                                            onClick={() => pointsInfo.hasRewards && setRewardsToggle((n) => n + 1)}
                                            className={`text-xs text-[#FBBF24] flex items-center gap-1.5 ${pointsInfo.hasRewards ? 'hover:text-[#FCD34D]' : 'cursor-default'}`}
                                            title={pointsInfo.hasRewards ? 'Spend points on rewards' : undefined}
                                        >
                                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="m12 3 2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z" /></svg>
                                            {pointsInfo.balance.toLocaleString()} {pointsInfo.name.toLowerCase() || 'points'}
                                        </button>
                                    ) : undefined
                                }
                            />
                        )}
                    </div>
                </aside>
            </div>

            <Footer />
        </div>
    );
}
