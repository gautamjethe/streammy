import React, { useEffect, useState } from 'react';
import { usePage } from '@inertiajs/react';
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

    if (!boards) return null;

    const showPoints = boards.points_enabled && boards.points.length > 0;
    const active: Tab = showPoints ? tab : 'chatters';
    const rows = active === 'chatters' ? boards.top_chatters : boards.points;
    const unit = (n: number) =>
        active === 'chatters' ? (n === 1 ? 'message' : 'messages') : boards.points_name;
    const meInList = rows.some((r) => r.user_id === auth.user?.id);

    const tabClass = (t: Tab) =>
        `rounded-md px-2.5 py-[5px] text-xs font-semibold transition ${
            active === t ? 'bg-[#232733] text-[#ECEEF3]' : 'text-[#9AA1B2] hover:text-[#ECEEF3]'
        }`;

    return (
        <section className="bg-[#12141A] rounded-[14px] border border-[#232733] p-5 flex flex-col gap-3" aria-labelledby="leaderboard-heading">
            <div className="flex items-center justify-between gap-3">
                <h2 id="leaderboard-heading" className="text-[15px] font-bold text-[#ECEEF3]">Community</h2>
                {showPoints ? (
                    <div className="flex gap-1 bg-[#0D0F14] rounded-lg p-[3px]" role="tablist">
                        <button role="tab" aria-selected={active === 'chatters'} className={tabClass('chatters')} onClick={() => setTab('chatters')}>
                            Top chatters
                        </button>
                        <button role="tab" aria-selected={active === 'points'} className={tabClass('points')} onClick={() => setTab('points')}>
                            {boards.points_name}
                        </button>
                    </div>
                ) : (
                    <span className="text-xs text-[#8A91A3]">Top chatters</span>
                )}
            </div>

            {rows.length === 0 ? (
                <p className="text-[13px] text-[#8A91A3]">
                    {active === 'chatters' ? 'Nobody has chatted yet. Say hello to be first.' : `Nobody has ${boards.points_name} yet.`}
                </p>
            ) : (
                <ol className="flex flex-col gap-2.5">
                    {rows.map((r, i) => (
                        <li
                            key={r.user_id}
                            className={`flex items-center gap-2.5 text-[13px] rounded-lg ${
                                r.user_id === auth.user?.id ? 'bg-[#181B23] -mx-2 px-2 py-1' : ''
                            }`}
                        >
                            <span
                                className="w-[18px] text-center font-bold tabular-nums text-[#8A91A3]"
                            >
                                {i + 1}
                            </span>
                            {r.avatar_url ? (
                                <img src={r.avatar_url} alt="" className="w-[26px] h-[26px] rounded-full object-cover" />
                            ) : (
                                <span className="w-[26px] h-[26px] rounded-full bg-[#262A36] text-[#ECEEF3] text-[11px] font-bold flex items-center justify-center">
                                    {r.username.slice(0, 1).toUpperCase()}
                                </span>
                            )}
                            <span className="flex-1 min-w-0 truncate font-semibold text-[#ECEEF3]">{r.username}</span>
                            <span className="tabular-nums text-[#9AA1B2]">
                                {r.value.toLocaleString()} {unit(r.value)}
                            </span>
                        </li>
                    ))}
                </ol>
            )}

            {boards.me && !meInList && (
                <p className="pt-3 border-t border-[#1C1F28] text-xs text-[#9AA1B2]">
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
