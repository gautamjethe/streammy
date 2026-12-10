import React, { useCallback, useEffect, useRef, useState } from 'react';
import { usePage } from '@inertiajs/react';
import { BarChart2, Coins, Gift, Lock, Plus, Sparkles, Trophy, X } from 'lucide-react';
import { ChannelRewardItem, InteractionState, PageProps, PollState, PredictionState } from '@/types';
import { getEcho, joinChannel, leaveChannel } from '@/echo';
import { api, errorMessage } from '@/lib/http';

interface Props {
    streamId: number;
    isLive: boolean;
    /** Changes whenever the heartbeat awarded points, so the balance is reloaded */
    pointsVersion?: number;
    /** Rendered inside the chat card: no points bar (the chat footer shows the balance) */
    embedded?: boolean;
    /** Reports the viewer's points so the chat footer can show them */
    onPoints?: (p: { balance: number; name: string; visible: boolean; hasRewards: boolean }) => void;
    /** Increment to open or close the rewards list from outside */
    rewardsToggle?: number;
}

const card = 'rounded-xl border border-[#2A2F3C] bg-[#181B23] p-3.5 space-y-2';
const smallButton = 'px-2.5 py-1 rounded-lg text-[11px] font-bold transition disabled:opacity-50';
const input = 'w-full px-2.5 py-1.5 text-xs bg-[#0D0F14] border border-[#232733] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#7C3AED]';

function useCountdown(target: string | null | undefined): number {
    const [left, setLeft] = useState(0);
    useEffect(() => {
        if (!target) return;
        const tick = () => setLeft(Math.max(0, Math.round((new Date(target).getTime() - Date.now()) / 1000)));
        tick();
        const id = setInterval(tick, 1000);
        return () => clearInterval(id);
    }, [target]);
    return left;
}

const formatSeconds = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const percent = (part: number, total: number) => (total > 0 ? Math.round((part / total) * 100) : 0);

/**
 * Live poll, prediction and channel points for the watch page.
 * Live updates arrive over the stream's WebSocket room; it re-syncs every 20s as a fallback.
 */
