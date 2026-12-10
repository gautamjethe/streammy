import React from 'react';
import { Head, router } from '@inertiajs/react';
import { Report } from '@/types';
import AdminLayout from '@/Components/AdminLayout';
import { Flag, CheckCircle, XCircle } from 'lucide-react';

interface AdminReportsProps {
    reports: {
        data: Report[];
        links: any[];
        total: number;
    };
}

export default function AdminReports({ reports }: AdminReportsProps) {
    const handleUpdateStatus = (id: number, status: string) => {
        router.put(`/admin/reports/${id}`, { status }, { preserveScroll: true });
    };

    return (
        <AdminLayout title="Reports & Content Moderation">
            <Head title="Admin - Reports" />

            <div className="space-y-6">
                <div className="bg-[#12141A] rounded-2xl border border-[#232733] p-6 shadow-sm flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="p-2.5 rounded-xl bg-[#F59E0B]/10 text-[#F59E0B]">
                            <Flag className="w-5 h-5" />
                        </div>
                        <div>
                            <h2 className="text-lg font-bold text-[#ECEEF3]">User & Content Reports ({reports.total})</h2>
                            <p className="text-xs text-[#9AA1B2]">Review reported channels, streams, and harassment tickets.</p>
                        </div>
                    </div>
                </div>

                <div className="bg-[#12141A] rounded-2xl border border-[#232733] shadow-sm overflow-hidden">
                    {reports.data.length === 0 ? (
                        <div className="p-10 text-center text-xs text-[#8A91A3]">
                            No reports currently submitted.
                        </div>
                    ) : (
                        <div className="divide-y divide-[#1C1F28]">
                            {reports.data.map((r) => (
                                <div key={r.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                    <div className="space-y-1">
                                        <div className="flex items-center gap-2">
                                            <span className="px-2 py-0.5 rounded bg-[#F59E0B]/10 text-[#F59E0B] font-bold text-[10px] uppercase">
                                                {r.reason}
                                            </span>
                                            <span className="text-[11px] text-[#8A91A3]">
                                                Reported by @{r.reporter?.username}
                                            </span>
                                        </div>
                                        <p className="text-xs text-[#ECEEF3]">{r.description || 'No additional note provided.'}</p>
                                        <p className="text-[11px] text-[#9AA1B2]">
                                            Target: {r.reported_channel ? `@${r.reported_channel.slug}` : r.reported_user ? `@${r.reported_user.username}` : 'Stream'}
                                        </p>
                                    </div>

                                    <div className="flex items-center gap-2 text-xs">
                                        <button
                                            onClick={() => handleUpdateStatus(r.id, 'action_taken')}
                                            className="px-3 py-1.5 bg-[#16A34A]/10 text-[#4ADE80] font-bold rounded-xl hover:bg-[#16A34A]/20"
                                        >
                                            Take Action
                                        </button>
                                        <button
                                            onClick={() => handleUpdateStatus(r.id, 'dismissed')}
                                            className="px-3 py-1.5 bg-[#0D0F14] border border-[#232733] text-[#9AA1B2] font-bold rounded-xl hover:bg-[#181B23]"
                                        >
                                            Dismiss
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </AdminLayout>
    );
}
