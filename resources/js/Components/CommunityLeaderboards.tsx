import React, { useEffect, useState } from 'react';
import { usePage } from '@inertiajs/react';
import { MessageSquare, Sparkles, Trophy } from 'lucide-react';
import { PageProps } from '@/types';

interface Row {
    user_id: number;
    username: string;
    avatar_url: string | null;
    value: number;
}

interface Boards {
    top_chatters: Row[];
    points: Row[];
    points_enabled: boolean;
    points_name: string;
    me: { messages: number; points: number; points_rank: number | null } | null;
}

type Tab = 'chatters' | 'points';

/** Refreshed this often while the stream is live (the server caches for 30s anyway) */
const REFRESH_MS = 60_000;

/** "Top chatters this stream" and the channel's points leaderboard, on the watch page. */
export default function CommunityLeaderboards({ streamId, isLive }: { streamId: number; isLive: boolean }) {
    const { auth } = usePage<PageProps>().props;
    const [boards, setBoards] = useState<Boards | null>(null);
    const [tab, setTab] = useState<Tab>('chatters');

    useEffect(() => {
        let cancelled = false;
        const load = () => {
            if (document.visibilityState === 'hidden') return;
            fetch(`/api/streams/${streamId}/leaderboards`, { headers: { Accept: 'application/json' }, credentials: 'same-origin' })
                .then((r) => (r.ok ? r.json() : null))
                .then((data: Boards | null) => {
                    if (data && !cancelled) setBoards(data);
                })
                .catch(() => {});
        };
        load();
        if (!isLive) return () => void (cancelled = true);
        const timer = setInterval(load, REFRESH_MS);
        return () => {
            cancelled = true;
            clearInterval(timer);
        };
    }, [streamId, isLive]);

    if (!boards || (boards.top_chatters.length === 0 && boards.points.length === 0)) return null;

    const showPoints = boards.points_enabled && boards.points.length > 0;
    const active: Tab = showPoints ? tab : 'chatters';
    const rows = active === 'chatters' ? boards.top_chatters : boards.points;
    const unit = (n: number) =>
        active === 'chatters' ? (n === 1 ? 'message' : 'messages') : boards.points_name;
    const meInList = rows.some((r) => r.user_id === auth.user?.id);

    const tabClass = (t: Tab) =>
        `inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
            active === t ? 'bg-[#7C3AED] text-white' : 'text-[#746783] hover:bg-[#F5F0FF]'
        }`;

    return (
        <section className="bg-white rounded-2xl border border-[#E9DDFB] p-4 shadow-sm" aria-labelledby="leaderboard-heading">
            <div className="flex items-center justify-between gap-3 flex-wrap mb-3">
                <h3 id="leaderboard-heading" className="flex items-center gap-2 text-sm font-extrabold text-[#211533]">
                    <Trophy className="w-4 h-4 text-[#7C3AED]" /> Community
                </h3>
                {showPoints && (
                    <div className="flex items-center gap-1" role="tablist">
                        <button role="tab" aria-selected={active === 'chatters'} className={tabClass('chatters')} onClick={() => setTab('chatters')}>
                            <MessageSquare className="w-3.5 h-3.5" /> Top chatters
                        </button>
                        <button role="tab" aria-selected={active === 'points'} className={tabClass('points')} onClick={() => setTab('points')}>
                            <Sparkles className="w-3.5 h-3.5" /> {boards.points_name}
                        </button>
                    </div>
                )}
            </div>

            <p className="text-[11px] text-[#9B91A7] mb-2">
                {active === 'chatters' ? 'Top chatters: most messages in this stream' : `Most ${boards.points_name} on this channel`}
            </p>

            {rows.length === 0 ? (
                <p className="text-xs text-[#9B91A7] py-3">Nobody yet. Be the first!</p>
            ) : (
                <ol className="grid sm:grid-cols-2 gap-x-6 gap-y-1">
                    {rows.map((r, i) => (
                        <li
                            key={r.user_id}
                            className={`flex items-center gap-2.5 py-1.5 px-2 -mx-2 rounded-lg ${
                                r.user_id === auth.user?.id ? 'bg-[#F5F0FF]' : ''
                            }`}
                        >
                            <span
                                className={`w-5 text-center text-xs font-extrabold tabular-nums ${
                                    i === 0 ? 'text-[#B45309]' : i < 3 ? 'text-[#7C3AED]' : 'text-[#9B91A7]'
                                }`}
                            >
                                {i + 1}
                            </span>
                            {r.avatar_url ? (
                                <img src={r.avatar_url} alt="" className="w-6 h-6 rounded-full object-cover" />
                            ) : (
                                <span className="w-6 h-6 rounded-full bg-[#EDE3FF] text-[#7C3AED] text-[10px] font-bold flex items-center justify-center">
                                    {r.username.slice(0, 1).toUpperCase()}
                                </span>
                            )}
                            <span className="flex-1 min-w-0 truncate text-xs font-bold text-[#211533]">{r.username}</span>
                            <span className="text-xs tabular-nums text-[#746783]">
                                {r.value.toLocaleString()} <span className="text-[10px]">{unit(r.value)}</span>
                            </span>
                        </li>
                    ))}
                </ol>
            )}

            {boards.me && !meInList && (
                <p className="mt-3 pt-3 border-t border-[#F5F0FF] text-[11px] text-[#746783]">
                    {active === 'chatters'
                        ? `You: ${boards.me.messages.toLocaleString()} ${boards.me.messages === 1 ? 'message' : 'messages'} this stream`
                        : boards.me.points_rank
                          ? `You: #${boards.me.points_rank.toLocaleString()} with ${boards.me.points.toLocaleString()} ${boards.points_name}`
                          : `You don't have any ${boards.points_name} here yet. Watch live to earn them.`}
                </p>
            )}
        </section>
    );
}
