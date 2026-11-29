import React, { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { Category, Channel, Stream } from '@/types';
import DashboardLayout from '@/Components/DashboardLayout';
import { confirmDialog } from '@/Components/ConfirmModal';
import EditScheduledStreamModal from '@/Components/EditScheduledStreamModal';
import {
    Video,
    Radio,
    Copy,
    Check,
    ExternalLink,
    Clock,
    Eye,
    Plus,
    Film,
    Calendar,
    Square,
    Play,
    Pencil,
} from 'lucide-react';

interface MyStreamsProps {
    channel: Channel;
    streams: {
        data: Stream[];
        links: Array<{ url: string | null; label: string; active: boolean }>;
        total: number;
        current_page: number;
        last_page: number;
    };
    categories?: Category[];
}

export default function MyStreams({ channel, streams, categories = [] }: MyStreamsProps) {
    const [copiedId, setCopiedId] = useState<string | null>(null);
    const [editingStream, setEditingStream] = useState<Stream | null>(null);

    const handleCopyUrl = (uniqueId: string) => {
        const streamUrl = `${window.location.origin}/stream/${uniqueId}`;
        navigator.clipboard.writeText(streamUrl);
        setCopiedId(uniqueId);
        setTimeout(() => setCopiedId(null), 2500);
    };

    const formatStreamDate = (dateString?: string) => {
        if (!dateString) return 'Nov 19, 2026';
        try {
            const d = new Date(dateString);
            return d.toLocaleDateString('en-US', {
                month: 'short',
                day: 'numeric',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
            });
        } catch {
            return 'Nov 19, 2026';
        }
    };

    const calculateDuration = (startedAt?: string, endedAt?: string, isLive?: boolean) => {
        if (isLive) return 'Broadcasting Now';
        if (!startedAt) return 'Recorded Session';
        const start = new Date(startedAt).getTime();
        const end = endedAt ? new Date(endedAt).getTime() : Date.now();
        const diffMinutes = Math.max(1, Math.round((end - start) / 60000));
        const hours = Math.floor(diffMinutes / 60);
        const mins = diffMinutes % 60;
        if (hours > 0) {
            return `${hours}h ${mins}m`;
        }
        return `${mins} mins`;
    };

    return (
        <DashboardLayout title="My Streams">
            <Head title="My Streams - Creator Studio" />

            <div className="space-y-6">
                {/* Header & Quick Action */}
                <div className="bg-white rounded-3xl border border-[#E9DDFB] p-6 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                        <div className="p-3 rounded-2xl bg-[#EDE3FF] text-[#7C3AED]">
                            <Video className="w-6 h-6" />
                        </div>
                        <div>
                            <h2 className="text-xl font-extrabold text-[#211533]">
                                All Broadcasts & Streams ({streams.total})
                            </h2>
                            <p className="text-xs text-[#746783] mt-0.5">
                                Every stream session is given a unique 8-character ID accessible at{' '}
                                <code className="bg-[#FAF8FF] px-1.5 py-0.5 rounded text-[#7C3AED] font-semibold">
                                    /stream/{'{unique-id}'}
                                </code>
                            </p>
                        </div>
                    </div>

                    <Link
                        href="/dashboard/create-stream"
                        className="flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-gradient-primary text-white text-xs font-bold shadow-md shadow-[#7C3AED]/20 hover:opacity-95 transition"
                    >
                        <Plus className="w-4 h-4" />
                        <span>Create Stream</span>
                    </Link>
                </div>

                {/* Streams List */}
                {streams.data.length === 0 ? (
                    <div className="bg-white rounded-3xl border border-[#E9DDFB] p-12 text-center text-[#9B91A7] space-y-4">
                        <Video className="w-12 h-12 text-[#C084FC] mx-auto opacity-75" />
                        <div className="space-y-1">
                            <h3 className="font-extrabold text-base text-[#211533]">No streams recorded yet</h3>
                            <p className="text-xs max-w-md mx-auto">
                                Once you start broadcasting or create a stream setup, all your live and ended broadcast
                                sessions will appear here with analytics and shareable unique links.
                            </p>
                        </div>
                        <Link
                            href="/dashboard/create-stream"
                            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-gradient-primary text-white text-xs font-bold shadow-md shadow-[#7C3AED]/20 hover:opacity-95 transition"
                        >
                            <Plus className="w-4 h-4" />
                            <span>Set Up Your First Stream</span>
                        </Link>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                        {streams.data.map((stream) => {
                            const isLive = stream.is_live;
                            // Created from the dashboard but never went live (waiting for OBS)
                            const isPending = !isLive && !stream.is_scheduled && !stream.started_at && !stream.ended_at;
                            const uniqueId = stream.unique_id || `s-${stream.id}`;
                            const streamUrl = `/stream/${uniqueId}`;

                            return (
                                <div
                                    key={stream.id}
                                    className={`bg-white rounded-3xl border transition flex flex-col justify-between overflow-hidden shadow-sm hover:shadow-md ${
                                        isLive
                                            ? 'border-[#7C3AED] ring-2 ring-[#7C3AED]/20'
                                            : 'border-[#E9DDFB]'
                                    }`}
                                >
                                    {/* Thumbnail Surface */}
                                    <div className="relative aspect-video bg-black overflow-hidden group">
                                        <img
                                            src={
                                                stream.thumbnail_url ||
                                                'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=800&auto=format&fit=crop&q=80'
                                            }
                                            alt={stream.title}
                                            className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                                        />

                                        {/* Status Badge */}
                                        <div className="absolute top-3 left-3">
                                            {isLive ? (
                                                <span className="flex items-center gap-1.5 px-2.5 py-1 bg-[#EF4444] text-white text-[10px] font-extrabold uppercase rounded-lg shadow-md animate-pulse">
                                                    <Radio className="w-3 h-3" />
                                                    LIVE NOW
                                                </span>
                                            ) : stream.is_scheduled ? (
                                                <span className="flex items-center gap-1.5 px-2.5 py-1 bg-[#7C3AED] text-white text-[10px] font-extrabold uppercase rounded-lg shadow-md">
                                                    <Clock className="w-3 h-3" />
                                                    SCHEDULED
                                                </span>
                                            ) : isPending ? (
                                                <span className="px-2.5 py-1 bg-[#F59E0B] text-white text-[10px] font-extrabold uppercase rounded-lg shadow-md">
                                                    NOT LIVE YET
                                                </span>
                                            ) : (
                                                <span className="px-2.5 py-1 bg-black/75 backdrop-blur-sm text-white/90 text-[10px] font-bold uppercase rounded-lg shadow-sm">
                                                    ENDED
                                                </span>
                                            )}
                                        </div>

                                        {/* Viewers or Scheduled status indicator */}
                                        {stream.is_scheduled && !isLive ? (
                                            <div className="absolute top-3 right-3 flex items-center gap-1.5 px-2.5 py-1 bg-[#7C3AED]/90 backdrop-blur-sm text-white text-[10px] font-bold rounded-lg shadow-sm">
                                                <Calendar className="w-3 h-3" />
                                                <span>Premiere</span>
                                            </div>
                                        ) : (
                                            <div className="absolute top-3 right-3 flex items-center gap-1.5 px-2.5 py-1 bg-black/75 backdrop-blur-sm text-white text-[11px] font-bold rounded-lg shadow-sm">
                                                <Eye className="w-3.5 h-3.5 text-[#C084FC]" strokeWidth={2.5} />
                                                <span>
                                                    {isLive
                                                        ? `${stream.current_viewers ?? 0}`
                                                        : `${stream.peak_viewers ?? 0} peak`}
                                                </span>
                                            </div>
                                        )}

                                        {/* Duration Pill - only for live or ended streams */}
                                        {!stream.is_scheduled && (
                                            <div className="absolute bottom-3 right-3 flex items-center gap-1 px-2 py-0.5 bg-black/80 text-white text-[10px] font-semibold rounded">
                                                <Clock className="w-3 h-3" />
                                                <span>
                                                    {calculateDuration(
                                                        stream.started_at,
                                                        stream.ended_at,
                                                        stream.is_live
                                                    )}
                                                </span>
                                            </div>
                                        )}
                                    </div>

                                    {/* Card Content */}
                                    <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                                        <div className="space-y-2">
                                            {/* Unique ID & Copy Link */}
                                            <div className="flex items-center justify-between gap-2">
                                                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#FAF8FF] border border-[#E9DDFB] text-[11px] font-mono font-bold text-[#7C3AED]">
                                                    <span>ID:</span>
                                                    <span>{uniqueId}</span>
                                                </div>

                                                <button
                                                    onClick={() => handleCopyUrl(uniqueId)}
                                                    className="flex items-center gap-1 text-[11px] font-semibold text-[#746783] hover:text-[#7C3AED] transition"
                                                    title="Copy stream link"
                                                >
                                                    {copiedId === uniqueId ? (
                                                        <>
                                                            <Check className="w-3.5 h-3.5 text-[#16A34A]" />
                                                            <span className="text-[#16A34A] font-bold">Copied!</span>
                                                        </>
                                                    ) : (
                                                        <>
                                                            <Copy className="w-3.5 h-3.5" />
                                                            <span>Copy Link</span>
                                                        </>
                                                    )}
                                                </button>
                                            </div>

                                            {/* Stream Title */}
                                            <h3 className="font-extrabold text-sm text-[#211533] line-clamp-2 hover:text-[#7C3AED] transition">
                                                <Link href={streamUrl}>{stream.title}</Link>
                                            </h3>

                                            {/* Category & Date */}
                                            <div className="space-y-1 text-xs text-[#746783]">
                                                {stream.category && (
                                                    <p className="font-semibold text-[#9333EA]">
                                                        {stream.category.name}
                                                    </p>
                                                )}
                                                {stream.is_scheduled && stream.scheduled_for && !isLive ? (
                                                    <div className="flex items-center gap-1.5 text-[11px] text-[#7C3AED] font-bold">
                                                        <Clock className="w-3 h-3 text-[#7C3AED]" />
                                                        <span>
                                                            Scheduled for :{' '}
                                                            <strong className="text-[#6D28D9]">
                                                                {formatStreamDate(stream.scheduled_for)}
                                                            </strong>
                                                        </span>
                                                    </div>
                                                ) : (
                                                    <div className="flex items-center gap-1.5 text-[11px]">
                                                        <Calendar className="w-3 h-3 text-[#9B91A7]" />
                                                        <span>
                                                            Started streaming :{' '}
                                                            <strong className="text-[#211533]">
                                                                {formatStreamDate(stream.started_at || stream.created_at)}
                                                            </strong>
                                                        </span>
                                                    </div>
                                                )}
                                            </div>
                                        </div>

                                        {/* Action Buttons */}
                                        <div className="pt-3 border-t border-[#F5F0FF] flex items-center justify-between gap-2">
                                            {stream.is_scheduled && !isLive ? (
                                                <>
                                                    <button
                                                        type="button"
                                                        onClick={async () => {
                                                            if (await confirmDialog({
                                                                title: 'Go LIVE now?',
                                                                message: 'This scheduled broadcast will start immediately.',
                                                                confirmText: 'Go Live',
                                                                variant: 'primary',
                                                            })) {
                                                                router.post(`/dashboard/streams/${stream.id}/start`);
                                                            }
                                                        }}
                                                        className="flex-1 py-2 px-3 rounded-xl bg-gradient-primary hover:opacity-95 text-white text-xs font-bold transition flex items-center justify-center gap-1.5 shadow-sm"
                                                    >
                                                        <Play className="w-3.5 h-3.5 fill-white" />
                                                        <span>Go Live Now</span>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setEditingStream(stream)}
                                                        className="py-2 px-3 rounded-xl bg-[#FAF8FF] border border-[#E9DDFB] hover:bg-[#EDE3FF] text-[#7C3AED] text-xs font-bold transition flex items-center justify-center gap-1"
                                                        title="Edit scheduled stream"
                                                    >
                                                        <Pencil className="w-3.5 h-3.5" />
                                                    </button>
                                                    <Link
                                                        href={streamUrl}
                                                        className="py-2 px-3 rounded-xl bg-[#FAF8FF] border border-[#E9DDFB] hover:bg-[#EDE3FF] text-[#7C3AED] text-xs font-bold transition flex items-center justify-center gap-1"
                                                        title="View waiting room"
                                                    >
                                                        <ExternalLink className="w-3.5 h-3.5" />
                                                    </Link>
                                                </>
                                            ) : (
                                                <>
                                                    <Link
                                                        href={streamUrl}
                                                        className="flex-1 text-center py-2 px-3 rounded-xl bg-[#FAF8FF] border border-[#E9DDFB] hover:bg-[#EDE3FF] text-[#7C3AED] text-xs font-bold transition flex items-center justify-center gap-1.5"
                                                    >
                                                        <ExternalLink className="w-3.5 h-3.5" />
                                                        <span>Watch Stream</span>
                                                    </Link>

                                                    {isPending && (
                                                        <>
                                                            <button
                                                                type="button"
                                                                onClick={() => router.post(`/dashboard/streams/${stream.id}/start`)}
                                                                className="py-2 px-3 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-bold shadow-md transition flex items-center gap-1.5"
                                                            >
                                                                <Play className="w-3 h-3 fill-white" />
                                                                <span>Go Live</span>
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={async () => {
                                                                    if (await confirmDialog({
                                                                        title: 'Cancel this stream?',
                                                                        message: 'It has not gone live yet. The stream will be removed.',
                                                                        confirmText: 'Cancel Stream',
                                                                        cancelText: 'Keep It',
                                                                        variant: 'danger',
                                                                    })) {
                                                                        router.post('/dashboard/stream/end');
                                                                    }
                                                                }}
                                                                className="py-2 px-3 rounded-xl bg-white border border-[#EF4444]/40 hover:bg-red-50 text-[#EF4444] text-xs font-bold transition flex items-center gap-1.5"
                                                            >
                                                                <Square className="w-3 h-3" />
                                                                <span>Cancel</span>
                                                            </button>
                                                        </>
                                                    )}

                                                    {isLive && (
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
                                                            className="py-2 px-3 rounded-xl bg-[#EF4444] hover:bg-[#DC2626] text-white text-xs font-bold shadow-md shadow-red-500/20 transition flex items-center gap-1.5"
                                                        >
                                                            <Square className="w-3 h-3 fill-white" />
                                                            <span>End</span>
                                                        </button>
                                                    )}
                                                </>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}

                {/* Pagination */}
                {streams.last_page > 1 && (
                    <div className="flex justify-center gap-2 pt-4">
                        {streams.links.map((link, idx) => (
                            <Link
                                key={idx}
                                href={link.url || '#'}
                                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                                    link.active
                                        ? 'bg-gradient-primary text-white shadow-md'
                                        : link.url
                                        ? 'bg-white border border-[#E9DDFB] text-[#746783] hover:text-[#7C3AED]'
                                        : 'bg-[#FAF8FF] text-[#9B91A7] cursor-not-allowed border border-[#E9DDFB]'
                                }`}
                                dangerouslySetInnerHTML={{ __html: link.label }}
                            />
                        ))}
                    </div>
                )}
            </div>

            {editingStream && (
                <EditScheduledStreamModal
                    stream={editingStream}
                    categories={categories}
                    onClose={() => setEditingStream(null)}
                />
            )}
        </DashboardLayout>
    );
}
