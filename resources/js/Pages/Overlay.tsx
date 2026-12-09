import { useEffect, useRef, useState } from 'react';
import { Head, usePage } from '@inertiajs/react';
import { PageProps, PollState, PredictionState } from '@/types';
import { getEcho, joinChannel, leaveChannel } from '@/echo';
import { useTransparentBackground } from '@/lib/overlay';

/**
 * OBS browser source (1920x1080, transparent). Shows the running poll / prediction and
 * pops up reward redemptions and new followers. Polls the state endpoint and also listens live when WebSockets are on.
 */

interface FollowAlert {
    id: number;
    type: 'follow';
    user: string;
    at: string;
}

interface OverlayState {
    stream_id: number | null;
    poll: PollState | null;
    prediction: PredictionState | null;
    alerts?: FollowAlert[];
}

interface RedemptionToast {
    key: number;
    user: string;
    reward: string;
    input: string | null;
    color?: string;
}

interface FollowToast {
    key: number;
    user: string;
}

const POLL_MS = 5000;
// How long finished polls / predictions stay on screen
const RESULT_LINGER_MS = 20000;
const TOAST_MS = 8000;
const FOLLOW_MS = 6000;

function secondsLeft(iso: string, now: number): number {
    return Math.max(0, Math.ceil((new Date(iso).getTime() - now) / 1000));
}

