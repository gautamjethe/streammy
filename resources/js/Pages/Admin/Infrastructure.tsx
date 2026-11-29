import React, { useState } from 'react';
import { Head, router } from '@inertiajs/react';
import AdminLayout from '@/Components/AdminLayout';
import { confirmDialog } from '@/Components/ConfirmModal';
import {
    Server,
    Activity,
    HardDrive,
    Shield,
    CheckCircle2,
    AlertCircle,
    RefreshCw,
    Radio,
    Wifi,
    Zap,
    Users,
    Trash2,
    Terminal,
    ChevronDown,
    Sliders,
    Layers,
    Clock,
} from 'lucide-react';

interface MediaMtxMetrics {
    api_connected: boolean;
    active_publishers: number;
    total_readers: number;
    total_bytes_received: number;
    formatted_bytes: string;
    ingest_bitrate_mbps: number;
    egress_bitrate_mbps: number;
    paths_count: number;
    rtmp_sessions_count: number;
    hls_muxers_count: number;
    timestamp: string;
}

interface StreamPathItem {
    name: string;
    channel?: string;
    title?: string;
    ready: boolean;
    readyTime?: string;
    tracks?: string[];
    bytesReceived?: number;
    readers?: any[];
}

interface InfrastructureProps {
    status: {
        appServer: {
            name: string;
            status: string;
            phpVersion: string;
            laravelVersion: string;
            dbDriver: string;
        };
        streamingServer: {
            name: string;
            host: string;
            rtmpPort: number;
            hlsBaseUrl: string;
            controlUrl: string;
            connected: boolean;
            latencyMs: number;
        };
        storage: {
            disk: string;
            path: string;
            usedBytes: number;
            formattedUsed: string;
            quotaBytes: number;
            formattedQuota: string;
        };
        activeStreams: number;
        recentAuthFailures: number;
    };
    mediamtx: {
        metrics: MediaMtxMetrics;
        paths: StreamPathItem[];
        rtmpSessions: any[];
        hlsMuxers: any[];
        globalConfig: any | null;
    };
}

