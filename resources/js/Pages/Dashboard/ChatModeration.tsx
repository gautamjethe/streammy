import React, { useState } from 'react';
import { api, errorMessage } from '@/lib/http';
import { confirmDialog } from '@/Components/ConfirmModal';
import { Head, useForm, router } from '@inertiajs/react';
import { Channel } from '@/types';
import DashboardLayout from '@/Components/DashboardLayout';
import { Shield, Clock, Users, Ban, Trash2, Save, ShieldCheck, UserPlus } from 'lucide-react';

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
    moderators?: Array<{
        id: number;
        name: string;
        username: string;
        avatar_url?: string | null;
        added_at?: string | null;
    }>;
}

export default function ChatModeration({ channel, bannedUsers, moderators = [] }: ChatModerationProps) {
    const [modUsername, setModUsername] = useState('');
    const [modBusy, setModBusy] = useState(false);
    const [modError, setModError] = useState<string | null>(null);

    const addModerator = async (e: React.FormEvent) => {
        e.preventDefault();
        const username = modUsername.trim().replace(/^@/, '');
        if (!username) return;
        setModBusy(true);
        setModError(null);
        try {
            await api(`/api/channels/${channel.id}/moderators`, { body: { username } });
            setModUsername('');
            router.reload({ only: ['moderators', 'bannedUsers'] });
        } catch (err) {
            setModError(errorMessage(err));
        } finally {
            setModBusy(false);
        }
    };

    const removeModerator = async (userId: number, username: string) => {
        const ok = await confirmDialog({
            title: `Remove @${username} as a moderator?`,
            message: 'They will no longer be able to delete messages or time out viewers in your chat.',
            confirmText: 'Remove',
            variant: 'danger',
        });
        if (!ok) return;
        setModError(null);
        try {
            await api(`/api/channels/${channel.id}/moderators/${userId}`, { method: 'DELETE' });
            router.reload({ only: ['moderators'] });
        } catch (err) {
            setModError(errorMessage(err));
        }
    };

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
                <div className="bg-[#12141A] rounded-2xl border border-[#232733] p-6 md:p-8 shadow-sm space-y-6">
                    <div className="flex items-center gap-3 pb-4 border-b border-[#1C1F28]">
                        <div className="p-2.5 rounded-xl bg-[#2A2140] text-[#A78BFA]">
                            <Shield className="w-5 h-5" />
                        </div>
                        <div>
                            <h2 className="text-lg font-bold text-[#ECEEF3]">Chat Room Rules & Modes</h2>
                            <p className="text-xs text-[#9AA1B2]">Protect your live stream from spam and raids.</p>
                        </div>
                    </div>

                    <form onSubmit={submitSettings} className="space-y-5">
                        {/* Slow Mode */}
                        <div className="flex items-center justify-between p-4 rounded-2xl bg-[#0D0F14] border border-[#232733]">
                            <div className="flex items-center gap-3">
                                <Clock className="w-5 h-5 text-[#A78BFA]" />
                                <div>
                                    <h4 className="font-bold text-xs text-[#ECEEF3]">Slow Mode Delay</h4>
                                    <p className="text-[11px] text-[#9AA1B2]">
                                        Limit how frequently viewers can post messages in seconds.
                                    </p>
                                </div>
                            </div>
                            <select
                                value={data.chat_slow_mode}
                                onChange={(e) => setData('chat_slow_mode', parseInt(e.target.value))}
                                className="text-xs bg-[#12141A] border border-[#232733] rounded-xl px-3 py-2 font-bold text-[#A78BFA] focus:ring-2 focus:ring-[#7C3AED]"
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
                        <div className="flex items-center justify-between p-4 rounded-2xl bg-[#0D0F14] border border-[#232733]">
                            <div className="flex items-center gap-3">
                                <Users className="w-5 h-5 text-[#C084FC]" />
                                <div>
                                    <h4 className="font-bold text-xs text-[#ECEEF3]">Followers-Only Chat</h4>
                                    <p className="text-[11px] text-[#9AA1B2]">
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
                                <div className="w-11 h-6 bg-[#232733] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#7C3AED]" />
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

                {/* Moderators */}
                <div className="bg-[#12141A] rounded-2xl border border-[#232733] p-6 md:p-8 shadow-sm space-y-4">
                    <div className="flex items-center gap-3 pb-4 border-b border-[#1C1F28]">
                        <div className="p-2.5 rounded-xl bg-[#16A34A]/10 text-[#4ADE80]">
                            <ShieldCheck className="w-5 h-5" />
                        </div>
                        <div>
                            <h2 className="text-lg font-bold text-[#ECEEF3]">Moderators ({moderators.length})</h2>
                            <p className="text-xs text-[#9AA1B2]">
                                Moderators can delete messages and time out or ban viewers in your chat. Slow mode and followers-only don't apply to them.
                            </p>
                        </div>
                    </div>

                    <form onSubmit={addModerator} className="flex flex-col sm:flex-row gap-2">
                        <label htmlFor="mod-username" className="sr-only">Username</label>
                        <input
                            id="mod-username"
                            type="text"
                            value={modUsername}
                            onChange={(e) => setModUsername(e.target.value)}
                            placeholder="Username, e.g. @viewer123"
                            autoComplete="off"
                            className="flex-1 text-xs bg-[#0D0F14] border border-[#232733] rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#7C3AED]"
                        />
                        <button
                            type="submit"
                            disabled={modBusy || !modUsername.trim()}
                            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-gradient-primary text-white text-xs font-bold rounded-xl shadow-md disabled:opacity-50 transition"
                        >
                            <UserPlus className="w-4 h-4" />
                            {modBusy ? 'Adding…' : 'Add moderator'}
                        </button>
                    </form>
                    {modError && <p className="text-xs font-semibold text-[#F87171]">{modError}</p>}

                    {moderators.length === 0 ? (
                        <p className="text-xs text-[#8A91A3] text-center py-4">
                            No moderators yet. Add one above, or click a name in your live chat and choose Mod.
                        </p>
                    ) : (
                        <div className="divide-y divide-[#1C1F28]">
                            {moderators.map((m) => (
                                <div key={m.id} className="py-3 flex items-center justify-between gap-3">
                                    <div className="flex items-center gap-3 min-w-0">
                                        <div className="w-8 h-8 rounded-lg bg-[#2A2140] text-[#A78BFA] flex items-center justify-center font-bold text-xs shrink-0 overflow-hidden">
                                            {m.avatar_url ? <img src={m.avatar_url} alt="" className="w-full h-full object-cover" /> : m.name.charAt(0).toUpperCase()}
                                        </div>
                                        <div className="min-w-0">
                                            <h4 className="font-bold text-xs text-[#ECEEF3] truncate">{m.name}</h4>
                                            <p className="text-[11px] text-[#9AA1B2] truncate">
                                                @{m.username}
                                                {m.added_at && ` • added ${new Date(m.added_at).toLocaleDateString()}`}
                                            </p>
                                        </div>
                                    </div>
                                    <button
                                        onClick={() => removeModerator(m.id, m.username)}
                                        className="px-3 py-1 bg-[#EF4444]/10 text-[#F87171] text-xs font-bold rounded-lg hover:bg-[#EF4444]/20 transition shrink-0"
                                    >
                                        Remove
                                    </button>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {/* Banned Users & Timeouts */}
                <div className="bg-[#12141A] rounded-2xl border border-[#232733] p-6 md:p-8 shadow-sm space-y-4">
                    <div className="flex items-center gap-3 pb-4 border-b border-[#1C1F28]">
                        <div className="p-2.5 rounded-xl bg-[#EF4444]/10 text-[#F87171]">
                            <Ban className="w-5 h-5" />
                        </div>
                        <div>
                            <h2 className="text-lg font-bold text-[#ECEEF3]">Banned & Timed-out Users ({bannedUsers.length})</h2>
                            <p className="text-xs text-[#9AA1B2]">View or lift chat restrictions.</p>
                        </div>
                    </div>

                    {bannedUsers.length === 0 ? (
                        <p className="text-xs text-[#8A91A3] text-center py-6">
                            No users are currently banned or timed out in this channel.
                        </p>
                    ) : (
                        <div className="divide-y divide-[#1C1F28]">
                            {bannedUsers.map((b) => (
                                <div key={b.id} className="py-3 flex items-center justify-between">
                                    <div>
                                        <h4 className="font-bold text-xs text-[#ECEEF3]">@{b.user.username}</h4>
                                        <p className="text-[11px] text-[#9AA1B2]">
                                            Reason: {b.reason || 'Rule violation'} • {b.expires_at ? `Expires ${new Date(b.expires_at).toLocaleTimeString()}` : 'Permanent Ban'}
                                        </p>
                                    </div>
                                    <button
                                        onClick={() => handleUnban(b.user_id)}
                                        className="px-3 py-1 bg-[#16A34A]/10 text-[#4ADE80] text-xs font-bold rounded-lg hover:bg-[#16A34A]/20 transition"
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
