import React, { useState } from 'react';
import { Head, useForm, Link } from '@inertiajs/react';
import { Category, Channel, Stream } from '@/types';
import DashboardLayout from '@/Components/DashboardLayout';
import { confirmDialog } from '@/Components/ConfirmModal';
import ImageUploader from '@/Components/ImageUploader';
import EditScheduledStreamModal from '@/Components/EditScheduledStreamModal';
import { Video, Radio, Film, Check, Square, Calendar, Clock, Copy, Play, Trash2, ExternalLink, Pencil } from 'lucide-react';
import { router } from '@inertiajs/react';

interface CreateStreamProps {
    channel: Channel;
    categories: Category[];
    activeStream: Stream | null;
    upcomingStreams?: Stream[];
}

export default function CreateStream({ channel, categories, activeStream, upcomingStreams = [] }: CreateStreamProps) {
    const { data, setData, post, processing, errors } = useForm({
        title: activeStream?.title || channel?.title || '',
        category_id: activeStream?.category_id ? activeStream.category_id.toString() : '',
        description: activeStream?.description || channel?.description || '',
        language: activeStream?.language || 'en',
        tags: activeStream?.tags || ['Gaming', 'Competitive'],
        thumbnail_url: activeStream?.thumbnail_url || '',
        visibility: activeStream?.visibility || 'public',
        recording_enabled: activeStream ? activeStream.recording_enabled : true, // "Save past broadcast"
        is_scheduled: false,
        scheduled_for: '',
    });

    const [copiedId, setCopiedId] = useState<string | null>(null);
    const [tagInput, setTagInput] = useState('');
    const [editingStream, setEditingStream] = useState<Stream | null>(null);

    const handleCopy = (uniqueId: string) => {
        navigator.clipboard.writeText(`${window.location.origin}/stream/${uniqueId}`);
        setCopiedId(uniqueId);
        setTimeout(() => setCopiedId(null), 2500);
    };

    const handleStartScheduled = async (id: number) => {
        if (await confirmDialog({
            title: 'Go LIVE now?',
            message: 'This scheduled stream will start broadcasting immediately.',
            confirmText: 'Go Live',
            variant: 'primary',
        })) {
            router.post(`/dashboard/streams/${id}/start`);
        }
    };

    const handleDeleteScheduled = async (id: number) => {
        if (await confirmDialog({
            title: 'Cancel this scheduled broadcast?',
            message: 'It will be deleted and cannot be restored.',
            confirmText: 'Delete Broadcast',
            cancelText: 'Keep It',
            variant: 'danger',
        })) {
            router.delete(`/dashboard/streams/${id}`);
        }
    };

    const handleAddTag = () => {
        if (tagInput.trim() && !data.tags.includes(tagInput.trim())) {
            setData('tags', [...data.tags, tagInput.trim()]);
            setTagInput('');
        }
    };

    const handleRemoveTag = (tagToRemove: string) => {
        setData('tags', data.tags.filter((t) => t !== tagToRemove));
    };

    // Instant stream that was created but has not gone live yet
    const isPendingStream = Boolean(
        activeStream && !activeStream.is_live && !activeStream.is_scheduled && !activeStream.ended_at,
    );
    const submitLabel = data.is_scheduled
        ? 'Schedule Live Stream'
        : channel?.is_live
        ? 'Save Live Stream Details'
        : isPendingStream
        ? 'Update Stream'
        : 'Create Stream';

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post('/dashboard/create-stream');
    };

    return (
        <DashboardLayout title="Create / Manage Stream">
            <Head title="Configure Stream" />

            <div className="max-w-3xl space-y-8">
                {/* Information Card */}
                <div className="bg-white rounded-3xl border border-[#E9DDFB] p-6 md:p-8 shadow-sm space-y-6">
                    <div className="flex items-center gap-3 pb-4 border-b border-[#F5F0FF]">
                        <div className="p-2.5 rounded-xl bg-[#EDE3FF] text-[#7C3AED]">
                            <Video className="w-5 h-5" />
                        </div>
                        <div>
                            <h2 className="text-lg font-extrabold text-[#211533]">Stream Configuration</h2>
                            <p className="text-xs text-[#746783]">
                                Set the broadcast metadata and recording settings for your live session.
                            </p>
                        </div>
                    </div>

                    {/* Active Live Stream Alert */}
                    {channel?.is_live && (
                        <div className="p-4 rounded-2xl bg-[#EF4444]/10 border border-[#EF4444]/30 flex items-start gap-3">
                            <Radio className="w-5 h-5 text-[#EF4444] animate-pulse shrink-0 mt-0.5" />
                            <div className="text-xs">
                                <h4 className="font-extrabold text-[#991B1B]">Channel is currently LIVE</h4>
                                <p className="text-[#B91C1C] mt-0.5">
                                    You are currently broadcasting with <strong className="font-bold">"{activeStream?.title || channel.title}"</strong>.
                                    You cannot create or schedule another stream until this live broadcast finishes.
                                </p>
                            </div>
                        </div>
                    )}

                    {/* Pending Scheduled Stream Alert */}
                    {!channel?.is_live && upcomingStreams.length > 0 && (
                        <div className="p-4 rounded-2xl bg-[#FAF8FF] border-2 border-[#7C3AED]/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="flex items-start gap-3 text-xs">
                                <div className="p-2 rounded-xl bg-[#EDE3FF] text-[#7C3AED] shrink-0">
                                    <Clock className="w-4 h-4" />
                                </div>
                                <div>
                                    <h4 className="font-extrabold text-[#211533]">Scheduled Stream Pending</h4>
                                    <p className="text-[#746783] mt-0.5">
                                        You already have an upcoming scheduled broadcast: <strong className="font-bold text-[#7C3AED]">"{upcomingStreams[0].title}"</strong>.
                                        You cannot create another stream until it finishes or is cancelled.
                                    </p>
                                </div>
                            </div>
                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                                <button
                                    type="button"
                                    onClick={() => setEditingStream(upcomingStreams[0])}
                                    className="flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-[#EDE3FF] text-[#7C3AED] border border-[#7C3AED]/30 text-xs font-bold rounded-xl transition"
                                >
                                    <Pencil className="w-3.5 h-3.5" />
                                    <span>Edit</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => handleStartScheduled(upcomingStreams[0].id)}
                                    className="flex items-center gap-1.5 px-3 py-1.5 bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-bold rounded-xl shadow-sm transition"
                                >
                                    <Play className="w-3.5 h-3.5 fill-white" />
                                    <span>Go Live Now</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => handleDeleteScheduled(upcomingStreams[0].id)}
                                    className="flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-red-50 text-[#EF4444] border border-[#EF4444]/30 text-xs font-bold rounded-xl transition"
                                >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    <span>Cancel</span>
                                </button>
                            </div>
                        </div>
                    )}

                    <form onSubmit={submit} className="space-y-5">
                        {/* Stream Title */}
                        <div>
                            <label className="block text-xs font-bold text-[#211533] uppercase mb-1">
                                Stream Title <span className="text-[#EF4444]">*</span>
                            </label>
                            <input
                                type="text"
                                value={data.title}
                                onChange={(e) => setData('title', e.target.value)}
                                placeholder="e.g. ROAD TO RADIANT | Solo Queue Valorant Grind"
                                className="w-full px-3.5 py-2.5 text-xs bg-[#FAF8FF] border border-[#E9DDFB] rounded-xl focus:ring-2 focus:ring-[#7C3AED]"
                                required
                                maxLength={150}
                            />
                            {errors.title && (
                                <p className="text-[#EF4444] text-[11px] font-semibold mt-1">{errors.title}</p>
                            )}
                        </div>

                        {/* Stream Description */}
                        <div>
                            <label className="block text-xs font-bold text-[#211533] uppercase mb-1">
                                Stream Description
                            </label>
                            <textarea
                                value={data.description}
                                onChange={(e) => setData('description', e.target.value)}
                                placeholder="Tell viewers what this stream is about..."
                                rows={3}
                                maxLength={1000}
                                className="w-full px-3.5 py-2.5 text-xs bg-[#FAF8FF] border border-[#E9DDFB] rounded-xl focus:ring-2 focus:ring-[#7C3AED] resize-y"
                            />
                            <div className="flex justify-between items-start mt-1">
                                {errors.description ? (
                                    <p className="text-[#EF4444] text-[11px] font-semibold">{errors.description}</p>
                                ) : (
                                    <span />
                                )}
                                <span className="text-[10px] text-[#9B91A7]">{data.description.length}/1000</span>
                            </div>
                        </div>

                        {/* Category & Language */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-xs font-bold text-[#211533] uppercase mb-1">
                                    Category
                                </label>
                                <select
                                    value={data.category_id}
                                    onChange={(e) => setData('category_id', e.target.value)}
                                    className="w-full px-3.5 py-2.5 text-xs bg-[#FAF8FF] border border-[#E9DDFB] rounded-xl focus:ring-2 focus:ring-[#7C3AED]"
                                >
                                    <option value="">Select a Category...</option>
                                    {categories.map((c) => (
                                        <option key={c.id} value={c.id}>
                                            {c.name}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-[#211533] uppercase mb-1">
                                    Primary Broadcast Language
                                </label>
                                <select
                                    value={data.language}
                                    onChange={(e) => setData('language', e.target.value)}
                                    className="w-full px-3.5 py-2.5 text-xs bg-[#FAF8FF] border border-[#E9DDFB] rounded-xl focus:ring-2 focus:ring-[#7C3AED]"
                                >
                                    <option value="en">English (EN)</option>
                                    <option value="es">Spanish (ES)</option>
                                    <option value="de">German (DE)</option>
                                    <option value="fr">French (FR)</option>
                                    <option value="ja">Japanese (JA)</option>
                                </select>
                            </div>
                        </div>

                        {/* Stream Tags */}
                        <div>
                            <label className="block text-xs font-bold text-[#211533] uppercase mb-1">
                                Tags (Search keywords)
                            </label>
                            <div className="flex gap-2 mb-2">
                                <input
                                    type="text"
                                    value={tagInput}
                                    onChange={(e) => setTagInput(e.target.value)}
                                    onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddTag())}
                                    placeholder="Add a tag (e.g. Competitive, DropsEnabled)..."
                                    className="flex-1 px-3.5 py-2 text-xs bg-[#FAF8FF] border border-[#E9DDFB] rounded-xl focus:ring-2 focus:ring-[#7C3AED]"
                                />
                                <button
                                    type="button"
                                    onClick={handleAddTag}
                                    className="px-4 py-2 bg-[#F5F0FF] text-[#7C3AED] border border-[#E9DDFB] hover:bg-[#EDE3FF] rounded-xl text-xs font-bold transition"
                                >
                                    Add Tag
                                </button>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                                {data.tags.map((tag) => (
                                    <span
                                        key={tag}
                                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-lg bg-[#FAF8FF] text-[#7C3AED] border border-[#E9DDFB]"
                                    >
                                        {tag}
                                        <button
                                            type="button"
                                            onClick={() => handleRemoveTag(tag)}
                                            className="text-[#9B91A7] hover:text-[#EF4444]"
                                        >
                                            ×
                                        </button>
                                    </span>
                                ))}
                            </div>
                        </div>

                        {/* Stream Thumbnail Upload with Progress Bar */}
                        <ImageUploader
                            label="Custom Stream Thumbnail Photo"
                            value={data.thumbnail_url}
                            onChange={(url) => setData('thumbnail_url', url)}
                            type="thumbnail"
                            aspectRatio="video"
                            helperText="Upload a 16:9 thumbnail image for your live stream card (JPEG/PNG/WEBP up to 10MB)"
                        />

                        {/* Stream Visibility */}
                        <div>
                            <label className="block text-xs font-bold text-[#211533] uppercase mb-1">
                                Visibility
                            </label>
                            <div className="grid grid-cols-3 gap-3">
                                {(['public', 'unlisted', 'private'] as const).map((vis) => (
                                    <label
                                        key={vis}
                                        className={`flex items-center justify-center p-3 rounded-xl border text-xs font-bold capitalize cursor-pointer transition ${
                                            data.visibility === vis
                                                ? 'bg-[#EDE3FF] text-[#7C3AED] border-[#7C3AED]'
                                                : 'bg-[#FAF8FF] text-[#746783] border-[#E9DDFB] hover:bg-white'
                                        }`}
                                    >
                                        <input
                                            type="radio"
                                            name="visibility"
                                            value={vis}
                                            checked={data.visibility === vis}
                                            onChange={() => setData('visibility', vis)}
                                            className="sr-only"
                                        />
                                        {vis}
                                    </label>
                                ))}
                            </div>
                        </div>

                        {/* RECORDING OPTION: "Save past broadcast" */}
                        <div className="p-4 rounded-2xl bg-[#F5F0FF] border border-[#E9DDFB] space-y-2">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <Film className="w-5 h-5 text-[#7C3AED]" />
                                    <div>
                                        <h4 className="font-bold text-xs text-[#211533]">Save past broadcast (VOD Recording)</h4>
                                        <p className="text-[11px] text-[#746783]">
                                            Automatically records the 1080p stream on MediaMTX and publishes it to your Videos tab after stream ends.
                                        </p>
                                    </div>
                                </div>
                                <label className="relative inline-flex items-center cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={data.recording_enabled}
                                        onChange={(e) => setData('recording_enabled', e.target.checked)}
                                        className="sr-only peer"
                                    />
                                    <div className="w-11 h-6 bg-[#E9DDFB] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#7C3AED]" />
                                </label>
                            </div>
                            <p className="text-[10px] text-[#7C3AED] font-semibold">
                                Note: When enabled, MediaMTX records the 1080p stream in fMP4 format and converts it to a watchable video on /videos/unique-id.
                            </p>
                        </div>

                        {/* YOUTUBE-STYLE SCHEDULE STREAM OPTION */}
                        <div className="p-4 rounded-2xl bg-[#F5F0FF] border border-[#E9DDFB] space-y-3">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <Calendar className="w-5 h-5 text-[#7C3AED]" />
                                    <div>
                                        <h4 className="font-bold text-xs text-[#211533]">Schedule Stream for Later (YouTube-style)</h4>
                                        <p className="text-[11px] text-[#746783]">
                                            {channel?.is_live
                                                ? 'You cannot schedule a new stream while broadcasting live. End your stream first.'
                                                : upcomingStreams.length > 0
                                                ? 'You already have an upcoming scheduled broadcast. Finish or cancel it before scheduling another.'
                                                : 'Create a scheduled premiere with an upcoming countdown timer, waiting room, and dedicated stream link.'}
                                        </p>
                                    </div>
                                </div>
                                <label className="relative inline-flex items-center cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={data.is_scheduled}
                                        onChange={(e) => setData('is_scheduled', e.target.checked)}
                                        disabled={Boolean(channel?.is_live || upcomingStreams.length > 0)}
                                        className="sr-only peer"
                                    />
                                    <div className="w-11 h-6 bg-[#E9DDFB] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#7C3AED] peer-disabled:opacity-40 peer-disabled:cursor-not-allowed" />
                                </label>
                            </div>

                            {errors.is_scheduled && (
                                <p className="text-[#EF4444] text-[11px] font-semibold">{errors.is_scheduled}</p>
                            )}

                            {data.is_scheduled && (
                                <div className="pt-3 border-t border-[#E9DDFB] space-y-2">
                                    <label className="block text-xs font-bold text-[#211533] uppercase">
                                        Broadcast Date & Time <span className="text-[#EF4444]">*</span>
                                    </label>
                                    <input
                                        type="datetime-local"
                                        value={data.scheduled_for}
                                        onChange={(e) => setData('scheduled_for', e.target.value)}
                                        className="w-full px-3.5 py-2.5 text-xs bg-white border border-[#E9DDFB] rounded-xl focus:ring-2 focus:ring-[#7C3AED]"
                                        required={data.is_scheduled}
                                    />
                                    {errors.scheduled_for && (
                                        <p className="text-[#EF4444] text-[11px] font-semibold mt-1">{errors.scheduled_for}</p>
                                    )}
                                    <p className="text-[11px] text-[#7C3AED]">
                                        Your stream will get a permanent /stream/unique-id link that you can share with your community before going live.
                                    </p>
                                </div>
                            )}
                        </div>

                        {/* Submit & End Stream Buttons */}
                        <div className="pt-2 flex items-center justify-end gap-3">
                            {channel?.is_live && (
                                <button
                                    type="button"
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
                                    className="flex items-center gap-2 px-5 py-3 bg-[#EF4444] hover:bg-[#DC2626] text-white text-xs font-bold rounded-xl shadow-lg shadow-red-500/25 transition hover:scale-105"
                                >
                                    <Square className="w-4 h-4 fill-white" />
                                    <span>End Stream</span>
                                </button>
                            )}

                            {/* Instant stream created but not live yet: Go Live / Cancel */}
                            {!channel?.is_live && isPendingStream && activeStream && (
                                <>
                                    <button
                                        type="button"
                                        onClick={() => router.post(`/dashboard/streams/${activeStream.id}/start`)}
                                        className="flex items-center gap-2 px-5 py-3 bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-bold rounded-xl shadow-lg shadow-green-500/25 transition hover:scale-105"
                                    >
                                        <Play className="w-4 h-4 fill-white" />
                                        <span>Go Live Now</span>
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
                                        className="flex items-center gap-2 px-5 py-3 bg-white hover:bg-red-50 text-[#EF4444] border border-[#EF4444]/40 text-xs font-bold rounded-xl transition"
                                    >
                                        <Square className="w-4 h-4" />
                                        <span>Cancel Stream</span>
                                    </button>
                                </>
                            )}

                            <button
                                type="submit"
                                disabled={processing}
                                className="flex items-center gap-2 px-6 py-3 bg-gradient-primary text-white text-xs font-bold rounded-xl shadow-lg shadow-[#7C3AED]/25 hover:opacity-95 disabled:opacity-50 transition"
                            >
                                {data.is_scheduled ? <Calendar className="w-4 h-4" /> : <Radio className="w-4 h-4" />}
                                <span>{submitLabel}</span>
                            </button>
                        </div>
                    </form>
                </div>

                {/* UPCOMING SCHEDULED BROADCASTS LIST */}
                {upcomingStreams.length > 0 && (
                    <div className="bg-white rounded-3xl border border-[#E9DDFB] p-6 md:p-8 shadow-sm space-y-4">
                        <div className="flex items-center justify-between pb-3 border-b border-[#F5F0FF]">
                            <div className="flex items-center gap-2.5">
                                <div className="p-2 rounded-xl bg-[#EDE3FF] text-[#7C3AED]">
                                    <Clock className="w-4 h-4" />
                                </div>
                                <div>
                                    <h3 className="font-extrabold text-base text-[#211533]">Your Scheduled Streams ({upcomingStreams.length})</h3>
                                    <p className="text-xs text-[#746783]">Upcoming broadcasts scheduled like YouTube live premieres.</p>
                                </div>
                            </div>
                        </div>

                        <div className="space-y-3">
                            {upcomingStreams.map((s) => (
                                <div
                                    key={s.id}
                                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl bg-[#FAF8FF] border border-[#E9DDFB] hover:border-[#7C3AED]/40 transition"
                                >
                                    <div className="flex items-start gap-3 min-w-0">
                                        <div className="relative w-20 h-12 rounded-xl overflow-hidden bg-black shrink-0">
                                            <img
                                                src={s.thumbnail_url || 'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=800&auto=format&fit=crop&q=80'}
                                                alt={s.title}
                                                className="w-full h-full object-cover"
                                            />
                                            <span className="absolute top-1 left-1 px-1 py-0.2 rounded bg-[#7C3AED] text-white text-[8px] font-bold">
                                                SCHEDULED
                                            </span>
                                        </div>
                                        <div className="min-w-0">
                                            <h4 className="font-bold text-xs text-[#211533] truncate">{s.title}</h4>
                                            <p className="text-[11px] text-[#7C3AED] font-semibold mt-0.5">
                                                {s.scheduled_for ? new Date(s.scheduled_for).toLocaleString(undefined, {
                                                    weekday: 'short',
                                                    month: 'short',
                                                    day: 'numeric',
                                                    hour: 'numeric',
                                                    minute: '2-digit',
                                                }) : 'Date TBA'}
                                            </p>
                                            <div className="flex items-center gap-2 mt-1">
                                                <span className="font-mono text-[10px] text-[#746783] bg-white px-2 py-0.5 rounded border border-[#E9DDFB]">
                                                    /stream/{s.unique_id}
                                                </span>
                                                <button
                                                    onClick={() => handleCopy(s.unique_id)}
                                                    className="text-[10px] font-bold text-[#7C3AED] hover:underline flex items-center gap-1"
                                                >
                                                    {copiedId === s.unique_id ? <Check className="w-3 h-3 text-[#16A34A]" /> : <Copy className="w-3 h-3" />}
                                                    <span>{copiedId === s.unique_id ? 'Copied' : 'Copy Link'}</span>
                                                </button>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                                        <Link
                                            href={`/stream/${s.unique_id}`}
                                            className="p-2 rounded-xl text-[#7C3AED] hover:bg-[#EDE3FF] transition"
                                            title="View Waiting Room"
                                        >
                                            <ExternalLink className="w-4 h-4" />
                                        </Link>
                                        <button
                                            onClick={() => setEditingStream(s)}
                                            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-[#EDE3FF] text-[#7C3AED] border border-[#7C3AED]/30 text-xs font-bold transition"
                                            title="Edit scheduled stream"
                                        >
                                            <Pencil className="w-3.5 h-3.5" />
                                            <span>Edit</span>
                                        </button>
                                        <button
                                            onClick={() => handleStartScheduled(s.id)}
                                            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-bold shadow-md shadow-green-500/20 transition"
                                            title="Go live on this stream"
                                        >
                                            <Play className="w-3.5 h-3.5 fill-white" />
                                            <span>Go Live Now</span>
                                        </button>
                                        <button
                                            onClick={() => handleDeleteScheduled(s.id)}
                                            className="p-2 rounded-xl text-[#9B91A7] hover:text-[#EF4444] hover:bg-[#EF4444]/10 transition"
                                            title="Cancel Scheduled Stream"
                                        >
                                            <Trash2 className="w-4 h-4" />
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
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
