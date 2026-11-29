import React, { useEffect } from 'react';
import { useForm } from '@inertiajs/react';
import { Category, Stream } from '@/types';
import ImageUploader from '@/Components/ImageUploader';
import { Pencil, X, Save } from 'lucide-react';

interface EditScheduledStreamModalProps {
    stream: Stream;
    categories: Category[];
    onClose: () => void;
}

// ISO timestamp from the server -> value for <input type="datetime-local"> (browser local time)
const toDateTimeLocal = (iso?: string | null): string => {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

/** Edit dialog for a scheduled (not yet live) stream. Saves with PUT /dashboard/streams/{id}. */
export default function EditScheduledStreamModal({ stream, categories, onClose }: EditScheduledStreamModalProps) {
    const { data, setData, put, processing, errors } = useForm({
        title: stream.title || '',
        description: stream.description || '',
        category_id: stream.category_id ? String(stream.category_id) : '',
        language: stream.language || 'en',
        visibility: stream.visibility || 'public',
        recording_enabled: Boolean(stream.recording_enabled),
        thumbnail_url: stream.thumbnail_url || '',
        scheduled_for: toDateTimeLocal(stream.scheduled_for),
    });

    // Esc closes the dialog
    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        document.addEventListener('keydown', onKeyDown);
        return () => document.removeEventListener('keydown', onKeyDown);
    }, [onClose]);

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        put(`/dashboard/streams/${stream.id}`, {
            preserveScroll: true,
            onSuccess: () => onClose(),
        });
    };

    const inputClass =
        'w-full px-3.5 py-2.5 text-xs bg-[#FAF8FF] border border-[#E9DDFB] rounded-xl focus:ring-2 focus:ring-[#7C3AED]';
    const labelClass = 'block text-xs font-bold text-[#211533] uppercase mb-1';
    const errorClass = 'text-[#EF4444] text-[11px] font-semibold mt-1';

    return (
        <div
            className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-black/55 backdrop-blur-sm"
            onMouseDown={(e) => {
                if (e.target === e.currentTarget) onClose();
            }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-scheduled-title"
        >
            <div className="w-full max-w-lg max-h-[92vh] overflow-y-auto bg-white rounded-3xl border border-[#E9DDFB] shadow-2xl shadow-[#7C3AED]/20 p-6">
                <div className="flex items-start justify-between gap-3 mb-4">
                    <div className="flex items-center gap-3">
                        <div className="p-2.5 rounded-xl bg-[#EDE3FF] text-[#7C3AED]">
                            <Pencil className="w-5 h-5" />
                        </div>
                        <div>
                            <h3 id="edit-scheduled-title" className="font-extrabold text-base text-[#211533]">
                                Edit Scheduled Stream
                            </h3>
                            <p className="text-xs text-[#746783]">Changes apply to your waiting-room page right away.</p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="p-1.5 rounded-full text-[#9B91A7] hover:text-[#211533] hover:bg-[#F5F0FF] transition"
                        aria-label="Close"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>

                <form onSubmit={submit} className="space-y-4">
                    <div>
                        <label className={labelClass}>
                            Stream Title <span className="text-[#EF4444]">*</span>
                        </label>
                        <input
                            type="text"
                            value={data.title}
                            onChange={(e) => setData('title', e.target.value)}
                            maxLength={150}
                            required
                            className={inputClass}
                        />
                        {errors.title && <p className={errorClass}>{errors.title}</p>}
                    </div>

                    <div>
                        <label className={labelClass}>Stream Description</label>
                        <textarea
                            value={data.description}
                            onChange={(e) => setData('description', e.target.value)}
                            rows={3}
                            maxLength={1000}
                            placeholder="Tell viewers what this stream is about..."
                            className={`${inputClass} resize-y`}
                        />
                        <div className="flex justify-between mt-1">
                            {errors.description ? <p className={errorClass}>{errors.description}</p> : <span />}
                            <span className="text-[10px] text-[#9B91A7]">{data.description.length}/1000</span>
                        </div>
                    </div>

                    <div>
                        <label className={labelClass}>
                            Broadcast Date & Time <span className="text-[#EF4444]">*</span>
                        </label>
                        <input
                            type="datetime-local"
                            value={data.scheduled_for}
                            onChange={(e) => setData('scheduled_for', e.target.value)}
                            required
                            className={inputClass}
                        />
                        {errors.scheduled_for && <p className={errorClass}>{errors.scheduled_for}</p>}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label className={labelClass}>Category</label>
                            <select
                                value={data.category_id}
                                onChange={(e) => setData('category_id', e.target.value)}
                                className={inputClass}
                            >
                                <option value="">Select a Category...</option>
                                {categories.map((c) => (
                                    <option key={c.id} value={c.id}>
                                        {c.name}
                                    </option>
                                ))}
                            </select>
                            {errors.category_id && <p className={errorClass}>{errors.category_id}</p>}
                        </div>
                        <div>
                            <label className={labelClass}>Language</label>
                            <select
                                value={data.language}
                                onChange={(e) => setData('language', e.target.value)}
                                className={inputClass}
                            >
                                <option value="en">English (EN)</option>
                                <option value="es">Spanish (ES)</option>
                                <option value="de">German (DE)</option>
                                <option value="fr">French (FR)</option>
                                <option value="ja">Japanese (JA)</option>
                            </select>
                        </div>
                    </div>

                    <div>
                        <label className={labelClass}>Visibility</label>
                        <div className="grid grid-cols-3 gap-2">
                            {(['public', 'unlisted', 'private'] as const).map((vis) => (
                                <button
                                    key={vis}
                                    type="button"
                                    onClick={() => setData('visibility', vis)}
                                    className={`py-2 rounded-xl text-xs font-bold capitalize border transition ${
                                        data.visibility === vis
                                            ? 'bg-[#EDE3FF] border-[#7C3AED] text-[#7C3AED]'
                                            : 'bg-[#FAF8FF] border-[#E9DDFB] text-[#746783] hover:border-[#C084FC]'
                                    }`}
                                >
                                    {vis}
                                </button>
                            ))}
                        </div>
                    </div>

                    <label className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-[#FAF8FF] border border-[#E9DDFB] cursor-pointer">
                        <span className="text-xs">
                            <span className="block font-bold text-[#211533]">Save past broadcast (VOD recording)</span>
                            <span className="text-[#746783]">Publish the recording to your Videos tab after the stream ends.</span>
                        </span>
                        <input
                            type="checkbox"
                            checked={data.recording_enabled}
                            onChange={(e) => setData('recording_enabled', e.target.checked)}
                            className="h-4 w-4 rounded text-[#7C3AED] shrink-0"
                        />
                    </label>

                    <div>
                        <ImageUploader
                            label="Custom Stream Thumbnail"
                            value={data.thumbnail_url}
                            onChange={(url) => setData('thumbnail_url', url)}
                            type="thumbnail"
                            aspectRatio="video"
                        />
                        {errors.thumbnail_url && <p className={errorClass}>{errors.thumbnail_url}</p>}
                    </div>

                    <div className="flex items-center justify-end gap-3 pt-2">
                        <button
                            type="button"
                            onClick={onClose}
                            className="px-4 py-2.5 rounded-xl bg-[#F5F0FF] hover:bg-[#EDE3FF] text-[#211533] text-sm font-bold transition"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={processing}
                            className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] disabled:opacity-60 text-white text-sm font-bold shadow-md shadow-[#7C3AED]/30 transition"
                        >
                            <Save className="w-4 h-4" />
                            {processing ? 'Saving...' : 'Save Changes'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
