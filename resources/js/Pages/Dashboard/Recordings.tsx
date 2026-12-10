import React, { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { Recording, Channel } from '@/types';
import DashboardLayout from '@/Components/DashboardLayout';
import { confirmDialog } from '@/Components/ConfirmModal';
import {
    Film,
    Play,
    Trash2,
    Eye,
    Lock,
    Globe,
    CheckCircle2,
    HardDrive,
} from 'lucide-react';

interface RecordingsProps {
    recordings: {
        data: Recording[];
        links: any[];
        total: number;
    };
    channel: Channel;
}

export default function Recordings({ recordings, channel }: RecordingsProps) {
    const handleToggleVisibility = (vod: Recording) => {
        const newVis = vod.visibility === 'public' ? 'private' : 'public';
        router.put(`/dashboard/recordings/${vod.id}`, { visibility: newVis }, { preserveScroll: true });
    };

    const handleDelete = async (id: number) => {
        if (await confirmDialog({
            title: 'Delete this recording?',
            message: 'The past broadcast video will be permanently deleted.',
            confirmText: 'Delete Recording',
            cancelText: 'Keep It',
            variant: 'danger',
        })) {
            router.delete(`/dashboard/recordings/${id}`, { preserveScroll: true });
        }
    };

    return (
        <DashboardLayout title="Past Broadcasts & Recordings (VOD)">
            <Head title="VOD Recordings" />

            <div className="space-y-6">
                {/* Header Summary */}
                <div className="bg-[#12141A] rounded-2xl border border-[#232733] p-6 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                        <div className="p-2.5 rounded-xl bg-[#2A2140] text-[#A78BFA]">
                            <Film className="w-5 h-5" />
                        </div>
                        <div>
                            <h2 className="text-lg font-bold text-[#ECEEF3]">VOD Library ({recordings.total})</h2>
                            <p className="text-xs text-[#9AA1B2]">
                                All streams recorded with "Save past broadcast" in 1080p fMP4.
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-2 text-xs font-semibold text-[#9AA1B2] bg-[#0D0F14] px-4 py-2 rounded-xl border border-[#232733]">
                        <HardDrive className="w-4 h-4 text-[#A78BFA]" />
                        <span>MediaMTX Local Storage Archive</span>
                    </div>
                </div>

                {/* Recordings Table / List */}
                {recordings.data.length === 0 ? (
                    <div className="bg-[#12141A] rounded-2xl border border-[#232733] p-12 text-center max-w-lg mx-auto space-y-3">
                        <Film className="w-12 h-12 text-[#C084FC] mx-auto stroke-1" />
                        <h3 className="font-bold text-base text-[#ECEEF3]">No VOD recordings yet</h3>
                        <p className="text-xs text-[#9AA1B2]">
                            When you broadcast with "Save past broadcast" enabled, your completed 1080p streams will automatically appear here.
                        </p>
                    </div>
                ) : (
                    <div className="bg-[#12141A] rounded-2xl border border-[#232733] shadow-sm overflow-hidden">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="bg-[#0D0F14] text-[#ECEEF3] uppercase font-bold border-b border-[#232733]">
                                    <tr>
                                        <th className="py-3.5 px-4">Recording</th>
                                        <th className="py-3.5 px-4">Duration</th>
                                        <th className="py-3.5 px-4">File Size</th>
                                        <th className="py-3.5 px-4">Views</th>
                                        <th className="py-3.5 px-4">Visibility</th>
                                        <th className="py-3.5 px-4">Date</th>
                                        <th className="py-3.5 px-4 text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-[#1C1F28]">
                                    {recordings.data.map((vod) => (
                                        <tr key={vod.id} className="hover:bg-[#0D0F14] transition">
                                            <td className="py-3.5 px-4">
                                                <div className="flex items-center gap-3">
                                                    <div className="relative w-20 h-12 rounded-xl bg-black overflow-hidden shrink-0">
                                                        <img
                                                            src={vod.thumbnail_url || 'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=200&auto=format&fit=crop&q=80'}
                                                            alt={vod.title}
                                                            className="w-full h-full object-cover"
                                                        />
                                                    </div>
                                                    <div className="min-w-0 max-w-xs">
                                                        <h4 className="font-bold text-xs text-[#ECEEF3] truncate">
                                                            {vod.title}
                                                        </h4>
                                                        <span className="text-[10px] text-[#8A91A3] font-mono">
                                                            1080p fMP4
                                                        </span>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="py-3.5 px-4 text-[#9AA1B2]">
                                                {Math.floor(vod.duration_seconds / 60)} mins
                                            </td>
                                            <td className="py-3.5 px-4 text-[#9AA1B2]">
                                                {(vod.file_size_bytes / (1024 * 1024 * 1024)).toFixed(2)} GB
                                            </td>
                                            <td className="py-3.5 px-4 text-[#9AA1B2]">
                                                {vod.views_count.toLocaleString()}
                                            </td>
                                            <td className="py-3.5 px-4">
                                                <button
                                                    onClick={() => handleToggleVisibility(vod)}
                                                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${
                                                        vod.visibility === 'public'
                                                            ? 'bg-[#16A34A]/10 text-[#4ADE80] hover:bg-[#16A34A]/20'
                                                            : 'bg-[#4B5162]/10 text-[#9AA1B2] hover:bg-[#4B5162]/20'
                                                    }`}
                                                >
                                                    {vod.visibility === 'public' ? (
                                                        <Globe className="w-3 h-3" />
                                                    ) : (
                                                        <Lock className="w-3 h-3" />
                                                    )}
                                                    <span className="capitalize">{vod.visibility}</span>
                                                </button>
                                            </td>
                                            <td className="py-3.5 px-4 text-[#9AA1B2]">
                                                {new Date(vod.created_at).toLocaleDateString()}
                                            </td>
                                            <td className="py-3.5 px-4 text-right">
                                                <div className="flex items-center justify-end gap-2">
                                                    <Link
                                                        href={`/videos/${vod.unique_id || vod.id}`}
                                                        className="p-1.5 rounded-lg text-[#A78BFA] hover:bg-[#2A2140] transition"
                                                        title="Watch VOD"
                                                    >
                                                        <Play className="w-4 h-4 fill-[#A78BFA]" />
                                                    </Link>
                                                    <button
                                                        onClick={() => handleDelete(vod.id)}
                                                        className="p-1.5 rounded-lg text-[#8A91A3] hover:text-[#F87171] hover:bg-[#EF4444]/10 transition"
                                                        title="Delete VOD"
                                                    >
                                                        <Trash2 className="w-4 h-4" />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}
            </div>
        </DashboardLayout>
    );
}
