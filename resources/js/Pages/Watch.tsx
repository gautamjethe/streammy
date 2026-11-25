import React, { useEffect, useState } from 'react';
import { Head, Link, usePage } from '@inertiajs/react';
import { PageProps, Channel, Stream, ChatMessage } from '@/types';
import Navbar from '@/Components/Navbar';
import Sidebar from '@/Components/Sidebar';
import Footer from '@/Components/Footer';
import VideoPlayer from '@/Components/VideoPlayer';
import LiveChat from '@/Components/LiveChat';
import StreamCard from '@/Components/StreamCard';
import FlashMessage from '@/Components/FlashMessage';
import {
    Heart,
    Share2,
    Check,
    Eye,
    Radio,
    Clock,
    Tag,
    Shield,
    Users,
    ChevronDown,
} from 'lucide-react';

interface WatchProps {
    channel: Channel;
    stream: Stream | null;
    qualities: {
        '1080p': string;
        '720p': string;
        '480p': string;
        '360p': string;
    };
    demoStreamUrl: string;
    isFollowing: boolean;
    isModerator: boolean;
    initialMessages: ChatMessage[];
    relatedStreams: Stream[];
}

export default function Watch({
    channel,
    stream,
    qualities,
    demoStreamUrl,
    isFollowing: initialFollowing,
    isModerator,
    initialMessages,
    relatedStreams,
}: WatchProps) {
    const { auth } = usePage<PageProps>().props;
    const [sidebarCollapsed, setSidebarCollapsed] = useState(true);
    const [isFollowing, setIsFollowing] = useState(initialFollowing);
    const [followersCount, setFollowersCount] = useState(channel.followers_count);
    const [copied, setCopied] = useState(false);
    const [currentViewers, setCurrentViewers] = useState(stream?.current_viewers ?? 0);

    // Heartbeat viewer tracking
    useEffect(() => {
        if (!stream || !stream.is_live) return;

        let sessionToken = localStorage.getItem('sp_viewer_token') || '';

        const sendHeartbeat = async () => {
            try {
                const res = await fetch(`/api/streams/${stream.id}/heartbeat`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'X-Viewer-Session': sessionToken,
                        'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
                    },
                    body: JSON.stringify({ session_token: sessionToken }),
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
                }
            } catch (e) {
                // background heartbeat failure tolerated
            }
        };

        sendHeartbeat();
        const interval = setInterval(sendHeartbeat, 30000); // Heartbeat every 30s
        return () => clearInterval(interval);
    }, [stream?.id, stream?.is_live]);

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
        <div className="min-h-screen bg-[#FAF8FF] text-[#211533] flex flex-col font-sans">
            <Head title={`${channel.name} - Live Stream`} />
            <Navbar onToggleSidebar={() => setSidebarCollapsed(!sidebarCollapsed)} />
            <FlashMessage />

            <div className="flex-1 flex overflow-hidden">
                <Sidebar collapsed={sidebarCollapsed} />

                {/* Main Video & Details + Chat Layout */}
                <div className="flex-1 flex flex-col lg:flex-row overflow-y-auto">
                    {/* Left: Video Player, Info, Description, Related Streams */}
                    <div className="flex-1 p-4 lg:p-6 space-y-6 max-w-6xl mx-auto w-full">
                        {/* Video Player Surface */}
                        <div className="w-full">
                            <VideoPlayer
                                qualities={qualities}
                                demoStreamUrl={demoStreamUrl}
                                isLive={channel.is_live}
                                channelName={channel.name}
                            />
                        </div>

                        {/* Streamer Profile and Primary Actions */}
                        <div className="bg-white rounded-3xl border border-[#E9DDFB] p-6 shadow-sm space-y-4">
                            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                                <div className="flex items-start gap-4">
                                    <Link href={`/channel/${channel.slug}`} className="relative shrink-0">
                                        <img
                                            src={channel.avatar_url || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=120&auto=format&fit=crop&q=80'}
                                            alt={channel.name}
                                            className="w-14 h-14 rounded-2xl object-cover ring-2 ring-[#7C3AED]"
                                        />
                                        {channel.is_live && (
                                            <span className="absolute -bottom-1 -right-1 px-1.5 py-0.5 bg-[#EF4444] text-white text-[9px] font-extrabold uppercase rounded shadow-sm">
                                                LIVE
                                            </span>
                                        )}
                                    </Link>

                                    <div className="space-y-1">
                                        <h1 className="text-xl md:text-2xl font-extrabold text-[#211533] leading-tight">
                                            {stream?.title || channel.title || `${channel.name}'s Broadcast`}
                                        </h1>
                                        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#746783]">
                                            <Link href={`/channel/${channel.slug}`} className="text-[#7C3AED] hover:underline font-bold text-sm">
                                                {channel.name}
                                            </Link>
                                            {stream?.category && (
                                                <>
                                                    <span>•</span>
                                                    <Link href={`/category/${stream.category.slug}`} className="text-[#9333EA] hover:underline">
                                                        {stream.category.name}
                                                    </Link>
                                                </>
                                            )}
                                            <span>•</span>
                                            <span>{followersCount.toLocaleString()} followers</span>
                                        </div>
                                    </div>
                                </div>

                                {/* Follow, Share & Viewer Stats */}
                                <div className="flex items-center gap-3 shrink-0">
                                    {/* Viewer Count Pill */}
                                    <div className="flex items-center gap-1.5 px-3 py-2 bg-[#F5F0FF] border border-[#E9DDFB] rounded-2xl text-xs font-bold text-[#7C3AED]">
                                        <Users className="w-4 h-4 text-[#EF4444]" />
                                        <span>{currentViewers.toLocaleString()}</span>
                                    </div>

                                    {/* Share Button */}
                                    <button
                                        onClick={handleShare}
                                        className="flex items-center gap-1.5 px-4 py-2 bg-white border border-[#E9DDFB] hover:bg-[#F5F0FF] rounded-2xl text-xs font-bold text-[#746783] hover:text-[#7C3AED] transition shadow-sm"
                                    >
                                        {copied ? <Check className="w-4 h-4 text-[#16A34A]" /> : <Share2 className="w-4 h-4" />}
                                        <span>{copied ? 'Link Copied' : 'Share'}</span>
                                    </button>

                                    {/* Follow Button */}
                                    <button
                                        onClick={handleToggleFollow}
                                        className={`flex items-center gap-1.5 px-5 py-2 rounded-2xl text-xs font-bold transition shadow-md ${
                                            isFollowing
                                                ? 'bg-[#EDE3FF] text-[#7C3AED] border border-[#E9DDFB] hover:bg-[#E9DDFB]'
                                                : 'bg-gradient-primary text-white shadow-[#7C3AED]/25 hover:opacity-95'
                                        }`}
                                    >
                                        <Heart className={`w-4 h-4 ${isFollowing ? 'fill-[#7C3AED]' : ''}`} />
                                        <span>{isFollowing ? 'Following' : 'Follow'}</span>
                                    </button>
                                </div>
                            </div>

                            {/* Stream Tags */}
                            {stream?.tags && stream.tags.length > 0 && (
                                <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#F5F0FF]">
                                    <Tag className="w-3.5 h-3.5 text-[#9B91A7] mr-1" />
                                    {stream.tags.map((tag, idx) => (
                                        <span
                                            key={idx}
                                            className="px-2.5 py-0.5 text-xs font-semibold rounded-lg bg-[#FAF8FF] text-[#7C3AED] border border-[#E9DDFB]"
                                        >
                                            {tag}
                                        </span>
                                    ))}
                                </div>
                            )}

                            {/* About Broadcaster */}
                            {channel.description && (
                                <div className="pt-2 text-xs text-[#746783] leading-relaxed">
                                    <p className="font-bold text-[#211533] mb-1">About {channel.name}</p>
                                    <p>{channel.description}</p>
                                </div>
                            )}
                        </div>

                        {/* Related Live Streams */}
                        {relatedStreams.length > 0 && (
                            <section className="space-y-4 pt-4">
                                <h3 className="text-lg font-extrabold text-[#211533]">You might also like</h3>
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                                    {relatedStreams.map((rStream) => (
                                        <StreamCard key={rStream.id} stream={rStream} />
                                    ))}
                                </div>
                            </section>
                        )}
                    </div>

                    {/* Right: Live Chat Box */}
                    <div className="w-full lg:w-80 xl:w-96 p-4 lg:p-6 lg:pl-0 h-[600px] lg:h-[calc(100vh-4rem)] shrink-0">
                        {stream && (
                            <LiveChat
                                streamId={stream.id}
                                channel={channel}
                                initialMessages={initialMessages}
                                isModerator={isModerator}
                            />
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
