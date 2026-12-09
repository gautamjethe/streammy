import React, { useEffect, useRef, useState } from 'react';
import { Head, usePage } from '@inertiajs/react';
import { ChatMessage, Emote, PageProps } from '@/types';
import { getEcho, joinChannel, leaveChannel } from '@/echo';
import ChatText, { useEmoteMap } from '@/Components/ChatText';
import { overlayParam, useTransparentBackground } from '@/lib/overlay';

/**
 * OBS browser source: chat box (suggested 450x700, transparent).
 * URL options: ?fade=30 hides messages after 30 seconds (0 = keep them), ?limit=12 messages on screen.
 */

interface ChatState {
    stream_id: number | null;
    messages: ChatMessage[];
    emotes: Emote[];
}

const POLL_MS = 4000;

export default function OverlayChat({ token }: { token: string }) {
    const { reverb } = usePage<PageProps>().props;
    const [streamId, setStreamId] = useState<number | null>(null);
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [emotes, setEmotes] = useState<Emote[]>([]);
    const [connected, setConnected] = useState(false);
    const [now, setNow] = useState(Date.now());
    const emoteMap = useEmoteMap(emotes);
    const fadeSeconds = Math.max(0, Number(overlayParam('fade') ?? 0) || 0);
    const limit = Math.min(50, Math.max(1, Number(overlayParam('limit') ?? 12) || 12));
    // When each message arrived here (fading counts from that, so a slow clock elsewhere doesn't matter)
    const seenAt = useRef<Map<number, number>>(new Map());
    useTransparentBackground();

    const load = () =>
        fetch(`/overlay/${encodeURIComponent(token)}/chat/messages`, { headers: { Accept: 'application/json' } })
            .then((r) => (r.ok ? r.json() : null))
            .then((data: ChatState | null) => {
                if (!data) return;
                setStreamId(data.stream_id);
                setEmotes(data.emotes);
                setMessages(data.messages);
            })
            .catch(() => {});

    // Poll quickly while the WebSocket is down; slowly while it's up, just to notice a new broadcast
    useEffect(() => {
        load();
        const timer = setInterval(load, connected ? 30000 : POLL_MS);
        return () => clearInterval(timer);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [token, connected]);

    useEffect(() => {
        if (!fadeSeconds) return;
        const timer = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(timer);
    }, [fadeSeconds]);

    useEffect(() => {
        if (!streamId) return;
        const echo = getEcho(reverb);
        if (!echo) return;
        const name = `stream.${streamId}`;
        const room = joinChannel(echo, name)
            .listen('.message.sent', (e: { message: ChatMessage }) =>
                setMessages((prev) => (prev.some((m) => m.id === e.message.id) ? prev : [...prev, e.message].slice(-50))),
            )
            .listen('.message.deleted', (e: { id: number }) => setMessages((prev) => prev.filter((m) => m.id !== e.id)))
            .listen('.user.cleared', (e: { user_id: number }) => setMessages((prev) => prev.filter((m) => m.user.id !== e.user_id)));

        const connection = (echo.connector as any)?.pusher?.connection;
        const up = () => setConnected(true);
        const down = () => setConnected(false);
        connection?.bind('connected', up);
        connection?.bind('unavailable', down);
        connection?.bind('disconnected', down);
        connection?.bind('failed', down);
        if (connection?.state === 'connected') setConnected(true);

        return () => {
            room.stopListening('.message.sent').stopListening('.message.deleted').stopListening('.user.cleared');
            connection?.unbind('connected', up);
            connection?.unbind('unavailable', down);
            connection?.unbind('disconnected', down);
            connection?.unbind('failed', down);
            leaveChannel(echo, name);
        };
    }, [streamId, reverb]);

    for (const m of messages) {
        if (!seenAt.current.has(m.id)) seenAt.current.set(m.id, Date.now());
    }
    const visible = messages
        .slice(-limit)
        .filter((m) => !fadeSeconds || now - (seenAt.current.get(m.id) ?? now) < fadeSeconds * 1000);

    return (
        <div className="fixed inset-0 pointer-events-none font-sans text-white p-4 flex flex-col justify-end gap-2 overflow-hidden">
            <Head title="Chat overlay" />
            {visible.map((m) => (
                <div
                    key={m.id}
                    className={`overlay-pop self-start max-w-full rounded-2xl px-4 py-2.5 text-xl leading-snug shadow-lg ${
                        m.is_highlighted ? 'bg-[#7C3AED]/90' : 'bg-[#140B22]/80'
                    }`}
                >
                    {m.reply_to?.username && <p className="text-sm text-white/60 mb-0.5">↳ @{m.reply_to.username}</p>}
                    <span
                        className={`font-extrabold mr-2 ${
                            m.badge === 'broadcaster' ? 'text-[#FCA5A5]' : m.badge === 'moderator' ? 'text-[#86EFAC]' : 'text-[#C4B5FD]'
                        }`}
                    >
                        {m.user.username}
                    </span>
                    <span className="break-words">
                        <ChatText
                            text={m.message}
                            emotes={emoteMap}
                            emoteSize={36}
                            mentionClassName="font-bold text-[#C4B5FD]"
                            selfMentionClassName="font-bold text-[#C4B5FD]"
                        />
                    </span>
                </div>
            ))}
        </div>
    );
}