export default function StreamInteractionPanel({ streamId, isLive, pointsVersion = 0, embedded = false, onPoints, rewardsToggle = 0 }: Props) {
    const { auth, reverb } = usePage<PageProps>().props;
    const [state, setState] = useState<InteractionState | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [toast, setToast] = useState<string | null>(null);
    const [composer, setComposer] = useState<'poll' | 'prediction' | null>(null);
    const [rewardsOpen, setRewardsOpen] = useState(false);
    const toastTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

    // The chat footer's points button toggles the rewards list
    useEffect(() => {
        if (rewardsToggle > 0) setRewardsOpen((o) => !o);
    }, [rewardsToggle]);

    const load = useCallback(async () => {
        try {
            setState(await api<InteractionState>(`/api/streams/${streamId}/interactions`));
        } catch {
            // keep the last state; next sync will retry
        }
    }, [streamId]);

    useEffect(() => {
        load();
        const id = setInterval(load, 20000);
        return () => clearInterval(id);
    }, [load, pointsVersion]);

    const showToast = (message: string) => {
        setToast(message);
        clearTimeout(toastTimer.current);
        toastTimer.current = setTimeout(() => setToast(null), 6000);
    };

    // Real-time updates in the stream room
    useEffect(() => {
        const echo = getEcho(reverb);
        if (!echo) return;
        const name = `stream.${streamId}`;
        const room = joinChannel(echo, name)
            .listen('.poll.updated', (e: { poll: PollState }) =>
                setState((s) => (s ? { ...s, poll: e.poll, my_vote: s.poll?.id === e.poll.id ? s.my_vote : null } : s)),
            )
            .listen('.prediction.updated', (e: { prediction: PredictionState }) => {
                setState((s) => (s ? { ...s, prediction: e.prediction, my_entry: s.prediction?.id === e.prediction.id ? s.my_entry : null } : s));
                // Payouts / refunds change balances
                if (e.prediction.status === 'resolved' || e.prediction.status === 'cancelled') load();
            })
            .listen('.reward.redeemed', (e: { user: string; reward: string; input: string | null }) =>
                showToast(`${e.user} redeemed ${e.reward}${e.input ? `: "${e.input}"` : ''}`),
            );
        return () => {
            room.stopListening('.poll.updated').stopListening('.prediction.updated').stopListening('.reward.redeemed');
            leaveChannel(echo, name);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [streamId, reverb?.key, reverb?.host, reverb?.port, reverb?.scheme]);

    const act = async (fn: () => Promise<void>) => {
        setError(null);
        try {
            await fn();
        } catch (e) {
            setError(errorMessage(e));
        }
    };

    const pointsVisible = Boolean(state && auth.user && state.points.enabled && isLive);
    const balance = state?.points.balance ?? 0;
    const pointsName = state?.points.name ?? '';
    const hasRewards = (state?.rewards.length ?? 0) > 0;
    useEffect(() => {
        onPoints?.({ balance, name: pointsName, visible: pointsVisible, hasRewards });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [balance, pointsName, pointsVisible, hasRewards]);

    if (!state) return null;

    const { poll, prediction, points, rewards, can_manage: canManage } = state;
    // Embedded in chat the balance lives in the chat footer; the card only appears for the rewards list
    const showPointsBar = pointsVisible && (!embedded || rewardsOpen);
    if (!poll && !prediction && !canManage && !showPointsBar && !toast && !error) return null;

    return (
        <div className={`space-y-2 text-xs ${embedded ? 'p-3 pb-1 max-h-[45%] overflow-y-auto shrink-0' : ''}`}>
            {toast && (
                <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[#2A2140] border border-[#7C3AED]/40 text-[#E9E3FF] font-semibold">
                    <Gift className="w-4 h-4 shrink-0" />
                    <span className="flex-1">{toast}</span>
                </div>
            )}

            {error && (
                <div className="flex items-start gap-2 px-3 py-2 rounded-xl bg-[#EF4444]/10 border border-[#EF4444]/20 text-[#F87171] font-semibold">
                    <span className="flex-1">{error}</span>
                    <button onClick={() => setError(null)} aria-label="Dismiss">
                        <X className="w-3.5 h-3.5" />
                    </button>
                </div>
            )}

            {poll && (
                <PollCard
                    poll={poll}
                    myVote={state.my_vote}
                    canVote={Boolean(auth.user)}
                    canManage={canManage}
                    onVote={(optionId) =>
                        act(async () => {
                            const data = await api<{ poll: PollState; my_vote: number }>(`/api/polls/${poll.id}/vote`, { body: { option_id: optionId } });
                            setState((s) => (s ? { ...s, poll: data.poll, my_vote: data.my_vote } : s));
                        })
                    }
                    onEnd={() => act(async () => void (await api(`/api/polls/${poll.id}/end`, { body: {} })))}
                />
            )}

            {prediction && (
                <PredictionCard
                    prediction={prediction}
                    myEntry={state.my_entry}
                    balance={points.balance}
                    pointsName={points.name}
                    canBet={Boolean(auth.user) && points.enabled}
                    canManage={canManage}
                    onBet={(outcomeId, amount) =>
                        act(async () => {
                            const data = await api<{ prediction: PredictionState; my_entry: InteractionState['my_entry']; balance: number }>(
                                `/api/predictions/${prediction.id}/bet`,
                                { body: { outcome_id: outcomeId, points: amount } },
                            );
                            setState((s) => (s ? { ...s, prediction: data.prediction, my_entry: data.my_entry, points: { ...s.points, balance: data.balance } } : s));
                        })
                    }
                    onManage={(action, outcomeId) =>
                        act(async () => {
                            await api(`/api/predictions/${prediction.id}/${action}`, { body: outcomeId ? { outcome_id: outcomeId } : {} });
                            await load();
                        })
                    }
                />
            )}

            {canManage && isLive && (
                <div className={card}>
                    {composer ? (
                        <Composer
                            kind={composer}
                            onCancel={() => setComposer(null)}
                            onSubmit={(body) =>
                                act(async () => {
                                    await api(`/api/streams/${streamId}/${composer === 'poll' ? 'polls' : 'predictions'}`, { body });
                                    setComposer(null);
                                    await load();
                                })
                            }
                        />
                    ) : (
                        <div className="flex items-center gap-2">
                            <span className="font-bold text-[#ECEEF3] flex-1">Mod tools</span>
                            <button className={`${smallButton} bg-[#181B23] text-[#A78BFA] hover:bg-[#2A2140]`} onClick={() => setComposer('poll')}>
                                <BarChart2 className="w-3 h-3 inline mr-1" />
                                Poll
                            </button>
                            {points.enabled && (
                                <button className={`${smallButton} bg-[#181B23] text-[#A78BFA] hover:bg-[#2A2140]`} onClick={() => setComposer('prediction')}>
                                    <Trophy className="w-3 h-3 inline mr-1" />
                                    Prediction
                                </button>
                            )}
                        </div>
                    )}
                </div>
            )}

            {showPointsBar && (
                <div className={card}>
                    <div className="flex items-center gap-2">
                        <Coins className="w-4 h-4 text-[#F59E0B]" />
                        <span className="font-bold text-[#ECEEF3]">{points.balance.toLocaleString()}</span>
                        <span className="text-[#9AA1B2] flex-1">{points.name}</span>
                        {rewards.length > 0 && (
                            <button className={`${smallButton} bg-[#7C3AED] hover:bg-[#6D28D9] text-white`} onClick={() => setRewardsOpen(!rewardsOpen)}>
                                <Sparkles className="w-3 h-3 inline mr-1" />
                                Rewards
                            </button>
                        )}
                    </div>
                    {rewardsOpen && (
                        <RewardList
                            rewards={rewards}
                            balance={points.balance}
                            onRedeem={(reward, text) =>
                                act(async () => {
                                    const data = await api<{ balance: number }>(`/api/rewards/${reward.id}/redeem`, {
                                        body: { stream_id: streamId, input: text || undefined },
                                    });
                                    setState((s) => (s ? { ...s, points: { ...s.points, balance: data.balance } } : s));
                                    setRewardsOpen(false);
                                    showToast(reward.type === 'highlight_message' ? 'Your highlighted message is in chat!' : `Redeemed ${reward.title}. The streamer will see it.`);
                                })
                            }
                        />
                    )}
                </div>
            )}
        </div>
    );
}

function PollCard({
    poll,
    myVote,
    canVote,
    canManage,
    onVote,
    onEnd,
}: {
    poll: PollState;
    myVote: number | null;
    canVote: boolean;
    canManage: boolean;
    onVote: (optionId: number) => void;
    onEnd: () => void;
}) {
    const left = useCountdown(poll.ends_at);
    const open = poll.status === 'active' && left > 0;
    const showResults = !open || myVote !== null || canManage;
    const winner = !open ? Math.max(...poll.options.map((o) => o.votes)) : -1;

    return (
        <div className={card}>
            <div className="flex justify-between text-xs text-[#9AA1B2]">
                <span className="font-bold text-[#A78BFA]">POLL</span>
                <span>{open ? `${formatSeconds(left)} left` : 'Final results'}</span>
            </div>
            <p className="text-sm font-semibold text-[#ECEEF3]">{poll.question}</p>
            <div className="space-y-2">
                {poll.options.map((option) => {
                    const pct = percent(option.votes, poll.total_votes);
                    const mine = myVote === option.id;
                    return showResults ? (
                        <div key={option.id} className="relative overflow-hidden rounded-lg bg-[#0D0F14] h-8">
                            <div
                                className={`absolute inset-y-0 left-0 ${(mine || (!open && option.votes === winner && winner > 0)) ? 'bg-[#3B2A6E]' : 'bg-[#262A36]'}`}
                                style={{ width: `${pct}%` }}
                            />
                            <div className="relative flex justify-between gap-2 px-2.5 leading-8 text-[13px] font-semibold text-[#ECEEF3]">
                                <span>
                                    {option.label} {mine && <span className="text-[#A78BFA]">✓</span>}
                                </span>
                                <span className="tabular-nums">{pct}%</span>
                            </div>
                        </div>
                    ) : (
                        <button
                            key={option.id}
                            disabled={!canVote}
                            onClick={() => onVote(option.id)}
                            className="w-full h-8 text-left rounded-lg bg-[#0D0F14] border border-transparent px-2.5 text-[13px] font-semibold text-[#ECEEF3] hover:border-[#7C3AED] disabled:opacity-60 transition"
                        >
                            {option.label}
                        </button>
                    );
                })}
            </div>
            <div className="flex items-center justify-between text-[10px] text-[#9AA1B2]">
                <span>
                    {poll.total_votes} vote{poll.total_votes === 1 ? '' : 's'}
                    {!canVote && open ? ' · log in to vote' : ''}
                </span>
                {canManage && open && (
                    <button className={`${smallButton} text-[#F87171] hover:bg-[#2A1215]`} onClick={onEnd}>
                        End poll
                    </button>
                )}
            </div>
        </div>
    );
}

function PredictionCard({
    prediction,
    myEntry,
    balance,
    pointsName,
    canBet,
    canManage,
    onBet,
    onManage,
}: {
    prediction: PredictionState;
    myEntry: InteractionState['my_entry'];
    balance: number;
    pointsName: string;
    canBet: boolean;
    canManage: boolean;
    onBet: (outcomeId: number, amount: number) => void;
    onManage: (action: 'lock' | 'resolve' | 'cancel', outcomeId?: number) => void;
}) {
    const left = useCountdown(prediction.locks_at);
    const takingBets = prediction.status === 'active' && left > 0;
    const finished = prediction.status === 'resolved' || prediction.status === 'cancelled';
    const [amount, setAmount] = useState(100);
    const [pickingWinner, setPickingWinner] = useState(false);

    const statusText = {
        active: takingBets ? `Bets close in ${formatSeconds(left)}` : 'Bets closed',
        locked: 'Bets closed · waiting for the result',
        resolved: 'Result is in',
        cancelled: 'Cancelled · points refunded',
    }[prediction.status];

    return (
        <div className={card}>
            <div className="flex items-center gap-2">
                <Trophy className="w-4 h-4 text-[#F59E0B]" />
                <span className="font-bold text-[#ECEEF3] flex-1">{prediction.title}</span>
            </div>
            <p className="text-[10px] font-bold text-[#9AA1B2]">{statusText}</p>
            <div className="grid grid-cols-2 gap-1.5">
                {prediction.outcomes.map((outcome) => {
                    const share = percent(outcome.total_points, prediction.total_points);
                    // Payout per point if this outcome wins: whole pool / this outcome's pool
                    const ratio = outcome.total_points > 0 ? prediction.total_points / outcome.total_points : null;
                    const won = prediction.winning_outcome_id === outcome.id;
                    const mine = myEntry?.prediction_outcome_id === outcome.id;
                    return (
                        <div
                            key={outcome.id}
                            className={`rounded-lg border p-2 space-y-0.5 ${won ? 'border-[#16A34A] bg-[#0F2A1C]' : mine ? 'border-[#7C3AED] bg-[#181B23]' : 'border-[#232733]'}`}
                        >
                            <div className="font-bold text-[#ECEEF3] truncate">
                                {won && '🏆 '}
                                {outcome.label}
                            </div>
                            <div className="text-[10px] text-[#9AA1B2] tabular-nums">
                                {share}% · {outcome.total_points.toLocaleString()} pts · {outcome.users_count} 👤
                            </div>
                            <div className="text-[10px] font-bold text-[#A78BFA]">{ratio ? `1:${ratio.toFixed(2)}` : '—'}</div>
                            {canBet && takingBets && (!myEntry || mine) && (
                                <button
                                    className={`${smallButton} w-full bg-[#7C3AED] hover:bg-[#6D28D9] text-white`}
                                    disabled={amount < 1 || amount > balance}
                                    onClick={() => onBet(outcome.id, amount)}
                                >
                                    {mine ? 'Add' : 'Bet'} {amount.toLocaleString()}
                                </button>
                            )}
                            {canManage && pickingWinner && (
                                <button className={`${smallButton} w-full bg-[#16A34A] text-white`} onClick={() => (setPickingWinner(false), onManage('resolve', outcome.id))}>
                                    This won
                                </button>
                            )}
                        </div>
                    );
                })}
            </div>

            {canBet && takingBets && (
                <div className="flex items-center gap-2">
                    <input
                        type="number"
                        min={1}
                        max={balance}
                        value={amount}
                        onChange={(e) => setAmount(Math.max(0, Math.floor(Number(e.target.value) || 0)))}
                        className={`${input} w-24`}
                    />
                    <span className="text-[10px] text-[#9AA1B2]">
                        of {balance.toLocaleString()} {pointsName}
                    </span>
                </div>
            )}

            {myEntry && (
                <p className="text-[10px] font-semibold text-[#ECEEF3]">
                    You bet {myEntry.points.toLocaleString()}
                    {prediction.status === 'resolved' &&
                        (myEntry.payout > 0 ? ` and won ${myEntry.payout.toLocaleString()}! 🎉` : ' and lost this one.')}
                </p>
            )}

            {canManage && !finished && (
                <div className="flex flex-wrap gap-1.5 pt-1 border-t border-[#1C1F28]">
                    {prediction.status === 'active' && (
                        <button className={`${smallButton} bg-[#181B23] text-[#A78BFA]`} onClick={() => onManage('lock')}>
                            <Lock className="w-3 h-3 inline mr-1" />
                            Close bets
                        </button>
                    )}
                    <button className={`${smallButton} bg-[#0F2A1C] text-[#4ADE80]`} onClick={() => setPickingWinner(!pickingWinner)}>
                        {pickingWinner ? 'Cancel picking' : 'Pick result'}
                    </button>
                    <button className={`${smallButton} text-[#F87171] hover:bg-[#2A1215]`} onClick={() => onManage('cancel')}>
                        Cancel & refund
                    </button>
                </div>
            )}
        </div>
    );
}

function Composer({
    kind,
    onSubmit,
    onCancel,
}: {
    kind: 'poll' | 'prediction';
    onSubmit: (body: Record<string, unknown>) => void;
    onCancel: () => void;
}) {
    const isPoll = kind === 'poll';
    const [title, setTitle] = useState('');
    const [options, setOptions] = useState(['', '']);
    const [seconds, setSeconds] = useState(isPoll ? 60 : 120);
    const max = isPoll ? 5 : 4;
    const filled = options.map((o) => o.trim()).filter(Boolean);

    return (
        <form
            className="space-y-2"
            onSubmit={(e) => {
                e.preventDefault();
                onSubmit(isPoll ? { question: title, options: filled, duration_seconds: seconds } : { title, outcomes: filled, window_seconds: seconds });
            }}
        >
            <div className="font-bold text-[#ECEEF3]">{isPoll ? 'New poll' : 'New prediction'}</div>
            <input className={input} placeholder={isPoll ? 'Question' : 'What will happen?'} maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} autoFocus />
            {options.map((option, i) => (
                <input
                    key={i}
                    className={input}
                    placeholder={isPoll ? `Option ${i + 1}` : `Outcome ${i + 1}`}
                    maxLength={60}
                    value={option}
                    onChange={(e) => setOptions(options.map((o, j) => (j === i ? e.target.value : o)))}
                />
            ))}
            {options.length < max && (
                <button type="button" className="text-[11px] font-bold text-[#A78BFA]" onClick={() => setOptions([...options, ''])}>
                    <Plus className="w-3 h-3 inline" /> Add {isPoll ? 'option' : 'outcome'}
                </button>
            )}
            <label className="flex items-center gap-2 text-[11px] text-[#9AA1B2]">
                {isPoll ? 'Runs for' : 'Bets open for'}
                <select className={`${input} w-auto`} value={seconds} onChange={(e) => setSeconds(Number(e.target.value))}>
                    {[30, 60, 120, 300, 600].map((s) => (
                        <option key={s} value={s}>
                            {s < 60 ? `${s} seconds` : `${s / 60} minute${s === 60 ? '' : 's'}`}
                        </option>
                    ))}
                </select>
            </label>
            <div className="flex gap-2">
                <button type="submit" disabled={!title.trim() || filled.length < 2} className={`${smallButton} bg-[#7C3AED] hover:bg-[#6D28D9] text-white`}>
                    Start
                </button>
                <button type="button" onClick={onCancel} className={`${smallButton} text-[#9AA1B2]`}>
                    Cancel
                </button>
            </div>
        </form>
    );
}

function RewardList({
    rewards,
    balance,
    onRedeem,
}: {
    rewards: ChannelRewardItem[];
    balance: number;
    onRedeem: (reward: ChannelRewardItem, input: string) => void;
}) {
    const [selected, setSelected] = useState<ChannelRewardItem | null>(null);
    const [text, setText] = useState('');
    const needsText = selected && (selected.requires_input || selected.type === 'highlight_message');

    if (selected) {
        return (
            <form
                className="space-y-2 pt-1"
                onSubmit={(e) => {
                    e.preventDefault();
                    onRedeem(selected, text);
                }}
            >
                <div className="font-bold text-[#ECEEF3]">
                    {selected.title} · {selected.cost.toLocaleString()}
                </div>
                {selected.description && <p className="text-[11px] text-[#9AA1B2]">{selected.description}</p>}
                {needsText && (
                    <textarea
                        className={input}
                        rows={2}
                        maxLength={300}
                        placeholder={selected.input_prompt || 'Your message'}
                        value={text}
                        onChange={(e) => setText(e.target.value)}
                        autoFocus
                    />
                )}
                <div className="flex gap-2">
                    <button type="submit" disabled={Boolean(needsText && !text.trim())} className={`${smallButton} bg-[#7C3AED] hover:bg-[#6D28D9] text-white`}>
                        Redeem
                    </button>
                    <button type="button" className={`${smallButton} text-[#9AA1B2]`} onClick={() => (setSelected(null), setText(''))}>
                        Back
                    </button>
                </div>
            </form>
        );
    }

    return (
        <div className="grid grid-cols-2 gap-1.5 pt-1">
            {rewards.map((reward) => {
                const affordable = balance >= reward.cost;
                return (
                    <button
                        key={reward.id}
                        disabled={!affordable}
                        onClick={() => setSelected(reward)}
                        className="text-left rounded-lg border border-[#232733] p-2 hover:border-[#7C3AED] disabled:opacity-50 transition"
                        style={{ borderLeft: `4px solid ${reward.color}` }}
                        title={affordable ? reward.description ?? '' : `You need ${reward.cost - balance} more`}
                    >
                        <div className="font-bold text-[#ECEEF3] text-[11px] line-clamp-2">{reward.title}</div>
                        <div className="text-[10px] font-bold text-[#F59E0B] flex items-center gap-0.5">
                            <Coins className="w-3 h-3" />
                            {reward.cost.toLocaleString()}
                        </div>
                    </button>
                );
            })}
        </div>
    );
}
