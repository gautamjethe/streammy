import React from 'react';
import { Head, useForm, router } from '@inertiajs/react';
import { Channel } from '@/types';
import DashboardLayout from '@/Components/DashboardLayout';
import { Shield, Clock, Users, Ban, Trash2, Save } from 'lucide-react';

interface ChatModerationProps {
    channel: Channel;
    bannedUsers: Array<{
        id: number;
        user_id: number;
        reason: string;
        expires_at: string | null;
        user: { id: number; name: string; username: string };
        banned_by: { id: number; username: string };
    }>;
}

export default function ChatModeration({ channel, bannedUsers }: ChatModerationProps) {
    const { data, setData, post, processing } = useForm({
        chat_slow_mode: channel.chat_slow_mode || 0,
        chat_followers_only: channel.chat_followers_only || false,
        chat_emotes_only: channel.chat_emotes_only || false,
    });

    const submitSettings = (e: React.FormEvent) => {
        e.preventDefault();
        post('/dashboard/chat');
    };

    const handleUnban = async (userId: number) => {
        await fetch(`/api/channels/${channel.id}/moderate`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
            },
            body: JSON.stringify({ user_id: userId, action: 'unban' }),
        });
        router.reload();
    };

    return (
        <DashboardLayout title="Live Chat Moderation & Safety">
            <Head title="Chat Moderation" />

            <div className="space-y-8 max-w-4xl">
                {/* Chat Mode Toggles */}
                <div className="bg-white rounded-3xl border border-[#E9DDFB] p-6 md:p-8 shadow-sm space-y-6">
                    <div className="flex items-center gap-3 pb-4 border-b border-[#F5F0FF]">
                        <div className="p-2.5 rounded-xl bg-[#EDE3FF] text-[#7C3AED]">
                            <Shield className="w-5 h-5" />
                        </div>
                        <div>
                            <h2 className="text-lg font-extrabold text-[#211533]">Chat Room Rules & Modes</h2>
                            <p className="text-xs text-[#746783]">Protect your live stream from spam and raids.</p>
                        </div>
                    </div>

                    <form onSubmit={submitSettings} className="space-y-5">
                        {/* Slow Mode */}
                        <div className="flex items-center justify-between p-4 rounded-2xl bg-[#FAF8FF] border border-[#E9DDFB]">
                            <div className="flex items-center gap-3">
                                <Clock className="w-5 h-5 text-[#7C3AED]" />
                                <div>
                                    <h4 className="font-bold text-xs text-[#211533]">Slow Mode Delay</h4>
                                    <p className="text-[11px] text-[#746783]">
                                        Limit how frequently viewers can post messages in seconds.
                                    </p>
                                </div>
                            </div>
                            <select
                                value={data.chat_slow_mode}
                                onChange={(e) => setData('chat_slow_mode', parseInt(e.target.value))}
                                className="text-xs bg-white border border-[#E9DDFB] rounded-xl px-3 py-2 font-bold text-[#7C3AED] focus:ring-2 focus:ring-[#7C3AED]"
                            >
                                <option value="0">Off (No delay)</option>
                                <option value="3">3 seconds</option>
                                <option value="5">5 seconds</option>
                                <option value="10">10 seconds</option>
                                <option value="30">30 seconds</option>
                                <option value="60">60 seconds</option>
                            </select>
                        </div>

                        {/* Followers-Only Mode */}
                        <div className="flex items-center justify-between p-4 rounded-2xl bg-[#FAF8FF] border border-[#E9DDFB]">
                            <div className="flex items-center gap-3">
                                <Users className="w-5 h-5 text-[#9333EA]" />
                                <div>
                                    <h4 className="font-bold text-xs text-[#211533]">Followers-Only Chat</h4>
                                    <p className="text-[11px] text-[#746783]">
                                        Only accounts that follow your channel can participate in chat.
                                    </p>
                                </div>
                            </div>
                            <label className="relative inline-flex items-center cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={data.chat_followers_only}
                                    onChange={(e) => setData('chat_followers_only', e.target.checked)}
                                    className="sr-only peer"
                                />
                                <div className="w-11 h-6 bg-[#E9DDFB] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#7C3AED]" />
                            </label>
                        </div>

                        <div className="flex justify-end pt-2">
                            <button
                                type="submit"
                                disabled={processing}
                                className="flex items-center gap-2 px-6 py-2.5 bg-gradient-primary text-white text-xs font-bold rounded-xl shadow-md hover:opacity-95 disabled:opacity-50 transition"
                            >
                                <Save className="w-4 h-4" />
                                <span>Save Chat Settings</span>
                            </button>
                        </div>
                    </form>
                </div>

                {/* Banned Users & Timeouts */}
                <div className="bg-white rounded-3xl border border-[#E9DDFB] p-6 md:p-8 shadow-sm space-y-4">
                    <div className="flex items-center gap-3 pb-4 border-b border-[#F5F0FF]">
                        <div className="p-2.5 rounded-xl bg-[#EF4444]/10 text-[#EF4444]">
                            <Ban className="w-5 h-5" />
                        </div>
                        <div>
                            <h2 className="text-lg font-extrabold text-[#211533]">Banned & Timed-out Users ({bannedUsers.length})</h2>
                            <p className="text-xs text-[#746783]">View or lift chat restrictions.</p>
                        </div>
                    </div>

                    {bannedUsers.length === 0 ? (
                        <p className="text-xs text-[#9B91A7] text-center py-6">
                            No users are currently banned or timed out in this channel.
                        </p>
                    ) : (
                        <div className="divide-y divide-[#F5F0FF]">
                            {bannedUsers.map((b) => (
                                <div key={b.id} className="py-3 flex items-center justify-between">
                                    <div>
                                        <h4 className="font-bold text-xs text-[#211533]">@{b.user.username}</h4>
                                        <p className="text-[11px] text-[#746783]">
                                            Reason: {b.reason || 'Rule violation'} • {b.expires_at ? `Expires ${new Date(b.expires_at).toLocaleTimeString()}` : 'Permanent Ban'}
                                        </p>
                                    </div>
                                    <button
                                        onClick={() => handleUnban(b.user_id)}
                                        className="px-3 py-1 bg-[#16A34A]/10 text-[#16A34A] text-xs font-bold rounded-lg hover:bg-[#16A34A]/20 transition"
                                    >
                                        Unban
                                    </button>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </DashboardLayout>
    );
}