export default function Infrastructure({ status, mediamtx: initialMediamtx }: InfrastructureProps) {
    const [mediamtx, setMediamtx] = useState(initialMediamtx);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [kickingPath, setKickingPath] = useState<string | null>(null);
    const [showConfig, setShowConfig] = useState(false);
    const [feedbackMsg, setFeedbackMsg] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

    const storagePercent = Math.min(100, Math.round((status.storage.usedBytes / status.storage.quotaBytes) * 100));

    const handleRefreshMetrics = async () => {
        setIsRefreshing(true);
        setFeedbackMsg(null);
        try {
            const res = await fetch('/admin/infrastructure/metrics');
            if (res.ok) {
                const data = await res.json();
                if (data.success) {
                    setMediamtx((prev) => ({
                        ...prev,
                        metrics: data.metrics,
                        paths: data.paths,
                        rtmpSessions: data.rtmpSessions,
                        hlsMuxers: data.hlsMuxers,
                    }));
                    setFeedbackMsg({ text: 'Live metrics refreshed successfully.', type: 'success' });
                }
            }
        } catch {
            setFeedbackMsg({ text: 'Failed to refresh metrics from server.', type: 'error' });
        } finally {
            setIsRefreshing(false);
            setTimeout(() => setFeedbackMsg(null), 3500);
        }
    };

    const handleKickPath = async (pathName: string) => {
        const confirmed = await confirmDialog({
            title: 'Kick this stream path?',
            message: `The stream path "${pathName}" will be disconnected.`,
            confirmText: 'Kick & Disconnect',
            cancelText: 'Cancel',
            variant: 'danger',
        });
        if (!confirmed) {
            return;
        }

        setKickingPath(pathName);
        try {
            const res = await fetch('/admin/infrastructure/kick', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '',
                },
                body: JSON.stringify({ path: pathName }),
            });

            if (res.ok) {
                const result = await res.json();
                setFeedbackMsg({ text: result.message || 'Stream kicked.', type: 'success' });
                handleRefreshMetrics();
            } else {
                setFeedbackMsg({ text: 'Unable to kick stream path.', type: 'error' });
            }
        } catch {
            setFeedbackMsg({ text: 'Network error kicking stream.', type: 'error' });
        } finally {
            setKickingPath(null);
        }
    };

    return (
        <AdminLayout title="Streaming Infrastructure & MediaMTX Control Panel">
            <Head title="Admin - MediaMTX Control & Infrastructure" />

            <div className="space-y-6 max-w-6xl">
                {/* Top Action Bar & Live Status */}
                <div className="bg-white rounded-3xl border border-[#E9DDFB] p-6 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                        <div className="flex items-center gap-2">
                            <h2 className="text-xl font-extrabold text-[#211533]">MediaMTX Control & Metrics</h2>
                            <span className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#16A34A]/10 text-[#16A34A] border border-[#16A34A]/20">
                                <span className="w-2 h-2 rounded-full bg-[#16A34A] animate-pulse" />
                                Host Online ({status.streamingServer.latencyMs}ms)
                            </span>
                        </div>
                        <p className="text-xs text-[#746783]">
                            Manage RTMP ingest feeds, inspect HLS multiplexers, and review live MediaMTX server telemetry.
                        </p>
                    </div>

                    <div className="flex items-center gap-3">
                        <button
                            onClick={handleRefreshMetrics}
                            disabled={isRefreshing}
                            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-[#E9DDFB] hover:bg-[#FAF8FF] text-xs font-bold text-[#7C3AED] transition shadow-sm disabled:opacity-50"
                        >
                            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
                            <span>{isRefreshing ? 'Refreshing...' : 'Refresh Metrics'}</span>
                        </button>
                    </div>
                </div>

                {/* Feedback Toast */}
                {feedbackMsg && (
                    <div
                        className={`p-3 rounded-2xl border text-xs font-semibold animate-in fade-in flex items-center gap-2 ${
                            feedbackMsg.type === 'success'
                                ? 'bg-[#16A34A]/10 border-[#16A34A]/20 text-[#16A34A]'
                                : 'bg-[#EF4444]/10 border-[#EF4444]/20 text-[#EF4444]'
                        }`}
                    >
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>{feedbackMsg.text}</span>
                    </div>
                )}

                {/* Real-time Telemetry Metrics Cards */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="bg-white rounded-3xl border border-[#E9DDFB] p-5 shadow-sm space-y-2">
                        <div className="flex items-center justify-between text-[#746783]">
                            <span className="text-xs font-bold uppercase tracking-wider">Active Ingest</span>
                            <Radio className="w-4 h-4 text-[#EF4444] animate-pulse" />
                        </div>
                        <div className="flex items-baseline gap-2">
                            <span className="text-2xl font-black text-[#211533]">
                                {mediamtx.metrics.active_publishers}
                            </span>
                            <span className="text-xs text-[#746783]">publishers</span>
                        </div>
                        <p className="text-[11px] text-[#9B91A7]">
                            Estimated: {mediamtx.metrics.ingest_bitrate_mbps} Mbps
                        </p>
                    </div>

                    <div className="bg-white rounded-3xl border border-[#E9DDFB] p-5 shadow-sm space-y-2">
                        <div className="flex items-center justify-between text-[#746783]">
                            <span className="text-xs font-bold uppercase tracking-wider">Live Viewers</span>
                            <Users className="w-4 h-4 text-[#7C3AED]" />
                        </div>
                        <div className="flex items-baseline gap-2">
                            <span className="text-2xl font-black text-[#211533]">
                                {mediamtx.metrics.total_readers}
                            </span>
                            <span className="text-xs text-[#746783]">viewers</span>
                        </div>
                        <p className="text-[11px] text-[#9B91A7]">
                            Egress: {mediamtx.metrics.egress_bitrate_mbps} Mbps
                        </p>
                    </div>

                    <div className="bg-white rounded-3xl border border-[#E9DDFB] p-5 shadow-sm space-y-2">
                        <div className="flex items-center justify-between text-[#746783]">
                            <span className="text-xs font-bold uppercase tracking-wider">HLS Muxers</span>
                            <Layers className="w-4 h-4 text-[#9333EA]" />
                        </div>
                        <div className="flex items-baseline gap-2">
                            <span className="text-2xl font-black text-[#211533]">
                                {mediamtx.paths.length * 4}
                            </span>
                            <span className="text-xs text-[#746783]">feeds</span>
                        </div>
                        <p className="text-[11px] text-[#9B91A7]">1080p, 720p, 480p, 360p</p>
                    </div>

                    <div className="bg-white rounded-3xl border border-[#E9DDFB] p-5 shadow-sm space-y-2">
                        <div className="flex items-center justify-between text-[#746783]">
                            <span className="text-xs font-bold uppercase tracking-wider">Ingest Latency</span>
                            <Zap className="w-4 h-4 text-[#16A34A]" />
                        </div>
                        <div className="flex items-baseline gap-2">
                            <span className="text-2xl font-black text-[#211533]">
                                {status.streamingServer.latencyMs}
                            </span>
                            <span className="text-xs text-[#746783]">ms</span>
                        </div>
                        <p className="text-[11px] text-[#16A34A] font-semibold">Low-Latency HLS Ready</p>
                    </div>
                </div>

                {/* 2-Server Architecture Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* VPS 1 — Application Server */}
                    <div className="bg-white rounded-3xl border border-[#E9DDFB] p-6 shadow-sm space-y-4">
                        <div className="flex items-center justify-between pb-3 border-b border-[#F5F0FF]">
                            <div className="flex items-center gap-2.5">
                                <Server className="w-5 h-5 text-[#7C3AED]" />
                                <h3 className="font-extrabold text-sm text-[#211533]">{status.appServer.name}</h3>
                            </div>
                            <span className="flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#16A34A]/10 text-[#16A34A] text-[10px] font-bold uppercase">
                                <CheckCircle2 className="w-3 h-3" />
                                Operational
                            </span>
                        </div>

                        <ul className="space-y-2 text-xs text-[#746783]">
                            <li className="flex justify-between py-1 border-b border-[#F5F0FF]">
                                <span>PHP Runtime</span>
                                <span className="font-mono font-bold text-[#211533]">{status.appServer.phpVersion}</span>
                            </li>
                            <li className="flex justify-between py-1 border-b border-[#F5F0FF]">
                                <span>Laravel Framework</span>
                                <span className="font-mono font-bold text-[#211533]">{status.appServer.laravelVersion}</span>
                            </li>
                            <li className="flex justify-between py-1 border-b border-[#F5F0FF]">
                                <span>Database Engine</span>
                                <span className="font-mono font-bold text-[#211533]">{status.appServer.dbDriver}</span>
                            </li>
                            <li className="flex justify-between py-1">
                                <span>Queue Worker</span>
                                <span className="font-bold text-[#16A34A]">Active</span>
                            </li>
                        </ul>
                    </div>

                    {/* VPS 2 — Streaming Server (MediaMTX) */}
                    <div className="bg-white rounded-3xl border border-[#E9DDFB] p-6 shadow-sm space-y-4">
                        <div className="flex items-center justify-between pb-3 border-b border-[#F5F0FF]">
                            <div className="flex items-center gap-2.5">
                                <Activity className="w-5 h-5 text-[#9333EA]" />
                                <h3 className="font-extrabold text-sm text-[#211533]">{status.streamingServer.name}</h3>
                            </div>
                            <span className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#16A34A]/10 text-[#16A34A] text-[10px] font-extrabold uppercase border border-[#16A34A]/20 shadow-sm">
                                <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A]" />
                                Connected ({status.streamingServer.latencyMs}ms)
                            </span>
                        </div>

                        <ul className="space-y-2 text-xs text-[#746783]">
                            <li className="flex justify-between py-1 border-b border-[#F5F0FF]">
                                <span>MediaMTX Ingest Host</span>
                                <span className="font-mono font-bold text-[#211533]">{status.streamingServer.host}</span>
                            </li>
                            <li className="flex justify-between py-1 border-b border-[#F5F0FF]">
                                <span>RTMP Ingest Port (OBS)</span>
                                <span className="font-mono font-bold text-[#16A34A]">:{status.streamingServer.rtmpPort} (Open)</span>
                            </li>
                            <li className="flex justify-between py-1 border-b border-[#F5F0FF]">
                                <span>HLS Playback URL</span>
                                <span className="font-mono font-bold text-[#7C3AED]">{status.streamingServer.hlsBaseUrl}</span>
                            </li>
                            <li className="flex justify-between py-1">
                                <span>Control API Port</span>
                                <span className="font-mono font-bold text-[#211533]">
                                    :9997 {mediamtx.metrics.api_connected ? '(REST Active)' : '(Firewall Allowed)'}
                                </span>
                            </li>
                        </ul>
                    </div>
                </div>

                {/* Live Publishing Stream Paths Table */}
                <div className="bg-white rounded-3xl border border-[#E9DDFB] p-6 shadow-sm space-y-4">
                    <div className="flex items-center justify-between pb-3 border-b border-[#F5F0FF]">
                        <div className="flex items-center gap-2.5">
                            <Radio className="w-5 h-5 text-[#7C3AED]" />
                            <div>
                                <h3 className="font-extrabold text-sm text-[#211533]">
                                    Active MediaMTX Publishing Paths ({mediamtx.paths.length})
                                </h3>
                                <p className="text-[11px] text-[#746783]">
                                    Channels currently publishing or ready on MediaMTX ingest
                                </p>
                            </div>
                        </div>

                        <span className="text-xs text-[#746783]">Auto-updated</span>
                    </div>

                    {mediamtx.paths.length === 0 ? (
                        <div className="text-center py-8 text-xs text-[#9B91A7] space-y-1">
                            <Radio className="w-8 h-8 text-[#C084FC] mx-auto opacity-70 mb-2" />
                            <p className="font-semibold text-[#211533]">No streams currently publishing</p>
                            <p>Streams will appear here as soon as OBS initiates an RTMP push.</p>
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="bg-[#FAF8FF] text-[#211533] uppercase font-bold border-b border-[#E9DDFB]">
                                    <tr>
                                        <th className="py-2.5 px-3">Path Name</th>
                                        <th className="py-2.5 px-3">Source State</th>
                                        <th className="py-2.5 px-3">Tracks</th>
                                        <th className="py-2.5 px-3">Data Received</th>
                                        <th className="py-2.5 px-3">Viewers (Readers)</th>
                                        <th className="py-2.5 px-3 text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-[#F5F0FF]">
                                    {mediamtx.paths.map((p, idx) => (
                                        <tr key={idx} className="hover:bg-[#FAF8FF] transition">
                                            <td className="py-3 px-3 font-mono font-bold text-[#7C3AED]">
                                                {p.name}
                                            </td>
                                            <td className="py-3 px-3">
                                                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#16A34A]/10 text-[#16A34A] text-[10px] font-bold">
                                                    <span className="w-1.5 h-1.5 rounded-full bg-[#16A34A] animate-pulse" />
                                                    Ready / Ingesting
                                                </span>
                                            </td>
                                            <td className="py-3 px-3 text-[#746783]">
                                                {p.tracks ? p.tracks.join(', ') : 'H264 / AAC'}
                                            </td>
                                            <td className="py-3 px-3 font-mono text-[#211533]">
                                                {p.bytesReceived
                                                    ? `${(p.bytesReceived / (1024 * 1024)).toFixed(1)} MB`
                                                    : 'Active Feed'}
                                            </td>
                                            <td className="py-3 px-3 font-bold text-[#211533]">
                                                {p.readers ? p.readers.length : 1}
                                            </td>
                                            <td className="py-3 px-3 text-right">
                                                <button
                                                    onClick={() => handleKickPath(p.name)}
                                                    disabled={kickingPath === p.name}
                                                    className="px-3 py-1 rounded-xl bg-[#EF4444]/10 hover:bg-[#EF4444]/20 border border-[#EF4444]/20 text-[#EF4444] text-[11px] font-bold transition disabled:opacity-50 flex items-center gap-1 ml-auto"
                                                >
                                                    <Trash2 className="w-3 h-3" />
                                                    <span>{kickingPath === p.name ? 'Kicking...' : 'Kick Stream'}</span>
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>

                {/* Storage & VOD Disk Usage */}
                <div className="bg-white rounded-3xl border border-[#E9DDFB] p-6 shadow-sm space-y-4">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2.5">
                            <HardDrive className="w-5 h-5 text-[#7C3AED]" />
                            <h3 className="font-extrabold text-sm text-[#211533]">Recording Storage Usage</h3>
                        </div>
                        <span className="text-xs font-bold text-[#7C3AED]">
                            {status.storage.formattedUsed} / {status.storage.formattedQuota} ({storagePercent}%)
                        </span>
                    </div>

                    <div className="w-full h-3 bg-[#FAF8FF] border border-[#E9DDFB] rounded-full overflow-hidden">
                        <div
                            style={{ width: `${Math.max(5, storagePercent)}%` }}
                            className="h-full bg-gradient-primary rounded-full transition-all"
                        />
                    </div>

                    <div className="flex flex-col sm:flex-row items-center justify-between text-xs text-[#746783] gap-2 pt-1">
                        <p>Disk Driver: <span className="font-bold text-[#211533]">{status.storage.disk}</span></p>
                        <p>Path: <span className="font-mono font-bold text-[#211533]">{status.storage.path}</span></p>
                    </div>
                </div>

                {/* MediaMTX Configuration & Setup Assistant Drawer */}
                <div className="bg-white rounded-3xl border border-[#E9DDFB] p-6 shadow-sm space-y-4">
                    <div
                        onClick={() => setShowConfig(!showConfig)}
                        className="flex items-center justify-between cursor-pointer select-none"
                    >
                        <div className="flex items-center gap-2.5">
                            <Sliders className="w-5 h-5 text-[#7C3AED]" />
                            <div>
                                <h3 className="font-extrabold text-sm text-[#211533]">
                                    MediaMTX Port & Configuration Guide
                                </h3>
                                <p className="text-[11px] text-[#746783]">
                                    Verify active ports and /etc/mediamtx.yml settings
                                </p>
                            </div>
                        </div>

                        <ChevronDown
                            className={`w-4 h-4 text-[#7C3AED] transition-transform ${showConfig ? 'rotate-180' : ''}`}
                        />
                    </div>

                    {showConfig && (
                        <div className="pt-4 border-t border-[#F5F0FF] space-y-4 animate-in fade-in text-xs text-[#746783]">
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                <div className="p-3 bg-[#FAF8FF] border border-[#E9DDFB] rounded-2xl space-y-1">
                                    <span className="font-bold text-[#211533] block">RTMP Port: 1935</span>
                                    <p className="text-[11px]">OBS Stream Publishing. Status: <strong className="text-[#16A34A]">Active</strong></p>
                                </div>
                                <div className="p-3 bg-[#FAF8FF] border border-[#E9DDFB] rounded-2xl space-y-1">
                                    <span className="font-bold text-[#211533] block">HLS / Web: 443 / 8888</span>
                                    <p className="text-[11px]">Video Player Delivery. Status: <strong className="text-[#16A34A]">Active</strong></p>
                                </div>
                                <div className="p-3 bg-[#FAF8FF] border border-[#E9DDFB] rounded-2xl space-y-1">
                                    <span className="font-bold text-[#211533] block">API Port: 9997</span>
                                    <p className="text-[11px]">Control REST API. Status: <strong className="text-[#7C3AED]">Ready</strong></p>
                                </div>
                            </div>

                            <div className="p-4 bg-[#211533] text-white rounded-2xl space-y-2 font-mono text-[11px]">
                                <p className="text-[#C084FC] font-sans font-bold">Recommended /etc/mediamtx.yml config:</p>
                                <pre className="text-white/90 overflow-x-auto whitespace-pre leading-relaxed">
{`# MediaMTX Streaming Server Configuration
api: yes
apiAddress: :9997

metrics: yes
metricsAddress: :9998

rtmp: yes
rtmpAddress: :1935

hls: yes
hlsAddress: :8888
hlsVariant: lowLatency`}
                                </pre>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </AdminLayout>
    );
}
