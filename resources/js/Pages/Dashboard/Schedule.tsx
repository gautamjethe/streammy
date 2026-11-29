import React, { useState } from 'react';
import { Head, useForm, router, Link } from '@inertiajs/react';
import { Category, Channel, ChannelSchedule, Stream } from '@/types';
import DashboardLayout from '@/Components/DashboardLayout';
import { confirmDialog } from '@/Components/ConfirmModal';
import EditScheduledStreamModal from '@/Components/EditScheduledStreamModal';
import { Calendar, Clock, Plus, Trash2, CheckCircle2, Tv, Sparkles, Play, Copy, Check, ExternalLink, Radio, Pencil } from 'lucide-react';

interface ScheduleProps {
    channel: Channel;
    schedules: ChannelSchedule[];
    categories: Category[];
    upcomingStreams?: Stream[];
}

const DAYS = [
    { value: 'monday', label: 'Monday' },
    { value: 'tuesday', label: 'Tuesday' },
    { value: 'wednesday', label: 'Wednesday' },
    { value: 'thursday', label: 'Thursday' },
    { value: 'friday', label: 'Friday' },
    { value: 'saturday', label: 'Saturday' },
    { value: 'sunday', label: 'Sunday' },
];

export default function Schedule({ channel, schedules, categories, upcomingStreams = [] }: ScheduleProps) {
    const [showAddForm, setShowAddForm] = useState(false);
    const [showScheduleStreamForm, setShowScheduleStreamForm] = useState(false);
    const [copiedId, setCopiedId] = useState<string | null>(null);
    const [editingStream, setEditingStream] = useState<Stream | null>(null);

    // Form for weekly recurring slot
    const { data, setData, post, processing, reset, errors } = useForm({
        day_of_week: 'monday',
        start_time: '18:00',
        end_time: '22:00',
        title: 'Weekly Community Stream',
        category_id: categories.length > 0 ? categories[0].id.toString() : '',
        is_active: true,
    });

    // Form for YouTube-style specific scheduled stream
    const scheduleStreamForm = useForm({
        title: '',
        category_id: categories.length > 0 ? categories[0].id.toString() : '',
        description: '',
        language: 'en',
        visibility: 'public',
        recording_enabled: true,
        scheduled_for: '',
    });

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

    const handleScheduleStreamSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        scheduleStreamForm.post('/dashboard/schedule-stream', {
            onSuccess: () => {
                scheduleStreamForm.reset();
                setShowScheduleStreamForm(false);
            },
        });
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        post('/dashboard/schedule', {
            onSuccess: () => {
                reset();
                setShowAddForm(false);
            },
        });
    };

    const handleDelete = async (id: number) => {
        if (await confirmDialog({
            title: 'Delete this schedule slot?',
            message: 'This weekly broadcast slot will be removed from your schedule.',
            confirmText: 'Delete Slot',
            cancelText: 'Keep It',
            variant: 'danger',
        })) {
            router.delete(`/dashboard/schedule/${id}`);
        }
    };

    const formatTime = (timeStr?: string) => {
        if (!timeStr) return '';
        const parts = timeStr.split(':');
        const hour = parseInt(parts[0], 10);
        const minute = parts[1] || '00';
        const ampm = hour >= 12 ? 'PM' : 'AM';
        const formattedHour = hour % 12 || 12;
        return `${formattedHour}:${minute} ${ampm}`;
    };

    // Group schedules by day
    const schedulesByDay = DAYS.map((day) => ({
        ...day,
        items: schedules.filter((s) => s.day_of_week === day.value),
    }));

    return (
        <DashboardLayout title="Broadcast Scheduling & Timetable">
            <Head title="Schedule Streams - Creator Studio" />

            <div className="space-y-8">
                {/* 1. YOUTUBE-STYLE SCHEDULED LIVE STREAMS SECTION */}
                <div className="bg-white rounded-3xl border border-[#E9DDFB] p-6 shadow-sm space-y-4">
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-3 border-b border-[#F5F0FF]">
                        <div className="flex items-center gap-3">
                            <div className="p-3 rounded-2xl bg-[#EDE3FF] text-[#7C3AED]">
                                <Clock className="w-6 h-6" />
                            </div>
                            <div>
                                <h2 className="text-xl font-extrabold text-[#211533]">
                                    Scheduled Live Streams (YouTube-style)
                                </h2>
                                <p className="text-xs text-[#746783] mt-0.5">
                                    Schedule a future broadcast premiere with a countdown timer, waiting room chat, and a permanent link (/stream/unique-id).
                                </p>
                            </div>
                        </div>

                        {channel.is_live ? (
                            <div className="px-4 py-2 rounded-2xl bg-[#EF4444]/10 border border-[#EF4444]/20 text-[#EF4444] text-xs font-bold flex items-center gap-2">
                                <Radio className="w-4 h-4 animate-pulse" />
                                <span>Channel is LIVE</span>
                            </div>
                        ) : upcomingStreams.length > 0 ? (
                            <div className="px-4 py-2 rounded-2xl bg-[#FAF8FF] border border-[#7C3AED]/30 text-[#7C3AED] text-xs font-bold flex items-center gap-2">
                                <Clock className="w-4 h-4" />
                                <span>1 Scheduled Broadcast Pending</span>
                            </div>
                        ) : (
                            <button
                                onClick={() => setShowScheduleStreamForm(!showScheduleStreamForm)}
                                className="flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-gradient-primary text-white text-xs font-bold shadow-md shadow-[#7C3AED]/20 hover:opacity-95 transition"
                            >
                                <Plus className="w-4 h-4" />
                                <span>{showScheduleStreamForm ? 'Cancel' : 'Schedule New Stream'}</span>
                            </button>
                        )}
                    </div>

                    {/* Notice if live */}
                    {channel.is_live && (
                        <div className="p-3.5 rounded-2xl bg-[#EF4444]/10 border border-[#EF4444]/20 text-xs text-[#991B1B] flex items-center gap-2">
                            <Radio className="w-4 h-4 text-[#EF4444] animate-pulse shrink-0" />
                            <span>You cannot schedule a new stream while your channel is live. Please end your current broadcast first.</span>
                        </div>
                    )}

                    {/* Notice if stream already scheduled */}
                    {!channel.is_live && upcomingStreams.length > 0 && (
                        <div className="p-3.5 rounded-2xl bg-[#EDE3FF] border border-[#7C3AED]/30 text-xs text-[#5B21B6] flex items-center gap-2">
                            <Clock className="w-4 h-4 text-[#7C3AED] shrink-0" />
                            <span>
                                You have a scheduled broadcast: <strong className="font-bold">"{upcomingStreams[0].title}"</strong>. To prevent conflicts, you can only schedule 1 broadcast at a time. Click "Go Live Now" to start it or cancel it below.
                            </span>
                        </div>
                    )}

                    {/* Schedule Stream Form */}
                    {showScheduleStreamForm && (
                        <div className="bg-[#FAF8FF] rounded-2xl border-2 border-[#7C3AED] p-5 shadow-sm animate-in fade-in space-y-4">
                            <h3 className="font-extrabold text-sm text-[#211533] flex items-center gap-2">
                                <Sparkles className="w-4 h-4 text-[#7C3AED]" />
                                Schedule Upcoming Live Stream
                            </h3>

                            <form onSubmit={handleScheduleStreamSubmit} className="space-y-4 text-xs">
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                    <div className="sm:col-span-2">
                                        <label className="block font-bold text-[#211533] uppercase mb-1">
                                            Stream Title <span className="text-[#EF4444]">*</span>
                                        </label>
                                        <input
                                            type="text"
                                            value={scheduleStreamForm.data.title}
                                            onChange={(e) => scheduleStreamForm.setData('title', e.target.value)}
                                            placeholder="e.g. Elden Ring DLC Full Playthrough #1"
                                            className="w-full px-3.5 py-2.5 bg-white border border-[#E9DDFB] rounded-xl font-bold text-[#211533] focus:ring-2 focus:ring-[#7C3AED]"
                                            required
                                        />
                                    </div>

                                    <div>
                                        <label className="block font-bold text-[#211533] uppercase mb-1">
                                            Category
                                        </label>
                                        <select
                                            value={scheduleStreamForm.data.category_id}
                                            onChange={(e) => scheduleStreamForm.setData('category_id', e.target.value)}
                                            className="w-full px-3.5 py-2.5 bg-white border border-[#E9DDFB] rounded-xl font-bold text-[#7C3AED] focus:ring-2 focus:ring-[#7C3AED]"
                                        >
                                            <option value="">Select Category...</option>
                                            {categories.map((c) => (
                                                <option key={c.id} value={c.id}>
                                                    {c.name}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block font-bold text-[#211533] uppercase mb-1">
                                            Broadcast Date & Time <span className="text-[#EF4444]">*</span>
                                        </label>
                                        <input
                                            type="datetime-local"
                                            value={scheduleStreamForm.data.scheduled_for}
                                            onChange={(e) => scheduleStreamForm.setData('scheduled_for', e.target.value)}
                                            className="w-full px-3.5 py-2.5 bg-white border border-[#E9DDFB] rounded-xl font-bold text-[#211533] focus:ring-2 focus:ring-[#7C3AED]"
                                            required
                                        />
                                    </div>

                                    <div>
                                        <label className="block font-bold text-[#211533] uppercase mb-1">
                                            Description
                                        </label>
                                        <input
                                            type="text"
                                            value={scheduleStreamForm.data.description}
                                            onChange={(e) => scheduleStreamForm.setData('description', e.target.value)}
                                            placeholder="What will you be streaming?"
                                            className="w-full px-3.5 py-2.5 bg-white border border-[#E9DDFB] rounded-xl text-[#211533] focus:ring-2 focus:ring-[#7C3AED]"
                                        />
                                    </div>
                                </div>

                                <div className="flex justify-end gap-2 pt-2">
                                    <button
                                        type="button"
                                        onClick={() => setShowScheduleStreamForm(false)}
                                        className="px-4 py-2 rounded-xl text-[#746783] hover:bg-[#F5F0FF] font-bold"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={scheduleStreamForm.processing}
                                        className="px-5 py-2 bg-gradient-primary text-white font-bold rounded-xl shadow-md hover:opacity-95"
                                    >
                                        Schedule Stream
                                    </button>
                                </div>
                            </form>
                        </div>
                    )}

                    {/* Scheduled Streams List */}
                    {upcomingStreams.length === 0 ? (
                        <div className="p-8 rounded-2xl bg-[#FAF8FF] border border-dashed border-[#E9DDFB] text-center text-[#746783]">
                            <Clock className="w-8 h-8 text-[#C084FC] mx-auto mb-2 opacity-60" />
                            <p className="font-bold text-sm text-[#211533]">No streams scheduled yet</p>
                            <p className="text-xs text-[#746783] mt-1">
                                Schedule a live stream like YouTube to give your audience a waiting room link and countdown!
                            </p>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {upcomingStreams.map((s) => (
                                <div
                                    key={s.id}
                                    className="p-4 rounded-2xl bg-[#FAF8FF] border border-[#E9DDFB] hover:border-[#7C3AED]/40 transition space-y-3"
                                >
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="min-w-0">
                                            <span className="px-2 py-0.5 rounded bg-[#EDE3FF] text-[#7C3AED] font-extrabold text-[10px] uppercase">
                                                SCHEDULED PREMIERE
                                            </span>
                                            <h4 className="font-extrabold text-sm text-[#211533] truncate mt-1">{s.title}</h4>
                                            <p className="text-xs font-semibold text-[#7C3AED]">
                                                {s.scheduled_for ? new Date(s.scheduled_for).toLocaleString(undefined, {
                                                    weekday: 'short',
                                                    month: 'short',
                                                    day: 'numeric',
                                                    hour: 'numeric',
                                                    minute: '2-digit',
                                                }) : 'Date TBA'}
                                            </p>
                                        </div>

                                        <div className="flex items-center gap-1 shrink-0">
                                            <button
                                                onClick={() => setEditingStream(s)}
                                                className="p-1.5 text-[#7C3AED] hover:bg-[#EDE3FF] rounded-lg transition"
                                                title="Edit Stream"
                                            >
                                                <Pencil className="w-4 h-4" />
                                            </button>
                                            <button
                                                onClick={() => handleDeleteScheduled(s.id)}
                                                className="p-1.5 text-[#9B91A7] hover:text-[#EF4444] rounded-lg transition"
                                                title="Cancel Stream"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </button>
                                        </div>
                                    </div>

                                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E9DDFB]">
                                        <div className="flex items-center gap-1.5">
                                            <span className="font-mono text-[10px] text-[#746783] bg-white px-2 py-1 rounded-lg border border-[#E9DDFB]">
                                                /stream/{s.unique_id}
                                            </span>
                                            <button
                                                onClick={() => handleCopy(s.unique_id)}
                                                className="p-1 rounded-lg text-[#7C3AED] hover:bg-white"
                                                title="Copy Stream Link"
                                            >
                                                {copiedId === s.unique_id ? <Check className="w-3.5 h-3.5 text-[#16A34A]" /> : <Copy className="w-3.5 h-3.5" />}
                                            </button>
                                        </div>

                                        <div className="flex items-center gap-2">
                                            <Link
                                                href={`/stream/${s.unique_id}`}
                                                className="p-1.5 text-[#7C3AED] hover:bg-white rounded-lg transition"
                                                title="Open Waiting Room"
                                            >
                                                <ExternalLink className="w-4 h-4" />
                                            </Link>
                                            <button
                                                onClick={() => handleStartScheduled(s.id)}
                                                className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-[11px] font-bold shadow-sm transition"
                                            >
                                                <Play className="w-3 h-3 fill-white" />
                                                <span>Go Live</span>
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {/* 2. WEEKLY RECURRING TIMETABLE */}
                <div className="bg-white rounded-3xl border border-[#E9DDFB] p-6 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                        <div className="p-3 rounded-2xl bg-[#EDE3FF] text-[#7C3AED]">
                            <Calendar className="w-6 h-6" />
                        </div>
                        <div>
                            <h2 className="text-xl font-extrabold text-[#211533]">
                                Weekly Broadcast Timetable
                            </h2>
                            <p className="text-xs text-[#746783] mt-0.5">
                                Set your streaming schedule so followers know exactly when you'll be live each week.
                                Displayed publicly on your channel page.
                            </p>
                        </div>
                    </div>

                    <button
                        onClick={() => setShowAddForm(!showAddForm)}
                        className="flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-gradient-primary text-white text-xs font-bold shadow-md shadow-[#7C3AED]/20 hover:opacity-95 transition"
                    >
                        <Plus className="w-4 h-4" />
                        <span>{showAddForm ? 'Cancel' : 'Add Time Slot'}</span>
                    </button>
                </div>

                {/* Add Time Slot Form Modal / Card */}
                {showAddForm && (
                    <div className="bg-white rounded-3xl border-2 border-[#7C3AED] p-6 shadow-md animate-in fade-in space-y-4">
                        <div className="flex items-center justify-between pb-3 border-b border-[#F5F0FF]">
                            <h3 className="font-extrabold text-base text-[#211533] flex items-center gap-2">
                                <Sparkles className="w-4 h-4 text-[#7C3AED]" />
                                Add Schedule Time Slot
                            </h3>
                            <span className="text-xs text-[#746783]">Visible on channel page</span>
                        </div>

                        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
                            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                                {/* Day of week */}
                                <div>
                                    <label className="block font-bold text-[#211533] uppercase mb-1">
                                        Day of the Week
                                    </label>
                                    <select
                                        value={data.day_of_week}
                                        onChange={(e) => setData('day_of_week', e.target.value)}
                                        className="w-full px-3.5 py-2.5 bg-[#FAF8FF] border border-[#E9DDFB] rounded-xl font-bold text-[#7C3AED] focus:ring-2 focus:ring-[#7C3AED]"
                                    >
                                        {DAYS.map((d) => (
                                            <option key={d.value} value={d.value}>
                                                {d.label}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                {/* Start time */}
                                <div>
                                    <label className="block font-bold text-[#211533] uppercase mb-1">
                                        Start Time
                                    </label>
                                    <input
                                        type="time"
                                        value={data.start_time}
                                        onChange={(e) => setData('start_time', e.target.value)}
                                        className="w-full px-3.5 py-2.5 bg-[#FAF8FF] border border-[#E9DDFB] rounded-xl font-bold text-[#211533] focus:ring-2 focus:ring-[#7C3AED]"
                                        required
                                    />
                                </div>

                                {/* End time */}
                                <div>
                                    <label className="block font-bold text-[#211533] uppercase mb-1">
                                        End Time (Optional)
                                    </label>
                                    <input
                                        type="time"
                                        value={data.end_time}
                                        onChange={(e) => setData('end_time', e.target.value)}
                                        className="w-full px-3.5 py-2.5 bg-[#FAF8FF] border border-[#E9DDFB] rounded-xl font-bold text-[#211533] focus:ring-2 focus:ring-[#7C3AED]"
                                    />
                                </div>

                                {/* Category */}
                                <div>
                                    <label className="block font-bold text-[#211533] uppercase mb-1">
                                        Scheduled Category
                                    </label>
                                    <select
                                        value={data.category_id}
                                        onChange={(e) => setData('category_id', e.target.value)}
                                        className="w-full px-3.5 py-2.5 bg-[#FAF8FF] border border-[#E9DDFB] rounded-xl font-semibold text-[#211533] focus:ring-2 focus:ring-[#7C3AED]"
                                    >
                                        <option value="">Any Category</option>
                                        {categories.map((c) => (
                                            <option key={c.id} value={c.id}>
                                                {c.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            {/* Slot Title */}
                            <div>
                                <label className="block font-bold text-[#211533] uppercase mb-1">
                                    Broadcast Title / Activity Name
                                </label>
                                <input
                                    type="text"
                                    value={data.title}
                                    onChange={(e) => setData('title', e.target.value)}
                                    placeholder="e.g. Competitive Ranked Grind, Viewer Games, Chill Talk..."
                                    className="w-full px-3.5 py-2.5 bg-[#FAF8FF] border border-[#E9DDFB] rounded-xl font-semibold text-[#211533] focus:ring-2 focus:ring-[#7C3AED]"
                                    maxLength={100}
                                />
                            </div>

                            <div className="flex items-center justify-end gap-3 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setShowAddForm(false)}
                                    className="px-4 py-2 font-semibold text-[#746783] hover:text-[#211533]"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={processing}
                                    className="px-6 py-2.5 rounded-xl bg-gradient-primary text-white font-bold shadow-md hover:opacity-95 transition disabled:opacity-50"
                                >
                                    {processing ? 'Saving...' : 'Add to Schedule'}
                                </button>
                            </div>
                        </form>
                    </div>
                )}

                {/* 7-Day Timetable Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-7 gap-4">
                    {schedulesByDay.map((day) => (
                        <div
                            key={day.value}
                            className={`bg-white rounded-3xl border p-4 space-y-3 transition flex flex-col justify-between ${
                                day.items.length > 0 ? 'border-[#E9DDFB] shadow-sm' : 'border-[#F5F0FF] bg-[#FAF8FF]/50'
                            }`}
                        >
                            <div className="space-y-3">
                                <div className="flex items-center justify-between pb-2 border-b border-[#F5F0FF]">
                                    <h4 className="font-extrabold text-sm text-[#211533]">{day.label}</h4>
                                    <span
                                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                            day.items.length > 0
                                                ? 'bg-[#EDE3FF] text-[#7C3AED]'
                                                : 'bg-transparent text-[#9B91A7]'
                                        }`}
                                    >
                                        {day.items.length > 0 ? `${day.items.length} slot` : 'Off'}
                                    </span>
                                </div>

                                {day.items.length === 0 ? (
                                    <p className="text-[11px] text-[#9B91A7] italic py-4 text-center">
                                        No stream scheduled
                                    </p>
                                ) : (
                                    <div className="space-y-2">
                                        {day.items.map((slot) => (
                                            <div
                                                key={slot.id}
                                                className="bg-[#FAF8FF] border border-[#E9DDFB] rounded-2xl p-3 space-y-1.5 relative group hover:border-[#7C3AED] transition"
                                            >
                                                <div className="flex items-center justify-between">
                                                    <span className="flex items-center gap-1 text-[11px] font-mono font-bold text-[#7C3AED]">
                                                        <Clock className="w-3 h-3" />
                                                        {formatTime(slot.start_time)}
                                                        {slot.end_time ? ` - ${formatTime(slot.end_time)}` : ''}
                                                    </span>
                                                    <button
                                                        onClick={() => handleDelete(slot.id)}
                                                        className="text-[#9B91A7] hover:text-[#EF4444] transition p-1"
                                                        title="Delete slot"
                                                    >
                                                        <Trash2 className="w-3.5 h-3.5" />
                                                    </button>
                                                </div>

                                                <h5 className="font-bold text-xs text-[#211533] line-clamp-1">
                                                    {slot.title || 'Live Stream'}
                                                </h5>

                                                {slot.category && (
                                                    <span className="inline-block px-2 py-0.5 rounded bg-white border border-[#E9DDFB] text-[10px] font-bold text-[#9333EA]">
                                                        {slot.category.name}
                                                    </span>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            <button
                                onClick={() => {
                                    setData('day_of_week', day.value);
                                    setShowAddForm(true);
                                }}
                                className="w-full py-1.5 text-center text-[11px] font-semibold text-[#7C3AED] hover:bg-[#F5F0FF] rounded-xl transition mt-2"
                            >
                                + Add time
                            </button>
                        </div>
                    ))}
                </div>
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
