import { useEffect, useMemo, useRef, useState } from 'react';
import { MessageSquare, Shield, Sparkles, Video } from 'lucide-react';
import { api } from '@/lib/http';
import { ChatReplyContext, Emote } from '@/types';
import ChatText, { useEmoteMap } from '@/Components/ChatText';

export interface ReplayMessage {
    id: number;
    message: string;
    badge?: string | null;
    is_highlighted?: boolean;
    offset_seconds: number;
    user: { id: number; name: string; username?: string; avatar_url?: string | null };
    reply_to?: ChatReplyContext | null;
}

// Messages are fetched in 5-minute slices of the video as playback reaches them.
const WINDOW_SECONDS = 300;
// Start fetching the next slice this many seconds before playback gets there.
const PREFETCH_SECONDS = 30;
// Older messages are dropped from view to keep the list light.
const MAX_VISIBLE = 200;

interface Props {
    videoId: string;
    currentTime: number;
    /** The channel's custom emotes */
    emotes?: Emote[];
}

export default function ChatReplay({ videoId, currentTime, emotes = [] }: Props) {
    const emoteMap = useEmoteMap(emotes);
    const [messagesById, setMessagesById] = useState<Map<number, ReplayMessage>>(new Map());
    const [failed, setFailed] = useState(false);
    const loadedWindows = useRef<Set<number>>(new Set());
    const scrollRef = useRef<HTMLDivElement | null>(null);
    const stickToBottom = useRef(true);

    useEffect(() => {
        const current = Math.floor(currentTime / WINDOW_SECONDS);
        const wanted = [current];
        if (currentTime % WINDOW_SECONDS > WINDOW_SECONDS - PREFETCH_SECONDS) wanted.push(current + 1);

        for (const w of wanted) {
            if (loadedWindows.current.has(w)) continue;
            loadedWindows.current.add(w);
            const from = w * WINDOW_SECONDS;
            api<{ messages: ReplayMessage[] }>(`/api/videos/${encodeURIComponent(videoId)}/chat?from=${from}&to=${from + WINDOW_SECONDS}`)
                .then((data) => {
                    setFailed(false);
                    setMessagesById((prev) => {
                        const next = new Map(prev);
                        data.messages.forEach((m) => next.set(m.id, m));
                        return next;
                    });
                })
                .catch(() => {
                    // Let a later time update try this slice again
                    loadedWindows.current.delete(w);
                    setFailed(true);
                });
        }
    }, [currentTime, videoId]);

    const visible = useMemo(() => {
        const shown = [...messagesById.values()]
            .filter((m) => m.offset_seconds <= currentTime)
            .sort((a, b) => a.offset_seconds - b.offset_seconds || a.id - b.id);
        return shown.slice(-MAX_VISIBLE);
    }, [messagesById, currentTime]);

    // Follow new messages unless the viewer has scrolled up to read
    useEffect(() => {
        const el = scrollRef.current;
        if (el && stickToBottom.current) el.scrollTop = el.scrollHeight;
    }, [visible.length, visible[visible.length - 1]?.id]);

    return (
        <div className="flex flex-col h-full bg-white rounded-3xl border border-[#E9DDFB] shadow-sm overflow-hidden">
            <div className="px-4 py-3 border-b border-[#F5F0FF] flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-[#7C3AED]" />
                <h3 className="font-extrabold text-sm text-[#211533]">Chat replay</h3>
            </div>

            <div
                ref={scrollRef}
                onScroll={(e) => {
                    const el = e.currentTarget;
                    stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
                }}
                className="flex-1 overflow-y-auto px-4 py-3 space-y-1.5 text-xs"
            >
                {visible.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-center text-[#9B91A7] gap-2 py-10">
                        <Video className="w-6 h-6" />
                        <p>{failed ? "Couldn't load chat. It'll retry as the video plays." : 'Chat from the broadcast appears here as the video plays.'}</p>
                    </div>
                ) : (
                    visible.map((m) => (
                        <div
                            key={m.id}
                            className={`flex items-start gap-2 leading-relaxed -mx-2 px-2 py-1 rounded-lg ${
                                m.is_highlighted ? 'bg-gradient-to-r from-[#EDE3FF] to-[#FDF2F8] border-l-4 border-[#7C3AED]' : ''
                            }`}
                        >
                            <span className="text-[10px] text-[#9B91A7] tabular-nums pt-0.5 shrink-0">{formatOffset(m.offset_seconds)}</span>
                            <p className="min-w-0 break-words">
                                {m.reply_to?.username && (
                                    <span className="block text-[10px] text-[#9B91A7] truncate">↳ replying to @{m.reply_to.username}</span>
                                )}
                                {m.is_highlighted && <Sparkles className="inline w-3 h-3 text-[#7C3AED] mr-1 -mt-0.5" />}
                                {m.badge === 'moderator' && <Shield className="inline w-3 h-3 text-[#16A34A] mr-1 -mt-0.5" />}
                                <span className="font-bold text-[#7C3AED]">{m.user?.name ?? 'Viewer'}</span>
                                <span className="text-[#746783]">: </span>
                                <span className="text-[#211533]">
                                    <ChatText text={m.message} emotes={emoteMap} />
                                </span>
                            </p>
                        </div>
                    ))
                )}
            </div>
        </div>
    );
}

export function formatOffset(totalSeconds: number): string {
    const s = Math.max(0, Math.floor(totalSeconds));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = String(s % 60).padStart(2, '0');
    return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
}
