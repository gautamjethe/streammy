import React, { useState } from 'react';
import { Head, router, useForm } from '@inertiajs/react';
import DashboardLayout from '@/Components/DashboardLayout';
import { confirmDialog } from '@/Components/ConfirmModal';
import { embedSnippet } from '@/Components/EmbedCodeButton';
import { Bell, Check, Code2, Copy, ExternalLink, MessageSquare, MonitorPlay, RefreshCw, Save, Target } from 'lucide-react';

interface Props {
    urls: { alerts: string; goal: string; chat: string };
    goal: { title: string | null; target: number | null; current: number };
    embedUrl: string;
}

const inputClass =
    'w-full text-xs bg-[#FAF8FF] border border-[#E9DDFB] rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#7C3AED]';
const labelClass = 'block text-[11px] font-bold text-[#746783] uppercase tracking-wider mb-1.5';
const cardClass = 'bg-white rounded-3xl border border-[#E9DDFB] p-6 md:p-8 shadow-sm space-y-4';

function CopyField({ value, label }: { value: string; label: string }) {
    const [copied, setCopied] = useState(false);
    const copy = async () => {
        try {
            await navigator.clipboard.writeText(value);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch {
            window.prompt(`Copy the ${label}`, value);
        }
    };
    return (
        <div className="flex gap-2">
            <input readOnly value={value} onFocus={(e) => e.currentTarget.select()} aria-label={label} className={`${inputClass} font-mono`} />
            <button onClick={copy} className="inline-flex items-center gap-1 px-3 py-2 bg-[#EDE3FF] text-[#7C3AED] text-xs font-bold rounded-xl shrink-0">
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                {copied ? 'Copied' : 'Copy'}
            </button>
        </div>
    );
}

function Widget({ icon: Icon, title, size, children }: { icon: typeof Bell; title: string; size: string; children: React.ReactNode }) {
    return (
        <section className={cardClass}>
            <div className="flex items-center justify-between gap-2 flex-wrap">
                <h2 className="flex items-center gap-2 text-lg font-extrabold text-[#211533]">
                    <Icon className="w-5 h-5 text-[#7C3AED]" /> {title}
                </h2>
                <span className="text-[11px] font-bold text-[#746783] bg-[#F5F0FF] px-2.5 py-1 rounded-full">OBS size {size}</span>
            </div>
            {children}
        </section>
    );
}

export default function Overlays({ urls, goal, embedUrl }: Props) {
    const goalForm = useForm({ title: goal.title ?? '', target: goal.target ? String(goal.target) : '' });
    const [fade, setFade] = useState(30);
    const chatUrl = fade > 0 ? `${urls.chat}?fade=${fade}` : urls.chat;

    const saveGoal = (e: React.FormEvent) => {
        e.preventDefault();
        goalForm.transform((d) => ({ title: d.title, target: d.target ? Number(d.target) : null }));
        goalForm.put('/dashboard/overlays/goal', { preserveScroll: true });
    };

    const resetUrls = async () => {
        const ok = await confirmDialog({
            title: 'Create new overlay URLs?',
            message: 'All three overlay links stop working. You will need to update every browser source in OBS.',
            confirmText: 'Create new URLs',
            cancelText: 'Cancel',
            variant: 'danger',
        });
        if (ok) router.post('/dashboard/channel-points/overlay/reset', {}, { preserveScroll: true });
    };

    const target = Number(goalForm.data.target) || 0;
    const pct = target > 0 ? Math.min(100, Math.round((goal.current / target) * 100)) : 0;

    return (
        <DashboardLayout title="Overlays & Embed">
            <Head title="Overlays & embed" />
            <div className="space-y-6 max-w-4xl">
                <p className="text-sm text-[#746783] leading-relaxed">
                    In OBS, add a <strong>Browser</strong> source for each widget you want, paste its URL and set the size shown. The
                    backgrounds are transparent. Keep these URLs private: anyone with them can show your overlays.
                </p>

                <Widget icon={Bell} title="Alerts" size="1920×1080">
                    <p className="text-xs text-[#746783]">New followers, channel points redemptions, live polls and predictions.</p>
                    <CopyField value={urls.alerts} label="Alerts overlay URL" />
                    <a href={urls.alerts} target="_blank" rel="noopener" className="inline-flex items-center gap-1 text-xs font-bold text-[#7C3AED] hover:underline">
                        Open preview <ExternalLink className="w-3 h-3" />
                    </a>
                </Widget>

                <Widget icon={Target} title="Follower goal" size="800×140">
                    <form onSubmit={saveGoal} className="grid sm:grid-cols-[1fr_160px_auto] gap-3 items-end">
                        <div>
                            <label htmlFor="goal-title" className={labelClass}>Title</label>
                            <input
                                id="goal-title"
                                value={goalForm.data.title}
                                onChange={(e) => goalForm.setData('title', e.target.value)}
                                maxLength={80}
                                placeholder="Road to 100 followers"
                                className={inputClass}
                            />
                        </div>
                        <div>
                            <label htmlFor="goal-target" className={labelClass}>Target</label>
                            <input
                                id="goal-target"
                                type="number"
                                min={1}
                                value={goalForm.data.target}
                                onChange={(e) => goalForm.setData('target', e.target.value)}
                                placeholder="100"
                                className={inputClass}
                            />
                        </div>
                        <button
                            type="submit"
                            disabled={goalForm.processing}
                            className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#7C3AED] text-white text-xs font-bold hover:bg-[#6D28D9] disabled:opacity-50 transition"
                        >
                            <Save className="w-4 h-4" /> Save
                        </button>
                    </form>
                    {(goalForm.errors.title || goalForm.errors.target) && (
                        <p className="text-xs font-semibold text-[#EF4444]">{goalForm.errors.title || goalForm.errors.target}</p>
                    )}
                    {target > 0 ? (
                        <div>
                            <div className="flex justify-between text-xs font-bold text-[#211533] mb-1.5">
                                <span>{goalForm.data.title || 'Follower goal'}</span>
                                <span className="tabular-nums">
                                    {goal.current.toLocaleString()} / {target.toLocaleString()}
                                </span>
                            </div>
                            <div className="h-3 rounded-full bg-[#F5F0FF] overflow-hidden">
                                <div className="h-full rounded-full bg-[#7C3AED]" style={{ width: `${Math.max(pct, 2)}%` }} />
                            </div>
                        </div>
                    ) : (
                        <p className="text-xs text-[#9B91A7]">Leave the target empty to hide the goal bar.</p>
                    )}
                    <CopyField value={urls.goal} label="Goal overlay URL" />
                </Widget>

                <Widget icon={MessageSquare} title="Chat box" size="450×700">
                    <p className="text-xs text-[#746783]">Your live chat on stream, with your emotes.</p>
                    <label className="flex items-center gap-3 text-xs text-[#746783]">
                        <span className="font-bold text-[#211533]">Hide messages after</span>
                        <select value={fade} onChange={(e) => setFade(Number(e.target.value))} className={`${inputClass} w-auto`}>
                            <option value={0}>never</option>
                            <option value={15}>15 seconds</option>
                            <option value={30}>30 seconds</option>
                            <option value={60}>1 minute</option>
                            <option value={300}>5 minutes</option>
                        </select>
                    </label>
                    <CopyField value={chatUrl} label="Chat overlay URL" />
                </Widget>

                <section className={cardClass}>
                    <h2 className="flex items-center gap-2 text-lg font-extrabold text-[#211533]">
                        <Code2 className="w-5 h-5 text-[#7C3AED]" /> Embed your stream on your website
                    </h2>
                    <p className="text-xs text-[#746783]">
                        Paste this code into your site. It shows your live stream whenever you're live, and an offline card otherwise. Viewers
                        there count towards your viewer numbers.
                    </p>
                    <CopyField value={embedSnippet(embedUrl, 'Live stream', true)} label="Embed code" />
                    <a href={embedUrl} target="_blank" rel="noopener" className="inline-flex items-center gap-1 text-xs font-bold text-[#7C3AED] hover:underline">
                        Open the player <ExternalLink className="w-3 h-3" />
                    </a>
                </section>

                <section className="flex items-start gap-3 p-5 rounded-2xl border border-[#FECACA] bg-[#FEF2F2]">
                    <MonitorPlay className="w-5 h-5 text-[#EF4444] shrink-0 mt-0.5" />
                    <div className="space-y-2">
                        <p className="text-xs text-[#7F1D1D]">Showed an overlay URL on stream by accident? Create new ones; the old links stop working.</p>
                        <button onClick={resetUrls} className="inline-flex items-center gap-1.5 text-xs font-bold text-[#EF4444] hover:underline">
                            <RefreshCw className="w-3.5 h-3.5" /> Create new overlay URLs
                        </button>
                    </div>
                </section>
            </div>
        </DashboardLayout>
    );
}
