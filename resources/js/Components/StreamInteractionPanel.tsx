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
}

const card = 'rounded-2xl border border-[#E9DDFB] bg-white p-3 space-y-2';
const smallButton = 'px-2.5 py-1 rounded-lg text-[11px] font-bold transition disabled:opacity-50';
const input = 'w-full px-2.5 py-1.5 text-xs bg-[#FAF8FF] border border-[#E9DDFB] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#7C3AED]';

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
export default function StreamInteractionPanel({ streamId, isLive, pointsVersion = 0 }: Props) {
    const { auth, reverb } = usePage<PageProps>().props;
    const [state, setState] = useState<InteractionState | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [toast, setToast] = useState<string | null>(null);
    const [composer, setComposer] = useState<'poll' | 'prediction' | null>(null);
    const [rewardsOpen, setRewardsOpen] = useState(false);
    const toastTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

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

    if (!state) return null;

    const { poll, prediction, points, rewards, can_manage: canManage } = state;
    const showPointsBar = Boolean(auth.user && points.enabled && isLive);
    if (!poll && !prediction && !canManage && !showPointsBar && !toast) return null;

    return (
        <div className="space-y-2 text-xs">
            {toast && (
                <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-gradient-primary text-white font-semibold shadow-md">
                    <Gift className="w-4 h-4 shrink-0" />
                    <span className="flex-1">{toast}</span>
                </div>
            )}

            {error && (
                <div className="flex items-start gap-2 px-3 py-2 rounded-xl bg-[#EF4444]/10 border border-[#EF4444]/20 text-[#EF4444] font-semibold">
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
                            <span className="font-bold text-[#211533] flex-1">Mod tools</span>
                            <button className={`${smallButton} bg-[#F5F0FF] text-[#7C3AED] hover:bg-[#EDE3FF]`} onClick={() => setComposer('poll')}>
                                <BarChart2 className="w-3 h-3 inline mr-1" />
                                Poll
                            </button>
                            {points.enabled && (
                                <button className={`${smallButton} bg-[#F5F0FF] text-[#7C3AED] hover:bg-[#EDE3FF]`} onClick={() => setComposer('prediction')}>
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
                        <span className="font-extrabold text-[#211533]">{points.balance.toLocaleString()}</span>
                        <span className="text-[#746783] flex-1">{points.name}</span>
                        {rewards.length > 0 && (
                            <button className={`${smallButton} bg-gradient-primary text-white`} onClick={() => setRewardsOpen(!rewardsOpen)}>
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
            <div className="flex items-center gap-2">
                <BarChart2 className="w-4 h-4 text-[#7C3AED]" />
                <span className="font-extrabold text-[#211533] flex-1">{poll.question}</span>
                <span className="text-[10px] font-bold text-[#746783]">{open ? formatSeconds(left) : 'Final results'}</span>
            </div>
            <div className="space-y-1.5">
                {poll.options.map((option) => {
                    const pct = percent(option.votes, poll.total_votes);
                    const mine = myVote === option.id;
                    return showResults ? (
                        <div key={option.id} className="relative overflow-hidden rounded-lg border border-[#E9DDFB] px-2.5 py-1.5">
                            <div
                                className={`absolute inset-y-0 left-0 ${!open && option.votes === winner && winner > 0 ? 'bg-[#7C3AED]/25' : 'bg-[#EDE3FF]'}`}
                                style={{ width: `${pct}%` }}
                            />
                            <div className="relative flex justify-between gap-2 font-semibold text-[#211533]">
                                <span>
                                    {option.label} {mine && <span className="text-[#7C3AED]">✓</span>}
                                </span>
                                <span className="tabular-nums">
                                    {pct}% · {option.votes}
                                </span>
                            </div>
                        </div>
                    ) : (
                        <button
                            key={option.id}
                            disabled={!canVote}
                            onClick={() => onVote(option.id)}
                            className="w-full text-left rounded-lg border border-[#E9DDFB] px-2.5 py-1.5 font-semibold text-[#211533] hover:bg-[#F5F0FF] hover:border-[#7C3AED] disabled:opacity-60 transition"
                        >
                            {option.label}
                        </button>
                    );
                })}
            </div>
            <div className="flex items-center justify-between text-[10px] text-[#746783]">
                <span>
                    {poll.total_votes} vote{poll.total_votes === 1 ? '' : 's'}
                    {!canVote && open ? ' · log in to vote' : ''}
                </span>
                {canManage && open && (
                    <button className={`${smallButton} text-[#EF4444] hover:bg-red-50`} onClick={onEnd}>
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
                <span className="font-extrabold text-[#211533] flex-1">{prediction.title}</span>
            </div>
            <p className="text-[10px] font-bold text-[#746783]">{statusText}</p>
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
                            className={`rounded-lg border p-2 space-y-0.5 ${won ? 'border-[#16A34A] bg-[#DCFCE7]' : mine ? 'border-[#7C3AED] bg-[#F5F0FF]' : 'border-[#E9DDFB]'}`}
                        >
                            <div className="font-bold text-[#211533] truncate">
                                {won && '🏆 '}
                                {outcome.label}
                            </div>
                            <div className="text-[10px] text-[#746783] tabular-nums">
                                {share}% · {outcome.total_points.toLocaleString()} pts · {outcome.users_count} 👤
                            </div>
                            <div className="text-[10px] font-bold text-[#7C3AED]">{ratio ? `1:${ratio.toFixed(2)}` : '—'}</div>
                            {canBet && takingBets && (!myEntry || mine) && (
                                <button
                                    className={`${smallButton} w-full bg-gradient-primary text-white`}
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
                    <span className="text-[10px] text-[#746783]">
                        of {balance.toLocaleString()} {pointsName}
                    </span>
                </div>
            )}

            {myEntry && (
                <p className="text-[10px] font-semibold text-[#211533]">
                    You bet {myEntry.points.toLocaleString()}
                    {prediction.status === 'resolved' &&
                        (myEntry.payout > 0 ? ` and won ${myEntry.payout.toLocaleString()}! 🎉` : ' and lost this one.')}
                </p>
            )}

            {canManage && !finished && (
                <div className="flex flex-wrap gap-1.5 pt-1 border-t border-[#F5F0FF]">
                    {prediction.status === 'active' && (
                        <button className={`${smallButton} bg-[#F5F0FF] text-[#7C3AED]`} onClick={() => onManage('lock')}>
                            <Lock className="w-3 h-3 inline mr-1" />
                            Close bets
                        </button>
                    )}
                    <button className={`${smallButton} bg-[#DCFCE7] text-[#16A34A]`} onClick={() => setPickingWinner(!pickingWinner)}>
                        {pickingWinner ? 'Cancel picking' : 'Pick result'}
                    </button>
                    <button className={`${smallButton} text-[#EF4444] hover:bg-red-50`} onClick={() => onManage('cancel')}>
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
            <div className="font-bold text-[#211533]">{isPoll ? 'New poll' : 'New prediction'}</div>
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
                <button type="button" className="text-[11px] font-bold text-[#7C3AED]" onClick={() => setOptions([...options, ''])}>
                    <Plus className="w-3 h-3 inline" /> Add {isPoll ? 'option' : 'outcome'}
                </button>
            )}
            <label className="flex items-center gap-2 text-[11px] text-[#746783]">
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
                <button type="submit" disabled={!title.trim() || filled.length < 2} className={`${smallButton} bg-gradient-primary text-white`}>
                    Start
                </button>
                <button type="button" onClick={onCancel} className={`${smallButton} text-[#746783]`}>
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
                <div className="font-bold text-[#211533]">
                    {selected.title} · {selected.cost.toLocaleString()}
                </div>
                {selected.description && <p className="text-[11px] text-[#746783]">{selected.description}</p>}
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
                    <button type="submit" disabled={Boolean(needsText && !text.trim())} className={`${smallButton} bg-gradient-primary text-white`}>
                        Redeem
                    </button>
                    <button type="button" className={`${smallButton} text-[#746783]`} onClick={() => (setSelected(null), setText(''))}>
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
                        className="text-left rounded-lg border border-[#E9DDFB] p-2 hover:border-[#7C3AED] disabled:opacity-50 transition"
                        style={{ borderLeft: `4px solid ${reward.color}` }}
                        title={affordable ? reward.description ?? '' : `You need ${reward.cost - balance} more`}
                    >
                        <div className="font-bold text-[#211533] text-[11px] line-clamp-2">{reward.title}</div>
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
