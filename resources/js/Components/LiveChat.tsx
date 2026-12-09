import React, { useEffect, useRef, useState } from 'react';
import { usePage } from '@inertiajs/react';
import { PageProps, ChatMessage, Channel } from '@/types';
import { getEcho, joinChannel, leaveChannel } from '@/echo';
import { api, errorMessage as describeError } from '@/lib/http';
import {
    Send,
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
} from 'lucide-react';

interface LiveChatProps {
    streamId: number;
    channel: Channel;
    initialMessages?: ChatMessage[];
    isModerator?: boolean;
    /** Broadcast finished: chat stays visible but nobody can post */
    isEnded?: boolean;
}

const MAX_MESSAGES = 300;
const COMMON_EMOJIS = ['🔥', '🎮', '💜', '⚡', '👏', '😂', '🎉', '❤️', '🚀', '💯'];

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
}: LiveChatProps) {
    const { auth, reverb } = usePage<PageProps>().props;
    const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
    const [inputText, setInputText] = useState('');
    const [showEmojiPicker, setShowEmojiPicker] = useState(false);
    const [isSending, setIsSending] = useState(false);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [notice, setNotice] = useState<string | null>(null);
    const [selectedUserForMod, setSelectedUserForMod] = useState<{ id: number; name: string } | null>(null);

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
            .listen('.message.sent', (e: { message: ChatMessage }) => addMessage(e.message))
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
                body: JSON.stringify({ message: inputText }),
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
                setInputText('');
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
        <div className="flex flex-col h-full bg-white rounded-2xl border border-[#E9DDFB] shadow-lg overflow-hidden">
            {/* Chat Header */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-[#E9DDFB] bg-[#FAF8FF]">
                <div className="flex items-center gap-2">
                    <MessageSquare className="w-4 h-4 text-[#7C3AED]" />
                    <span className="font-bold text-sm text-[#211533]">Stream Chat</span>
                </div>

                <div className="flex items-center gap-2 text-xs text-[#746783]">
                    {(channel.chat_slow_mode ?? 0) > 0 && (
                        <span className="flex items-center gap-1 bg-[#EDE3FF] text-[#7C3AED] px-2 py-0.5 rounded-full font-semibold">
                            <Clock className="w-3 h-3" />
                            {channel.chat_slow_mode}s
                        </span>
                    )}
                    {channel.chat_followers_only && (
                        <span className="flex items-center gap-1 bg-[#EDE3FF] text-[#7C3AED] px-2 py-0.5 rounded-full font-semibold">
                            <Users className="w-3 h-3" />
                            Followers Only
                        </span>
                    )}
                </div>
            </div>

            {/* Moderation Modal / Quick Popup */}
            {selectedUserForMod && isModerator && (
                <div className="bg-[#FAF8FF] border-b border-[#E9DDFB] p-3 text-xs flex items-center justify-between animate-in slide-in-from-top-2">
                    <div>
                        <span className="font-bold text-[#211533]">Moderate: </span>
                        <span className="text-[#7C3AED] font-semibold">@{selectedUserForMod.name}</span>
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
                                className="px-2 py-1 bg-[#F59E0B]/10 text-[#B45309] font-bold rounded hover:bg-[#F59E0B]/20 transition"
                                title={`Time out for ${t.label}`}
                            >
                                {t.label}
                            </button>
                        ))}
                        {isBroadcaster && (
                            <button
                                onClick={handleMakeModerator}
                                className="px-2 py-1 bg-[#16A34A]/10 text-[#16A34A] font-bold rounded hover:bg-[#16A34A]/20 transition inline-flex items-center gap-1"
                            >
                                <UserPlus className="w-3 h-3" />
                                Mod
                            </button>
                        )}
                        <button
                            onClick={() => handleModerateUser('ban')}
                            className="px-2 py-1 bg-[#EF4444]/10 text-[#EF4444] font-bold rounded hover:bg-[#EF4444]/20 transition"
                        >
                            Ban User
                        </button>
                        <button
                            onClick={() => setSelectedUserForMod(null)}
                            className="px-2 py-1 text-[#9B91A7] hover:text-[#211533]"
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
                className="absolute inset-0 p-4 overflow-y-auto space-y-3 font-sans text-xs"
            >
                {messages.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-center text-[#9B91A7] py-8">
                        <MessageSquare className="w-8 h-8 mb-2 stroke-1 text-[#C084FC]" />
                        <p className="font-semibold text-sm text-[#746783]">Welcome to the chat room!</p>
                        <p className="text-xs">Say hello and start the conversation.</p>
                    </div>
                ) : (
                    messages.map((msg) => (
                        <div
                            key={msg.id}
                            className={`group flex items-start gap-2 leading-relaxed -mx-2 px-2 py-1 rounded-lg transition ${
                                msg.is_highlighted
                                    ? 'bg-gradient-to-r from-[#EDE3FF] to-[#FDF2F8] border-l-4 border-[#7C3AED] py-2'
                                    : 'hover:bg-[#FAF8FF]'
                            }`}
                            title={msg.is_highlighted ? 'Highlighted with channel points' : undefined}
                        >
                            <time
                                dateTime={msg.created_at}
                                title={new Date(msg.created_at).toLocaleString()}
                                className="shrink-0 mt-[3px] text-[10px] tabular-nums text-[#9B91A7]"
                            >
                                {formatChatTime(msg.created_at)}
                            </time>

                            {/* Badges */}
                            <span className="inline-flex items-center gap-1 shrink-0 mt-0.5">
                                {msg.badge === 'broadcaster' && (
                                    <span
                                        className="inline-flex items-center justify-center p-0.5 bg-[#EF4444] text-white rounded text-[10px]"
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
                                        if (isModerator && msg.user.id !== auth.user?.id) {
                                            setSelectedUserForMod({ id: msg.user.id, name: msg.user.username });
                                        }
                                    }}
                                    className={`font-bold hover:underline mr-1.5 ${
                                        msg.badge === 'broadcaster'
                                            ? 'text-[#EF4444]'
                                            : msg.badge === 'moderator'
                                            ? 'text-[#16A34A]'
                                            : 'text-[#7C3AED]'
                                    }`}
                                >
                                    {msg.user.username}:
                                </button>
                                <span className="text-[#211533] break-words">{msg.message}</span>
                            </div>

                            {/* Moderator Quick Delete */}
                            {isModerator && (
                                <button
                                    onClick={() => handleDeleteMessage(msg.id)}
                                    className="opacity-0 group-hover:opacity-100 p-1 text-[#9B91A7] hover:text-[#EF4444] transition shrink-0"
                                    title="Delete Message"
                                >
                                    <Trash2 className="w-3.5 h-3.5" />
                                </button>
                            )}
                        </div>
                    ))
                )}
            </div>

            {hasUnseen && (
                <button
                    type="button"
                    onClick={scrollToBottom}
                    className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#7C3AED] text-white text-xs font-bold shadow-lg shadow-[#7C3AED]/30 hover:bg-[#6D28D9] transition"
                >
                    <ChevronDown className="w-3.5 h-3.5" />
                    New messages
                </button>
            )}
            </div>

            {notice && (
                <div className="px-4 py-2 bg-[#16A34A]/10 border-t border-[#16A34A]/20 text-[#16A34A] text-xs font-semibold">
                    {notice}
                </div>
            )}

            {/* Error Notice */}
            {errorMessage && (
                <div className="px-4 py-2 bg-[#EF4444]/10 border-t border-[#EF4444]/20 text-[#EF4444] text-xs font-semibold">
                    {errorMessage}
                </div>
            )}

            {/* Emoji Quick Bar */}
            {showEmojiPicker && (
                <div className="px-3 py-2 bg-[#FAF8FF] border-t border-[#E9DDFB] flex items-center gap-1.5 overflow-x-auto">
                    {COMMON_EMOJIS.map((emoji) => (
                        <button
                            key={emoji}
                            type="button"
                            onClick={() => setInputText((prev) => prev + emoji)}
                            className="p-1 hover:bg-white rounded-lg text-base transition hover:scale-110"
                        >
                            {emoji}
                        </button>
                    ))}
                </div>
            )}

            {/* Input Bar */}
            <div className="p-3 border-t border-[#E9DDFB] bg-white">
                {ended ? (
                    <div className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-[#F5F0FF] border border-[#E9DDFB] text-xs font-semibold text-[#746783]">
                        <Lock className="w-3.5 h-3.5 text-[#9B91A7]" />
                        <span>This stream has ended. Chat is read-only.</span>
                    </div>
                ) : auth.user ? (
                    <form onSubmit={handleSendMessage} className="space-y-2">
                        <div className="relative flex items-center">
                            <input
                                type="text"
                                placeholder={
                                    channel.chat_followers_only
                                        ? 'Followers-only mode active...'
                                        : 'Send a message in chat...'
                                }
                                value={inputText}
                                onChange={(e) => setInputText(e.target.value)}
                                className="w-full pl-3 pr-10 py-2.5 text-xs bg-[#FAF8FF] border border-[#E9DDFB] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#7C3AED] text-[#211533] transition"
                                maxLength={500}
                            />
                            <button
                                type="button"
                                onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                                className="absolute right-2.5 text-[#9B91A7] hover:text-[#7C3AED] transition"
                            >
                                <Smile className="w-4 h-4" />
                            </button>
                        </div>

                        <div className="flex items-center justify-between">
                            <span className="text-[10px] text-[#9B91A7]">
                                Press Enter to send • 500 chars max
                            </span>
                            <button
                                type="submit"
                                disabled={isSending || !inputText.trim()}
                                className="flex items-center gap-1.5 px-3 py-1.5 bg-gradient-primary text-white rounded-xl text-xs font-bold shadow-md shadow-[#7C3AED]/20 hover:opacity-95 disabled:opacity-50 transition"
                            >
                                <Send className="w-3.5 h-3.5" />
                                <span>Chat</span>
                            </button>
                        </div>
                    </form>
                ) : (
                    <div className="text-center py-2">
                        <a
                            href="/login"
                            className="inline-block w-full py-2 px-3 text-xs font-bold text-white bg-gradient-primary rounded-xl shadow-md hover:opacity-95 transition"
                        >
                            Log In to Chat
                        </a>
                    </div>
                )}
            </div>
        </div>
    );
}
