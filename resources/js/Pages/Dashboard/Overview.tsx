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
        <DashboardLayout title="Creator Studio Overview">
            <Head title="Streamer Dashboard" />

            <div className="space-y-8">
                {/* Live Broadcast Status Banner */}
                <div
                    className={`rounded-3xl p-6 md:p-8 border flex flex-col md:flex-row items-center justify-between gap-6 shadow-sm transition ${
                        stats.isLive
                            ? 'bg-gradient-to-r from-[#7C3AED] to-[#9333EA] text-white border-transparent'
                            : 'bg-white text-[#211533] border-[#E9DDFB]'
                    }`}
                >
                    <div className="flex items-center gap-4 text-center md:text-left">
                        <div
                            className={`w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 shadow-lg ${
                                stats.isLive
                                    ? 'bg-white/20 backdrop-blur-md text-white'
                                    : 'bg-[#EDE3FF] text-[#7C3AED]'
                            }`}
                        >
                            <Radio className={`w-7 h-7 ${stats.isLive ? 'animate-pulse text-[#EF4444]' : ''}`} />
                        </div>
                        <div>
                            <div className="flex flex-wrap items-center gap-2 mb-1">
                                <span
                                    className={`px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider ${
                                        stats.isLive ? 'bg-[#EF4444] text-white' : 'bg-[#F5F0FF] text-[#746783]'
                                    }`}
                                >
                                    {stats.isLive ? 'BROADCASTING LIVE' : 'OFFLINE'}
                                </span>
                                {stats.isLive && (
                                    <span className="text-xs font-semibold opacity-90">
                                        {currentStream?.current_viewers ?? 0} Concurrent Viewers
                                    </span>
                                )}

                                {/* MediaMTX Server Connection Status */}
                                {mediaMtxStatus && (
                                    <span
                                        className={`flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                                            mediaMtxStatus.connected
                                                ? 'bg-[#16A34A]/15 text-[#16A34A] border border-[#16A34A]/25'
                                                : 'bg-[#F59E0B]/15 text-[#F59E0B] border border-[#F59E0B]/25'
                                        }`}
                                    >
                                        <span className={`w-1.5 h-1.5 rounded-full ${mediaMtxStatus.connected ? 'bg-[#16A34A] animate-pulse' : 'bg-[#F59E0B]'}`} />
                                        <span>
                                            MediaMTX {mediaMtxStatus.connected ? `Connected (${mediaMtxStatus.latency_ms}ms)` : 'Standby (Port 1935)'}
                                        </span>
                                    </span>
                                )}
                            </div>
                            <h2 className="text-xl md:text-2xl font-extrabold">
                                {channel.title || `${channel.name}'s Stream Channel`}
                            </h2>
                            <p className="text-xs opacity-80 mt-1">
                                MediaMTX Ingest Ready • 4 Independent Quality Feeds (1080p, 720p, 480p, 360p)
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                        {stats.isLive && (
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
                                className="px-5 py-2.5 rounded-xl bg-[#EF4444] hover:bg-[#DC2626] text-white font-extrabold text-xs uppercase tracking-wider flex items-center gap-2 shadow-lg shadow-red-500/30 transition hover:scale-105"
                            >
                                <Square className="w-3.5 h-3.5 fill-white" />
                                <span>End Stream</span>
                            </button>
                        )}
                        <Link
                            href="/dashboard/settings"
                            className={`px-4 py-2.5 rounded-xl text-xs font-bold transition ${
                                stats.isLive
                                    ? 'bg-white/20 hover:bg-white/30 text-white backdrop-blur-md'
                                    : 'bg-[#FAF8FF] border border-[#E9DDFB] text-[#7C3AED] hover:bg-[#EDE3FF]'
                            }`}
                        >
                            OBS Ingest Config
                        </Link>
                        <Link
                            href="/dashboard/create-stream"
                            className={`px-5 py-2.5 rounded-xl text-xs font-bold shadow-lg transition ${
                                stats.isLive
                                    ? 'bg-white text-[#7C3AED] hover:bg-[#F5F0FF]'
                                    : 'bg-gradient-primary text-white shadow-[#7C3AED]/25 hover:opacity-95'
                            }`}
                        >
                            Edit Stream Info
                        </Link>
                    </div>
                </div>

                {/* Live encoder health from the media server */}
                <StreamHealthPanel />

                {/* Key Metrics Grid */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="bg-white rounded-2xl border border-[#E9DDFB] p-5 shadow-sm space-y-1">
                        <div className="flex items-center justify-between text-[#746783]">
                            <span className="text-xs font-bold uppercase">Followers</span>
                            <div className="p-2 rounded-xl bg-[#EDE3FF] text-[#7C3AED]"><Users className="w-4 h-4" /></div>
                        </div>
                        <p className="text-2xl font-extrabold text-[#211533]">{stats.followers.toLocaleString()}</p>
                        <p className="text-[11px] text-[#16A34A] font-semibold flex items-center gap-1">
                            <TrendingUp className="w-3.5 h-3.5" />
                            Active channel community
                        </p>
                    </div>

                    <div className="bg-white rounded-2xl border border-[#E9DDFB] p-5 shadow-sm space-y-1">
                        <div className="flex items-center justify-between text-[#746783]">
                            <span className="text-xs font-bold uppercase">Total Views</span>
                            <div className="p-2 rounded-xl bg-[#EDE3FF] text-[#9333EA]"><Eye className="w-4 h-4" /></div>
                        </div>
                        <p className="text-2xl font-extrabold text-[#211533]">{stats.totalViews.toLocaleString()}</p>
                        <p className="text-[11px] text-[#746783] font-medium">Across all broadcasts</p>
                    </div>

                    <div className="bg-white rounded-2xl border border-[#E9DDFB] p-5 shadow-sm space-y-1">
                        <div className="flex items-center justify-between text-[#746783]">
                            <span className="text-xs font-bold uppercase">Peak Concurrent</span>
                            <div className="p-2 rounded-xl bg-[#EDE3FF] text-[#EF4444]"><Radio className="w-4 h-4" /></div>
                        </div>
                        <p className="text-2xl font-extrabold text-[#211533]">{stats.peakViewers.toLocaleString()}</p>
                        <p className="text-[11px] text-[#746783] font-medium">Highest stream viewers</p>
                    </div>

                    <div className="bg-white rounded-2xl border border-[#E9DDFB] p-5 shadow-sm space-y-1">
                        <div className="flex items-center justify-between text-[#746783]">
                            <span className="text-xs font-bold uppercase">VODs Saved</span>
                            <div className="p-2 rounded-xl bg-[#EDE3FF] text-[#7C3AED]"><Film className="w-4 h-4" /></div>
                        </div>
                        <p className="text-2xl font-extrabold text-[#211533]">{stats.totalRecordings}</p>
                        <p className="text-[11px] text-[#746783] font-medium">1080p Past Broadcasts</p>
                    </div>
                </div>

                {/* Viewership Activity Chart */}
                <div className="bg-white rounded-3xl border border-[#E9DDFB] p-6 shadow-sm space-y-4">
                    <div className="flex items-center justify-between">
                        <div>
                            <h3 className="font-extrabold text-base text-[#211533]">Viewer Trends (Last 7 Days)</h3>
                            <p className="text-xs text-[#746783]">Concurrent viewers and total broadcast activity</p>
                        </div>
                        <div className="flex items-center gap-3 text-xs font-semibold text-[#746783]">
                            <div className="flex items-center gap-1.5">
                                <span className="w-3 h-3 rounded bg-gradient-primary inline-block" />
                                <span>Peak Viewers</span>
                            </div>
                        </div>
                    </div>

                    {/* CSS Bar Chart */}
                    <div className="h-44 pt-6 flex items-stretch justify-between gap-2 border-b border-[#F5F0FF]">
                        {chartData.map((d, i) => {
                            const barHeight = d.viewers > 0 ? Math.max(4, Math.round((d.viewers / maxChartValue) * 100)) : 0;
                            return (
                                <div
                                    key={i}
                                    className="flex-1 min-w-0 flex flex-col items-center gap-2 group"
                                    title={`${d.date}: ${d.viewers} peak viewers`}
                                >
                                    <div className="h-4 text-[10px] font-bold text-[#7C3AED] opacity-0 group-hover:opacity-100 transition">
                                        {d.viewers > 0 ? d.viewers : ''}
                                    </div>
                                    <div className="flex-1 w-full min-h-0 flex items-end justify-center">
                                        <div
                                            style={{ height: `${barHeight}%` }}
                                            className="w-full max-w-[36px] bg-gradient-primary rounded-t-xl group-hover:brightness-110 transition-all cursor-pointer shadow-sm shadow-[#7C3AED]/20"
                                        />
                                    </div>
                                    <span className="text-xs font-bold text-[#746783]">{d.day}</span>
                                </div>
                            );
                        })}
                    </div>
                </div>

                {/* Recent Past Broadcasts & Streams Grid */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Recent Recordings (VODs) */}
                    <div className="bg-white rounded-3xl border border-[#E9DDFB] p-6 shadow-sm space-y-4">
                        <div className="flex items-center justify-between">
                            <h3 className="font-extrabold text-base text-[#211533]">Recent Past Broadcasts (VOD)</h3>
                            <Link href="/dashboard/recordings" className="text-xs font-bold text-[#7C3AED] hover:underline">
                                View all VODs
                            </Link>
                        </div>

                        {recentRecordings.length === 0 ? (
                            <div className="p-6 text-center text-xs text-[#9B91A7] bg-[#FAF8FF] rounded-2xl border border-[#E9DDFB]">
                                No past broadcasts recorded yet. Enable "Save past broadcast" when going live!
                            </div>
                        ) : (
                            <div className="space-y-3">
                                {recentRecordings.map((vod) => (
                                    <div
                                        key={vod.id}
                                        className="flex items-center justify-between p-3 rounded-2xl bg-[#FAF8FF] border border-[#E9DDFB] hover:bg-[#F5F0FF] transition"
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
                                                <h4 className="font-bold text-xs text-[#211533] truncate max-w-[180px] sm:max-w-xs">
                                                    {vod.title}
                                                </h4>
                                                <p className="text-[10px] text-[#746783]">
                                                    {Math.floor(vod.duration_seconds / 60)} mins • {vod.views_count} views
                                                </p>
                                            </div>
                                        </div>
                                        <Link
                                            href={`/videos/${vod.unique_id || vod.id}`}
                                            className="p-2 rounded-xl text-[#7C3AED] hover:bg-white transition"
                                            title="Play VOD"
                                        >
                                            <Play className="w-4 h-4 fill-[#7C3AED]" />
                                        </Link>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Recent Streams */}
                    <div className="bg-white rounded-3xl border border-[#E9DDFB] p-6 shadow-sm space-y-4">
                        <div className="flex items-center justify-between">
                            <h3 className="font-extrabold text-base text-[#211533]">Recent Stream Sessions</h3>
                            <span className="text-xs text-[#746783]">Total: {stats.totalStreams}</span>
                        </div>

                        {recentStreams.length === 0 ? (
                            <div className="p-6 text-center text-xs text-[#9B91A7] bg-[#FAF8FF] rounded-2xl border border-[#E9DDFB]">
                                No stream sessions recorded yet. Start publishing with OBS!
                            </div>
                        ) : (
                            <div className="space-y-3">
                                {recentStreams.map((s) => (
                                    <div
                                        key={s.id}
                                        className="flex items-center justify-between p-3 rounded-2xl bg-[#FAF8FF] border border-[#E9DDFB]"
                                    >
                                        <div className="min-w-0">
                                            <div className="flex items-center gap-2">
                                                <span
                                                    className={`w-2 h-2 rounded-full ${
                                                        s.is_live ? 'bg-[#EF4444] animate-pulse' : 'bg-[#9B91A7]'
                                                    }`}
                                                />
                                                <h4 className="font-bold text-xs text-[#211533] truncate max-w-xs">
                                                    {s.title}
                                                </h4>
                                            </div>
                                            <p className="text-[10px] text-[#746783] mt-0.5">
                                                Category: <span className="font-semibold text-[#7C3AED]">{s.category?.name || 'Uncategorized'}</span>
                                            </p>
                                        </div>
                                        <div className="text-right shrink-0">
                                            <span className="text-xs font-bold text-[#211533]">{s.peak_viewers} peak</span>
                                            <p className="text-[10px] text-[#746783]">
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
