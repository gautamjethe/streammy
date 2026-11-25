import React from 'react';
import { Head } from '@inertiajs/react';
import AdminLayout from '@/Components/AdminLayout';
import { Server, Activity, HardDrive, Shield, CheckCircle2, AlertCircle } from 'lucide-react';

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
}

export default function Infrastructure({ status }: InfrastructureProps) {
    const storagePercent = Math.min(100, Math.round((status.storage.usedBytes / status.storage.quotaBytes) * 100));

    return (
        <AdminLayout title="Streaming Infrastructure Health (2-VPS Architecture)">
            <Head title="Admin - Infrastructure" />

            <div className="space-y-6 max-w-5xl">
                {/* 2-Server Status Grid */}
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
                            <span className="flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#EDE3FF] text-[#7C3AED] text-[10px] font-bold uppercase">
                                MediaMTX v1.x Ready
                            </span>
                        </div>

                        <ul className="space-y-2 text-xs text-[#746783]">
                            <li className="flex justify-between py-1 border-b border-[#F5F0FF]">
                                <span>MediaMTX Ingest Host</span>
                                <span className="font-mono font-bold text-[#211533]">{status.streamingServer.host}</span>
                            </li>
                            <li className="flex justify-between py-1 border-b border-[#F5F0FF]">
                                <span>RTMP Ingest Port</span>
                                <span className="font-mono font-bold text-[#16A34A]">:{status.streamingServer.rtmpPort}</span>
                            </li>
                            <li className="flex justify-between py-1 border-b border-[#F5F0FF]">
                                <span>HLS Playback URL</span>
                                <span className="font-mono font-bold text-[#7C3AED]">{status.streamingServer.hlsBaseUrl}</span>
                            </li>
                            <li className="flex justify-between py-1">
                                <span>Control API</span>
                                <span className="font-mono font-bold text-[#211533]">{status.streamingServer.controlUrl}</span>
                            </li>
                        </ul>
                    </div>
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
            </div>
        </AdminLayout>
    );
}
