import React, { useEffect, useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import DashboardLayout from '@/Components/DashboardLayout';
import StreamHealthPanel from '@/Components/StreamHealthPanel';
import { confirmDialog } from '@/Components/ConfirmModal';
import { Channel, Stream } from '@/types';

interface PeriodStats {
    new_followers: number;
    avg_viewers: number;
    watch_hours: number;
    chat_messages: number;
}

interface PeakPoint {
    id: number;
    title: string;
    date: string;
    peak: number;
}

interface StreamRow {
    id: number;
    unique_id: string | null;
    title: string;
    is_live: boolean;
    started_at: string;
    duration_seconds: number;
    peak: number;
    new_followers: number;
}

interface OverviewProps {
    channel: Channel;
    currentStream: Stream | null;
    stats: {
        followers: number;
        totalViews: number;
        peakViewers: number;
        totalStreams: number;
        totalRecordings: number;
        isLive: boolean;
    };
    range: 7 | 30 | 90;
    periodStats: { current: PeriodStats; previous: PeriodStats };
    peakSeries: PeakPoint[];
    streamRows: StreamRow[];
    mediaMtxStatus?: {
        connected: boolean;
        latency_ms: number;
    } | null;
}

const RANGES = [7, 30, 90] as const;

function compact(n: number): string {
    if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
    if (n >= 10_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
    return n.toLocaleString();
}

function duration(seconds: number): string {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    return h > 0 ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}m`;
}

function shortDate(iso: string): string {
    return new Date(iso).toLocaleDateString([], { month: 'short', day: 'numeric' });
}

/** "+18% vs before", or a neutral note when there is nothing to compare with. */
function delta(current: number, previous: number): { text: string; tone: string } {
    if (previous <= 0) {
        return current > 0 ? { text: 'New this period', tone: 'text-[#34D399]' } : { text: 'No activity yet', tone: 'text-[#8A91A3]' };
    }
    const pct = Math.round(((current - previous) / previous) * 100);
    if (pct === 0) return { text: 'Same as before', tone: 'text-[#8A91A3]' };
    return pct > 0
        ? { text: `+${pct}% vs before`, tone: 'text-[#34D399]' }
        : { text: `${pct}% vs before`, tone: 'text-[#F87171]' };
}

function Uptime({ since }: { since: string }) {
    const [now, setNow] = useState(() => Date.now());
    useEffect(() => {
        const t = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(t);
    }, []);
    const secs = Math.max(0, Math.floor((now - new Date(since).getTime()) / 1000));
    const pad = (n: number) => String(n).padStart(2, '0');
    return <span className="tabular-nums">{Math.floor(secs / 3600)}:{pad(Math.floor((secs % 3600) / 60))}:{pad(secs % 60)}</span>;
}

export default function Overview({ channel, currentStream, stats, range, periodStats, peakSeries, streamRows, mediaMtxStatus }: OverviewProps) {
    const [hovered, setHovered] = useState<number | null>(null);
    const cur = periodStats.current;
    const prev = periodStats.previous;
    const isLive = stats.isLive && !!currentStream;

    const statTiles = [
        { label: 'Followers', value: compact(stats.followers), d: { text: `+${cur.new_followers.toLocaleString()} this period`, tone: cur.new_followers > 0 ? 'text-[#34D399]' : 'text-[#8A91A3]' } },
        { label: 'Average viewers', value: compact(cur.avg_viewers), d: delta(cur.avg_viewers, prev.avg_viewers) },
        { label: 'Hours watched', value: compact(Math.round(cur.watch_hours)), d: delta(cur.watch_hours, prev.watch_hours) },
        { label: 'Chat messages', value: compact(cur.chat_messages), d: delta(cur.chat_messages, prev.chat_messages) },
    ];

    const maxPeak = Math.max(1, ...peakSeries.map((p) => p.peak));
    const axisIdx = peakSeries.length > 0
        ? [0, Math.floor((peakSeries.length - 1) / 3), Math.floor(((peakSeries.length - 1) * 2) / 3), peakSeries.length - 1].filter((v, i, a) => a.indexOf(v) === i)
        : [];
    const axisLabels = axisIdx.map((i, idx) => {
        const isLast = idx === axisIdx.length - 1;
        const d = new Date(peakSeries[i].date);
        return isLast && d.toDateString() === new Date().toDateString() ? 'Today' : shortDate(peakSeries[i].date);
    });

    const endStream = async () => {
        if (await confirmDialog({
            title: 'End your live stream?',
            message: 'Your broadcast will stop and viewers will be disconnected.',
            confirmText: 'End Stream',
            cancelText: 'Keep Streaming',
            variant: 'danger',
        })) {
            router.post('/dashboard/stream/end');
        }
    };

    return (
        <DashboardLayout>
            <Head title="Overview" />

            <div className="max-w-[1120px] mx-auto flex flex-col gap-6">
                {/* Title + range switch */}
                <div className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                        <h1 className="text-[26px] font-extrabold tracking-[-0.02em] text-[#ECEEF3]">Overview</h1>
                        <p className="mt-1.5 text-sm text-[#9AA1B2]">Last {range} days compared with the {range} before</p>
                    </div>
                    <div className="flex gap-1 bg-[#12141A] border border-[#232733] rounded-[10px] p-[3px]" role="group" aria-label="Time range">
                        {RANGES.map((r) => (
                            <button
                                key={r}
                                type="button"
                                aria-pressed={range === r}
                                onClick={() => router.get('/dashboard', { range: r }, { preserveScroll: true, preserveState: true, replace: true })}
                                className={`rounded-[7px] px-3 py-[7px] text-[13px] font-semibold transition ${range === r ? 'bg-[#232733] text-[#ECEEF3]' : 'text-[#9AA1B2] hover:text-[#ECEEF3]'}`}
                            >
                                {r} days
                            </button>
                        ))}
                    </div>
                </div>

                {/* Live status bar */}
                <section className="flex flex-wrap items-center gap-5 px-6 py-5 border border-[#232733] rounded-[14px] bg-[#12141A]">
                    {isLive ? (
                        <span className="flex items-center gap-2 font-bold text-[#F87171]">
                            <span className="w-[9px] h-[9px] rounded-full bg-[#EF4444] shadow-[0_0_0_4px_rgba(239,68,68,0.18)]" />
                            Live now
                        </span>
                    ) : (
                        <span className="flex items-center gap-2 font-bold text-[#9AA1B2]">
                            <span className="w-[9px] h-[9px] rounded-full bg-[#4B5162]" />
                            Offline
                        </span>
                    )}
                    <div className="flex-[1_1_260px] min-w-0">
                        <div className="font-semibold text-[#ECEEF3] truncate">
                            {isLive ? currentStream!.title : channel.title || `${channel.name}'s channel`}
                        </div>
                        <div className="text-[13px] text-[#9AA1B2]">
                            {isLive ? (
                                <>
                                    {currentStream!.started_at && <><Uptime since={currentStream!.started_at} /> · </>}
                                    {(currentStream!.current_viewers ?? 0).toLocaleString()} watching
                                    {mediaMtxStatus && <> · media server {mediaMtxStatus.connected ? 'connected' : 'not responding'}</>}
                                </>
                            ) : (
                                <>
                                    {streamRows[0] ? `Last stream ${shortDate(streamRows[0].started_at)}` : 'You have not streamed yet'}
                                    {mediaMtxStatus && <> · media server {mediaMtxStatus.connected ? 'ready' : 'on standby'}</>}
                                </>
                            )}
                        </div>
                    </div>
                    <Link href="/dashboard/settings" className="h-10 px-4 rounded-[10px] border border-[#2A2F3C] text-[#ECEEF3] font-semibold flex items-center hover:bg-[#181B23] transition">
                        Stream settings
                    </Link>
                    {isLive ? (
                        <button type="button" onClick={endStream} className="h-10 px-4 rounded-[10px] bg-[#B91C1C] hover:bg-[#991B1B] text-white font-bold transition">
                            End stream
                        </button>
                    ) : (
                        <Link href="/dashboard/create-stream" className="h-10 px-4 rounded-[10px] bg-[#7C3AED] hover:bg-[#6D28D9] text-white font-bold flex items-center transition">
                            Go live
                        </Link>
                    )}
                </section>

                {/* Stat tiles */}
                <div className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-4">
                    {statTiles.map((s) => (
                        <section key={s.label} className="p-5 border border-[#232733] rounded-[14px] bg-[#12141A] flex flex-col gap-1.5">
                            <span className="text-[13px] text-[#9AA1B2] font-medium">{s.label}</span>
                            <span className="text-[28px] font-extrabold tracking-[-0.02em] text-[#ECEEF3] tabular-nums">{s.value}</span>
                            <span className={`text-xs font-semibold ${s.d.tone}`}>{s.d.text}</span>
                        </section>
                    ))}
                </div>

                {/* Chart + health */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                    <section className="lg:col-span-2 min-w-0 p-[22px] border border-[#232733] rounded-[14px] bg-[#12141A] flex flex-col gap-4">
                        <div className="flex justify-between items-baseline">
                            <h2 className="text-[15px] font-bold text-[#ECEEF3]">Peak viewers per stream</h2>
                            <span className="text-xs text-[#8A91A3]">Last {peakSeries.length || 12} streams</span>
                        </div>
                        {peakSeries.length === 0 ? (
                            <div className="h-[220px] flex items-center justify-center text-sm text-[#8A91A3] border-b border-[#2A2F3C]">
                                Your streams will show up here after your first broadcast.
                            </div>
                        ) : (
                            <>
                                <div className="relative h-[220px] flex items-end gap-0.5 border-b border-[#2A2F3C]" role="img" aria-label={`Peak viewers for your last ${peakSeries.length} streams, highest ${maxPeak.toLocaleString()}`}>
                                    <div className="absolute inset-x-0 top-0 border-t border-dashed border-[#1F232D]" />
                                    <div className="absolute inset-x-0 top-1/2 border-t border-dashed border-[#1F232D]" />
                                    {peakSeries.map((p, i) => (
                                        <div
                                            key={p.id}
                                            className="relative flex-1 h-full flex items-end"
                                            onMouseEnter={() => setHovered(i)}
                                            onMouseLeave={() => setHovered(null)}
                                        >
                                            <div
                                                className="w-full max-w-[56px] mx-auto rounded-t"
                                                style={{
                                                    height: `${Math.max(1.5, (p.peak / maxPeak) * 100)}%`,
                                                    backgroundColor: i === peakSeries.length - 1 || hovered === i ? '#A78BFA' : '#5B3FB8',
                                                }}
                                            />
                                            {hovered === i && (
                                                <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-10 whitespace-nowrap rounded-lg border border-[#2A2F3C] bg-[#0D0F14] px-2.5 py-1.5 text-xs shadow-lg shadow-black/40 pointer-events-none">
                                                    <div className="font-semibold text-[#ECEEF3] tabular-nums">{p.peak.toLocaleString()} peak</div>
                                                    <div className="text-[#8A91A3] max-w-[200px] truncate">{shortDate(p.date)} · {p.title}</div>
                                                </div>
                                            )}
                                        </div>
                                    ))}
                                </div>
                                <div className="flex justify-between text-xs text-[#8A91A3]">
                                    {axisLabels.map((l, i) => <span key={i}>{l}</span>)}
                                </div>
                            </>
                        )}
                    </section>

                    <StreamHealthPanel compact />
                </div>

                {/* Recent streams table */}
                <section className="border border-[#232733] rounded-[14px] bg-[#12141A] overflow-hidden">
                    <div className="flex justify-between items-center px-[22px] py-[18px] border-b border-[#232733]">
                        <h2 className="text-[15px] font-bold text-[#ECEEF3]">Recent streams</h2>
                        <Link href="/dashboard/analytics" className="text-[13px] font-semibold text-[#C4B5FD] hover:text-[#DDD6FE]">All analytics</Link>
                    </div>
                    {streamRows.length === 0 ? (
                        <p className="px-[22px] py-8 text-sm text-[#8A91A3]">No streams yet. When you go live, each broadcast is listed here.</p>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full border-collapse text-[13px] min-w-[640px]">
                                <thead>
                                    <tr className="text-[#8A91A3] text-left">
                                        <th className="px-[22px] py-3 font-semibold">Stream</th>
                                        <th className="p-3 font-semibold">Date</th>
                                        <th className="p-3 font-semibold">Length</th>
                                        <th className="p-3 font-semibold text-right">Peak</th>
                                        <th className="px-[22px] py-3 font-semibold text-right">New followers</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {streamRows.map((r) => (
                                        <tr key={r.id} className="border-t border-[#1C1F28] hover:bg-[#181B23] transition-colors">
                                            <td className="px-[22px] py-3.5 font-semibold text-[#ECEEF3]">
                                                <Link href={`/dashboard/analytics/${r.id}`} className="hover:text-[#C4B5FD] flex items-center gap-2">
                                                    {r.is_live && <span className="px-1.5 py-px rounded bg-[#DC2626] text-white text-[10px] font-bold uppercase">Live</span>}
                                                    <span className="truncate max-w-[360px]">{r.title}</span>
                                                </Link>
                                            </td>
                                            <td className="px-3 py-3.5 text-[#9AA1B2]">{shortDate(r.started_at)}</td>
                                            <td className="px-3 py-3.5 text-[#9AA1B2]">{duration(r.duration_seconds)}</td>
                                            <td className="px-3 py-3.5 text-right tabular-nums text-[#ECEEF3]">{r.peak.toLocaleString()}</td>
                                            <td className="px-[22px] py-3.5 text-right tabular-nums text-[#ECEEF3]">{r.new_followers > 0 ? `+${r.new_followers}` : '0'}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </section>
            </div>
        </DashboardLayout>
    );
}
