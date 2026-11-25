import React, { useEffect, useRef, useState } from 'react';
import { usePage } from '@inertiajs/react';
import { PageProps, ChatMessage, Channel } from '@/types';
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
} from 'lucide-react';

interface LiveChatProps {
    streamId: number;
    channel: Channel;
    initialMessages?: ChatMessage[];
    isModerator?: boolean;
}

const COMMON_EMOJIS = ['🔥', '🎮', '💜', '⚡', '👏', '😂', '🎉', '❤️', '🚀', '💯'];

export default function LiveChat({
    streamId,
    channel,
    initialMessages = [],
    isModerator = false,
}: LiveChatProps) {
    const { auth } = usePage<PageProps>().props;
    const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
    const [inputText, setInputText] = useState('');
    const [showEmojiPicker, setShowEmojiPicker] = useState(false);
    const [isSending, setIsSending] = useState(false);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [selectedUserForMod, setSelectedUserForMod] = useState<{ id: number; name: string } | null>(null);

    const chatContainerRef = useRef<HTMLDivElement | null>(null);

    // Auto-scroll to bottom on new messages
    const scrollToBottom = () => {
        if (chatContainerRef.current) {
            chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
        }
    };

    useEffect(() => {
        scrollToBottom();
    }, [messages]);

    // Periodically sync new messages if WebSockets aren't active
    useEffect(() => {
        const interval = setInterval(async () => {
            try {
                const response = await fetch(`/api/streams/${streamId}/messages`);
                if (response.ok) {
                    const data = await response.json();
                    setMessages(data);
                }
            } catch (err) {
                // background silent sync
            }
        }, 3000);

        return () => clearInterval(interval);
    }, [streamId]);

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
                setErrorMessage(data.message || 'Failed to send message.');
            } else {
                setMessages((prev) => [...prev, data]);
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
            const res = await fetch(`/api/channels/${channel.id}/moderate`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
                },
                body: JSON.stringify({
                    user_id: selectedUserForMod.id,
                    action,
                    duration_minutes: durationMinutes,
                }),
            });

            if (res.ok) {
                // remove target's messages from view
                setMessages((prev) => prev.filter((m) => m.user.id !== selectedUserForMod.id));
                setSelectedUserForMod(null);
            }
        } catch (e) {
            console.error('Moderation error', e);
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
                    {channel.chat_slow_mode > 0 && (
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
                    <div className="flex items-center gap-2">
                        <button
                            onClick={() => handleModerateUser('timeout', 10)}
                            className="px-2 py-1 bg-[#F59E0B]/10 text-[#F59E0B] font-bold rounded hover:bg-[#F59E0B]/20 transition"
                        >
                            Timeout 10m
                        </button>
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
            <div
                ref={chatContainerRef}
                className="flex-1 p-4 overflow-y-auto space-y-3 font-sans text-xs scroll-smooth"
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
                            className="group flex items-start gap-2 leading-relaxed hover:bg-[#FAF8FF] -mx-2 px-2 py-1 rounded-lg transition"
                        >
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
                {auth.user ? (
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
