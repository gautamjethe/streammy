import React from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { Channel, Stream, Recording } from '@/types';
import DashboardLayout from '@/Components/DashboardLayout';
import { confirmDialog } from '@/Components/ConfirmModal';
import StreamHealthPanel from '@/Components/StreamHealthPanel';
import {
    Users,
    Eye,
    Radio,
    Film,
    Sparkles,
    ArrowUpRight,
    TrendingUp,
    Clock,
    Play,
    Square,
    CheckCircle2,
    AlertCircle,
    Activity,
} from 'lucide-react';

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
    recentStreams: Stream[];
    recentRecordings: Recording[];
    chartData: Array<{ day: string; viewers: number; hours: number }>;
    mediaMtxStatus?: {
        connected: boolean;
        latency_ms: number;
        host: string;
        rtmp_port: number;
        api_port: number;
        checked_at: string;
    };
}

export default function Overview({
    channel,
    currentStream,
    stats,
    recentStreams,
    recentRecordings,
    chartData,
    mediaMtxStatus,
}: OverviewProps) {
    const maxChartValue = Math.max(...chartData.map((d) => d.viewers), 100);

    return (
        <DashboardLayout title="Overview">
            <Head title="Streamer Dashboard" />

            <div className="space-y-6">
                {/* Broadcast status bar */}
                <div
                    className={`rounded-xl border px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
                        stats.isLive ? 'bg-[#12141A] border-[#DC2626]/40' : 'bg-[#12141A] border-[#232733]'
                    }`}
                >
                    <div className="flex items-center gap-4 min-w-0">
                        <span className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${stats.isLive ? 'bg-[#DC2626]/15 text-[#F87171]' : 'bg-[#181B23] text-[#8A91A3]'}`}>
                            <Radio className="w-5 h-5" />
                        </span>
                        <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                                <span
                                    className={`px-2 py-0.5 rounded text-[11px] font-bold uppercase tracking-wide ${
                                        stats.isLive ? 'bg-[#DC2626] text-white' : 'bg-[#232733] text-[#9AA1B2]'
                                    }`}
                                >
                                    {stats.isLive ? 'Live now' : 'Offline'}
                                </span>
                                {stats.isLive && (
                                    <span className="text-sm font-semibold text-[#F87171]">
                                        {currentStream?.current_viewers ?? 0} {(currentStream?.current_viewers ?? 0) === 1 ? 'viewer' : 'viewers'}
                                    </span>
                                )}
                                {mediaMtxStatus && (
                                    <span className={`flex items-center gap-1.5 text-xs ${mediaMtxStatus.connected ? 'text-[#4ADE80]' : 'text-[#FBBF24]'}`}>
                                        <span className={`w-1.5 h-1.5 rounded-full ${mediaMtxStatus.connected ? 'bg-[#4ADE80]' : 'bg-[#FBBF24]'}`} />
                                        Media server {mediaMtxStatus.connected ? `connected (${mediaMtxStatus.latency_ms}ms)` : 'on standby'}
                                    </span>
                                )}
                            </div>
                            <h2 className="mt-1 text-base font-semibold text-[#ECEEF3] truncate">
                                {(stats.isLive && currentStream?.title) || channel.title || `${channel.name}'s channel`}
                            </h2>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <Link href="/dashboard/settings" className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-semibold transition bg-[#181B23] border border-[#2A2F3C] text-[#ECEEF3] hover:bg-[#1C1F28]">OBS settings</Link>
                        <Link href="/dashboard/create-stream" className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-semibold transition bg-[#181B23] border border-[#2A2F3C] text-[#ECEEF3] hover:bg-[#1C1F28]">Edit stream info</Link>
                        {stats.isLive ? (
                            <button
                                onClick={async () => {
                                    if (await confirmDialog({
                                        title: 'End your live stream?',
                                        message: 'Your broadcast will stop and viewers will be disconnected.',
                                        confirmText: 'End Stream',
                                        cancelText: 'Keep Streaming',
                                        variant: 'danger',
                                    })) {
                                        router.post('/dashboard/stream/end');
                                    }
                                }}
                                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-semibold transition bg-[#DC2626] hover:bg-[#B91C1C] text-white"
                            >
                                <Square className="w-4 h-4 fill-white" />
                                End stream
                            </button>
                        ) : (
                            <Link href="/dashboard/create-stream" className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-semibold transition bg-[#7C3AED] hover:bg-[#6D28D9] text-white">
                                <Radio className="w-4 h-4" />
                                Go live
                            </Link>
                        )}
                    </div>
                </div>

                {/* Live encoder health from the media server */}
                <StreamHealthPanel />

                {/* Key Metrics Grid */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="bg-[#12141A] rounded-xl border border-[#232733] p-5 space-y-1">
                        <div className="flex items-center justify-between text-[#9AA1B2]">
                            <span className="text-xs font-medium uppercase tracking-wide">Followers</span>
                            <div className="p-2 rounded-xl bg-[#2A2140] text-[#A78BFA]"><Users className="w-4 h-4" /></div>
                        </div>
                        <p className="text-2xl font-semibold tabular-nums text-[#ECEEF3]">{stats.followers.toLocaleString()}</p>
                        <p className="text-[11px] text-[#4ADE80] font-semibold flex items-center gap-1">
                            <TrendingUp className="w-3.5 h-3.5" />
                            Active channel community
                        </p>
                    </div>

                    <div className="bg-[#12141A] rounded-xl border border-[#232733] p-5 space-y-1">
                        <div className="flex items-center justify-between text-[#9AA1B2]">
                            <span className="text-xs font-medium uppercase tracking-wide">Total Views</span>
                            <div className="p-2 rounded-xl bg-[#2A2140] text-[#C084FC]"><Eye className="w-4 h-4" /></div>
                        </div>
                        <p className="text-2xl font-semibold tabular-nums text-[#ECEEF3]">{stats.totalViews.toLocaleString()}</p>
                        <p className="text-[11px] text-[#9AA1B2] font-medium">Across all broadcasts</p>
                    </div>

                    <div className="bg-[#12141A] rounded-xl border border-[#232733] p-5 space-y-1">
                        <div className="flex items-center justify-between text-[#9AA1B2]">
                            <span className="text-xs font-medium uppercase tracking-wide">Peak Concurrent</span>
                            <div className="p-2 rounded-xl bg-[#2A2140] text-[#F87171]"><Radio className="w-4 h-4" /></div>
                        </div>
                        <p className="text-2xl font-semibold tabular-nums text-[#ECEEF3]">{stats.peakViewers.toLocaleString()}</p>
                        <p className="text-[11px] text-[#9AA1B2] font-medium">Highest stream viewers</p>
                    </div>

                    <div className="bg-[#12141A] rounded-xl border border-[#232733] p-5 space-y-1">
                        <div className="flex items-center justify-between text-[#9AA1B2]">
                            <span className="text-xs font-medium uppercase tracking-wide">VODs Saved</span>
                            <div className="p-2 rounded-xl bg-[#2A2140] text-[#A78BFA]"><Film className="w-4 h-4" /></div>
                        </div>
                        <p className="text-2xl font-semibold tabular-nums text-[#ECEEF3]">{stats.totalRecordings}</p>
                        <p className="text-[11px] text-[#9AA1B2] font-medium">1080p Past Broadcasts</p>
                    </div>
                </div>

                {/* Viewership Activity Chart */}
                <div className="bg-[#12141A] rounded-xl border border-[#232733] p-6 shadow-sm space-y-4">
                    <div className="flex items-center justify-between">
                        <div>
                            <h3 className="font-bold text-base text-[#ECEEF3]">Viewer Trends (Last 7 Days)</h3>
                            <p className="text-xs text-[#9AA1B2]">Concurrent viewers and total broadcast activity</p>
                        </div>
                        <div className="flex items-center gap-3 text-xs font-semibold text-[#9AA1B2]">
                            <div className="flex items-center gap-1.5">
                                <span className="w-3 h-3 rounded bg-gradient-primary inline-block" />
                                <span>Peak Viewers</span>
                            </div>
                        </div>
                    </div>

                    {/* CSS Bar Chart */}
                    <div className="h-44 pt-6 flex items-stretch justify-between gap-2 border-b border-[#1C1F28]">
                        {chartData.map((d, i) => {
                            const barHeight = d.viewers > 0 ? Math.max(4, Math.round((d.viewers / maxChartValue) * 100)) : 0;
                            return (
                                <div
                                    key={i}
                                    className="flex-1 min-w-0 flex flex-col items-center gap-2 group"
                                    title={`${d.date}: ${d.viewers} peak viewers`}
                                >
                                    <div className="h-4 text-[10px] font-bold text-[#A78BFA] opacity-0 group-hover:opacity-100 transition">
                                        {d.viewers > 0 ? d.viewers : ''}
                                    </div>
                                    <div className="flex-1 w-full min-h-0 flex items-end justify-center">
                                        <div
                                            style={{ height: `${barHeight}%` }}
                                            className="w-full max-w-[36px] bg-gradient-primary rounded-t-xl group-hover:brightness-110 transition-all cursor-pointer shadow-sm"
                                        />
                                    </div>
                                    <span className="text-xs font-bold text-[#9AA1B2]">{d.day}</span>
                                </div>
                            );
                        })}
                    </div>
                </div>

                {/* Recent Past Broadcasts & Streams Grid */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Recent Recordings (VODs) */}
                    <div className="bg-[#12141A] rounded-xl border border-[#232733] p-6 shadow-sm space-y-4">
                        <div className="flex items-center justify-between">
                            <h3 className="font-bold text-base text-[#ECEEF3]">Recent Past Broadcasts (VOD)</h3>
                            <Link href="/dashboard/recordings" className="text-xs font-bold text-[#A78BFA] hover:underline">
                                View all VODs
                            </Link>
                        </div>

                        {recentRecordings.length === 0 ? (
                            <div className="p-6 text-center text-xs text-[#8A91A3] bg-[#0D0F14] rounded-xl border border-[#232733]">
                                No past broadcasts recorded yet. Enable "Save past broadcast" when going live!
                            </div>
                        ) : (
                            <div className="space-y-3">
                                {recentRecordings.map((vod) => (
                                    <div
                                        key={vod.id}
                                        className="flex items-center justify-between p-3 rounded-2xl bg-[#0D0F14] border border-[#232733] hover:bg-[#181B23] transition"
                                    >
                                        <div className="flex items-center gap-3">
                                            <div className="relative w-16 h-10 rounded-lg bg-black overflow-hidden shrink-0">
                                                <img
                                                    src={vod.thumbnail_url || 'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=200&auto=format&fit=crop&q=80'}
                                                    alt={vod.title}
                                                    className="w-full h-full object-cover"
                                                />
                                            </div>
                                            <div className="min-w-0">
                                                <h4 className="font-bold text-xs text-[#ECEEF3] truncate max-w-[180px] sm:max-w-xs">
                                                    {vod.title}
                                                </h4>
                                                <p className="text-[10px] text-[#9AA1B2]">
                                                    {Math.floor(vod.duration_seconds / 60)} mins • {vod.views_count} views
                                                </p>
                                            </div>
                                        </div>
                                        <Link
                                            href={`/videos/${vod.unique_id || vod.id}`}
                                            className="p-2 rounded-xl text-[#A78BFA] hover:bg-[#181B23] transition"
                                            title="Play VOD"
                                        >
                                            <Play className="w-4 h-4 fill-[#A78BFA]" />
                                        </Link>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Recent Streams */}
                    <div className="bg-[#12141A] rounded-xl border border-[#232733] p-6 shadow-sm space-y-4">
                        <div className="flex items-center justify-between">
                            <h3 className="font-bold text-base text-[#ECEEF3]">Recent Stream Sessions</h3>
                            <span className="text-xs text-[#9AA1B2]">Total: {stats.totalStreams}</span>
                        </div>

                        {recentStreams.length === 0 ? (
                            <div className="p-6 text-center text-xs text-[#8A91A3] bg-[#0D0F14] rounded-xl border border-[#232733]">
                                No stream sessions recorded yet. Start publishing with OBS!
                            </div>
                        ) : (
                            <div className="space-y-3">
                                {recentStreams.map((s) => (
                                    <div
                                        key={s.id}
                                        className="flex items-center justify-between p-3 rounded-2xl bg-[#0D0F14] border border-[#232733]"
                                    >
                                        <div className="min-w-0">
                                            <div className="flex items-center gap-2">
                                                <span
                                                    className={`w-2 h-2 rounded-full ${
                                                        s.is_live ? 'bg-[#DC2626] animate-pulse' : 'bg-[#4B5162]'
                                                    }`}
                                                />
                                                <h4 className="font-bold text-xs text-[#ECEEF3] truncate max-w-xs">
                                                    {s.title}
                                                </h4>
                                            </div>
                                            <p className="text-[10px] text-[#9AA1B2] mt-0.5">
                                                Category: <span className="font-semibold text-[#A78BFA]">{s.category?.name || 'Uncategorized'}</span>
                                            </p>
                                        </div>
                                        <div className="text-right shrink-0">
                                            <span className="text-xs font-bold text-[#ECEEF3]">{s.peak_viewers} peak</span>
                                            <p className="text-[10px] text-[#9AA1B2]">
                                                {s.started_at ? new Date(s.started_at).toLocaleDateString() : 'Recent'}
                                            </p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </DashboardLayout>
    );
}
