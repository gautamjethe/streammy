import React, { useEffect, useMemo, useRef, useState } from 'react';
import { usePage } from '@inertiajs/react';
import { PageProps, ChatMessage, Channel, Emote } from '@/types';
import ChatText, { mentionsUser, useEmoteMap } from '@/Components/ChatText';
import { getEcho, joinChannel, leaveChannel } from '@/echo';
import { api, errorMessage as describeError } from '@/lib/http';
import {
    Smile,
    Shield,
    Crown,
    Trash2,
    Clock,
    Ban,
    Lock,
    Users,
    MessageSquare,
    ChevronDown,
    Sparkles,
    UserPlus,
    CornerUpLeft,
    X,
    MessagesSquare,
} from 'lucide-react';

interface LiveChatProps {
    streamId: number;
    channel: Channel;
    initialMessages?: ChatMessage[];
    isModerator?: boolean;
    /** Broadcast finished: chat stays visible but nobody can post */
    isEnded?: boolean;
    /** The channel's custom emotes */
    emotes?: Emote[];
    /** Shown under the chat header (polls, predictions, rewards) */
    interaction?: React.ReactNode;
    /** Replaces the "Enter to send" hint next to the Chat button (e.g. the points balance) */
    footerStart?: React.ReactNode;
}

interface ThreadView {
    loading: boolean;
    root: ChatMessage | null;
    replies: ChatMessage[];
}

const MAX_MESSAGES = 300;
const COMMON_EMOJIS = ['🔥', '🎮', '💜', '⚡', '👏', '😂', '🎉', '❤️', '🚀', '💯'];

// Readable name colours on the dark chat background, fixed per username
const NAME_COLORS = ['text-[#A78BFA]', 'text-[#60A5FA]', 'text-[#F472B6]', 'text-[#34D399]', 'text-[#FBBF24]', 'text-[#22D3EE]', 'text-[#FB923C]'];
function nameColor(username: string): string {
    let h = 0;
    for (const ch of username) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return NAME_COLORS[h % NAME_COLORS.length];
}

const chatTimeFormat = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });

/** Local wall-clock time of a message, e.g. "9:41 PM"; empty if the timestamp is missing */
function formatChatTime(iso: string | undefined): string {
    if (!iso) return '';
    const date = new Date(iso);
    return Number.isNaN(date.getTime()) ? '' : chatTimeFormat.format(date);
}

