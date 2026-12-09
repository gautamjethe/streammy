import React, { useState } from 'react';
import { Head, router, useForm } from '@inertiajs/react';
import DashboardLayout from '@/Components/DashboardLayout';
import { confirmDialog } from '@/Components/ConfirmModal';
import { ChannelRewardItem } from '@/types';
import { Sparkles, Gift, Plus, Pencil, Trash2, Check, X, Copy, RefreshCw, MonitorPlay, Save, Clock } from 'lucide-react';

interface RedemptionUser {
    id: number;
    name: string;
    username: string;
    avatar_url?: string | null;
}

interface Redemption {
    id: number;
    reward_title: string;
    cost: number;
    user_input: string | null;
    status: 'pending' | 'fulfilled' | 'rejected';
    created_at: string;
    resolved_at: string | null;
    user: RedemptionUser | null;
}

interface Props {
    channel: {
        id: number;
        name: string;
        slug: string;
        points_enabled: boolean;
        points_name: string;
        points_per_interval: number;
    };
    rewards: ChannelRewardItem[];
    pendingRedemptions: Redemption[];
    recentRedemptions: Redemption[];
    overlayUrl: string;
    watchIntervalMinutes: number;
}

type RewardForm = {
    title: string;
    description: string;
    cost: number;
    requires_input: boolean;
    input_prompt: string;
    cooldown_seconds: number;
    is_enabled: boolean;
    color: string;
};

const emptyReward: RewardForm = {
    title: '',
    description: '',
    cost: 500,
    requires_input: false,
    input_prompt: '',
    cooldown_seconds: 0,
    is_enabled: true,
    color: '#7C3AED',
};

const inputClass =
    'w-full text-xs bg-[#FAF8FF] border border-[#E9DDFB] rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#7C3AED]';
const labelClass = 'block text-[11px] font-bold text-[#746783] uppercase tracking-wider mb-1.5';
const cardClass = 'bg-white rounded-3xl border border-[#E9DDFB] p-6 md:p-8 shadow-sm space-y-5';

function timeAgo(iso: string | null): string {
    if (!iso) return '';
    const seconds = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
    if (seconds < 60) return 'just now';
    if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
    if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
    return new Date(iso).toLocaleDateString();
}

