import React from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { Stream } from '@/types';
import AdminLayout from '@/Components/AdminLayout';
import { confirmDialog } from '@/Components/ConfirmModal';
import { Radio, Play, Ban, Clock } from 'lucide-react';

interface AdminStreamsProps {
    streams: {
        data: Stream[];
        links: any[];
        total: number;
    };
}

export default function AdminStreams({ streams }: AdminStreamsProps) {
    const handleStopStream = async (id: number) => {
        if (await confirmDialog({
            title: 'Force stop this stream?',
            message: 'The broadcast will be stopped immediately.',
            confirmText: 'Stop Stream',
            cancelText: 'Cancel',
            variant: 'danger',
        })) {
            router.post(`/admin/streams/${id}/stop`);
        }
    };

    return (
        <AdminLayout title="Stream Broadcast Control">
            <Head title="Admin - Live Streams" />

            <div className="space-y-6">
                <div className="bg-white rounded-3xl border border-[#E9DDFB] p-6 shadow-sm flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="p-2.5 rounded-xl bg-[#EDE3FF] text-[#7C3AED]">
                            <Radio className="w-5 h-5" />
                        </div>
                        <div>
                            <h2 className="text-lg font-extrabold text-[#211533]">All Streams ({streams.total})</h2>
                            <p className="text-xs text-[#746783]">Monitor active and past streaming sessions.</p>
                        </div>
                    </div>
                </div>

                <div className="bg-white rounded-3xl border border-[#E9DDFB] shadow-sm overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="bg-[#FAF8FF] text-[#211533] uppercase font-bold border-b border-[#E9DDFB]">
                                <tr>
                                    <th className="py-3.5 px-4">Status</th>
                                    <th className="py-3.5 px-4">Channel</th>
                                    <th className="py-3.5 px-4">Stream Title</th>
                                    <th className="py-3.5 px-4">Category</th>
                                    <th className="py-3.5 px-4">Viewers</th>
                                    <th className="py-3.5 px-4">Recording</th>
                                    <th className="py-3.5 px-4 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-[#F5F0FF]">
                                {streams.data.map((s) => (
                                    <tr key={s.id} className="hover:bg-[#FAF8FF] transition">
                                        <td className="py-3.5 px-4">
                                            {s.is_live ? (
                                                <span className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#EF4444] text-white font-extrabold text-[10px] uppercase w-fit">
                                                    <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                                                    LIVE
                                                </span>
                                            ) : s.ended_at ? (
                                                <span className="px-2 py-0.5 rounded bg-[#FAF8FF] border border-[#E9DDFB] text-[#9B91A7] text-[10px] font-semibold">
                                                    Ended
                                                </span>
                                            ) : s.is_scheduled ? (
                                                <div className="space-y-0.5">
                                                    <span className="flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#EDE3FF] text-[#7C3AED] font-extrabold text-[10px] uppercase w-fit">
                                                        <Clock className="w-3 h-3" />
                                                        Scheduled
                                                    </span>
                                                    {s.scheduled_for && (
                                                        <p className="text-[10px] font-semibold text-[#746783] whitespace-nowrap">
                                                            {new Date(s.scheduled_for).toLocaleString(undefined, {
                                                                month: 'short',
                                                                day: 'numeric',
                                                                hour: 'numeric',
                                                                minute: '2-digit',
                                                            })}
                                                        </p>
                                                    )}
                                                </div>
                                            ) : (
                                                <span className="px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-700 text-[10px] font-bold whitespace-nowrap">
                                                    Waiting for OBS
                                                </span>
                                            )}
                                        </td>
                                        <td className="py-3.5 px-4 font-bold text-[#211533]">
                                            @{s.channel?.slug}
                                        </td>
                                        <td className="py-3.5 px-4 text-[#211533] max-w-xs truncate">
                                            {s.title}
                                        </td>
                                        <td className="py-3.5 px-4 text-[#7C3AED] font-semibold">
                                            {s.category?.name || 'Uncategorized'}
                                        </td>
                                        <td className="py-3.5 px-4 font-bold text-[#211533]">
                                            {!s.is_live && !s.started_at
                                                ? '—'
                                                : `${s.current_viewers} / ${s.peak_viewers} peak`}
                                        </td>
                                        <td className="py-3.5 px-4">
                                            <span className="text-[10px] font-bold text-[#746783]">
                                                {s.recording_enabled ? '1080p fMP4' : 'Disabled'}
                                            </span>
                                        </td>
                                        <td className="py-3.5 px-4 text-right space-x-2">
                                            <Link
                                                href={s.unique_id ? `/stream/${s.unique_id}` : `/stream/${s.channel?.slug || s.id}`}
                                                className="px-2.5 py-1 bg-[#F5F0FF] text-[#7C3AED] rounded-lg font-bold hover:bg-[#EDE3FF]"
                                            >
                                                Watch
                                            </Link>
                                            {s.is_live && (
                                                <button
                                                    onClick={() => handleStopStream(s.id)}
                                                    className="px-2.5 py-1 bg-[#EF4444]/10 text-[#EF4444] rounded-lg font-bold hover:bg-[#EF4444]/20"
                                                >
                                                    Stop
                                                </button>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </AdminLayout>
    );
}
