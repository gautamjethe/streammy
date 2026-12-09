import React, { useEffect, useState } from 'react';
import { Head, usePage } from '@inertiajs/react';
import { PageProps } from '@/types';
import { getEcho, joinChannel, leaveChannel } from '@/echo';
import { useTransparentBackground } from '@/lib/overlay';

/** OBS browser source: follower goal bar (suggested size 800x140, transparent). */

interface Goal {
    title: string;
    target: number;
    current: number;
}

const POLL_MS = 15000;

export default function OverlayGoal({ token }: { token: string }) {
    const { reverb } = usePage<PageProps>().props;
    const [goal, setGoal] = useState<Goal | null>(null);
    const [streamId, setStreamId] = useState<number | null>(null);
    useTransparentBackground();

    useEffect(() => {
        let cancelled = false;
        const load = () =>
            fetch(`/overlay/${encodeURIComponent(token)}/state`, { headers: { Accept: 'application/json' } })
                .then((r) => (r.ok ? r.json() : null))
                .then((data: { goal: Goal | null; stream_id: number | null } | null) => {
                    if (!data || cancelled) return;
                    setGoal(data.goal);
                    setStreamId(data.stream_id);
                })
                .catch(() => {});
        load();
        const timer = setInterval(load, POLL_MS);
        return () => {
            cancelled = true;
            clearInterval(timer);
        };
    }, [token]);

    // Instant updates while live
    useEffect(() => {
        if (!streamId) return;
        const echo = getEcho(reverb);
        if (!echo) return;
        const name = `stream.${streamId}`;
        const room = joinChannel(echo, name).listen('.goal.updated', (e: { goal: Goal | null }) => setGoal(e.goal));
        return () => {
            room.stopListening('.goal.updated');
            leaveChannel(echo, name);
        };
    }, [streamId, reverb]);

    if (!goal) return <Head title="Follower goal" />;

    const pct = Math.min(100, Math.round((goal.current / goal.target) * 100));
    const reached = goal.current >= goal.target;

    return (
        <div className="fixed inset-0 pointer-events-none font-sans text-white p-6 flex items-start">
            <Head title="Follower goal" />
            <div className="w-full max-w-[760px] rounded-3xl bg-[#140B22]/90 px-6 py-5 shadow-2xl">
                <div className="flex items-baseline justify-between gap-4 mb-3">
                    <p className="text-2xl font-extrabold truncate">{goal.title}</p>
                    <p className="text-xl font-bold tabular-nums shrink-0">
                        {goal.current.toLocaleString()} <span className="text-white/60">/ {goal.target.toLocaleString()}</span>
                    </p>
                </div>
                <div className="h-6 rounded-full bg-white/15 overflow-hidden" role="progressbar" aria-valuenow={goal.current} aria-valuemax={goal.target}>
                    <div
                        className={`h-full rounded-full transition-all duration-1000 ${reached ? 'bg-[#16A34A]' : 'bg-gradient-to-r from-[#7C3AED] to-[#DB2777]'}`}
                        style={{ width: `${Math.max(pct, 2)}%` }}
                    />
                </div>
                <p className="text-sm font-bold text-white/70 mt-2">{reached ? 'Goal reached! Thank you 💜' : `${pct}% · followers`}</p>
            </div>
        </div>
    );
}
