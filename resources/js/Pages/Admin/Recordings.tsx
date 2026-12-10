import React from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { Recording } from '@/types';
import AdminLayout from '@/Components/AdminLayout';
import { confirmDialog } from '@/Components/ConfirmModal';
import { Film, Trash2, Play, HardDrive, Globe, Lock } from 'lucide-react';

interface AdminRecordingsProps {
    recordings: {
        data: Recording[];
        links: any[];
        total: number;
    };
    totalStorage: string;
}

export default function AdminRecordings({ recordings, totalStorage }: AdminRecordingsProps) {
    const handleDelete = async (id: number) => {
        if (await confirmDialog({
            title: 'Delete this recording?',
            message: 'It will be removed from MediaMTX storage and the database.',
            confirmText: 'Delete Recording',
            cancelText: 'Keep It',
            variant: 'danger',
        })) {
            router.delete(`/admin/recordings/${id}`);
        }
    };

    return (
        <AdminLayout title="VOD Archive & Storage Management">
            <Head title="Admin - Recordings" />

            <div className="space-y-6">
                <div className="bg-[#12141A] rounded-2xl border border-[#232733] p-6 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                        <div className="p-2.5 rounded-xl bg-[#2A2140] text-[#A78BFA]">
                            <Film className="w-5 h-5" />
                        </div>
                        <div>
                            <h2 className="text-lg font-bold text-[#ECEEF3]">All Past Broadcasts ({recordings.total})</h2>
                            <p className="text-xs text-[#9AA1B2]">Total storage utilized: <span className="font-bold text-[#A78BFA] font-mono">{totalStorage}</span></p>
                        </div>
                    </div>
                </div>

                <div className="bg-[#12141A] rounded-2xl border border-[#232733] shadow-sm overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="bg-[#0D0F14] text-[#ECEEF3] uppercase font-bold border-b border-[#232733]">
                                <tr>
                                    <th className="py-3 px-4">Channel</th>
                                    <th className="py-3 px-4">Title</th>
                                    <th className="py-3 px-4">Duration</th>
                                    <th className="py-3 px-4">File Size</th>
                                    <th className="py-3 px-4">Status</th>
                                    <th className="py-3 px-4">Visibility</th>
                                    <th className="py-3 px-4 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-[#1C1F28]">
                                {recordings.data.map((vod) => (
                                    <tr key={vod.id} className="hover:bg-[#0D0F14] transition">
                                        <td className="py-3 px-4 font-bold text-[#A78BFA]">
                                            @{vod.channel?.slug}
                                        </td>
                                        <td className="py-3 px-4 font-semibold text-[#ECEEF3] max-w-xs truncate">
                                            {vod.title}
                                        </td>
                                        <td className="py-3 px-4 text-[#9AA1B2]">
                                            {Math.floor(vod.duration_seconds / 60)} mins
                                        </td>
                                        <td className="py-3 px-4 text-[#9AA1B2]">
                                            {(vod.file_size_bytes / (1024 * 1024 * 1024)).toFixed(2)} GB
                                        </td>
                                        <td className="py-3 px-4">
                                            <span className="px-2 py-0.5 rounded bg-[#16A34A]/10 text-[#4ADE80] font-bold text-[10px] uppercase">
                                                {vod.status}
                                            </span>
                                        </td>
                                        <td className="py-3 px-4">
                                            <span className="text-[10px] text-[#9AA1B2] capitalize">
                                                {vod.visibility}
                                            </span>
                                        </td>
                                        <td className="py-3 px-4 text-right space-x-2">
                                            <Link
                                                href={`/videos/${vod.unique_id || vod.id}`}
                                                className="p-1.5 rounded-lg text-[#A78BFA] hover:bg-[#2A2140] inline-block"
                                                title="Play VOD"
                                            >
                                                <Play className="w-4 h-4 fill-[#A78BFA]" />
                                            </Link>
                                            <button
                                                onClick={() => handleDelete(vod.id)}
                                                className="p-1.5 text-[#8A91A3] hover:text-[#F87171]"
                                                title="Delete VOD"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </button>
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