export default function LiveChat({
    streamId,
    channel,
    initialMessages = [],
    isModerator = false,
    isEnded = false,
    emotes = [],
    interaction,
    footerStart,
}: LiveChatProps) {
    const { auth, reverb } = usePage<PageProps>().props;
    const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
    const [inputText, setInputText] = useState('');
    const [showEmojiPicker, setShowEmojiPicker] = useState(false);
    const [isSending, setIsSending] = useState(false);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [notice, setNotice] = useState<string | null>(null);
    const [selectedUserForMod, setSelectedUserForMod] = useState<{ id: number; name: string } | null>(null);
    const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
    const [thread, setThread] = useState<ThreadView | null>(null);
    const [mentionIndex, setMentionIndex] = useState(0);
    const inputRef = useRef<HTMLInputElement | null>(null);
    const emoteMap = useEmoteMap(emotes);
    const myUsername = auth.user?.username ?? null;

    // How many replies each loaded message has (for the "N replies" link)
    const replyCounts = useMemo(() => {
        const counts = new Map<number, number>();
        for (const m of messages) {
            if (m.reply_to_id) counts.set(m.reply_to_id, (counts.get(m.reply_to_id) ?? 0) + 1);
        }
        return counts;
    }, [messages]);

    // @mention autocomplete: the word being typed at the end of the input, if it starts with @
    const mentionQuery = /(?:^|\s)@([A-Za-z0-9_-]{0,30})$/.exec(inputText)?.[1] ?? null;
    const mentionSuggestions = useMemo(() => {
        if (mentionQuery === null) return [];
        const q = mentionQuery.toLowerCase();
        const seen = new Set<string>();
        const names: string[] = [];
        for (let i = messages.length - 1; i >= 0 && names.length < 5; i--) {
            const name = messages[i].user.username;
            const key = name.toLowerCase();
            if (seen.has(key) || key === myUsername?.toLowerCase()) continue;
            seen.add(key);
            if (key.startsWith(q)) names.push(name);
        }
        return names;
    }, [mentionQuery, messages, myUsername]);

    const completeMention = (name: string) => {
        setInputText((prev) => prev.replace(/@([A-Za-z0-9_-]{0,30})$/, `@${name} `));
        setMentionIndex(0);
        inputRef.current?.focus();
    };

    const insertText = (text: string) => {
        setInputText((prev) => (prev && !/\s$/.test(prev) ? `${prev} ${text} ` : `${prev}${text} `));
        inputRef.current?.focus();
    };

    const startReply = (msg: ChatMessage) => {
        setReplyTo(msg);
        setThread(null);
        inputRef.current?.focus();
    };

    const openThread = async (messageId: number) => {
        setThread({ loading: true, root: null, replies: [] });
        try {
            const data = await api<{ root: ChatMessage | null; replies: ChatMessage[] }>(`/api/messages/${messageId}/thread`);
            setThread({ loading: false, root: data.root, replies: data.replies });
        } catch (e) {
            setThread(null);
            setErrorMessage(describeError(e));
        }
    };

    const [ended, setEnded] = useState(isEnded);
    const [socketConnected, setSocketConnected] = useState(false);
    const [hasUnseen, setHasUnseen] = useState(false);

    const chatContainerRef = useRef<HTMLDivElement | null>(null);
    // True while the viewer is reading the newest messages; false once they scroll up to read history
    const stickToBottomRef = useRef(true);

    const scrollToBottom = () => {
        const el = chatContainerRef.current;
        if (el) {
            el.scrollTop = el.scrollHeight;
        }
        stickToBottomRef.current = true;
        setHasUnseen(false);
    };

    const handleScroll = () => {
        const el = chatContainerRef.current;
        if (!el) return;
        const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
        const atBottom = distanceFromBottom < 60;
        stickToBottomRef.current = atBottom;
        if (atBottom) setHasUnseen(false);
    };

    // Follow new messages only when the viewer is already at the bottom; never yank them away while reading history
    useEffect(() => {
        const el = chatContainerRef.current;
        if (!el) return;
        if (stickToBottomRef.current) {
            el.scrollTop = el.scrollHeight;
        } else if (messages.length > 0) {
            setHasUnseen(true);
        }
    }, [messages]);

    // Add a message (ignores duplicates, e.g. our own message arriving over both HTTP and the WebSocket)
    const addMessage = (incoming: ChatMessage) => {
        setMessages((prev) =>
            prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming].slice(-MAX_MESSAGES),
        );
    };

    // Replace the list with the server's newest messages. This also drops messages moderators deleted.
    const syncMessages = async () => {
        try {
            const response = await fetch(`/api/streams/${streamId}/messages`);
            if (!response.ok) return;
            const data: { messages: ChatMessage[]; stream_ended: boolean } = await response.json();
            if (data.stream_ended) setEnded(true); // stops the polling effect below
            const latest = data.messages;
            setMessages((prev) => {
                const same = prev.length === latest.length && latest.every((m, i) => m.id === prev[i].id);
                return same ? prev : latest;
            });
        } catch {
            // background silent sync; try again on the next tick
        }
    };

    // Real-time chat over Laravel Reverb (WebSocket)
    useEffect(() => {
        const echo = getEcho(reverb);
        if (!echo) return;

        const channelName = `stream.${streamId}`;
        const room = joinChannel(echo, channelName)
            .listen('.message.sent', (e: { message: ChatMessage }) => {
                addMessage(e.message);
                // Keep an open thread up to date
                setThread((t) =>
                    t && t.root && e.message.reply_to_id === t.root.id && !t.replies.some((r) => r.id === e.message.id)
                        ? { ...t, replies: [...t.replies, e.message] }
                        : t,
                );
            })
            .listen('.message.deleted', (e: { id: number }) =>
                setMessages((prev) => prev.filter((m) => m.id !== e.id)),
            )
            .listen('.user.cleared', (e: { user_id: number }) =>
                setMessages((prev) => prev.filter((m) => m.user.id !== e.user_id)),
            )
            .listen('.chat.closed', () => setEnded(true));

        const connection = (echo.connector as any)?.pusher?.connection;
        const onConnected = () => {
            setSocketConnected(true);
            syncMessages(); // catch up on anything missed while (re)connecting
        };
        const onDown = () => setSocketConnected(false);
        connection?.bind('connected', onConnected);
        connection?.bind('disconnected', onDown);
        connection?.bind('unavailable', onDown);
        connection?.bind('failed', onDown);
        connection?.bind('error', onDown);
        if (connection?.state === 'connected') setSocketConnected(true);

        return () => {
            room
                .stopListening('.message.sent')
                .stopListening('.message.deleted')
                .stopListening('.user.cleared')
                .stopListening('.chat.closed');
            connection?.unbind('connected', onConnected);
            connection?.unbind('disconnected', onDown);
            connection?.unbind('unavailable', onDown);
            connection?.unbind('failed', onDown);
            connection?.unbind('error', onDown);
            leaveChannel(echo, channelName);
            setSocketConnected(false);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [streamId, reverb?.key, reverb?.host, reverb?.port, reverb?.scheme]);

    // Fallback: poll every 3 seconds only while the WebSocket is not connected (or not configured).
    // Stops once the broadcast has ended, because the chat no longer changes.
    useEffect(() => {
        if (socketConnected || ended) return;
        const interval = setInterval(syncMessages, 3000);
        return () => clearInterval(interval);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [streamId, socketConnected, ended]);

    // Send Message
    const handleSendMessage = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!inputText.trim() || isSending) return;

        if (!auth.user) {
            setErrorMessage('Please login to send messages.');
            return;
        }

        setIsSending(true);
        setErrorMessage(null);

        try {
            const response = await fetch(`/api/streams/${streamId}/messages`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
                },
                body: JSON.stringify({ message: inputText, reply_to_id: replyTo?.id ?? null }),
            });

            const data = await response.json();

            if (!response.ok) {
                if (data.code === 'stream_ended') {
                    setEnded(true);
                } else {
                    setErrorMessage(data.message || 'Failed to send message.');
                }
            } else {
                stickToBottomRef.current = true; // jump to our own message
                addMessage(data);
                setThread((t) =>
                    t && t.root && data.reply_to_id === t.root.id ? { ...t, replies: [...t.replies, data] } : t,
                );
                setInputText('');
                setReplyTo(null);
                setShowEmojiPicker(false);
            }
        } catch (err) {
            setErrorMessage('Error connecting to chat.');
        } finally {
            setIsSending(false);
        }
    };

    // Moderator Action: Delete Message
    const handleDeleteMessage = async (messageId: number) => {
        try {
            const res = await fetch(`/api/messages/${messageId}`, {
                method: 'DELETE',
                headers: {
                    'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
                },
            });
            if (res.ok) {
                setMessages((prev) => prev.filter((m) => m.id !== messageId));
            }
        } catch (e) {
            console.error('Delete message error', e);
        }
    };

    // Moderator Action: Timeout or Ban User
    const handleModerateUser = async (action: 'timeout' | 'ban', durationMinutes = 10) => {
        if (!selectedUserForMod) return;

        try {
            await api(`/api/channels/${channel.id}/moderate`, {
                body: { user_id: selectedUserForMod.id, action, duration_minutes: durationMinutes },
            });
            // remove target's messages from view
            setMessages((prev) => prev.filter((m) => m.user.id !== selectedUserForMod.id));
            setSelectedUserForMod(null);
        } catch (e) {
            setErrorMessage(describeError(e));
        }
    };

    // Broadcaster: make this viewer a channel moderator
    const isBroadcaster = Boolean(auth.user && auth.user.id === channel.user_id);
    const handleMakeModerator = async () => {
        if (!selectedUserForMod) return;
        try {
            const data = await api<{ message: string }>(`/api/channels/${channel.id}/moderators`, {
                body: { user_id: selectedUserForMod.id },
            });
            setErrorMessage(null);
            setSelectedUserForMod(null);
            setNotice(data.message);
            setTimeout(() => setNotice(null), 4000);
        } catch (e) {
            setErrorMessage(describeError(e));
        }
    };

    return (
        <div className="flex flex-col h-full bg-[#12141A] rounded-[14px] border border-[#232733] overflow-hidden">
            {/* Chat Header */}
            <div className="h-[52px] shrink-0 flex items-center justify-between gap-3 px-4 border-b border-[#232733]">
                <h2 className="text-sm font-bold text-[#ECEEF3]">Stream chat</h2>

                <div className="flex items-center gap-3 text-xs text-[#9AA1B2]">
                    {(channel.chat_slow_mode ?? 0) > 0 && (
                        <span className="flex items-center gap-1.5">
                            <Clock className="w-[13px] h-[13px]" />
                            Slow mode {channel.chat_slow_mode}s
                        </span>
                    )}
                    {channel.chat_followers_only && (
                        <span className="flex items-center gap-1.5">
                            <Users className="w-[13px] h-[13px]" />
                            Followers only
                        </span>
                    )}
                </div>
            </div>

            {interaction}

            {/* Moderation Modal / Quick Popup */}
            {selectedUserForMod && isModerator && (
                <div className="bg-[#0D0F14] border-b border-[#232733] p-3 text-xs flex items-center justify-between animate-in slide-in-from-top-2">
                    <div>
                        <span className="font-bold text-[#ECEEF3]">Moderate: </span>
                        <span className="text-[#A78BFA] font-semibold">@{selectedUserForMod.name}</span>
                    </div>
                    <div className="flex flex-wrap items-center justify-end gap-1.5">
                        {[
                            { label: '1m', minutes: 1 },
                            { label: '10m', minutes: 10 },
                            { label: '1h', minutes: 60 },
                            { label: '24h', minutes: 1440 },
                        ].map((t) => (
                            <button
                                key={t.label}
                                onClick={() => handleModerateUser('timeout', t.minutes)}
                                className="px-2 py-1 bg-[#F59E0B]/10 text-[#FBBF24] font-bold rounded hover:bg-[#F59E0B]/20 transition"
                                title={`Time out for ${t.label}`}
                            >
                                {t.label}
                            </button>
                        ))}
                        {isBroadcaster && (
                            <button
                                onClick={handleMakeModerator}
                                className="px-2 py-1 bg-[#16A34A]/10 text-[#4ADE80] font-bold rounded hover:bg-[#16A34A]/20 transition inline-flex items-center gap-1"
                            >
                                <UserPlus className="w-3 h-3" />
                                Mod
                            </button>
                        )}
                        <button
                            onClick={() => handleModerateUser('ban')}
                            className="px-2 py-1 bg-[#EF4444]/10 text-[#F87171] font-bold rounded hover:bg-[#EF4444]/20 transition"
                        >
                            Ban User
                        </button>
                        <button
                            onClick={() => setSelectedUserForMod(null)}
                            className="px-2 py-1 text-[#8A91A3] hover:text-[#ECEEF3]"
                        >
                            Cancel
                        </button>
                    </div>
                </div>
            )}

            {/* Messages Scroll Area */}
            <div className="relative flex-1 min-h-0">
            <div
                ref={chatContainerRef}
                onScroll={handleScroll}
                className="absolute inset-0 px-4 py-1 overflow-y-auto space-y-1.5 font-sans text-[13px] leading-[1.5]"
            >
                {messages.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-center text-[#8A91A3] py-8">
                        <MessageSquare className="w-8 h-8 mb-2 stroke-1 text-[#C084FC]" />
                        <p className="font-semibold text-sm text-[#9AA1B2]">Welcome to the chat room!</p>
                        <p className="text-xs">Say hello and start the conversation.</p>
                    </div>
                ) : (
                    messages.map((msg) => {
                        const isMine = msg.user.id === auth.user?.id;
                        // Someone talking to me: @mentioned me or replied to my message
                        const forMe =
                            !isMine &&
                            Boolean(auth.user) &&
                            (msg.reply_to?.user_id === auth.user?.id || mentionsUser(msg.message, myUsername));
                        const replies = replyCounts.get(msg.id) ?? 0;

                        return (
                            <div
                                key={msg.id}
                                className={`group -mx-2 px-2 py-1 rounded-lg transition ${
                                    msg.is_highlighted
                                        ? 'bg-[#2A2140] py-2'
                                        : forMe
                                          ? 'bg-[#2A2010] py-2'
                                          : 'hover:bg-[#181B23]'
                                }`}
                                title={msg.is_highlighted ? 'Highlighted with channel points' : undefined}
                            >
                                {msg.reply_to && (
                                    <button
                                        type="button"
                                        onClick={() => openThread(msg.reply_to!.id)}
                                        className="flex items-center gap-1 mb-0.5 max-w-full text-xs text-[#8A91A3] hover:text-[#C4B5FD] transition"
                                        title="Show the conversation"
                                    >
                                        <CornerUpLeft className="w-3 h-3 shrink-0 -scale-y-100" />
                                        <span className="truncate">
                                            Replying to <span className="font-bold">@{msg.reply_to.username ?? 'unknown'}</span>
                                            {msg.reply_to.message ? `: ${msg.reply_to.message}` : ' (message removed)'}
                                        </span>
                                    </button>
                                )}

                                <div className="flex items-start gap-2 leading-relaxed">
                                    <time
                                        dateTime={msg.created_at}
                                        title={new Date(msg.created_at).toLocaleString()}
                                        className="shrink-0 mt-[2px] text-[11px] tabular-nums text-[#8A91A3]"
                                    >
                                        {formatChatTime(msg.created_at)}
                                    </time>

                                    {/* Badges */}
                                    <span className="inline-flex items-center gap-1 shrink-0 mt-0.5">
                                        {msg.badge === 'broadcaster' && (
                                            <span
                                                className="inline-flex items-center justify-center p-0.5 bg-[#DC2626] text-white rounded text-[10px]"
                                                title="Broadcaster"
                                            >
                                                <Crown className="w-3 h-3 fill-white" />
                                            </span>
                                        )}
                                        {msg.is_highlighted && (
                                            <span className="inline-flex items-center justify-center p-0.5 bg-[#7C3AED] text-white rounded text-[10px]" title="Highlighted message">
                                                <Sparkles className="w-3 h-3" />
                                            </span>
                                        )}
                                        {msg.badge === 'moderator' && (
                                            <span
                                                className="inline-flex items-center justify-center p-0.5 bg-[#16A34A] text-white rounded text-[10px]"
                                                title="Moderator"
                                            >
                                                <Shield className="w-3 h-3 fill-white" />
                                            </span>
                                        )}
                                    </span>

                                    {/* Author & Message */}
                                    <div className="flex-1 min-w-0">
                                        <button
                                            onClick={() => {
                                                if (isModerator && !isMine) {
                                                    setSelectedUserForMod({ id: msg.user.id, name: msg.user.username });
                                                } else if (auth.user && !isMine && !ended) {
                                                    insertText(`@${msg.user.username}`);
                                                }
                                            }}
                                            className={`font-bold hover:underline ${
                                                msg.badge === 'broadcaster'
                                                    ? 'text-[#F87171]'
                                                    : msg.badge === 'moderator'
                                                    ? 'text-[#4ADE80]'
                                                    : nameColor(msg.user.username)
                                            }`}
                                        >
                                            {msg.user.username}
                                        </button>
                                        <span className="text-[#8A91A3]">: </span>
                                        <span className="text-[#DADDE5] break-words">
                                            <ChatText text={msg.message} emotes={emoteMap} currentUsername={myUsername} />
                                        </span>
                                        {replies > 0 && (
                                            <button
                                                type="button"
                                                onClick={() => openThread(msg.id)}
                                                className="block mt-0.5 text-[10px] font-bold text-[#A78BFA] hover:underline"
                                            >
                                                {replies === 1 ? '1 reply' : `${replies} replies`}
                                            </button>
                                        )}
                                    </div>

                                    {/* Hover actions */}
                                    <div className="flex items-center shrink-0 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition">
                                        {auth.user && !ended && (
                                            <button
                                                onClick={() => startReply(msg)}
                                                className="p-1 text-[#8A91A3] hover:text-[#A78BFA] transition"
                                                title={`Reply to ${msg.user.username}`}
                                                aria-label={`Reply to ${msg.user.username}`}
                                            >
                                                <CornerUpLeft className="w-3.5 h-3.5" />
                                            </button>
                                        )}
                                        {isModerator && (
                                            <button
                                                onClick={() => handleDeleteMessage(msg.id)}
                                                className="p-1 text-[#8A91A3] hover:text-[#F87171] transition"
                                                title="Delete Message"
                                                aria-label="Delete message"
                                            >
                                                <Trash2 className="w-3.5 h-3.5" />
                                            </button>
                                        )}
                                    </div>
                                </div>
                            </div>
                        );
                    })
                )}
            </div>

            {/* Thread: a message and its replies */}
            {thread && (
                <div className="absolute inset-0 z-10 bg-[#12141A] flex flex-col">
                    <div className="flex items-center justify-between px-4 py-2.5 border-b border-[#232733] bg-[#0D0F14]">
                        <span className="flex items-center gap-1.5 text-xs font-bold text-[#ECEEF3]">
                            <MessagesSquare className="w-3.5 h-3.5 text-[#A78BFA]" /> Thread
                        </span>
                        <button onClick={() => setThread(null)} className="p-1 text-[#8A91A3] hover:text-[#ECEEF3]" aria-label="Close thread">
                            <X className="w-4 h-4" />
                        </button>
                    </div>
                    <div className="flex-1 overflow-y-auto p-4 space-y-3 text-xs">
                        {thread.loading ? (
                            <p className="text-center text-[#8A91A3] py-6">Loading…</p>
                        ) : (
                            <>
                                {thread.root ? (
                                    <div className="pb-3 border-b border-[#1C1F28]">
                                        <p className="text-[10px] text-[#8A91A3] mb-0.5">{formatChatTime(thread.root.created_at)}</p>
                                        <span className="font-bold text-[#A78BFA] mr-1.5">{thread.root.user.username}:</span>
                                        <span className="text-[#ECEEF3] break-words">
                                            <ChatText text={thread.root.message} emotes={emoteMap} currentUsername={myUsername} />
                                        </span>
                                    </div>
                                ) : (
                                    <p className="pb-3 border-b border-[#1C1F28] text-[#8A91A3] italic">The original message was removed.</p>
                                )}
                                {thread.replies.length === 0 && <p className="text-[#8A91A3]">No replies yet.</p>}
                                {thread.replies.map((r) => (
                                    <div key={r.id} className="pl-3 border-l-2 border-[#232733]">
                                        <p className="text-[10px] text-[#8A91A3] mb-0.5">{formatChatTime(r.created_at)}</p>
                                        <span className="font-bold text-[#A78BFA] mr-1.5">{r.user.username}:</span>
                                        <span className="text-[#ECEEF3] break-words">
                                            <ChatText text={r.message} emotes={emoteMap} currentUsername={myUsername} />
                                        </span>
                                    </div>
                                ))}
                            </>
                        )}
                    </div>
                    {thread.root && auth.user && !ended && (
                        <div className="p-3 border-t border-[#232733]">
                            <button
                                onClick={() => startReply(thread.root!)}
                                className="w-full py-2 rounded-xl bg-[#7C3AED] text-white text-xs font-bold hover:bg-[#6D28D9] transition inline-flex items-center justify-center gap-1.5"
                            >
                                <CornerUpLeft className="w-3.5 h-3.5" /> Reply in thread
                            </button>
                        </div>
                    )}
                </div>
            )}

            {hasUnseen && (
                <button
                    type="button"
                    onClick={scrollToBottom}
                    className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#7C3AED] text-white text-xs font-bold shadow-lg hover:bg-[#6D28D9] transition"
                >
                    <ChevronDown className="w-3.5 h-3.5" />
                    New messages
                </button>
            )}
            </div>

            {notice && (
                <div className="px-4 py-2 bg-[#16A34A]/10 border-t border-[#16A34A]/20 text-[#4ADE80] text-xs font-semibold">
                    {notice}
                </div>
            )}

            {/* Error Notice */}
            {errorMessage && (
                <div className="px-4 py-2 bg-[#EF4444]/10 border-t border-[#EF4444]/20 text-[#F87171] text-xs font-semibold">
                    {errorMessage}
                </div>
            )}

            {/* Emote & Emoji Picker */}
            {showEmojiPicker && (
                <div className="px-3 py-2 bg-[#0D0F14] border-t border-[#232733] space-y-2">
                    {emotes.length > 0 && (
                        <div>
                            <p className="text-[10px] font-bold uppercase tracking-wide text-[#8A91A3] mb-1">{channel.name} emotes</p>
                            <div className="flex flex-wrap gap-1 max-h-28 overflow-y-auto">
                                {emotes.map((emote) => (
                                    <button
                                        key={emote.id}
                                        type="button"
                                        onClick={() => insertText(emote.code)}
                                        className="p-1 hover:bg-[#181B23] rounded-lg transition hover:scale-110"
                                        title={emote.code}
                                        aria-label={`Insert emote ${emote.code}`}
                                    >
                                        <img src={emote.url} alt={emote.code} className="h-7 w-7 object-contain" loading="lazy" />
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}
                    <div className="flex items-center gap-1.5 overflow-x-auto">
                        {COMMON_EMOJIS.map((emoji) => (
                            <button
                                key={emoji}
                                type="button"
                                onClick={() => setInputText((prev) => prev + emoji)}
                                className="p-1 hover:bg-[#181B23] rounded-lg text-base transition hover:scale-110"
                            >
                                {emoji}
                            </button>
                        ))}
                    </div>
                </div>
            )}

            {/* Input Bar */}
            <div className="p-3 border-t border-[#232733]">
                {ended ? (
                    <div className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-[#181B23] border border-[#232733] text-xs font-semibold text-[#9AA1B2]">
                        <Lock className="w-3.5 h-3.5 text-[#8A91A3]" />
                        <span>This stream has ended. Chat is read-only.</span>
                    </div>
                ) : auth.user ? (
                    <form onSubmit={handleSendMessage} className="space-y-2">
                        {replyTo && (
                            <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[#181B23] text-[11px] text-[#9AA1B2]">
                                <CornerUpLeft className="w-3 h-3 shrink-0 text-[#A78BFA]" />
                                <span className="flex-1 min-w-0 truncate">
                                    Replying to <span className="font-bold text-[#ECEEF3]">@{replyTo.user.username}</span>: {replyTo.message}
                                </span>
                                <button type="button" onClick={() => setReplyTo(null)} className="p-0.5 hover:text-[#ECEEF3]" aria-label="Cancel reply">
                                    <X className="w-3.5 h-3.5" />
                                </button>
                            </div>
                        )}
                        <div className="relative flex items-center">
                            {mentionSuggestions.length > 0 && (
                                <ul
                                    className="absolute bottom-full left-0 mb-1 w-56 bg-[#12141A] border border-[#232733] rounded-xl shadow-lg overflow-hidden z-20"
                                    role="listbox"
                                    aria-label="Mention someone"
                                >
                                    {mentionSuggestions.map((name, i) => (
                                        <li key={name} role="option" aria-selected={i === mentionIndex % mentionSuggestions.length}>
                                            <button
                                                type="button"
                                                onMouseDown={(e) => e.preventDefault()}
                                                onClick={() => completeMention(name)}
                                                className={`w-full text-left px-3 py-1.5 text-xs font-semibold ${
                                                    i === mentionIndex % mentionSuggestions.length ? 'bg-[#2A2140] text-[#A78BFA]' : 'text-[#ECEEF3] hover:bg-[#0D0F14]'
                                                }`}
                                            >
                                                @{name}
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            )}
                            <input
                                ref={inputRef}
                                onKeyDown={(e) => {
                                    if (e.key === 'Escape' && replyTo && mentionSuggestions.length === 0) {
                                        setReplyTo(null);
                                        return;
                                    }
                                    if (mentionSuggestions.length === 0) return;
                                    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                                        e.preventDefault();
                                        const step = e.key === 'ArrowDown' ? 1 : mentionSuggestions.length - 1;
                                        setMentionIndex((i) => (i + step) % mentionSuggestions.length);
                                    } else if (e.key === 'Tab' || e.key === 'Enter') {
                                        e.preventDefault();
                                        completeMention(mentionSuggestions[mentionIndex % mentionSuggestions.length]);
                                    }
                                }}
                                type="text"
                                placeholder={
                                    replyTo
                                        ? `Reply to @${replyTo.user.username}...`
                                        : channel.chat_followers_only
                                          ? 'Followers-only mode active...'
                                          : 'Send a message'
                                }
                                value={inputText}
                                onChange={(e) => {
                                    setInputText(e.target.value);
                                    setMentionIndex(0);
                                }}
                                className="w-full h-11 pl-3 pr-10 text-sm bg-[#0D0F14] border border-[#2A2F3C] rounded-[10px] focus:outline-none focus:border-[#7C3AED] focus:ring-2 focus:ring-[#7C3AED]/25 text-[#ECEEF3] placeholder-[#6F7689] transition"
                                maxLength={500}
                            />
                            <button
                                type="button"
                                onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                                aria-label="Emotes and emoji"
                                className="absolute right-3 text-[#9AA1B2] hover:text-[#ECEEF3] transition"
                            >
                                <Smile className="w-[18px] h-[18px]" />
                            </button>
                        </div>

                        <div className="flex items-center justify-between">
                            {footerStart ?? <span className="text-xs text-[#8A91A3]">Enter to send · @ to mention</span>}
                            <button
                                type="submit"
                                disabled={isSending || !inputText.trim()}
                                className="h-[34px] px-4 rounded-lg bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-bold text-sm disabled:opacity-50 transition"
                            >
                                Chat
                            </button>
                        </div>
                    </form>
                ) : (
                    <div className="text-center py-2">
                        <a
                            href="/login"
                            className="flex items-center justify-center w-full h-11 rounded-[10px] text-sm font-bold text-white hover:text-white bg-[#7C3AED] hover:bg-[#6D28D9] transition"
                        >
                            Log in to chat
                        </a>
                    </div>
                )}
            </div>
        </div>
    );
}
