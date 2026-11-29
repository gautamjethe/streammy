import React from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { User, Stream } from '@/types';
import AdminLayout from '@/Components/AdminLayout';
import { confirmDialog } from '@/Components/ConfirmModal';
import {
    Users,
    Radio,
    Film,
    HardDrive,
    Grid,
    AlertTriangle,
    TrendingUp,
    Play,
    Shield,
    Server,
} from 'lucide-react';

interface AdminDashboardProps {
    metrics: {
        totalUsers: number;
        totalStreamers: number;
        liveChannels: number;
        currentViewers: number;
        totalRecordings: number;
        totalStorageBytes: number;
        formattedStorage: string;
        totalCategories: number;
        pendingReports: number;
    };
    recentUsers: User[];
    activeStreams: Stream[];
}

export default function AdminDashboard({ metrics, recentUsers, activeStreams }: AdminDashboardProps) {
    const handleStopStream = async (streamId: number) => {
        if (await confirmDialog({
            title: 'Force stop this stream?',
            message: 'The live broadcast will be stopped immediately.',
            confirmText: 'Stop Stream',
            cancelText: 'Cancel',
            variant: 'danger',
        })) {
            router.post(`/admin/streams/${streamId}/stop`);
        }
    };

    return (
        <AdminLayout title="Platform Administration Console">
            <Head title="Admin Dashboard" />

            <div className="space-y-8">
                {/* Metrics Cards */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="bg-white rounded-2xl border border-[#E9DDFB] p-5 shadow-sm space-y-1">
                        <div className="flex items-center justify-between text-[#746783]">
                            <span className="text-xs font-bold uppercase">Total Users</span>
                            <div className="p-2 rounded-xl bg-[#EDE3FF] text-[#7C3AED]"><Users className="w-4 h-4" /></div>
                        </div>
                        <p className="text-2xl font-extrabold text-[#211533]">{metrics.totalUsers.toLocaleString()}</p>
                        <p className="text-[11px] text-[#746783]">{metrics.totalStreamers} channels</p>
                    </div>

                    <div className="bg-white rounded-2xl border border-[#E9DDFB] p-5 shadow-sm space-y-1">
                        <div className="flex items-center justify-between text-[#746783]">
                            <span className="text-xs font-bold uppercase">Channels Live</span>
                            <div className="p-2 rounded-xl bg-[#EF4444]/10 text-[#EF4444]"><Radio className="w-4 h-4" /></div>
                        </div>
                        <p className="text-2xl font-extrabold text-[#211533]">{metrics.liveChannels}</p>
                        <p className="text-[11px] text-[#EF4444] font-semibold flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#EF4444] animate-ping" />
                            {metrics.currentViewers.toLocaleString()} watching
                        </p>
                    </div>

                    <div className="bg-white rounded-2xl border border-[#E9DDFB] p-5 shadow-sm space-y-1">
                        <div className="flex items-center justify-between text-[#746783]">
                            <span className="text-xs font-bold uppercase">VOD Archive</span>
                            <div className="p-2 rounded-xl bg-[#EDE3FF] text-[#9333EA]"><Film className="w-4 h-4" /></div>
                        </div>
                        <p className="text-2xl font-extrabold text-[#211533]">{metrics.totalRecordings}</p>
                        <p className="text-[11px] text-[#746783] font-mono">{metrics.formattedStorage} used</p>
                    </div>

                    <div className="bg-white rounded-2xl border border-[#E9DDFB] p-5 shadow-sm space-y-1">
                        <div className="flex items-center justify-between text-[#746783]">
                            <span className="text-xs font-bold uppercase">Pending Reports</span>
                            <div className="p-2 rounded-xl bg-[#F59E0B]/10 text-[#F59E0B]"><AlertTriangle className="w-4 h-4" /></div>
                        </div>
                        <p className="text-2xl font-extrabold text-[#211533]">{metrics.pendingReports}</p>
                        <Link href="/admin/reports" className="text-[11px] text-[#7C3AED] font-semibold hover:underline">
                            Review reports
                        </Link>
                    </div>
                </div>

                {/* Active Live Streams Table */}
                <div className="bg-white rounded-3xl border border-[#E9DDFB] p-6 shadow-sm space-y-4">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <span className="w-2.5 h-2.5 rounded-full bg-[#EF4444] animate-pulse" />
                            <h3 className="font-extrabold text-base text-[#211533]">Active Broadcasts on MediaMTX</h3>
                        </div>
                        <Link href="/admin/streams" className="text-xs font-bold text-[#7C3AED] hover:underline">
                            All streams
                        </Link>
                    </div>

                    {activeStreams.length === 0 ? (
                        <p className="text-xs text-[#9B91A7] text-center py-6">
                            No channels are currently live on the streaming server.
                        </p>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="bg-[#FAF8FF] text-[#211533] uppercase font-bold border-b border-[#E9DDFB]">
                                    <tr>
                                        <th className="py-3 px-4">Channel / Streamer</th>
                                        <th className="py-3 px-4">Title</th>
                                        <th className="py-3 px-4">Category</th>
                                        <th className="py-3 px-4">Viewers</th>
                                        <th className="py-3 px-4">Recording</th>
                                        <th className="py-3 px-4 text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-[#F5F0FF]">
                                    {activeStreams.map((s) => (
                                        <tr key={s.id} className="hover:bg-[#FAF8FF] transition">
                                            <td className="py-3 px-4">
                                                <div className="flex items-center gap-2">
                                                    <img
                                                        src={s.channel?.avatar_url || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=60&auto=format&fit=crop&q=80'}
                                                        alt={s.channel?.name}
                                                        className="w-8 h-8 rounded-full object-cover"
                                                    />
                                                    <span className="font-bold text-[#211533]">@{s.channel?.slug}</span>
                                                </div>
                                            </td>
                                            <td className="py-3 px-4 font-semibold text-[#211533] max-w-xs truncate">
                                                {s.title}
                                            </td>
                                            <td className="py-3 px-4 text-[#7C3AED] font-semibold">
                                                {s.category?.name || 'Uncategorized'}
                                            </td>
                                            <td className="py-3 px-4 text-[#EF4444] font-bold">
                                                {s.current_viewers}
                                            </td>
                                            <td className="py-3 px-4">
                                                <span
                                                    className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                                        s.recording_enabled
                                                            ? 'bg-[#EDE3FF] text-[#7C3AED]'
                                                            : 'bg-[#FAF8FF] text-[#9B91A7]'
                                                    }`}
                                                >
                                                    {s.recording_enabled ? '1080p fMP4' : 'Disabled'}
                                                </span>
                                            </td>
                                            <td className="py-3 px-4 text-right space-x-2">
                                                <Link
                                                    href={s.unique_id ? `/stream/${s.unique_id}` : `/stream/${s.channel?.slug || s.id}`}
                                                    className="px-2.5 py-1 bg-[#F5F0FF] text-[#7C3AED] rounded-lg font-bold hover:bg-[#EDE3FF]"
                                                >
                                                    Watch
                                                </Link>
                                                <button
                                                    onClick={() => handleStopStream(s.id)}
                                                    className="px-2.5 py-1 bg-[#EF4444]/10 text-[#EF4444] rounded-lg font-bold hover:bg-[#EF4444]/20"
                                                >
                                                    Stop
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>

                {/* Recent Users Table */}
                <div className="bg-white rounded-3xl border border-[#E9DDFB] p-6 shadow-sm space-y-4">
                    <div className="flex items-center justify-between">
                        <h3 className="font-extrabold text-base text-[#211533]">Recent Registrations</h3>
                        <Link href="/admin/users" className="text-xs font-bold text-[#7C3AED] hover:underline">
                            Manage all users
                        </Link>
                    </div>

                    <div className="divide-y divide-[#F5F0FF]">
                        {recentUsers.map((u) => (
                            <div key={u.id} className="py-3 flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                    <img
                                        src={u.avatar_url || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=60&auto=format&fit=crop&q=80'}
                                        alt={u.name}
                                        className="w-9 h-9 rounded-full object-cover ring-2 ring-[#E9DDFB]"
                                    />
                                    <div>
                                        <h4 className="font-bold text-xs text-[#211533]">{u.name}</h4>
                                        <p className="text-[11px] text-[#746783]">@{u.username} • {u.email}</p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-2">
                                    <span className="px-2 py-0.5 rounded-full bg-[#EDE3FF] text-[#7C3AED] text-[10px] font-bold uppercase">
                                        {u.role}
                                    </span>
                                    <span className="text-[11px] text-[#9B91A7]">
                                        {new Date(u.created_at).toLocaleDateString()}
                                    </span>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </AdminLayout>
    );
}