export default function ChannelPoints({ channel, rewards, pendingRedemptions, recentRedemptions, overlayUrl, watchIntervalMinutes }: Props) {
    const settings = useForm({
        points_enabled: channel.points_enabled,
        points_name: channel.points_name,
        points_per_interval: channel.points_per_interval,
    });

    // null = closed, 'new' = creating, number = editing that reward
    const [editing, setEditing] = useState<null | 'new' | number>(null);
    const rewardForm = useForm<RewardForm>(emptyReward);
    const editingReward = typeof editing === 'number' ? rewards.find((r) => r.id === editing) : undefined;
    const [copied, setCopied] = useState(false);

    const openNew = () => {
        rewardForm.clearErrors();
        rewardForm.setData(emptyReward);
        setEditing('new');
    };

    const openEdit = (r: ChannelRewardItem) => {
        rewardForm.clearErrors();
        rewardForm.setData({
            title: r.title,
            description: r.description ?? '',
            cost: r.cost,
            requires_input: r.requires_input,
            input_prompt: r.input_prompt ?? '',
            cooldown_seconds: r.cooldown_seconds,
            is_enabled: r.is_enabled ?? true,
            color: r.color || '#7C3AED',
        });
        setEditing(r.id);
    };

    const saveReward = (e: React.FormEvent) => {
        e.preventDefault();
        const options = { preserveScroll: true, onSuccess: () => setEditing(null) };
        if (editing === 'new') rewardForm.post('/dashboard/channel-points/rewards', options);
        else if (typeof editing === 'number') rewardForm.put(`/dashboard/channel-points/rewards/${editing}`, options);
    };

    const deleteReward = async (r: ChannelRewardItem) => {
        const ok = await confirmDialog({
            title: `Delete "${r.title}"?`,
            message: 'Viewers will no longer be able to redeem it. Redemptions already in your queue stay there.',
            confirmText: 'Delete',
            variant: 'danger',
        });
        if (ok) router.delete(`/dashboard/channel-points/rewards/${r.id}`, { preserveScroll: true });
    };

    const toggleReward = (r: ChannelRewardItem) => {
        router.put(
            `/dashboard/channel-points/rewards/${r.id}`,
            {
                title: r.title,
                description: r.description ?? '',
                cost: r.cost,
                requires_input: r.requires_input,
                input_prompt: r.input_prompt ?? '',
                cooldown_seconds: r.cooldown_seconds,
                is_enabled: !(r.is_enabled ?? true),
                color: r.color || '#7C3AED',
            },
            { preserveScroll: true },
        );
    };

    const resolveRedemption = async (r: Redemption, action: 'fulfil' | 'reject') => {
        if (action === 'reject') {
            const ok = await confirmDialog({
                title: 'Reject this redemption?',
                message: `${r.user?.name ?? 'The viewer'} gets their ${r.cost.toLocaleString()} ${channel.points_name} back.`,
                confirmText: 'Reject & refund',
                variant: 'danger',
            });
            if (!ok) return;
        }
        router.post(`/dashboard/channel-points/redemptions/${r.id}/${action}`, {}, { preserveScroll: true });
    };

    const copyOverlay = async () => {
        try {
            await navigator.clipboard.writeText(overlayUrl);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch {
            window.prompt('Copy the overlay URL', overlayUrl);
        }
    };

    const resetOverlay = async () => {
        const ok = await confirmDialog({
            title: 'Create a new overlay URL?',
            message: 'The current URL stops working right away. Paste the new one into your OBS browser source.',
            confirmText: 'Create new URL',
            variant: 'danger',
        });
        if (ok) router.post('/dashboard/channel-points/overlay/reset', {}, { preserveScroll: true });
    };

    const isHighlightReward = editingReward?.type === 'highlight_message';

    return (
        <DashboardLayout title="Channel Points & Rewards">
            <Head title="Channel Points" />

            <div className="space-y-8 max-w-5xl">
                {/* Redemption queue */}
                <section className={cardClass} aria-labelledby="queue-heading">
                    <div className="flex items-center gap-3 pb-4 border-b border-[#F5F0FF]">
                        <div className="p-2.5 rounded-xl bg-[#F59E0B]/10 text-[#B45309]">
                            <Gift className="w-5 h-5" />
                        </div>
                        <div>
                            <h2 id="queue-heading" className="text-lg font-extrabold text-[#211533]">
                                Redemption queue ({pendingRedemptions.length})
                            </h2>
                            <p className="text-xs text-[#746783]">
                                Mark a request done when you've handled it, or reject it to refund the viewer.
                            </p>
                        </div>
                    </div>

                    {pendingRedemptions.length === 0 ? (
                        <p className="text-xs text-[#9B91A7] text-center py-4">Nothing waiting. New requests show up here and in your stream panel.</p>
                    ) : (
                        <ul className="divide-y divide-[#F5F0FF]">
                            {pendingRedemptions.map((r) => (
                                <li key={r.id} className="py-3 flex flex-col sm:flex-row sm:items-center gap-3">
                                    <div className="flex-1 min-w-0">
                                        <p className="text-xs text-[#211533]">
                                            <span className="font-bold">{r.user?.name ?? 'Deleted user'}</span>
                                            <span className="text-[#746783]"> redeemed </span>
                                            <span className="font-bold text-[#7C3AED]">{r.reward_title}</span>
                                            <span className="text-[#9B91A7]"> · {r.cost.toLocaleString()} · {timeAgo(r.created_at)}</span>
                                        </p>
                                        {r.user_input && (
                                            <p className="mt-1 text-xs text-[#211533] bg-[#FAF8FF] border border-[#E9DDFB] rounded-lg px-3 py-2 break-words">
                                                {r.user_input}
                                            </p>
                                        )}
                                    </div>
                                    <div className="flex gap-2 shrink-0">
                                        <button
                                            onClick={() => resolveRedemption(r, 'fulfil')}
                                            className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#16A34A]/10 text-[#16A34A] text-xs font-bold rounded-lg hover:bg-[#16A34A]/20 transition"
                                        >
                                            <Check className="w-3.5 h-3.5" /> Done
                                        </button>
                                        <button
                                            onClick={() => resolveRedemption(r, 'reject')}
                                            className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#EF4444]/10 text-[#EF4444] text-xs font-bold rounded-lg hover:bg-[#EF4444]/20 transition"
                                        >
                                            <X className="w-3.5 h-3.5" /> Reject
                                        </button>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    )}
                </section>

                {/* Rewards */}
                <section className={cardClass} aria-labelledby="rewards-heading">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#F5F0FF]">
                        <div className="flex items-center gap-3">
                            <div className="p-2.5 rounded-xl bg-[#EDE3FF] text-[#7C3AED]">
                                <Sparkles className="w-5 h-5" />
                            </div>
                            <div>
                                <h2 id="rewards-heading" className="text-lg font-extrabold text-[#211533]">Rewards</h2>
                                <p className="text-xs text-[#746783]">What viewers can spend their {channel.points_name} on, e.g. "Choose the next song".</p>
                            </div>
                        </div>
                        {editing === null && (
                            <button
                                onClick={openNew}
                                className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-gradient-primary text-white text-xs font-bold rounded-xl shadow-md"
                            >
                                <Plus className="w-4 h-4" /> New reward
                            </button>
                        )}
                    </div>

                    {editing !== null && (
                        <form onSubmit={saveReward} className="bg-[#FAF8FF] border border-[#E9DDFB] rounded-2xl p-5 space-y-4">
                            <h3 className="font-extrabold text-sm text-[#211533]">{editing === 'new' ? 'New reward' : `Edit "${editingReward?.title}"`}</h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label htmlFor="r-title" className={labelClass}>Title</label>
                                    <input id="r-title" className={inputClass} value={rewardForm.data.title} maxLength={60}
                                        onChange={(e) => rewardForm.setData('title', e.target.value)} placeholder="Choose the next song" required />
                                    {rewardForm.errors.title && <p className="text-[11px] text-[#EF4444] mt-1">{rewardForm.errors.title}</p>}
                                </div>
                                <div>
                                    <label htmlFor="r-cost" className={labelClass}>Cost ({channel.points_name})</label>
                                    <input id="r-cost" type="number" min={1} className={inputClass} value={rewardForm.data.cost}
                                        onChange={(e) => rewardForm.setData('cost', Number(e.target.value))} required />
                                    {rewardForm.errors.cost && <p className="text-[11px] text-[#EF4444] mt-1">{rewardForm.errors.cost}</p>}
                                </div>
                                <div className="md:col-span-2">
                                    <label htmlFor="r-desc" className={labelClass}>Description (optional)</label>
                                    <input id="r-desc" className={inputClass} value={rewardForm.data.description} maxLength={200}
                                        onChange={(e) => rewardForm.setData('description', e.target.value)} />
                                </div>
                                <div>
                                    <label htmlFor="r-cooldown" className={labelClass}>Cooldown (seconds)</label>
                                    <input id="r-cooldown" type="number" min={0} max={86400} className={inputClass} value={rewardForm.data.cooldown_seconds}
                                        onChange={(e) => rewardForm.setData('cooldown_seconds', Number(e.target.value))} />
                                    <p className="text-[11px] text-[#9B91A7] mt-1">How long before anyone can redeem it again. 0 = no wait.</p>
                                </div>
                                <div>
                                    <label htmlFor="r-color" className={labelClass}>Color</label>
                                    <div className="flex items-center gap-2">
                                        <input id="r-color" type="color" value={rewardForm.data.color}
                                            onChange={(e) => rewardForm.setData('color', e.target.value.toUpperCase())}
                                            className="w-10 h-10 rounded-lg border border-[#E9DDFB] bg-white cursor-pointer" />
                                        <span className="text-xs font-mono text-[#746783]">{rewardForm.data.color}</span>
                                    </div>
                                </div>
                                {!isHighlightReward && (
                                    <label className="flex items-center gap-2 text-xs font-semibold text-[#211533]">
                                        <input type="checkbox" checked={rewardForm.data.requires_input}
                                            onChange={(e) => rewardForm.setData('requires_input', e.target.checked)}
                                            className="rounded border-[#E9DDFB] text-[#7C3AED] focus:ring-[#7C3AED]" />
                                        Viewer must type something (e.g. a song name)
                                    </label>
                                )}
                                {(rewardForm.data.requires_input || isHighlightReward) && (
                                    <div>
                                        <label htmlFor="r-prompt" className={labelClass}>Prompt shown to the viewer</label>
                                        <input id="r-prompt" className={inputClass} value={rewardForm.data.input_prompt} maxLength={100}
                                            onChange={(e) => rewardForm.setData('input_prompt', e.target.value)} placeholder="Song name and artist" />
                                    </div>
                                )}
                                <label className="flex items-center gap-2 text-xs font-semibold text-[#211533]">
                                    <input type="checkbox" checked={rewardForm.data.is_enabled}
                                        onChange={(e) => rewardForm.setData('is_enabled', e.target.checked)}
                                        className="rounded border-[#E9DDFB] text-[#7C3AED] focus:ring-[#7C3AED]" />
                                    Available to viewers
                                </label>
                            </div>
                            <div className="flex justify-end gap-2">
                                <button type="button" onClick={() => setEditing(null)}
                                    className="px-4 py-2 text-xs font-bold text-[#746783] rounded-xl hover:bg-white transition">
                                    Cancel
                                </button>
                                <button type="submit" disabled={rewardForm.processing}
                                    className="inline-flex items-center gap-2 px-5 py-2 bg-gradient-primary text-white text-xs font-bold rounded-xl shadow-md disabled:opacity-50">
                                    <Save className="w-4 h-4" /> {editing === 'new' ? 'Create reward' : 'Save reward'}
                                </button>
                            </div>
                        </form>
                    )}

                    {rewards.length === 0 ? (
                        <p className="text-xs text-[#9B91A7] text-center py-4">No rewards yet.</p>
                    ) : (
                        <ul className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            {rewards.map((r) => {
                                const enabled = r.is_enabled ?? true;
                                return (
                                    <li key={r.id} className={`flex gap-3 p-4 rounded-2xl border border-[#E9DDFB] ${enabled ? 'bg-white' : 'bg-[#FAF8FF] opacity-70'}`}>
                                        <span className="w-1.5 rounded-full shrink-0" style={{ backgroundColor: r.color || '#7C3AED' }} aria-hidden />
                                        <div className="flex-1 min-w-0 space-y-1">
                                            <div className="flex items-center gap-2 flex-wrap">
                                                <h4 className="font-bold text-sm text-[#211533] truncate">{r.title}</h4>
                                                {r.type === 'highlight_message' && (
                                                    <span className="px-1.5 py-0.5 rounded bg-[#EDE3FF] text-[#7C3AED] text-[10px] font-bold">Built-in</span>
                                                )}
                                                {!enabled && <span className="px-1.5 py-0.5 rounded bg-[#F5F0FF] text-[#746783] text-[10px] font-bold">Off</span>}
                                            </div>
                                            {r.description && <p className="text-[11px] text-[#746783] line-clamp-2">{r.description}</p>}
                                            <p className="text-[11px] text-[#746783] flex flex-wrap items-center gap-x-3 gap-y-1">
                                                <span className="font-bold text-[#7C3AED]">{r.cost.toLocaleString()} {channel.points_name}</span>
                                                {r.cooldown_seconds > 0 && (
                                                    <span className="inline-flex items-center gap-1"><Clock className="w-3 h-3" />{r.cooldown_seconds}s cooldown</span>
                                                )}
                                                {(r.pending_count ?? 0) > 0 && <span className="text-[#B45309] font-semibold">{r.pending_count} pending</span>}
                                            </p>
                                        </div>
                                        <div className="flex flex-col gap-1 shrink-0">
                                            <button onClick={() => toggleReward(r)} className="px-2 py-1 text-[11px] font-bold rounded-lg text-[#7C3AED] hover:bg-[#F5F0FF]">
                                                {enabled ? 'Turn off' : 'Turn on'}
                                            </button>
                                            <button onClick={() => openEdit(r)} className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-bold rounded-lg text-[#746783] hover:bg-[#F5F0FF]" aria-label={`Edit ${r.title}`}>
                                                <Pencil className="w-3 h-3" /> Edit
                                            </button>
                                            {r.type !== 'highlight_message' && (
                                                <button onClick={() => deleteReward(r)} className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-bold rounded-lg text-[#EF4444] hover:bg-[#EF4444]/10" aria-label={`Delete ${r.title}`}>
                                                    <Trash2 className="w-3 h-3" /> Delete
                                                </button>
                                            )}
                                        </div>
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </section>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                    {/* Settings */}
                    <section className={cardClass} aria-labelledby="points-settings-heading">
                        <h2 id="points-settings-heading" className="text-lg font-extrabold text-[#211533]">Earning</h2>
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                settings.put('/dashboard/channel-points/settings', { preserveScroll: true });
                            }}
                            className="space-y-4"
                        >
                            <label className="flex items-center gap-2 text-xs font-semibold text-[#211533]">
                                <input type="checkbox" checked={settings.data.points_enabled}
                                    onChange={(e) => settings.setData('points_enabled', e.target.checked)}
                                    className="rounded border-[#E9DDFB] text-[#7C3AED] focus:ring-[#7C3AED]" />
                                Viewers earn points on my channel
                            </label>
                            <div>
                                <label htmlFor="p-name" className={labelClass}>Name of your points</label>
                                <input id="p-name" className={inputClass} value={settings.data.points_name} maxLength={30}
                                    onChange={(e) => settings.setData('points_name', e.target.value)} />
                                {settings.errors.points_name && <p className="text-[11px] text-[#EF4444] mt-1">{settings.errors.points_name}</p>}
                            </div>
                            <div>
                                <label htmlFor="p-rate" className={labelClass}>Points per {watchIntervalMinutes} minutes watched</label>
                                <input id="p-rate" type="number" min={1} max={1000} className={inputClass} value={settings.data.points_per_interval}
                                    onChange={(e) => settings.setData('points_per_interval', Number(e.target.value))} />
                                {settings.errors.points_per_interval && <p className="text-[11px] text-[#EF4444] mt-1">{settings.errors.points_per_interval}</p>}
                                <p className="text-[11px] text-[#9B91A7] mt-1">
                                    About {Math.round((settings.data.points_per_interval || 0) * (60 / watchIntervalMinutes)).toLocaleString()} per hour of watching.
                                    Viewers also win or lose points in predictions.
                                </p>
                            </div>
                            <button type="submit" disabled={settings.processing}
                                className="inline-flex items-center gap-2 px-5 py-2 bg-gradient-primary text-white text-xs font-bold rounded-xl shadow-md disabled:opacity-50">
                                <Save className="w-4 h-4" /> Save
                            </button>
                        </form>
                    </section>

                    {/* Overlay */}
                    <section className={cardClass} aria-labelledby="overlay-heading">
                        <div className="flex items-center gap-2">
                            <MonitorPlay className="w-5 h-5 text-[#7C3AED]" />
                            <h2 id="overlay-heading" className="text-lg font-extrabold text-[#211533]">Stream overlay</h2>
                        </div>
                        <p className="text-xs text-[#746783] leading-relaxed">
                            Shows live polls, predictions and reward redemptions on your stream. In OBS add a <strong>Browser</strong> source
                            with this URL, size 1920×1080. Keep the URL private: anyone with it can see your overlay.
                        </p>
                        <div className="flex gap-2">
                            <input readOnly value={overlayUrl} onFocus={(e) => e.currentTarget.select()} aria-label="Overlay URL"
                                className={`${inputClass} font-mono`} />
                            <button onClick={copyOverlay}
                                className="inline-flex items-center gap-1 px-3 py-2 bg-[#EDE3FF] text-[#7C3AED] text-xs font-bold rounded-xl shrink-0">
                                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                                {copied ? 'Copied' : 'Copy'}
                            </button>
                        </div>
                        <button onClick={resetOverlay} className="inline-flex items-center gap-1.5 text-xs font-bold text-[#EF4444] hover:underline">
                            <RefreshCw className="w-3.5 h-3.5" /> Create a new URL (if this one leaked)
                        </button>
                    </section>
                </div>

                {/* Recently handled */}
                {recentRedemptions.length > 0 && (
                    <section className={cardClass} aria-labelledby="recent-heading">
                        <h2 id="recent-heading" className="text-lg font-extrabold text-[#211533]">Recently handled</h2>
                        <ul className="divide-y divide-[#F5F0FF]">
                            {recentRedemptions.map((r) => (
                                <li key={r.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                                    <span className="min-w-0 truncate">
                                        <span className="font-bold text-[#211533]">{r.user?.name ?? 'Deleted user'}</span>
                                        <span className="text-[#746783]"> · {r.reward_title}</span>
                                        {r.user_input && <span className="text-[#9B91A7]"> · "{r.user_input}"</span>}
                                    </span>
                                    <span className={`shrink-0 font-bold ${r.status === 'fulfilled' ? 'text-[#16A34A]' : 'text-[#EF4444]'}`}>
                                        {r.status === 'fulfilled' ? 'Done' : 'Refunded'} · {timeAgo(r.resolved_at)}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    </section>
                )}
            </div>
        </DashboardLayout>
    );
}
