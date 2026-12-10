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
                    <div className="bg-[#12141A] rounded-2xl border border-[#232733] p-5 shadow-sm space-y-1">
                        <div className="flex items-center justify-between text-[#9AA1B2]">
                            <span className="text-xs font-bold uppercase">Total Users</span>
                            <div className="p-2 rounded-xl bg-[#2A2140] text-[#A78BFA]"><Users className="w-4 h-4" /></div>
                        </div>
                        <p className="text-2xl font-bold text-[#ECEEF3]">{metrics.totalUsers.toLocaleString()}</p>
                        <p className="text-[11px] text-[#9AA1B2]">{metrics.totalStreamers} channels</p>
                    </div>

                    <div className="bg-[#12141A] rounded-2xl border border-[#232733] p-5 shadow-sm space-y-1">
                        <div className="flex items-center justify-between text-[#9AA1B2]">
                            <span className="text-xs font-bold uppercase">Channels Live</span>
                            <div className="p-2 rounded-xl bg-[#EF4444]/10 text-[#F87171]"><Radio className="w-4 h-4" /></div>
                        </div>
                        <p className="text-2xl font-bold text-[#ECEEF3]">{metrics.liveChannels}</p>
                        <p className="text-[11px] text-[#F87171] font-semibold flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#DC2626] animate-ping" />
                            {metrics.currentViewers.toLocaleString()} watching
                        </p>
                    </div>

                    <div className="bg-[#12141A] rounded-2xl border border-[#232733] p-5 shadow-sm space-y-1">
                        <div className="flex items-center justify-between text-[#9AA1B2]">
                            <span className="text-xs font-bold uppercase">VOD Archive</span>
                            <div className="p-2 rounded-xl bg-[#2A2140] text-[#C084FC]"><Film className="w-4 h-4" /></div>
                        </div>
                        <p className="text-2xl font-bold text-[#ECEEF3]">{metrics.totalRecordings}</p>
                        <p className="text-[11px] text-[#9AA1B2] font-mono">{metrics.formattedStorage} used</p>
                    </div>

                    <div className="bg-[#12141A] rounded-2xl border border-[#232733] p-5 shadow-sm space-y-1">
                        <div className="flex items-center justify-between text-[#9AA1B2]">
                            <span className="text-xs font-bold uppercase">Pending Reports</span>
                            <div className="p-2 rounded-xl bg-[#F59E0B]/10 text-[#F59E0B]"><AlertTriangle className="w-4 h-4" /></div>
                        </div>
                        <p className="text-2xl font-bold text-[#ECEEF3]">{metrics.pendingReports}</p>
                        <Link href="/admin/reports" className="text-[11px] text-[#A78BFA] font-semibold hover:underline">
                            Review reports
                        </Link>
                    </div>
                </div>

                {/* Active Live Streams Table */}
                <div className="bg-[#12141A] rounded-2xl border border-[#232733] p-6 shadow-sm space-y-4">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <span className="w-2.5 h-2.5 rounded-full bg-[#DC2626] animate-pulse" />
                            <h3 className="font-bold text-base text-[#ECEEF3]">Active Broadcasts on MediaMTX</h3>
                        </div>
                        <Link href="/admin/streams" className="text-xs font-bold text-[#A78BFA] hover:underline">
                            All streams
                        </Link>
                    </div>

                    {activeStreams.length === 0 ? (
                        <p className="text-xs text-[#8A91A3] text-center py-6">
                            No channels are currently live on the streaming server.
                        </p>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="bg-[#0D0F14] text-[#ECEEF3] uppercase font-bold border-b border-[#232733]">
                                    <tr>
                                        <th className="py-3 px-4">Channel / Streamer</th>
                                        <th className="py-3 px-4">Title</th>
                                        <th className="py-3 px-4">Category</th>
                                        <th className="py-3 px-4">Viewers</th>
                                        <th className="py-3 px-4">Recording</th>
                                        <th className="py-3 px-4 text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-[#1C1F28]">
                                    {activeStreams.map((s) => (
                                        <tr key={s.id} className="hover:bg-[#0D0F14] transition">
                                            <td className="py-3 px-4">
                                                <div className="flex items-center gap-2">
                                                    <img
                                                        src={s.channel?.avatar_url || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=60&auto=format&fit=crop&q=80'}
                                                        alt={s.channel?.name}
                                                        className="w-8 h-8 rounded-full object-cover"
                                                    />
                                                    <span className="font-bold text-[#ECEEF3]">@{s.channel?.slug}</span>
                                                </div>
                                            </td>
                                            <td className="py-3 px-4 font-semibold text-[#ECEEF3] max-w-xs truncate">
                                                {s.title}
                                            </td>
                                            <td className="py-3 px-4 text-[#A78BFA] font-semibold">
                                                {s.category?.name || 'Uncategorized'}
                                            </td>
                                            <td className="py-3 px-4 text-[#F87171] font-bold">
                                                {s.current_viewers}
                                            </td>
                                            <td className="py-3 px-4">
                                                <span
                                                    className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                                        s.recording_enabled
                                                            ? 'bg-[#2A2140] text-[#A78BFA]'
                                                            : 'bg-[#0D0F14] text-[#8A91A3]'
                                                    }`}
                                                >
                                                    {s.recording_enabled ? '1080p fMP4' : 'Disabled'}
                                                </span>
                                            </td>
                                            <td className="py-3 px-4 text-right space-x-2">
                                                <Link
                                                    href={s.unique_id ? `/stream/${s.unique_id}` : `/stream/${s.channel?.slug || s.id}`}
                                                    className="px-2.5 py-1 bg-[#181B23] text-[#A78BFA] rounded-lg font-bold hover:bg-[#2A2140]"
                                                >
                                                    Watch
                                                </Link>
                                                <button
                                                    onClick={() => handleStopStream(s.id)}
                                                    className="px-2.5 py-1 bg-[#EF4444]/10 text-[#F87171] rounded-lg font-bold hover:bg-[#EF4444]/20"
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
                <div className="bg-[#12141A] rounded-2xl border border-[#232733] p-6 shadow-sm space-y-4">
                    <div className="flex items-center justify-between">
                        <h3 className="font-bold text-base text-[#ECEEF3]">Recent Registrations</h3>
                        <Link href="/admin/users" className="text-xs font-bold text-[#A78BFA] hover:underline">
                            Manage all users
                        </Link>
                    </div>

                    <div className="divide-y divide-[#1C1F28]">
                        {recentUsers.map((u) => (
                            <div key={u.id} className="py-3 flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                    <img
                                        src={u.avatar_url || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=60&auto=format&fit=crop&q=80'}
                                        alt={u.name}
                                        className="w-9 h-9 rounded-full object-cover ring-2 ring-[#232733]"
                                    />
                                    <div>
                                        <h4 className="font-bold text-xs text-[#ECEEF3]">{u.name}</h4>
                                        <p className="text-[11px] text-[#9AA1B2]">@{u.username} • {u.email}</p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-2">
                                    <span className="px-2 py-0.5 rounded-full bg-[#2A2140] text-[#A78BFA] text-[10px] font-bold uppercase">
                                        {u.role}
                                    </span>
                                    <span className="text-[11px] text-[#8A91A3]">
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
