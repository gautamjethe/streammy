import React, { useEffect, useState } from 'react';
import { Head, usePage } from '@inertiajs/react';
import { BadgeCheck, ExternalLink, Radio } from 'lucide-react';
import VideoPlayer from '@/Components/VideoPlayer';
import { PageProps } from '@/types';
import { overlayParam } from '@/lib/overlay';

/**
 * Embeddable player (iframe on streamers' own websites): only the video, the channel name and a
 * link back. Counts as a viewer through a cookie-less heartbeat, since third-party iframes get no session.
 */

interface EmbedProps {
    channel: { id: number; name: string; slug: string; avatar_url: string | null; is_verified?: boolean };
    stream: { id: number; unique_id: string; title: string; thumbnail_url: string | null; current_viewers: number; is_live: boolean } | null;
    qualities: { '1080p': string; '720p': string; '480p': string; '360p': string };
    watchUrl: string;
}

const HEARTBEAT_MS = 30000;
/** Offline: check now and then whether the channel went live */
const OFFLINE_RECHECK_MS = 60000;

export default function Embed({ channel, stream, qualities, watchUrl }: EmbedProps) {
    const { appName } = usePage<PageProps>().props;
    const [viewers, setViewers] = useState(stream?.current_viewers ?? 0);
    const muted = overlayParam('muted') === '1';
    // Preview inside the site's own Embed dialog: don't count it as a viewer
    const preview = overlayParam('preview') === '1';

    // Full-bleed black page inside the iframe
    useEffect(() => {
        const prev = [document.documentElement.style.background, document.body.style.background];
        document.documentElement.style.background = '#000';
        document.body.style.background = '#000';
        return () => {
            document.documentElement.style.background = prev[0];
            document.body.style.background = prev[1];
        };
    }, []);

    // Viewer heartbeat (no cookies, no CSRF: the embed endpoints are stateless)
    useEffect(() => {
        if (!stream || preview) return;
        let token = '';
        const beat = () =>
            fetch(`/api/embed/${stream.id}/heartbeat`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...(token ? { 'X-Viewer-Session': token } : {}) },
                body: JSON.stringify({ session_token: token || undefined }),
            })
                .then((r) => (r.ok ? r.json() : null))
                .then((data) => {
                    if (!data) return;
                    token = data.session_token ?? token;
                    if (typeof data.current_viewers === 'number') setViewers(data.current_viewers);
                })
                .catch(() => {});
        beat();
        const timer = setInterval(beat, HEARTBEAT_MS);
        const leave = () => {
            if (token) navigator.sendBeacon?.(`/api/embed/${stream.id}/leave`, new Blob([JSON.stringify({ session_token: token })], { type: 'application/json' }));
        };
        window.addEventListener('pagehide', leave);
        return () => {
            clearInterval(timer);
            window.removeEventListener('pagehide', leave);
            leave();
        };
    }, [stream, preview]);

    // Offline: reload when the channel goes live
    useEffect(() => {
        if (stream) return;
        const timer = setInterval(() => window.location.reload(), OFFLINE_RECHECK_MS);
        return () => clearInterval(timer);
    }, [stream]);

    const brand = (
        <a
            href={watchUrl}
            target="_blank"
            rel="noopener"
            className="inline-flex items-center gap-2 max-w-full rounded-full bg-black/60 hover:bg-black/80 pl-1 pr-3 py-1 text-white text-xs font-bold backdrop-blur transition"
        >
            {channel.avatar_url ? (
                <img src={channel.avatar_url} alt="" className="w-6 h-6 rounded-full object-cover" />
            ) : (
                <span className="w-6 h-6 rounded-full bg-[#7C3AED] flex items-center justify-center text-[10px]">{channel.name.slice(0, 1)}</span>
            )}
            <span className="truncate">{channel.name}</span>
            {channel.is_verified && <BadgeCheck className="w-3.5 h-3.5 text-[#A78BFA] shrink-0" />}
            <ExternalLink className="w-3 h-3 opacity-70 shrink-0" />
        </a>
    );

    if (!stream) {
        return (
            <div className="fixed inset-0 bg-black text-white flex flex-col items-center justify-center gap-4 p-6 text-center font-sans">
                <Head title={`${channel.name} is offline`} />
                {channel.avatar_url && <img src={channel.avatar_url} alt="" className="w-20 h-20 rounded-full object-cover opacity-80" />}
                <div>
                    <p className="text-lg font-extrabold">{channel.name} is offline</p>
                    <p className="text-sm text-white/60 mt-1">This player starts by itself when they go live.</p>
                </div>
                <a href={watchUrl} target="_blank" rel="noopener" className="px-4 py-2 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-sm font-bold transition">
                    Visit the channel on {appName}
                </a>
            </div>
        );
    }

    return (
        <div className="fixed inset-0 bg-black font-sans group">
            <Head title={`${channel.name} - ${stream.title}`} />
            <div className="absolute inset-0 [&>div]:h-full [&>div]:!rounded-none">
                <VideoPlayer qualities={qualities} isLive thumbnailUrl={stream.thumbnail_url} channelName={channel.name} startMuted={muted} />
            </div>
            <div className="absolute top-2 left-2 right-2 flex items-center gap-2 pointer-events-none opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition">
                <span className="pointer-events-auto min-w-0">{brand}</span>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#EF4444] px-2 py-0.5 text-[10px] font-extrabold text-white shrink-0">
                    <Radio className="w-3 h-3" /> LIVE · {viewers.toLocaleString()}
                </span>
            </div>
        </div>
    );
}