export default function Overlay({ token, pointsName }: { token: string; pointsName: string }) {
    const { reverb } = usePage<PageProps>().props;
    const [state, setState] = useState<OverlayState>({ stream_id: null, poll: null, prediction: null });
    const [toasts, setToasts] = useState<RedemptionToast[]>([]);
    const [follows, setFollows] = useState<FollowToast[]>([]);
    // Highest follower alert already shown (null until the first load, so old alerts don't replay)
    const lastFollowId = useRef<number | null>(null);
    const [now, setNow] = useState(Date.now());
    // When each finished item was first seen, so it can fade after a while
    const finishedAt = useRef<Map<string, number>>(new Map());

    useTransparentBackground();

    // Show follower alerts we haven't shown yet (they come from both polling and the WebSocket)
    const showFollows = (alerts: FollowAlert[] | undefined) => {
        if (!alerts) return;
        if (lastFollowId.current === null) {
            lastFollowId.current = alerts.reduce((max, a) => Math.max(max, a.id), 0);
            return;
        }
        const fresh = alerts.filter((a) => a.id > (lastFollowId.current ?? 0)).sort((a, b) => a.id - b.id);
        if (fresh.length === 0) return;
        lastFollowId.current = fresh[fresh.length - 1].id;
        fresh.slice(-3).forEach((a, i) => {
            const key = a.id;
            // One after another, not all at once
            setTimeout(() => {
                setFollows((f) => [...f.slice(-2), { key, user: a.user }]);
                setTimeout(() => setFollows((f) => f.filter((x) => x.key !== key)), FOLLOW_MS);
            }, i * 1500);
        });
    };

    useEffect(() => {
        let cancelled = false;
        const load = () =>
            fetch(`/overlay/${encodeURIComponent(token)}/state`, { headers: { Accept: 'application/json' } })
                .then((r) => (r.ok ? r.json() : null))
                .then((data: OverlayState | null) => {
                    if (data && !cancelled) {
                        setState(data);
                        showFollows(data.alerts);
                    }
                })
                .catch(() => {});
        load();
        const timer = setInterval(load, POLL_MS);
        return () => {
            cancelled = true;
            clearInterval(timer);
        };
    }, [token]);

    useEffect(() => {
        const timer = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(timer);
    }, []);

    // Live updates between polls
    useEffect(() => {
        if (!state.stream_id) return;
        const echo = getEcho(reverb);
        if (!echo) return;
        const name = `stream.${state.stream_id}`;
        const room = joinChannel(echo, name)
            .listen('.poll.updated', (e: { poll: PollState }) => setState((s) => ({ ...s, poll: e.poll })))
            .listen('.prediction.updated', (e: { prediction: PredictionState }) => setState((s) => ({ ...s, prediction: e.prediction })))
            .listen('.follower.new', (e: FollowAlert) => showFollows([e]))
            .listen('.reward.redeemed', (e: Omit<RedemptionToast, 'key'>) => {
                const key = Date.now() + Math.random();
                setToasts((t) => [...t.slice(-2), { ...e, key }]);
                setTimeout(() => setToasts((t) => t.filter((x) => x.key !== key)), TOAST_MS);
            });
        return () => {
            room.stopListening('.poll.updated').stopListening('.prediction.updated').stopListening('.reward.redeemed').stopListening('.follower.new');
            leaveChannel(echo, name);
        };
    }, [state.stream_id, reverb]);

    const stillShowing = (kind: string, id: number, finished: boolean): boolean => {
        const key = `${kind}:${id}`;
        if (!finished) {
            finishedAt.current.delete(key);
            return true;
        }
        if (!finishedAt.current.has(key)) finishedAt.current.set(key, now);
        return now - (finishedAt.current.get(key) ?? now) < RESULT_LINGER_MS;
    };

    const poll = state.poll;
    const pollEnded = poll ? poll.status !== 'active' || secondsLeft(poll.ends_at, now) === 0 : false;
    const showPoll = poll && stillShowing('poll', poll.id, pollEnded);

    const prediction = state.prediction;
    const predictionDone = prediction ? prediction.status === 'resolved' || prediction.status === 'cancelled' : false;
    const showPrediction = prediction && stillShowing('prediction', prediction.id, predictionDone);

    return (
        <div className="fixed inset-0 pointer-events-none font-sans text-white p-10 flex flex-col justify-end items-start gap-4">
            <Head title="Stream overlay" />

            {/* New followers, top centre */}
            <div className="fixed top-10 left-1/2 -translate-x-1/2 flex flex-col gap-3 items-center">
                {follows.map((f) => (
                    <div
                        key={f.key}
                        className="overlay-pop rounded-3xl bg-gradient-to-r from-[#7C3AED] to-[#DB2777] px-8 py-5 shadow-2xl text-center"
                    >
                        <p className="text-sm font-bold uppercase tracking-[0.2em] text-white/80">New follower</p>
                        <p className="text-4xl font-extrabold mt-1 break-all">{f.user}</p>
                    </div>
                ))}
            </div>

            {/* Reward redemptions, top right */}
            <div className="fixed top-10 right-10 flex flex-col gap-3 items-end">
                {toasts.map((t) => (
                    <div
                        key={t.key}
                        className="max-w-[460px] rounded-2xl bg-[#140B22]/90 px-5 py-4 shadow-2xl border-l-8"
                        style={{ borderColor: t.color || '#7C3AED' }}
                    >
                        <p className="text-lg">
                            <span className="font-extrabold">{t.user}</span> redeemed <span className="font-extrabold">{t.reward}</span>
                        </p>
                        {t.input && <p className="text-base text-white/80 mt-1 break-words">"{t.input}"</p>}
                    </div>
                ))}
            </div>

            {showPoll && poll && (
                <div className="w-[520px] rounded-3xl bg-[#140B22]/90 p-6 shadow-2xl">
                    <div className="flex items-baseline justify-between gap-4 mb-4">
                        <h2 className="text-2xl font-extrabold leading-tight">{poll.question}</h2>
                        <span className="text-sm font-bold text-[#C4B5FD] shrink-0 tabular-nums">
                            {pollEnded ? 'Final' : `${secondsLeft(poll.ends_at, now)}s`}
                        </span>
                    </div>
                    <ul className="space-y-2.5">
                        {poll.options.map((o) => {
                            const pct = poll.total_votes > 0 ? Math.round((o.votes / poll.total_votes) * 100) : 0;
                            const top = pollEnded && poll.total_votes > 0 && o.votes === Math.max(...poll.options.map((x) => x.votes));
                            return (
                                <li key={o.id} className="relative overflow-hidden rounded-xl bg-white/10 px-4 py-2.5">
                                    <div
                                        className={`absolute inset-y-0 left-0 transition-all duration-700 ${top ? 'bg-[#7C3AED]' : 'bg-[#7C3AED]/50'}`}
                                        style={{ width: `${pct}%` }}
                                    />
                                    <div className="relative flex justify-between text-lg font-bold">
                                        <span>{o.label}</span>
                                        <span className="tabular-nums">{pct}%</span>
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                    <p className="text-sm text-white/60 mt-3">{poll.total_votes.toLocaleString()} votes · vote in chat</p>
                </div>
            )}

            {showPrediction && prediction && (
                <div className="w-[520px] rounded-3xl bg-[#140B22]/90 p-6 shadow-2xl">
                    <div className="flex items-baseline justify-between gap-4 mb-4">
                        <h2 className="text-2xl font-extrabold leading-tight">{prediction.title}</h2>
                        <span className="text-sm font-bold text-[#C4B5FD] shrink-0 tabular-nums">
                            {prediction.status === 'active'
                                ? `${secondsLeft(prediction.locks_at, now)}s to predict`
                                : prediction.status === 'locked'
                                  ? 'Predictions closed'
                                  : prediction.status === 'cancelled'
                                    ? 'Cancelled, refunded'
                                    : 'Result'}
                        </span>
                    </div>
                    <ul className="space-y-2.5">
                        {prediction.outcomes.map((o) => {
                            const pct = prediction.total_points > 0 ? Math.round((o.total_points / prediction.total_points) * 100) : 0;
                            const won = prediction.winning_outcome_id === o.id;
                            const lost = prediction.status === 'resolved' && !won;
                            return (
                                <li
                                    key={o.id}
                                    className={`rounded-xl px-4 py-2.5 ${won ? 'bg-[#16A34A]' : 'bg-white/10'} ${lost ? 'opacity-50' : ''}`}
                                >
                                    <div className="flex justify-between text-lg font-bold">
                                        <span>{won ? '✓ ' : ''}{o.label}</span>
                                        <span className="tabular-nums">{pct}%</span>
                                    </div>
                                    <p className="text-sm text-white/70">
                                        {o.total_points.toLocaleString()} {pointsName} · {o.users_count.toLocaleString()} viewers
                                    </p>
                                </li>
                            );
                        })}
                    </ul>
                </div>
            )}
        </div>
    );
}
